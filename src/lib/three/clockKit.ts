// The world of O'clock and Half Past (math/beats/clockLesson.ts): the clock shop's table. At the back stands the
// shop's big brass clock on its stand. It is never dragged: it goes on by itself, and when it runs from one time
// to another its face is shaded where the long hand swept (all the way round is an hour, half the face half an
// hour); a run of an hour or more is shaded by the short hand's sweep too, nearer the middle, because the long
// hand's shade alone would cover the whole face. In front stands the little painted clock, the child's: its two
// hands are geared like a real clock's (the long hand goes round and the short hand moves on with it; the short
// hand dragged turns the long hand twelve times as fast), and a hand let go settles on the nearest half hour, so
// every time a child sets has words. At the side, a small party table with three balloons lying on it: they rise
// when the party starts and float off when it ends; supper's bowl steams, the picnic basket opens. Sunny Snail
// hops to the table when the big clock looks like the little one.
// A yellow ring round a number and a lit hand are what the narrator is naming. Both clocks ringing together with a
// chime means they show the same time. A wrong hand taken shakes. The big clock's numbers take a tap when the
// child is asked for one, and its hands when the child is asked for the hour hand.
// Sizes: the little clock is what a child drags, so it is the bigger on a phone; the big clock's numbers are
// tapped too. Both are to be looked at on a phone (390 wide) and a wide screen.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { stage } from './stage';
import { SceneWaits } from './sceneWaits';
import type { EpisodeScene } from './episodeScene';
import type { Pin } from '../math/beats/types';
import type { ClockEvent, ClockWorld, Hand, SlipKey, Which } from '../math/beats/clockLesson';
import { bSfx } from '../math/beats/sounds';
import { OnceEach, slipIds, type Slips } from './slips';
import { degOf, dragLong, dragShort, handAngles, handRight, handTarget, makeClock, paintClockFace, pickHand, snapTo, sweepOf, type ClockModel } from './clockModel';
import { hourOf, minuteOf } from '../math/beats/clock';

/** the table top's height, in metres */
const TY = 0.48;
type Layout = { big: [number, number]; little: [number, number]; party: [number, number]; pal: [number, number]; bigR: number; littleR: number; partyK: number; zoom: number; bounds: { x: number; y: number; w: number; h: number } };
// (board units; a larger y is nearer the child; the radii in metres. The little clock's short hand is grabbed by a
// finger, so it reaches 45 px or more from the middle on a phone (a face about 200 px across), and on a wide screen
// too. On a phone the little clock stands big in front, the big clock behind it to the left, raised on its stand,
// and the party table behind it to the right, made bigger so it can be seen. On both, the big clock stands far
// enough forward that its top is below the buddy's face behind it)
const WIDE: Layout = { big: [215, 170], little: [385, 225], party: [535, 150], pal: [-60, 40], bigR: 0.3, littleR: 0.29, partyK: 1, zoom: 1.3, bounds: { x: 60, y: 20, w: 540, h: 270 } };
const TALL: Layout = { big: [205, 115], little: [300, 345], party: [455, 120], pal: [-55, -20], bigR: 0.4, littleR: 0.54, partyK: 1.5, zoom: 2.2, bounds: { x: 130, y: 0, w: 340, h: 340 } };
const smooth = (k: number) => k * k * (3 - 2 * k);
const clamp01 = (k: number) => Math.max(0, Math.min(1, k));
const norm = (t: number) => ((Math.round(t) % 720) + 720) % 720;
const LIT = 0xffc83a;

type Anim = { from: number; to: number; t0: number; dur: number; done: () => void; run?: Run };
type Run = { go: number; at: number; ev?: ClockEvent; hopped: boolean; happened: boolean; a: number; b: number };
type Clk = { m: ClockModel; t: number; anim: Anim | null; lit: Hand | 'both' | null; shake: { hand: Hand | 'all'; until: number } | null; glowUntil: number;
  longShade: THREE.Mesh; shortShade: THREE.Mesh; shadeKey: string; matchRing: THREE.Mesh };
type Job =
  | { kind: 'set'; snap: number; guide: boolean }
  | { kind: 'hand'; hand: Hand; to: number; slip: SlipKey; misses: number; res: (r: 'done' | 'shown') => void }
  | { kind: 'number'; want: number; res: (r: { kind: 'found' | 'missed' | 'shown'; n?: number }) => void }
  | { kind: 'hour'; res: (r: 'found' | 'missed' | 'shown') => void };
