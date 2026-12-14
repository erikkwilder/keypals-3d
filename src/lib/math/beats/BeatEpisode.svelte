<script lang="ts">
  // The player for a beat lesson (math/beats/types.ts): a little silent film in a real 3D place that stops for
  // the child. The lesson's script says what happens; this is the part every lesson shares: the place, the
  // coach's few words, the thoughts over the friends' heads, the number pad and choices, the hands' job with
  // its hint, the stars, and the card at the end. It saves like every episode (learn.ts finishLesson,
  // markChecked) and keeps what the lesson wants to remember about this child for the next day.
  import { onDestroy, onMount, tick } from 'svelte';
  import type { Vector3 } from 'three';
  import { stage, type Controller } from '../../three/stage';
  import { EpisodeScene, type View } from '../../three/episodeScene';
  import { game } from '../../state/game.svelte';
  import { quietForLesson, sfx } from '../../audio/sound';
  import { hush, keepLesson, keepWords, lineText, saidSoFar, say, wordDone } from '../../audio/voice.svelte';
  import { countWordFor } from '../../content/voice';
  import { settleCards, type Card, type Free } from './cardLayout';
  import { danceOf } from '../../engine/profile';
  import { advView } from '../../adventure/state';
  import { finishLesson, markChecked, type Board } from '../learn';
  import { mathOf } from '../progress';
  import { SETS } from '../episodes';
  import NumPad from '../ui/NumPad.svelte';
  import { padKey } from '../ui/numPadKeys';
  import SpeechDock from '../ui/SpeechDock.svelte';
  import PauseButton from '../../ui/PauseButton.svelte';
  import { lessonPause } from '../ui/lessonPause';
  import { placeName } from '../../nav';
  import Confetti from '../../ui/Confetti.svelte';
  import Icon from '../../ui/Icon.svelte';
  import RewardTap from '../../ui/RewardTap.svelte';
  import PathNextButton from '../../path/PathNextButton.svelte';
  import { pathNext, startPathNext, type PathNext } from '../../path/next';
  import type { BeatLesson, Choice, Cue, Notes, Pin, Teller, World } from './types';
  import { lineHold } from './hold';

  type Props = { lesson: BeatLesson<World>; embedded?: boolean; check?: boolean; onclose: () => void; onpractice?: () => void };
  let { lesson, embedded = false, check = false, onclose, onpractice }: Props = $props();

  const base = import.meta.env.BASE_URL;
  // (keyed by its lesson: this doesn't change while it's open)
  // svelte-ignore state_referenced_locally
  const L = lesson, place = SETS[L.set], buddy = game.profile!.buddy;
  // (a count word is heard in the voice that tells this lesson: content/voice.ts, NEW_VOICE)
  const heard = (id: string) => countWordFor(L.voice ?? L.id, id);
  const CLEAR: Board = { cell: 48, dots: [], frames: [], plates: [], line: null, tags: [] };
  const DOCK_H = { wide: 92, narrow: 74 };
  /** Pause stops the lesson right then, and Keep going carries it on from there (ui/lessonPause.ts) */
  const P = lessonPause();
  const sleep = (ms: number) => P.sleep(ms);

  let sc = $state<EpisodeScene | null>(null);
  let world = $state<World | null>(null);
  let ctl: Controller | null = null, before: Controller | null = null;
  let gone = false;

  type Ask = { kind: 'num'; prompt: string } | { kind: 'pick'; prompt: string; choices: Choice[] } | { kind: 'hands'; words: string } | { kind: 'go'; label: string };
  let phase = $state<'load' | 'play' | 'card' | 'checked'>('load');
  let ask = $state<Ask | null>(null);
  let line = $state('');
  let typed = $state('');
  let at = $state(-1);
  let stuck = $state(false);
  let pins = $state<Pin[]>([]);
  let thoughts = $state<{ buddy: string | null; pal: string | null }>({ buddy: null, pal: null });
  let bet = $state<string | null>(null);
  let burst = $state(0);
  let result = $state<{ first: boolean; shells: number; eggs: number } | null>(null);
  let cardWords = $state<string[]>([]);
  let pn = $state<PathNext | null>(null);
  let w = $state(1280), h = $state(800);
  let bottomH = $state(0);
  const narrow = $derived(w < 760);
  /** what answers the open question */
  let answer: ((v: string) => void) | null = null;
  /** hands: "Show me" for the job in hand */
  let showMe: (() => void) | null = null;
  /** waiting for the first tap (see below) */
  let begin = $state<(() => void) | null>(null);

  /** Stopped: the page closed while a script was still going. */
  class Left extends Error {}
  const live = async <T,>(p: Promise<T>): Promise<T> => { const v = await p; if (gone) throw new Left(); return v; };

  /** One line said, with the pictures that go with it (`cues`: each acted out when the narrator reaches its second
   *  of the line). Over when the line is said and every picture has finished. */
  async function speak(id: string, cues: Cue[], n?: number, m?: number, k?: number) {
    line = lineText(id).replace(/\{n\}/g, String(n ?? '')).replace(/\{m\}/g, String(m ?? '')).replace(/\{k\}/g, String(k ?? ''));
    const todo = [...cues].sort((a, b) => a[0] - b[0]), acts: Promise<unknown>[] = [];
    const fire = (upTo: number) => { while (todo.length && todo[0][0] <= upTo) { const act = todo.shift()![1]; acts.push(Promise.resolve().then(act).catch(e => { if (!(e instanceof Left)) console.error(e); })); } };
    // (for checking a lesson's pictures quickly while building it: `window.__fast = ms` holds each line that long)
    if (import.meta.env.DEV && (window as unknown as { __fast?: number }).__fast) { fire(Infinity); await live(sleep((window as unknown as { __fast: number }).__fast)); await live(Promise.all(acts)); return; }
    // a count word still being said finishes first (the last number counted is the answer)
    await live(wordDone());
    const t0 = P.elapsed();
    let over = false;
    const whole = (async () => {
      await Promise.race([say(id, { important: true, caption: false }), sleep(lineHold(line))]);
      if (game.settings.voice === false) await sleep(Math.max(0, Math.max(1500, line.length * 55) - (P.elapsed() - t0)));
    })();
    void whole.finally(() => { over = true; });
    // the pictures: by the clip's own clock, which stands still while the lesson is paused; with no clip (the voice
    // off), by the lesson's clock, which stands still then too
    while (!over && todo.length) { fire(saidSoFar(id) ?? (P.elapsed() - t0) / 1000); await live(sleep(40)); }
    await live(whole);
    fire(Infinity);
    await live(Promise.all(acts));
  }

  const teller: Teller = {
    say: (id, n, m, k) => speak(id, [], n, m, k),
    sayWith: (id, cues, n, m, k) => speak(id, cues, n, m, k),
    num(prompt, id, n) {
      typed = ''; ask = { kind: 'num', prompt };
      if (id) void this.say(id, n).catch(() => {}); else line = '';
      return live(new Promise<string>(r => { answer = r; })).then(v => { ask = null; line = ''; typed = ''; return Number(v); });
    },
    pick(prompt, choices, id) {
      ask = { kind: 'pick', prompt, choices };
      if (id) void this.say(id).catch(() => {}); else line = '';
      return live(new Promise<string>(r => { answer = r; })).then(v => { ask = null; line = ''; return v as never; });
    },
    async hands(words, job, me) {
      ask = { kind: 'hands', words }; stuck = false; showMe = me; line = '';
      let late = true;
      void sleep(12000).then(() => { if (late) stuck = true; });
      await live(job());
      late = false;
      ask = null; stuck = false; showMe = null;
    },
    go(label) {
      ask = { kind: 'go', label };
      return live(new Promise<string>(r => { answer = r; })).then(() => { ask = null; line = ''; });
    },
    wait: ms => live(sleep(ms)),
    buddy(m) { const s = sc; if (!s) return; ({ wave: () => s.wave(), cheer: () => s.cheer(), jump: () => s.jump(), gasp: () => s.gasp(), oops: () => s.oops(), shrug: () => s.shrug(), nod: () => s.nod(), clap: () => s.clap(), think: () => s.think(3), point: () => s.point(undefined, 1.6), present: () => s.present(1.8), talk: () => s.talk(1.5) })[m](); },
    pal(m) { sc?.palDo(m); },
    thought(who, text) { thoughts = { ...thoughts, [who]: text }; },
    myBet(text) { bet = text; },
    beat(n) { at = n; },
  };

  function typeDigit(d: string) { if (ask?.kind !== 'num' || typed.length >= 4) return; typed += d; sfx.click(); }
  function back() { if (ask?.kind === 'num') typed = typed.slice(0, -1); }
  function send() { if (ask?.kind === 'num' && typed) { sfx.pop(); answer?.(typed); } }
  function tap(id: string) { sfx.pop(); answer?.(id); }
  function primary() {
    if (ask?.kind === 'num') send();
    else if (ask?.kind === 'go') tap('go');
    else if (phase === 'card' && pn && game.profile) { sfx.click(); startPathNext(game.profile, pn); }
    else if (phase === 'card' || phase === 'checked') leave();
  }
  function onKey(e: KeyboardEvent) {
    if (game.sheet || game.settingsOpen) return;
    // (Enter or Space on a key of the number pad, or the fraction pad's, is the key's own: it types through its click)
    if (padKey(e)) return;
    const mine = (fn: () => void) => { e.preventDefault(); e.stopPropagation(); fn(); };
    if (begin) { if (e.key === 'Enter' || e.key === ' ') mine(() => begin?.()); return; }
    if (ask?.kind === 'num') {
      if (/^[0-9]$/.test(e.key)) return mine(() => typeDigit(e.key));
      if (e.key === 'Backspace') return mine(back);
    }
    if (e.key === 'Enter' || e.key === ' ') return mine(primary);
    if (e.key === 'Escape') return mine(pauseHere);
  }
  const backLabel = embedded ? 'my trip' : game.screen === 'learn' ? (game.from ? placeName(game.from) : 'Home') : placeName(game.here());
  function pauseHere() { if (!game.pause) { P.hold(); game.openPause(P.carryOn, { name: backLabel, go: leave }); } }
  function leave() { sfx.click(); onclose(); }
  function home() { sfx.click(); game.learnId = null; game.learnOverlay = null; game.go('hub'); }

  async function run(s: EpisodeScene, wd: World) {
    try {
      if (check) {
        await L.check(teller, wd, mathOf(game.profile!).lessonNotes?.[L.id] ?? null);
        phase = 'checked'; ask = null; bet = null;
        game.update(pp => markChecked(pp, L.id));
        wd.clearForCard?.();
        s.gather(true); s.shot('pals'); s.dance(danceOf(game.profile!)); s.party();
        sfx.complete(); burst++;
        cardWords = L.card(mathOf(game.profile!).lessonNotes?.[L.id] ?? {});
      } else {
        const notes: Notes = await L.play(teller, wd);
        phase = 'card'; ask = null; bet = null; line = '';
        let res = { first: false, shells: 0, eggs: 0 };
        game.update(pp => {
          const x = finishLesson(pp, L.id);
          res = { first: x.first, shells: x.shells, eggs: x.eggsReady.length };
          const m = (pp.math = mathOf(pp));
          m.lessonNotes = { ...(m.lessonNotes ?? {}), [L.id]: { ...notes, ...(m.lessonNotes?.[L.id] ?? {}) } };
        });
        result = res;
        cardWords = L.card(mathOf(game.profile!).lessonNotes?.[L.id] ?? notes);
        if (!embedded) pn = pathNext(game.profile, `learn:${L.id}`);
        wd.clearForCard?.();
        s.gather(true); s.shot('pals'); s.dance(danceOf(game.profile!)); s.party(); s.palDo('happy');
        sfx.complete(); burst++;
      }
    } catch (e) { if (!(e instanceof Left)) console.error(e); }
  }

  // ---------- the child's hands go to the world ----------
  function down(e: PointerEvent) { if (!world?.pointer('down', e.clientX, e.clientY)) return; e.preventDefault(); (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId); }
  function move(e: PointerEvent) { if (world?.pointer('move', e.clientX, e.clientY)) e.preventDefault(); }
  function up(e: PointerEvent) { world?.pointer('up', e.clientX, e.clientY); }
  function pin(node: HTMLElement, at: () => Vector3 | null) {
    // (hidden until the scene has put it on its point: the scene shows it on its next frame)
    node.style.visibility = 'hidden';
    sc?.pin(node, at);
    return { update(n: () => Vector3 | null) { sc?.pin(node, n); }, destroy() { sc?.unpin(node); } };
  }

  // ---------- where the 3D picture goes ----------
  function viewFor(): View {
    const H = h || 1;
    const top = (narrow ? 58 + DOCK_H.narrow : 72 + DOCK_H.wide) / H;
    let bottom = 1 - (narrow ? 116 : 104) / H, right = 0.99;
    // (room for the number keys from the start, so the picture doesn't jump back when a question comes)
    // (a lesson that never asks for a number keeps room for its choices only, so its picture is bigger)
    // (on a phone the number keys are two rows, not the calculator block: 214 px, where the block took 352)
    if (phase === 'play') bottom = 1 - (L.keys === false ? (narrow ? 204 : 196) : (narrow ? 214 : 228)) / H;
    else if (phase === 'card' || phase === 'checked') { if (narrow) bottom = 0.5; else right = 0.5; }
    if (narrow && bottomH && phase === 'play') bottom = Math.min(bottom, 1 - (bottomH + 14) / H);
    return { top, bottom, left: 0.01, right };
  }
  $effect(() => { void phase; void ask; void w; void h; void bottomH; sc?.setView(viewFor()); });

  // ---------- no word card covers another (cardLayout.ts), whatever the screen and whatever's moving ----------
  let root: HTMLElement | undefined = $state();
  let route: SVGSVGElement | undefined = $state();
  let settling = 0;
  // (on a phone the words above can run long, so the child's guess moves down out of their way)
  const fixedCards = () => narrow ? '.dock, .bottom > *' : '.dock, .mybet, .bottom > *';
  const freeCards = () => narrow ? '.pin > *:not(.hand), .mybet' : '.pin > *:not(.hand)';
  /** the ring round a card (its first shadow, when that has no offset and no blur), read once: the page's edge
   *  keeps it whole (at 390 a friend's thought sat 2 px from the edge, its 3 px ring cut off) */
  const ringOf = (el: HTMLElement) => {
    if (el.dataset.ring === undefined) el.dataset.ring = /^(?:rgba?\([^)]*\)\s*)?0px 0px 0px (\d+(?:\.\d+)?)px/.exec(getComputedStyle(el).boxShadow)?.[1] ?? '0';
    return parseFloat(el.dataset.ring);
  };
  /** how much each kind of card gives way: a number on an edge or the sum stays nearest its place */
  const giveOf = (el: Element) => el.classList.contains('edge') || el.classList.contains('sum') ? 0.15 : el.classList.contains('count') ? 0.3 : 1;
  /** The arrow along a drag: from where to press to where to let go, stopping short of the head. */
  function drawRoute() {
    const r = route, d = world?.dragPath();
    if (!r) return;
    r.style.visibility = d ? '' : 'hidden';
    if (!d) return;
    const dx = d.b.x - d.a.x, dy = d.b.y - d.a.y, len = Math.hypot(dx, dy) || 1, ux = dx / len, uy = dy / len;
    // (a short drag still gets an arrow long enough to see past the finger)
    const reach = Math.max(len, 120), bx = d.a.x + ux * reach, by = d.a.y + uy * reach;
    const head = 26, wide = 17, ex = bx - ux * head, ey = by - uy * head;
    for (const l of r.querySelectorAll('line')) { l.setAttribute('x1', String(d.a.x)); l.setAttribute('y1', String(d.a.y)); l.setAttribute('x2', String(ex)); l.setAttribute('y2', String(ey)); }
    const tip = `${bx},${by} ${ex - uy * wide},${ey + ux * wide} ${ex + uy * wide},${ey - ux * wide}`;
    for (const g of r.querySelectorAll('polygon')) g.setAttribute('points', tip);
  }
  function settle() {
    settling = requestAnimationFrame(settle);
    if (!root || phase === 'load') return;
    drawRoute();
    const fixed = [...root.querySelectorAll(fixedCards())];
    // (a card whose thing is off the page, or that the scene hasn't put on its point yet, takes no part: when
    // it comes back it starts in the clear again, as a new card does)
    const free = [...root.querySelectorAll<HTMLElement>(freeCards())].filter(el => {
      const shown = (el.closest<HTMLElement>('.pin')?.style.visibility ?? '') !== 'hidden';
      if (!shown) { delete el.dataset.nx; delete el.dataset.ny; el.style.translate = ''; }
      return shown;
    });
    // (where each card was put last frame, as shown: its own place is where it is less that)
    const shownAt = free.map(el => ({ x: Math.round(parseFloat(el.dataset.nx ?? '0')), y: Math.round(parseFloat(el.dataset.ny ?? '0')) }));
    // (a card's full size round its middle, not its size this frame: a card pops in from half size, and
    // spaced by that it overlapped its neighbours until it had grown)
    const box = (el: Element, give: number, n = { x: 0, y: 0 }): Card => {
      const r = el.getBoundingClientRect(), h = el as HTMLElement, w = Math.max(r.width, h.offsetWidth || 0), t = Math.max(r.height, h.offsetHeight || 0);
      return { x: r.x + r.width / 2 - w / 2 - n.x, y: r.y + r.height / 2 - t / 2 - n.y, w, h: t, give, ring: ringOf(h) };
    };
    // (each starts from where it was and is pushed apart from there, so it settles and stays still: cardLayout.ts)
    const homes: Free[] = free.map((el, i) => ({ ...box(el, giveOf(el), shownAt[i]), ...(el.dataset.nx === undefined ? {} : { nx: parseFloat(el.dataset.nx), ny: parseFloat(el.dataset.ny ?? '0') }) }));
    const next = settleCards(fixed.map(el => box(el, 0)), homes, { w: innerWidth, h: innerHeight });
    free.forEach((el, i) => {
      const { nx: x, ny: y } = next[i];
      el.dataset.nx = String(x); el.dataset.ny = String(y);
      el.style.translate = `${Math.round(x)}px ${Math.round(y)}px`;
    });
  }

  let unquiet = () => {}, letGo = () => {}, letGoWords = () => {};
  onMount(() => {
    settling = requestAnimationFrame(settle);
    unquiet = quietForLesson();
    // its spoken lines, kept on this computer while it plays: the narrator carries on if the connection drops
    letGo = keepLesson({ keys: [L.voice ?? L.id] });
    addEventListener('keydown', onKey, true);
    const own = advView(game.profile!).glimmers[L.star];
    void EpisodeScene.create({ setId: L.set, buddy, star: L.star, evolved: !!own?.evolved }).then(async s => {
      if (gone) { s.dispose(); return; }
      const wd = await L.world(s);
      // and the short words it says (the count words), kept the same way
      letGoWords = keepWords((wd.words ?? []).map(heard));
      await wd.load();
      if (gone) { s.dispose(); return; }
      ctl = { fps: 60, update: (dt, t) => { const [d, lt] = P.clock(dt, t); s.update(d, lt); wd.update(d, lt); }, focus: () => s.focus(), dispose: () => {} };
      before = stage.swap(ctl); s.enter();
      if (import.meta.env.DEV) (window as unknown as { __beat: object }).__beat = { sc: s, world: wd, ask: () => ask, phase: () => phase, typed: (v: string) => { typed = v; send(); }, tap, primary, line: () => line, thoughts: () => thoughts, showMe: () => showMe?.() };
      if (import.meta.env.DEV) void import('../../../dev/labelOverlap').then(m => { (window as unknown as { __labels: unknown }).__labels = m.labelOverlaps; });
      s.show(CLEAR, true); s.fit(wd.bounds()); wd.refit();
      wd.onChange = () => { pins = wd.pins; };
      // (a short word the world wants heard as something happens: a count word as a cookie is touched. It never
      // changes the words on screen, and never cuts into a line the narrator is saying)
      wd.onWord = id => { void say(heard(id), { caption: false }); };
      // ("Show me" comes before its wait is over when the world says the child's hand has gone wrong twice)
      wd.onStuck = () => { if (ask?.kind === 'hands') stuck = true; };
      s.setView(viewFor());
      sc = s; world = wd;
      s.shot('wide');
      await tick();
      // opened straight from a link: browsers keep sound off until the first tap, so it starts on one
      const act = (navigator as unknown as { userActivation?: { hasBeenActive: boolean } }).userActivation;
      if (act && !act.hasBeenActive) await new Promise<void>(r => { begin = r; });
      begin = null;
      phase = 'play';
      await run(s, wd);
    }).catch(e => console.error(e));
  });
  onDestroy(() => {
    cancelAnimationFrame(settling);
    gone = true;
    P.end(); hush(); unquiet(); letGo(); letGoWords();
    removeEventListener('keydown', onKey, true);
    if (sc) { const s = sc; sc = null; world?.dispose(); world = null; if (stage.current() === ctl) stage.swap(before); s.dispose(); }
  });
  /** a fraction written on its own ("1/4") is shown the way it's written by hand: one number over the other */
  const fracOf = (t: string): [string, string] | null => { const m = /^(\d+)\/(\d+)$/.exec(t.trim()); return m ? [m[1], m[2]] : null; };
  const pinOf = (id: string) => () => world?.pins.find(p => p.id === id)?.at() ?? null;
  // (a running count stays out of a number question: it can be the answer)
  const showing = $derived(pins.filter(p => (phase === 'play' || p.kind === 'sum') && !(p.kind === 'count' && ask?.kind === 'num')));