type Move = { from: THREE.Vector3; to: THREE.Vector3; t0: number; dur: number; done?: () => void };

export class ClockKit implements ClockWorld {
  readonly root = new THREE.Group();
  /** the short lines for a wrong hand taken, by their voice ids */
  readonly words: string[];
  pins: Pin[] = [];
  onChange: (() => void) | null = null;
  onWord: ((id: string) => void) | null = null;
  onStuck: (() => void) | null = null;
  private now = 0;
  private s = 0.0032;
  private L: Layout = innerWidth < innerHeight * 0.9 ? TALL : WIDE;
  private big: Clk | null = null;
  private little: Clk | null = null;
  private table: THREE.Group | null = null;
  private balloons: THREE.Group[] = [];
  private bowl: THREE.Group | null = null;
  private steam: THREE.Mesh[] = [];
  private basket: THREE.Group | null = null;
  private lid: THREE.Mesh | null = null;
  private lidOpen = false; private steaming = false;
  private tableGlowUntil = 0; private sweepGlowUntil = 0;
  private cards: { t: number; lit: string | null }[] = [];
  private moves = new Map<THREE.Object3D, Move>();
  /** the little clock's shade from the 12 (write.half): where it is and where it is going */
  private face = { from: 0, to: 0, t0: 0, dur: 0 };
  /** what the child's hands do now (null: nothing). The play-through driver reads this name */
  private job: Job | null = null;
  private snap = 30;
  private drag: { hand: Hand; plane: THREE.Plane } | null = null;
  private ray = new THREE.Raycaster();
  private once: OnceEach;
  /** (waits on the scene's clock, as the movements are: never setTimeout, rule 34) */
  private waits = new SceneWaits();

  constructor(private sc: EpisodeScene, private slips: Slips = {}) {
    this.words = slipIds(slips);
    this.once = new OnceEach(id => this.onWord?.(id));
    sc.root.add(this.root);
    if (this.L === WIDE) sc.closeUp(); else sc.tallShare = 0.55;
    sc.workZoom = this.L.zoom;
    sc.extraWork = () => [this.big?.m.group, this.little?.m.group, this.table].filter((o): o is THREE.Group => !!o);
  }
  async load() {}
  bounds() { return this.L.bounds; }
  refit() { const a = this.sc.boardPoint(0, 0), b = this.sc.boardPoint(100, 0); this.s = (b.x - a.x) / 100; }

  // ---------- small tools ----------
  private wait(ms: number) { return this.waits.wait(ms); }
  private changed() { this.onChange?.(); }
  private pin(p: Pin) { this.pins = [...this.pins.filter(x => x.id !== p.id), p]; this.changed(); }
  private unpin(test: (p: Pin) => boolean) { this.pins = this.pins.filter(p => !test(p)); this.changed(); }
  private P(x: number, y: number) { const p = this.sc.boardPoint(x, y); p.y = TY; return p; }
  /** where a point in the room is on the screen (the play-through driver reads this name) */
  private screenOf(p: THREE.Vector3) { const v = p.clone().project(stage.camera); return { x: ((v.x + 1) / 2) * innerWidth, y: ((1 - v.y) / 2) * innerHeight }; }
  private go(o: THREE.Object3D, to: THREE.Vector3, dur: number, done?: () => void) { this.moves.set(o, { from: o.position.clone(), to: to.clone(), t0: this.now, dur, done }); }
  private clk(w: Which) { return w === 'big' ? this.big : this.little; }
  private both(w: Which | 'both') { return (w === 'both' ? [this.big, this.little] : [this.clk(w)]).filter((c): c is Clk => !!c); }
  /** a point on a clock's face, in radii from its middle, in the room */
  private facePoint(c: Clk, x: number, y: number, z = 0.04) { return c.m.tilt.localToWorld(new THREE.Vector3(x * c.m.R, y * c.m.R, z)); }
  private tip(c: Clk, hand: Hand, t = c.t) { const a = hand === 'short' ? (norm(t) / 720) * Math.PI * 2 : (((t % 60) + 60) % 60 / 60) * Math.PI * 2, l = hand === 'short' ? 0.45 : 0.72; return this.facePoint(c, Math.sin(a) * l, Math.cos(a) * l); }
  private numPoint(c: Clk, n: number) { const a = (n / 12) * Math.PI * 2; return this.facePoint(c, Math.sin(a) * 0.74, Math.cos(a) * 0.74); }
  /** where a touch meets a clock's face: degrees round from the 12, and radii from the middle */
  private onFace(c: Clk, x: number, y: number) {
    this.ray.setFromCamera(new THREE.Vector2((x / innerWidth) * 2 - 1, -(y / innerHeight) * 2 + 1), stage.camera);
    const n = new THREE.Vector3(0, 0, 1).applyQuaternion(c.m.tilt.getWorldQuaternion(new THREE.Quaternion()));
    const plane = new THREE.Plane().setFromNormalAndCoplanarPoint(n, c.m.tilt.getWorldPosition(new THREE.Vector3()));
    const p = this.ray.ray.intersectPlane(plane, new THREE.Vector3());
    if (!p) return null;
    const l = c.m.tilt.worldToLocal(p.clone());
    return { deg: degOf(l.x, l.y), d: Math.hypot(l.x, l.y) / c.m.R, plane };
  }
  /** a turn still going ends where it was going (whatever waits for it goes on) */
  private stop(c: Clk) { const a = c.anim; if (a) { c.anim = null; c.t = a.to; a.done(); } }
  /** a clock is still: no hand turning */
  private async settled() { while (this.big?.anim || this.little?.anim) await this.wait(50); }

  // ---------- making things ----------
  private makeClk(look: 'brass' | 'card', R: number, t: number): Clk {
    const m = makeClock(R, look);
    paintClockFace(m.face, 'all', look);
    const shadeMat = (color: number, z: number) => { const sh = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.42, depthWrite: false })); sh.position.z = z; sh.renderOrder = 3; m.tilt.add(sh); return sh; };
    const longShade = shadeMat(0xe0503a, 0.006), shortShade = shadeMat(0x2c3e66, 0.009);
    const matchRing = new THREE.Mesh(new THREE.TorusGeometry(R * 1.2, R * 0.05, 8, 64), new THREE.MeshBasicMaterial({ color: LIT, transparent: true, opacity: 0.9, depthWrite: false }));
    matchRing.visible = false; matchRing.renderOrder = 5; m.tilt.add(matchRing);
    this.root.add(m.group);
    return { m, t, anim: null, lit: null, shake: null, glowUntil: 0, longShade, shortShade, shadeKey: '', matchRing };
  }
  /** shades a clock's face: the long hand's sweep and the short hand's, degrees clockwise from the 12 (null: none) */
  private paintShade(c: Clk, long: { from: number; len: number } | null, short: { from: number; len: number } | null) {
    const key = `${long?.from}:${long?.len.toFixed(1)}:${short?.from}:${short?.len.toFixed(1)}`;
    if (key === c.shadeKey) return;
    c.shadeKey = key;
    const arc = (sh: THREE.Mesh, a: { from: number; len: number } | null, r: number) => {
      sh.geometry.dispose();
      if (!a || a.len <= 0) { sh.geometry = new THREE.BufferGeometry(); sh.visible = false; return; }
      const len = Math.min(360, a.len) * (Math.PI / 180);
      sh.geometry = new THREE.CircleGeometry(r, 64, Math.PI / 2 - (a.from * Math.PI) / 180 - len, len); sh.visible = true;
    };
    arc(c.longShade, long, c.m.R * 0.96); arc(c.shortShade, short, c.m.R * 0.5);
  }
  private comeIn(g: THREE.Object3D, to: THREE.Vector3, over = 0.6) { g.position.copy(to).add(new THREE.Vector3(0, 0.6, 0)); this.go(g, to, over, () => bSfx.clack()); }

  // ---------- what the script can ask for (ClockWorld) ----------
  async bigIn(t: number) {
    if (!this.big) this.big = this.makeClk('brass', this.L.bigR, t); else this.big.t = t;
    this.comeIn(this.big.m.group, this.P(...this.L.big));
    this.changed(); await this.wait(650);
  }
  async littleIn(t: number, over = 0.6) {
    if (!this.little) this.little = this.makeClk('card', this.L.littleR, t); else this.little.t = t;
    this.comeIn(this.little.m.group, this.P(...this.L.little), Math.max(0.6, over));
    this.changed(); await this.wait(Math.max(0.6, over) * 1000 + 50);
  }
  async partyIn() {
    if (!this.table) {
      const g = new THREE.Group(), std = (c: number) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.55 });
      const top = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.17, 0.025, 36), std(0xf7d9e4)); top.position.y = 0.13; top.castShadow = top.receiveShadow = true;
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.03, 0.12, 12), std(0x9a6a3a)); leg.position.y = 0.06;
      g.add(top, leg);
      for (const [i, c] of [0xe0503a, 0x2fa7a0, 0xffc83a].entries()) {
        // (a balloon lying on the table, its string hanging from it)
        const b = new THREE.Group(), ball = new THREE.Mesh(new THREE.SphereGeometry(0.045, 20, 14), std(c)); ball.scale.y = 1.15; ball.castShadow = true;
        const str = new THREE.Mesh(new THREE.CylinderGeometry(0.002, 0.002, 0.12, 4), std(0x666666)); str.position.y = -0.11; str.visible = false;
        b.add(ball, str); b.userData.str = str; b.position.set(-0.08 + i * 0.08, 0.19, i === 1 ? 0.04 : -0.02); g.add(b); this.balloons.push(b);
      }
      g.scale.setScalar(this.L.partyK);
      this.table = g; this.root.add(g);
    }
    this.comeIn(this.table, this.P(...this.L.party));
    this.changed(); await this.wait(650);
  }
  async turn(which: Which, t: number, over = 0.8) {
    const c = this.clk(which);
    if (!c) return;
    let to = t; while (to - c.t > 360) to -= 720; while (c.t - to > 360) to += 720;
    if (Math.abs(to - c.t) < 0.01) return;
    this.stop(c);
    await new Promise<void>(done => { c.anim = { from: c.t, to, t0: this.now, dur: Math.max(0.5, over), done }; });
    bSfx.tick(2);
  }
  async run(to: number, when: { go?: number; at?: number; event?: ClockEvent }, over = 2) {
    const c = this.big;
    if (!c) return;
    const from = c.t, here = norm(from), end = from + ((norm(to) - here + 720) % 720);
    const abs = (x: number | undefined) => (x == null ? null : from + Math.max(0, norm(x) - here));
    const go = abs(when.go), at = abs(when.at);
    const a = Math.min(go ?? end, at ?? end), b = Math.max(go ?? from, at ?? from);
    const r: Run = { go: go ?? Infinity, at: at ?? Infinity, ev: when.event, hopped: false, happened: false, a, b };
    this.paintShade(c, null, null);
    if (end === from) { this.runTick(c, r); return; }
    const laps = (end - from) / 60;
    await new Promise<void>(done => { this.stop(c); c.anim = { from, to: end, t0: this.now, dur: Math.max(over, laps * 0.35), done, run: r }; });
    this.runTick(c, r);
    await this.wait(250);
  }
  /** what a run has passed: Sunny Snail goes, the event happens, the shades grow */
  private runTick(c: Clk, r: Run) {
    if (!r.hopped && c.t >= r.go) { r.hopped = true; this.palTo(r.ev === 'end' ? 'home' : r.ev === 'supper' ? 'supper' : r.ev === 'picnic' ? 'picnic' : 'party'); }
    if (!r.happened && c.t >= r.at) { r.happened = true; this.happen(r.ev); }
    if (r.b > r.a) { const s = sweepOf(r.a, r.b, c.t); this.paintShade(c, s?.long ?? null, s?.short ?? null); }
  }
  private happen(ev: ClockEvent | undefined) {
    bSfx.bell();
    if (ev === 'start') for (const [i, b] of this.balloons.entries()) { (b.userData.str as THREE.Object3D).visible = true; this.go(b, new THREE.Vector3(b.position.x, 0.42 + i * 0.04, b.position.z), 0.8); }
    if (ev === 'end') for (const b of this.balloons) this.go(b, b.position.clone().add(new THREE.Vector3(0.1, 1.6, 0)), 1.6, () => { b.visible = false; });
    if (ev === 'supper') this.steaming = true;
    if (ev === 'picnic') this.lidOpen = true;
  }
  palTo(where: 'party' | 'home' | 'supper' | 'picnic' | 'shop') {
    if (where === 'home' || where === 'shop') { this.sc.palHopTo(null); return; }
    // (beside the party table, where nothing on the table stands in front of its face: on a phone a little behind
    // the table, so the little clock in front does not hide it)
    const [x, y] = this.L.party, [dx, dy] = this.L.pal;
    this.sc.palHopTo(this.P(x + dx - (where === 'picnic' ? 10 : 0), y + dy), 0.55);
  }
  light(which: Which | 'both' | 'card' | null, what: Hand | 'both' | '00' | '30' | null = null) {
    if (which === null) { for (const c of this.both('both')) c.lit = null; for (const k of this.cards) k.lit = null; this.pinCards(); return; }
    if (which === 'card') { for (const k of this.cards) k.lit = what === '00' || what === '30' ? what : null; this.pinCards(); return; }
    for (const c of this.both(which)) c.lit = what === '00' || what === '30' ? null : what;
  }
  ring(which: Which | 'both' | null, nums: number[] | null = null) {
    for (const c of this.both(which ?? 'both')) for (const sp of c.m.numSpots) sp.visible = !!which && !!nums?.includes(sp.userData.n);
  }
  glow(what: Which | 'party' | 'sweep') {
    if (what === 'party') this.tableGlowUntil = this.now + 0.7;
    else if (what === 'sweep') this.sweepGlowUntil = this.now + 0.9;
    else { const c = this.clk(what); if (c) c.glowUntil = this.now + 0.7; }
  }
  async match(on: boolean) {
    if (on) await this.settled();
    const same = !!this.big && !!this.little && norm(this.big.t) === norm(this.little.t);
    for (const c of this.both('both')) c.matchRing.visible = on && same;
    if (on && same) bSfx.bell();
  }
  free(on: boolean, snap = 30, guide = false) {
    const c = this.little;
    if (on) { this.snap = snap; this.job = { kind: 'set', snap, guide }; this.changed(); return c ? norm(c.t) : 0; }
    if (this.job?.kind === 'set') this.job = null;
    this.drag = null;
    if (c) { this.stop(c); c.t = snapTo(c.t, this.snap); }
    this.changed();
    return c ? norm(c.t) : 0;
  }
  dragHand(which: Hand, to: number, slip: SlipKey) {
    return new Promise<'done' | 'shown'>(res => { this.job = { kind: 'hand', hand: which, to, slip, misses: 0, res }; this.changed(); });
  }
  tapNumber(want: number) {
    return new Promise<{ kind: 'found' | 'missed' | 'shown'; n?: number }>(res => { this.job = { kind: 'number', want, res }; this.changed(); });
  }
  tapHand() {
    return new Promise<'found' | 'missed' | 'shown'>(res => { this.job = { kind: 'hour', res }; this.changed(); });
  }
  writeTime(t: number) { this.cards.push({ t, lit: null }); this.pinCards(); }
  private pinCards() {
    const c = this.little;
    this.unpin(p => p.id.startsWith('time'));
    if (!c) return;
    this.cards.forEach((k, i) => {
      const mm = String(minuteOf(k.t)).padStart(2, '0');
      // (beside the little clock on a wide screen, under it on a phone; a second card under the first)
      const at = () => (this.L === WIDE ? this.facePoint(c, 1.9, 0.35 - i * 0.75, 0) : this.facePoint(c, -0.95 + i * 1.9, -1.3, 0));
      this.pin({ id: `time${i}`, text: `${hourOf(k.t)}:${mm}`, kind: 'sum', at, parts: [{ t: String(hourOf(k.t)) }, { t: ':' }, { t: mm, hot: k.lit === mm }] });
    });
  }
  async shade(_which: 'little', minutes: number | null, over = 0.8) {
    const c = this.little;
    if (!c) return;
    if (minutes === null) { this.face = { from: 0, to: 0, t0: this.now, dur: 0 }; this.paintShade(c, null, null); return; }
    const cur = this.faceShade();
    this.face = { from: cur, to: minutes, t0: this.now, dur: Math.max(0.3, over) };
    await this.wait(Math.max(0.3, over) * 1000 + 50);
  }
  private faceShade() { const f = this.face; return f.dur ? f.from + (f.to - f.from) * smooth(clamp01((this.now - f.t0) / f.dur)) : f.to; }
  sweep(_on: null) { if (this.big) this.paintShade(this.big, null, null); }
  prop(what: 'supper' | 'picnic') {
    // (supper's bowl, already there, stops steaming when the clocks go back before supper)
    if (what === 'supper' && this.bowl) this.steaming = false;
    const std = (c: number) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.55 });
    if (what === 'supper' && !this.bowl) {
      const g = new THREE.Group(), body = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.04, 0.04, 24), std(0xf4efe6)); body.position.y = 0.02;
      const soup = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.052, 0.004, 24), std(0xe0762f)); soup.position.y = 0.038;
      g.add(body, soup);
      this.steam = [0, 1, 2].map(i => { const p = new THREE.Mesh(new THREE.SphereGeometry(0.015, 10, 8), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0 })); p.position.set(-0.02 + i * 0.02, 0.06, 0); g.add(p); return p; });
      // (on the party table, where the balloons were)
      g.position.set(0, 0.14, 0.03);
      (this.table ?? this.root).add(g); this.bowl = g; bSfx.clack();
    }
    if (what === 'picnic' && !this.basket) {
      const g = new THREE.Group(), box = new THREE.Mesh(new RoundedBoxGeometry(0.16, 0.08, 0.1, 3, 0.01), std(0xc08a4a)); box.position.y = 0.04; box.castShadow = true;
      const lid = new THREE.Mesh(new RoundedBoxGeometry(0.16, 0.015, 0.1, 2, 0.006), std(0xa8743a)); lid.geometry.translate(0, 0, 0.05); lid.position.set(0, 0.085, -0.05);
      g.add(box, lid); this.lid = lid;
      g.position.copy(this.P(...this.L.party)); g.scale.setScalar(this.L.partyK); this.root.add(g); this.basket = g; bSfx.clack();
    }
    this.changed();
  }
  async clear(over = 0.7) {
    this.job = null; this.drag = null; this.cards = []; this.unpin(() => true);
    const gone = [this.big?.m.group, this.little?.m.group, this.table, this.basket].filter((o): o is THREE.Group => !!o);
    this.big = this.little = null; this.table = this.basket = this.bowl = null; this.balloons = []; this.steam = []; this.lid = null; this.lidOpen = this.steaming = false;
    for (const o of gone) this.go(o, o.position.clone().add(new THREE.Vector3(2, 0, 0)), over, () => o.removeFromParent());
    await this.wait(over * 1000 + 60);
  }
  clearForCard() { for (const o of [this.big?.m.group, this.little?.m.group, this.table, this.basket]) if (o) o.visible = false; }
  get bigNow() { return this.big ? norm(this.big.t) : 0; }
  get littleNow() { return this.little ? norm(this.little.t) : 0; }

  // ---------- the child's hands ----------
  /** a wrong move in a job of the child's own: after the second, "Show me" comes at once */
  private miss(j: { misses: number }) { if (++j.misses === 2) this.onStuck?.(); }
  pointer(kind: 'down' | 'move' | 'up', x: number, y: number): boolean {
    const j = this.job, c = this.little;
    if (kind === 'up') {
      const d = this.drag; if (!d || !c) return false;
      this.drag = null;
      if (j?.kind === 'set') j.guide = false;
      c.t = snapTo(c.t, this.snap);
      if (j?.kind === 'hand') {
        if (handRight(c.t, j.hand, j.to)) { this.job = null; bSfx.bell(); j.res('done'); }
        else { c.shake = { hand: j.hand, until: this.now + 0.5 }; this.miss(j); }
      }
      this.changed();
      return true;
    }
    if (kind === 'move') {
      const d = this.drag; if (!d || !c) return false;
      this.ray.setFromCamera(new THREE.Vector2((x / innerWidth) * 2 - 1, -(y / innerHeight) * 2 + 1), stage.camera);
      const p = this.ray.ray.intersectPlane(d.plane, new THREE.Vector3()); if (!p) return true;
      const l = c.m.tilt.worldToLocal(p.clone()), was = c.t;
      c.t = d.hand === 'long' ? dragLong(c.t, degOf(l.x, l.y)) : dragShort(c.t, degOf(l.x, l.y));
      if (Math.floor(was / 5) !== Math.floor(c.t / 5)) bSfx.tick(1);
      this.changed();
      return true;
    }
    if (!j) return false;
    if ((j.kind === 'set' || j.kind === 'hand') && c && !c.anim) {
      const f = this.onFace(c, x, y);
      if (!f || f.d > 1.15) return false;
      const hand = pickHand(f.deg, f.d, c.t);
      if (j.kind === 'hand' && hand !== j.hand) {
        // (the other hand shakes, and its step's short line is heard once a lesson)
        c.shake = { hand, until: this.now + 0.5 }; bSfx.tick(0);
        this.once.say(this.slips.clock?.[j.slip]);
        this.miss(j);
        return true;
      }
      this.drag = { hand, plane: f.plane };
      return true;
    }
    const b = this.big;
    if (j.kind === 'number' && b) {
      let best = 0, bestD = Math.max(40, innerWidth * 0.04);
      for (let n = 1; n <= 12; n++) { const p = this.screenOf(this.numPoint(b, n)), dd = Math.hypot(p.x - x, p.y - y); if (dd < bestD) { best = n; bestD = dd; } }
      if (!best) return false;
      if (best === j.want) { this.job = null; this.ring('big', [best]); bSfx.bell(); j.res({ kind: 'found', n: best }); }
      else { this.job = null; b.shake = { hand: 'all', until: this.now + 0.4 }; bSfx.tick(0); j.res({ kind: 'missed', n: best }); }
      this.changed();
      return true;
    }
    if (j.kind === 'hour' && b) {
      // (each hand takes a tap anywhere along it; the short hand is short, so it reaches 64 px from its line)
      const mid = this.screenOf(this.facePoint(b, 0, 0)), dist = (hand: Hand) => { const e = this.screenOf(this.tip(b, hand)); return segDist(x, y, mid, e); };
      const ds = dist('short'), dl = dist('long');
      if (Math.min(ds, dl) > 64) return false;
      this.job = null;
      if (ds <= dl) { b.lit = 'short'; bSfx.bell(); j.res('found'); }
      else { b.shake = { hand: 'long', until: this.now + 0.5 }; bSfx.tick(0); j.res('missed'); }
      this.changed();
      return true;
    }
    return false;
  }
  finish() {
    const j = this.job, c = this.little, b = this.big;
    if (!j) return;
    if (j.kind === 'hand' && c) { this.job = null; this.drag = null; const to = handTarget(snapTo(c.t, this.snap), j.hand, j.to); void this.turn('little', to, 1).then(() => j.res('shown')); }
    if (j.kind === 'number') { this.job = null; this.ring('big', [j.want]); j.res({ kind: 'shown' }); }
    if (j.kind === 'hour' && b) { this.job = null; b.lit = 'short'; j.res('shown'); }
    this.changed();
  }
  handPoint() {
    const j = this.job, c = this.little;
    // (the first setting: a finger on the long hand shows it dragged round, till the child takes a hand)
    if (j?.kind === 'set' && j.guide && c) return this.tip(c, 'long').add(new THREE.Vector3(0, -0.02 + Math.sin(this.now * 5) * 0.01, 0));
    if (j?.kind !== 'hand' || !c) return null;
    return this.tip(c, j.hand).add(new THREE.Vector3(0, -0.02 + Math.sin(this.now * 5) * 0.01, 0));
  }
  tryPoint() {
    const j = this.job, c = this.little, b = this.big;
    if (j?.kind === 'hand' && c) return this.tip(c, j.hand);
    if (j?.kind === 'number' && b) return this.numPoint(b, j.want);
    if (j?.kind === 'hour' && b) { const t = this.tip(b, 'short'); return t.lerp(this.facePoint(b, 0, 0), 0.4); }
    return null;
  }
  dragPath() {
    const j = this.job, c = this.little;
    if (j?.kind === 'set' && j.guide && c) return { a: this.screenOf(this.tip(c, 'long')), b: this.screenOf(this.tip(c, 'long', c.t + 15)) };
    if (j?.kind !== 'hand' || !c) return null;
    return { a: this.screenOf(this.tip(c, j.hand)), b: this.screenOf(this.tip(c, j.hand, handTarget(snapTo(c.t, this.snap), j.hand, j.to))) };
  }

  update(dt: number, t: number) {
    this.now = t;
    this.waits.tick(t);
    for (const [o, m] of this.moves) {
      const k = clamp01((t - m.t0) / m.dur);
      o.position.lerpVectors(m.from, m.to, smooth(k));
      if (k >= 1) { this.moves.delete(o); m.done?.(); }
    }
    const cam = stage.camera;
    for (const c of this.both('both')) {
      const a = c.anim;
      if (a) {
        const k = clamp01((t - a.t0) / a.dur);
        c.t = a.from + (a.to - a.from) * (a.run ? k : smooth(k));
        if (a.run) this.runTick(c, a.run);
        if (k >= 1) { c.t = a.to; c.anim = null; a.done(); }
      }
      // (each face leans back to face the child)
      const f = c.m.tilt, at = f.getWorldPosition(new THREE.Vector3()), v = cam.position.clone().sub(at);
      f.rotation.x += (-Math.atan2(v.y, Math.hypot(v.x, v.z)) * 0.85 - f.rotation.x) * Math.min(1, dt * 6);
      c.m.group.rotation.y = Math.atan2(v.x, v.z) * 0.6;
      const ang = handAngles(c.t), sh = c.shake && c.shake.until > t ? Math.sin(t * 40) * 0.12 * (c.shake.until - t) * 2 : 0;
      c.m.hourHand.rotation.z = ang.short + (c.shake?.hand === 'short' || c.shake?.hand === 'all' ? sh : 0);
      c.m.minHand.rotation.z = ang.long + (c.shake?.hand === 'long' || c.shake?.hand === 'all' ? sh : 0);
      const pulse = 0.5 + Math.sin(t * 6) * 0.3;
      for (const [hand, g] of [['short', c.m.hourHand], ['long', c.m.minHand]] as const) {
        const mat = (g.children[0] as THREE.Mesh).material as THREE.MeshStandardMaterial, on = c.lit === hand || c.lit === 'both';
        mat.emissive.setHex(on ? LIT : 0x000000); mat.emissiveIntensity = on ? pulse : 0;
      }
      for (const sp of c.m.numSpots) if (sp.visible) (sp.material as THREE.MeshBasicMaterial).opacity = 0.6 + pulse * 0.4;
      c.m.group.scale.setScalar(c.glowUntil > t ? 1 + Math.sin(((c.glowUntil - t) / 0.7) * Math.PI) * 0.06 : 1);
      if (c.matchRing.visible) c.matchRing.scale.setScalar(1 + Math.sin(t * 6) * 0.03);
      const glowSweep = this.sweepGlowUntil > t ? Math.sin(((this.sweepGlowUntil - t) / 0.9) * Math.PI) * 0.35 : 0;
      for (const s of [c.longShade, c.shortShade]) (s.material as THREE.MeshBasicMaterial).opacity = 0.42 + glowSweep;
    }
    if (this.little && (this.face.dur || this.face.to)) { const m = this.faceShade(); this.paintShade(this.little, m > 0 ? { from: 0, len: m * 6 } : null, null); }
    if (this.table) this.table.scale.setScalar(this.L.partyK * (this.tableGlowUntil > t ? 1 + Math.sin(((this.tableGlowUntil - t) / 0.7) * Math.PI) * 0.08 : 1));
    this.steam.forEach((p, i) => { const k = (t * 0.6 + i / 3) % 1; p.position.y = 0.06 + k * 0.08; (p.material as THREE.MeshBasicMaterial).opacity = this.steaming ? 0.6 * (1 - k) : 0; });
    if (this.lid) this.lid.rotation.x += ((this.lidOpen ? -1.6 : 0) - this.lid.rotation.x) * Math.min(1, dt * 4);
  }
  dispose() {
    this.sc.palHopTo(null);
    this.job = null; this.waits.clear();
    this.root.removeFromParent();
    this.root.traverse(o => { const m = o as THREE.Mesh; if (m.isMesh) { m.geometry.dispose(); for (const mt of [m.material].flat()) { const mm = mt as THREE.MeshStandardMaterial; mm.map?.dispose(); mm.dispose(); } } });
    this.sc.extraWork = () => [];
    this.sc.workZoom = 1; this.sc.tallShare = null;
  }
}

/** how far a point is from a line between two points on the screen */
function segDist(x: number, y: number, a: { x: number; y: number }, b: { x: number; y: number }) {
  const dx = b.x - a.x, dy = b.y - a.y, k = clamp01(((x - a.x) * dx + (y - a.y) * dy) / Math.max(1e-6, dx * dx + dy * dy));
  return Math.hypot(x - (a.x + dx * k), y - (a.y + dy * k));
}