</script>

<svelte:window bind:innerWidth={w} bind:innerHeight={h} />
<div class="ep" bind:this={root} class:narrow style:--sc={L.color} style:--bg="url({new URL(`${base}${place.backdrop}`, document.baseURI).href})">
  <div class="hit" onpointerdown={down} onpointermove={move} onpointerup={up} onpointercancel={up} role="presentation"></div>
  <div class="vignette"></div>

  {#if begin}<div class="begin"><button class="btn btn-primary" onclick={() => begin?.()}>Start the lesson</button></div>{/if}
  {#if phase === 'load' && !begin}
    <div class="loading"><div class="lcard"><small>{place.name}</small><b>{L.title}</b><span class="dots3"><i></i><i></i><i></i></span></div></div>
  {/if}

  <!-- the numbers and words that live on things in the room -->
  {#if sc && world && phase === 'play'}
    {#each showing as p (p.id)}
      <div class="pin" use:pin={pinOf(p.id)}>
        {#if p.kind === 'edge'}<span class="edge t-{p.c}">{p.text}</span>
        {:else if p.kind === 'tick'}<span class="tick t-{p.c}" class:big={p.big} class:hot={p.hot} class:dim={p.dim}>{p.text}</span>
        {:else if p.kind === 'count'}<span class="count">{p.text}</span>
        {:else if p.kind === 'sum'}<div class="sum"><div class="row1">{#each p.parts ?? [] as q, i}<b class="t-{q.c ?? 'ink'}" class:hot={q.hot} style:animation-delay="{i * 0.12}s">{q.t}</b>{/each}</div>{#if p.under}<div class="row2">{#each p.under as u, i}{#if i}<i>{i === p.under.length - 1 ? '=' : '×'}</i>{/if}<span class="u{i}">{u}</span>{/each}</div>{/if}</div>
        {:else if fracOf(p.text)}{@const f = fracOf(p.text)!}<span class="word frac" aria-label={p.text}><b>{f[0]}</b><i></i><b>{f[1]}</b></span>
        {:else}<span class="word">{p.text}</span>{/if}
      </div>
    {/each}
    {#if ask?.kind === 'hands' && world.tryPoint()}
      <svg class="route" bind:this={route} aria-hidden="true">
        <line class="under" /><line class="over" /><polygon class="under" /><polygon class="over" />
      </svg>
      <div class="pin" use:pin={() => world?.handPoint() ?? null}><span class="hand" class:tap={!world.dragPath()}><svg viewBox="0 0 48 60" aria-hidden="true"><path d="M20 4c-3 0-5.500 2.300-5.500 5.200V33l-4.600-4.500c-2.200-2.100-5.700-2-7.800.2-1.900 2-2 5.100-.2 7.200l13 15.300C18.300 55 22.700 57 27.300 57H31c8.300 0 15-6.700 15-15V28.500c0-2.900-2.300-5.200-5.200-5.200-1 0-2 .3-2.800.8-.7-2.300-2.800-3.900-5.300-3.900-1.100 0-2.100.3-3 .9-.8-1.800-2.600-3-4.700-3-1.100 0-2.100.3-3 .9V9.200C25.500 6.300 23 4 20 4z" /></svg></span></div>
    {/if}
    {#if thoughts.buddy}<div class="pin" use:pin={() => sc?.head('buddy') ?? null}><span class="thought">{thoughts.buddy}</span></div>{/if}
    {#if thoughts.pal}<div class="pin" use:pin={() => sc?.head('pal') ?? null}><span class="thought pal">{thoughts.pal}</span></div>{/if}
  {/if}

  <div class="top">
    <PauseButton esc={false} onpause={P.hold} onresume={P.carryOn} back={{ name: backLabel, go: leave }} />
    {#if check}
      <div class="prog checkhead"><Icon name="bulb" size={22} /> Quick check: {L.title}</div>
    {:else}
      <div class="prog" aria-label="Part {Math.max(1, at + 1)} of {L.beats}">
        {#each Array(L.beats) as _, n}<img src="{base}game/icon-star.webp" alt="" class:on={n < at} class:now={n === at} />{/each}
      </div>
    {/if}
    <div class="chip"><img src="{base}learn/tile.webp" alt="" /><span><small>{place.name}</small><b>{L.title}</b></span></div>
  </div>
  {#if phase !== 'load' && line}<SpeechDock text={line} {narrow} />{/if}
  {#if bet && phase === 'play'}<div class="mybet"><small>You</small><b>{bet}</b></div>{/if}

  <div class="bottom" bind:clientHeight={bottomH}>
    {#if ask?.kind === 'num'}
      <div class="turn">
        <div class="ask"><svg class="ico" viewBox="0 0 32 32" aria-hidden="true"><path d="M16 3 28 9.5v13L16 29 4 22.5v-13z" fill="#8f7bff"/><path d="M16 3 28 9.5 16 16 4 9.5z" fill="#c9bcff"/><path d="M16 16v13L4 22.5v-13z" fill="#6d5ae0"/></svg><span class="q">{ask.prompt}</span><span class="box">{typed || ' '}</span><button class="btn btn-primary gobtn" disabled={!typed} onclick={send}>Go <span class="kbd">enter</span></button></div>
        <NumPad ondigit={typeDigit} onback={back} compact={narrow} short={narrow} lit={null} />
      </div>
    {:else if ask?.kind === 'pick'}
      <div class="fix">
        <span class="pill task">{ask.prompt}</span>
        <div class="choices">{#each ask.choices as c}{@const f = fracOf(c.text)}<button class="choice" class:fracbtn={!!f} onclick={() => tap(c.id)} aria-label={c.text}>{#if f}<span class="frac"><b>{f[0]}</b><i></i><b>{f[1]}</b></span>{:else}{c.text}{/if}</button>{/each}</div>
      </div>
    {:else if ask?.kind === 'hands'}
      <div class="row"><span class="pill task">{ask.words}</span>{#if stuck}<button class="btn ghostbtn" onclick={() => { sfx.click(); stuck = false; showMe?.(); }}>Show me</button>{/if}</div>
    {:else if ask?.kind === 'go'}
      <div class="row"><button class="btn btn-primary btn-big go" onclick={() => tap('go')}>{ask.label} <span class="kbd">enter</span></button></div>
    {/if}
  </div>

  {#if phase === 'card' || phase === 'checked'}
    <div class="cardside">
      <div class="card" style:--frame="url({new URL(`${base}learn/ep/card-frame.webp`, document.baseURI).href})">
        <div class="cin">
          <small>{phase === 'checked' ? 'Remembered!' : 'Trick card'}</small>
          <h2>{L.title}</h2>
          <div class="cpic"><img class="cart" src="{base}{L.art}" alt="" /></div>
          {#each cardWords as c}<p>{c}</p>{/each}
        </div>
      </div>
      {#if phase === 'card'}
        <div class="prizes">
          {#if result?.shells}{@const n = result.shells}<RewardTap kind="shells" {n}>{#snippet children(tap)}<button class="prize tap" onclick={tap} title="Your shells"><img src="{base}game/icon-shell.webp" alt="" /><b>+{n}</b><small>shells</small></button>{/snippet}</RewardTap>{/if}
          <span class="prize"><Icon name="bulb" size={34} /><b>Trick</b><small>for battles</small></span>
          {#if result?.eggs}<RewardTap kind="egg">{#snippet children(tap)}<button class="prize tap" onclick={tap} title="Hatch it!"><img class="wob" src="{base}game/egg-common.webp" alt="" /><b>Ready!</b><small>hatch it</small></button>{/snippet}</RewardTap>
          {:else}<span class="prize"><img src="{base}game/egg-common.webp" alt="" /><b>Grew</b><small>eggs</small></span>{/if}
          {#if result?.first}<span class="prize"><Icon name="clock" size={34} /><b>Tomorrow</b><small>quick check</small></span>{/if}
        </div>
      {/if}
      <div class="cbtns">
        {#if embedded}
          <button class="btn btn-primary btn-big" onclick={leave}>Back to my trip <span class="kbd">enter</span></button>
        {:else if pn && phase === 'card'}
          <PathNextButton next={pn} hotkey={narrow ? undefined : 'enter'} compact={narrow} />
          {#if !pn.trail}
            <button class="btn btn-big" onclick={leave}>Back to {backLabel}</button>
            {#if backLabel !== 'Home'}<button class="btn btn-big" onclick={home}>Home</button>{/if}
          {/if}
        {:else}
          {#if onpractice && phase === 'card'}<button class="btn btn-big" onclick={() => { sfx.click(); onpractice?.(); }}>Practise it now</button>{/if}
          <button class="btn btn-primary btn-big" onclick={leave}>More tricks <span class="kbd">enter</span></button>
        {/if}
      </div>
    </div>
  {/if}
  <Confetti {burst} x={narrow ? 50 : 30} y={40} />
</div>

<style>
  .ep { position: fixed; inset: 0; z-index: 35; overflow: hidden; user-select: none; -webkit-user-select: none; }
  .hit { position: absolute; inset: 0; touch-action: none; }
  .vignette { position: absolute; inset: 0; pointer-events: none; background: radial-gradient(ellipse 85% 75% at 50% 45%, rgba(0, 0, 0, 0) 60%, rgba(60, 30, 10, .28) 100%); }
  .loading { position: absolute; inset: 0; display: grid; place-items: center; background: var(--bg) center / cover; }
  .loading::before { content: ''; position: absolute; inset: 0; backdrop-filter: blur(6px); background: rgba(255, 240, 220, .2); }
  .lcard { position: relative; display: flex; flex-direction: column; align-items: center; gap: 4px; background: rgba(255, 255, 255, .94); border-radius: 26px; padding: 18px 30px; box-shadow: var(--shadow); }
  .lcard small { font: 800 12px var(--font-body); letter-spacing: .1em; text-transform: uppercase; color: var(--sc); }
  .lcard b { font: 600 28px var(--font-ui); color: var(--ink); }
  .dots3 { display: flex; gap: 6px; margin-top: 6px; }
  .dots3 i { width: 9px; height: 9px; border-radius: 50%; background: #ffc93a; animation: bob 1s ease-in-out infinite; }
  .dots3 i:nth-child(2) { animation-delay: .15s; } .dots3 i:nth-child(3) { animation-delay: .3s; }
  @keyframes bob { 50% { transform: translateY(-6px); } }

  /* words on things: the scene moves .pin to a 3D point */
  .pin { position: absolute; left: 0; top: 0; width: 0; height: 0; pointer-events: none; z-index: 2; }
  .pin > * { position: absolute; left: 0; top: 0; transform: translate(-50%, -50%); white-space: nowrap; }
  .t-a { color: #1f6fd1; } .t-b { color: #d63c7c; } .t-c { color: #c47c00; } .t-ink { color: #2a1f45; }
  /* a tick and a cross: signs a lesson pins on a picture (Fair Shares' level line and pretend pieces) */
  .t-yes { color: #17863a; } .t-no { color: #cf3327; }
  .edge { font: 700 clamp(28px, 4.2vh, 40px)/1 var(--font-ui); background: #fff; min-width: 1.2em; text-align: center; padding: 3px 9px 4px; border-radius: 14px; box-shadow: 0 0 0 3px currentColor, 0 6px 14px rgba(60, 30, 10, .4); animation: pop .35s cubic-bezier(.3, 1.6, .5, 1) both; }
  .tick { font: 700 20px/1 var(--font-ui); background: #fff; padding: 2px 8px; border-radius: 10px; box-shadow: 0 3px 8px rgba(80, 40, 10, .3); animation: pop .25s cubic-bezier(.3, 1.6, .5, 1) both; }
  .tick.big { font-size: 27px; padding: 3px 10px 4px; border-radius: 13px; min-width: 1.15em; text-align: center; }
  /* the number or sign the narrator is talking about right now (Mystery Bags lights each part of the written line
     with its part of the balance): a ring of light, so nothing changes size and no card moves */
  .tick.hot { box-shadow: 0 0 0 4px #ffd75e, 0 0 18px 7px rgba(255, 190, 40, .9); }
  /* a number kept a moment for a sentence said from it, once it is no longer true of the table: faint */
  .tick.dim { color: rgba(60, 40, 20, .38); background: rgba(255, 255, 255, .5); box-shadow: none; }
  .row1 b.hot { background: #ffe27a; border-radius: 10px; box-shadow: 0 0 0 6px #ffe27a, 0 0 16px 9px rgba(255, 190, 40, .8); }
  .count { font: 700 clamp(34px, 5.4vh, 54px)/1 var(--font-ui); color: #3a2400; background: linear-gradient(#fffaf0, #fff0c8); padding: 4px 18px; border-radius: 18px; box-shadow: 0 0 0 3px #ffd75e, 0 10px 20px rgba(90, 50, 0, .3); }
  .frac { display: inline-flex; flex-direction: column; align-items: center; line-height: 1; }
  .frac i { display: block; align-self: stretch; height: 3px; margin: 3px -2px; border-radius: 2px; background: currentColor; }
  .word.frac { padding: 5px 11px 6px; font-size: 21px; }
  .choice.fracbtn { height: 104px; }
  .word { font: 700 19px/1 var(--font-ui); color: #5a3a14; background: rgba(255, 250, 235, .95); padding: 6px 12px; border-radius: 12px; box-shadow: 0 4px 10px rgba(80, 40, 10, .3); animation: pop .3s both; }
  .thought { transform: translate(-50%, -100%); font: 700 clamp(22px, 3.4vh, 32px)/1 var(--font-ui); color: #2a1f45; background: #fff; padding: 8px 16px; border-radius: 20px; box-shadow: 0 0 0 3px #d9cff0, 0 10px 18px rgba(60, 30, 90, .3); animation: pop .35s cubic-bezier(.3, 1.6, .5, 1) both; }
  .thought::after { content: ''; position: absolute; left: 50%; bottom: -14px; width: 12px; height: 12px; margin-left: -6px; border-radius: 50%; background: #fff; box-shadow: 0 0 0 3px #d9cff0; }
  .sum { transform: translate(-50%, -100%); display: flex; flex-direction: column; align-items: center; gap: 2px; background: linear-gradient(#fffaf0, #fff0c8); padding: 8px 22px 10px; border-radius: 22px; box-shadow: 0 0 0 4px #ffd75e, 0 0 34px rgba(255, 200, 60, .7), 0 12px 24px rgba(90, 50, 0, .35); }
  .row1 { display: flex; align-items: baseline; gap: 10px; font: 700 clamp(34px, 5.4vh, 54px)/1.1 var(--font-ui); }
  .row1 b { font-weight: 700; animation: pop .35s cubic-bezier(.3, 1.6, .5, 1) both; }
  .row2 { display: flex; align-items: baseline; gap: 6px; font: 700 15px/1 var(--font-body); }
  .row2 i { font-style: normal; color: #7a6440; } .u0 { color: #1f6fd1; } .u1 { color: #d63c7c; } .u2 { color: #c47c00; } .u3 { color: #2a1f45; }
  @keyframes pop { from { opacity: 0; scale: .5; } }
  /* a finger that shows the movement, and an arrow from where to press to where to let go */
  .hand { width: clamp(44px, 7.6vh, 60px); translate: 8% 42%; filter: drop-shadow(0 3px 5px rgba(50, 20, 0, .5)); }
  .hand svg { display: block; width: 100%; }
  .hand path { fill: #fff; stroke: #4a2a10; stroke-width: 2.5; stroke-linejoin: round; }
  .hand.tap { animation: fingerTap 1.1s ease-in-out infinite; }
  @keyframes fingerTap { 0%, 100% { transform: translate(-50%, -50%) translateY(10px); } 50% { transform: translate(-50%, -50%) translateY(-4px); } }
  .route { position: fixed; inset: 0; width: 100%; height: 100%; pointer-events: none; z-index: 2; overflow: visible; }
  .route line { fill: none; stroke-linecap: round; }
  .route line.under { stroke: #b35c00; stroke-width: 13; }
  .route line.over { stroke: #fff; stroke-width: 7; stroke-dasharray: 2 15; animation: routeRun .7s linear infinite; }
  .route polygon.under { fill: #b35c00; stroke: #b35c00; stroke-width: 7; stroke-linejoin: round; }
  .route polygon.over { fill: #fff; }
  @keyframes routeRun { to { stroke-dashoffset: -17; } }

  .top { position: absolute; left: 0; right: 0; top: 0; display: flex; align-items: center; gap: 12px; padding: 12px 18px 12px 80px; z-index: 3; pointer-events: none; }
  .top > :global(*) { pointer-events: auto; }
  .prog { flex: 1; display: flex; justify-content: center; gap: 8px; background: rgba(255, 255, 255, .88); border-radius: 999px; padding: 8px 16px; max-width: 520px; margin: 0 auto; box-shadow: 0 6px 18px -8px rgba(60, 30, 10, .45); }
  .checkhead { flex: 0 1 auto; align-items: center; gap: 8px; font: 600 18px var(--font-ui); color: #8a5a00; }
  .prog img { width: 24px; height: 24px; object-fit: contain; filter: grayscale(1) opacity(.35); transition: filter .3s, transform .3s; }
  .prog img.on { filter: none; }
  .prog img.now { filter: drop-shadow(0 0 6px #ffd36b); transform: scale(1.3); }
  .chip { display: flex; align-items: center; gap: 8px; background: rgba(255, 255, 255, .88); border-radius: 18px; padding: 4px 14px 4px 4px; box-shadow: 0 6px 18px -8px rgba(60, 30, 10, .45); }
  .chip img { width: 34px; height: 40px; object-fit: contain; }
  .chip small { display: block; font: 800 10px var(--font-body); letter-spacing: .08em; text-transform: uppercase; color: var(--sc); }
  .chip b { font: 600 17px/1.1 var(--font-ui); color: var(--ink); }
  .mybet { position: absolute; left: 18px; top: 50%; translate: 0 -50%; z-index: 3; display: flex; flex-direction: column; align-items: center; gap: 2px; background: #fff; padding: 8px 18px 10px; border-radius: 18px; box-shadow: 0 0 0 3px #bfe3ff, 0 10px 18px rgba(30, 60, 90, .3); animation: pop .3s both; max-width: 200px; text-align: center; }
  .mybet small { font: 800 11px var(--font-body); letter-spacing: .08em; text-transform: uppercase; color: #1f6fd1; }
  .mybet b { font: 700 26px/1.1 var(--font-ui); color: #2a1f45; }

  .bottom { position: absolute; left: 0; right: 0; bottom: 0; padding: 0 18px 18px; z-index: 3; display: flex; justify-content: center; pointer-events: none; }
  .bottom > :global(*) { pointer-events: auto; }
  .row { display: flex; align-items: center; gap: 14px; justify-content: center; flex-wrap: wrap; }
  .pill { font: 700 18px var(--font-body); color: #fff; background: rgba(60, 36, 20, .72); backdrop-filter: blur(6px); padding: 12px 26px; border-radius: 999px; box-shadow: 0 8px 20px -8px rgba(0, 0, 0, .5); }
  .pill.task { background: rgba(70, 40, 10, .8); box-shadow: 0 0 0 3px rgba(255, 210, 90, .7), 0 8px 20px -8px rgba(0, 0, 0, .5); }
  .go { display: inline-flex; align-items: center; gap: 8px; animation: pulse 1.6s ease-in-out infinite; }
  @keyframes pulse { 50% { transform: scale(1.04); } }
  .ghostbtn { background: rgba(255, 255, 255, .9); }
  .kbd { background: rgba(255, 255, 255, .25); border-color: rgba(255, 255, 255, .4); color: inherit; font-size: 11px; height: 22px; }
  .fix { display: flex; flex-direction: column; align-items: center; gap: 12px; }
  .choices { display: flex; gap: 14px; }
  .choice { min-width: 130px; min-height: 84px; padding: 6px 18px; line-height: 1.12; border: 0; border-radius: 24px; cursor: pointer; font: 600 28px var(--font-ui); color: var(--ink); background: linear-gradient(#fff, #fff4dc); box-shadow: 0 0 0 4px #ffd75e, 0 7px 0 #e0a51c, 0 14px 24px -8px rgba(90, 50, 0, .5); transition: transform .1s; }
  .choice:hover { transform: translateY(-3px); }
  .choice:active { transform: translateY(3px); }
  .turn { display: flex; flex-direction: column; align-items: center; gap: 10px; width: min(1000px, 100%); }
  .ask { display: flex; align-items: center; gap: 12px; font: 600 clamp(26px, 4vh, 38px)/1.1 var(--font-ui); color: var(--ink); background: rgba(255, 255, 255, .95); padding: 8px 12px 8px 22px; border-radius: 24px; box-shadow: 0 12px 28px -12px rgba(60, 30, 10, .6); }
  .ico { width: 1.1em; height: 1.1em; flex: none; }
  .box { min-width: 2.2em; padding: 2px 12px; border-radius: 16px; background: #f4f0fb; box-shadow: inset 0 0 0 3px #d9cff0; text-align: center; white-space: pre; }
  .gobtn { display: inline-flex; align-items: center; gap: 6px; font-size: 20px; }

  .cardside { position: absolute; z-index: 4; right: 4%; top: 50%; translate: 0 -50%; width: min(430px, 44vw); display: flex; flex-direction: column; align-items: center; gap: 14px; }
  .card { position: relative; width: min(320px, 100%); aspect-ratio: 512 / 700; background: var(--frame) center / 100% 100% no-repeat; filter: drop-shadow(0 18px 30px rgba(90, 50, 0, .45)); animation: flip .9s cubic-bezier(.3, 1.3, .5, 1) both; display: flex; }
  .card::before { content: ''; position: absolute; inset: 13% 11% 9%; border-radius: 10px; background: radial-gradient(ellipse at 50% 40%, #fffaf0, #f8e7c4 75%, #efd29c); box-shadow: inset 0 0 18px rgba(170, 110, 20, .35); z-index: -1; }
  @keyframes flip { from { transform: perspective(900px) rotateY(180deg) scale(.4); opacity: 0; } 60% { opacity: 1; } }
  .cin { flex: 1; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 6px; padding: 26% 15% 16%; text-align: center; }
  .cin small { font: 800 12px var(--font-body); letter-spacing: .1em; text-transform: uppercase; color: #a8700a; }
  .cin h2 { margin: 0; font: 600 clamp(22px, 2.6vw, 30px)/1.05 var(--font-ui); color: #4a2f00; }
  .cpic { position: relative; width: 100%; aspect-ratio: 1.6; }
  .cart { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; border-radius: 12px; }
  .cin p { margin: 0; font: 600 14px/1.3 var(--font-body); color: #6b4a14; }
  .prizes { display: flex; gap: 8px; flex-wrap: wrap; justify-content: center; }
  .prize { display: flex; flex-direction: column; align-items: center; justify-content: center; width: 86px; height: 88px; gap: 1px; border-radius: 20px; background: rgba(255, 255, 255, .95); box-shadow: 0 0 0 3px #ffe9a8, var(--shadow-sm); color: #b07a10; }
  .prize img { width: 36px; height: 36px; object-fit: contain; }
  .prize b { font: 600 17px/1 var(--font-ui); color: var(--ink); }
  .prize small { font: 700 11px var(--font-body); color: var(--muted); }
  .cbtns { display: flex; gap: 10px; flex-wrap: wrap; justify-content: center; }
  .cbtns :global(.pn) { flex: 1 1 100%; justify-content: center; }
  .prize.tap { border: 0; font: inherit; cursor: pointer; box-shadow: 0 0 0 3px #ffd36b, 0 5px 0 #f0c24a, var(--shadow-sm); transition: transform .12s; }
  .prize.tap:hover { transform: translateY(-3px); }
  .prize .wob { animation: ep-wob .7s ease-in-out infinite; }
  @keyframes ep-wob { 25% { transform: rotate(-9deg); } 75% { transform: rotate(9deg); } }

  /* phones */
  .narrow .top { padding: 8px 10px 8px 64px; gap: 8px; }
  .narrow .chip { display: none; }
  .narrow .prog { gap: 4px; padding: 6px 10px; }
  .narrow .prog img { width: 16px; height: 16px; }
  .narrow .bottom { padding: 0 10px 12px; }
  .narrow .pill { font-size: 15px; padding: 10px 16px; text-align: center; white-space: normal; }
  .narrow .go { font-size: 18px; padding: 12px 20px; }
  .narrow .kbd { display: none; }
  .narrow .choice { min-width: 92px; min-height: 70px; padding: 8px 12px; font-size: 21px; flex: 0 1 auto; }
  .narrow .choices { max-width: 100%; }
  .narrow .choice.fracbtn { height: 92px; }
  .narrow .choices { gap: 10px; }
  /* (a long question wraps inside its box: it used to push the Go button off the side of a phone) */
  .narrow .ask { font-size: 20px; padding: 6px 8px 6px 12px; gap: 8px; max-width: 100%; }
  .narrow .ask .q { min-width: 0; }
  .narrow .ask .box, .narrow .ask .gobtn, .narrow .ask .ico { flex: none; }
  .narrow .tick { font-size: 15px; }
  .narrow .tick.big { font-size: 21px; padding: 2px 8px 3px; }
  /* a thought never runs off a phone's screen: it wraps */
  .narrow .thought { white-space: normal; width: max-content; max-width: 64vw; text-align: center; font-size: 19px; line-height: 1.15; padding: 7px 13px; }
  .narrow .word { font-size: 15px; }
  .narrow .row1 { font-size: 30px; }
  .narrow .mybet { left: 8px; top: 124px; translate: none; padding: 4px 12px 6px; }
  .narrow .mybet b { font-size: 20px; }
  .narrow .cardside { left: 0; right: 0; top: auto; bottom: 10px; translate: none; width: 100%; padding: 0 12px; gap: 8px; }
  .narrow .card { width: min(190px, 48vw); }
  .narrow .cin { gap: 2px; }
  .narrow .cin h2 { font-size: 17px; }
  .narrow .cin p { font-size: 11px; }
  .narrow .prize { width: 70px; height: 70px; } .narrow .prize img { width: 28px; height: 28px; } .narrow .prize b { font-size: 14px; }
  .narrow .cbtns .btn-big { font-size: 17px; padding: 12px 18px; }
  .begin { position: fixed; inset: 0; z-index: 6; display: grid; place-items: center; }
  .begin .btn { font-size: 26px; padding: 18px 40px; }
</style>
