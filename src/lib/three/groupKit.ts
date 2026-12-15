// The world of the times tables (math/beats/twosLesson.ts): equal groups in rows. One row for each group, the
// group's places across it (place 0 at the left), rows from the far side of the table down to the near side, in
// one column of up to 5 rows or two columns side by side. For the 2s each row is a toy bike seen side-on in a low
// wooden rack, its handlebars at the left: place 0 is the front wheel, place 1 the back wheel, and the things are
// wheels. The group's size is an option: nothing here is only for twos.
//
// A number the child gives is tried by putting that many wheels out from Pebble's bench together, landing row by
// row from the top, front wheel first. Too few leave a bike short or bare (its empty places are rings), too many
// lie in a row in front with no bike (at most 10, and a pin saying the rest). A red ring marks a mistake: every
// empty place, every wheel in front. A yellow ring round a bike's places shows it as one group. Lit front wheels
// are blue and back wheels pink, the two colours of "7 + 7 = 14", with how many over each column. A tap on a bare
// bike gives it its wheels and the next number of the count on it, heard as a count word. Wheels are at least 44 px
// across on a phone 390 wide (two columns of bikes keep the rack short enough to frame closely).
import * as THREE from 'three';
import { stage } from './stage';
import { SceneWaits } from './sceneWaits';
import { OnceEach } from './slips';
import type { EpisodeScene } from './episodeScene';
import type { Pin } from '../math/beats/types';
import type { GroupWorld, Lit } from '../math/beats/twosLesson';
import { bSfx } from '../math/beats/sounds';
import { COUNT_WORDS, countWord } from '../content/voice';
import { Misses, change, keyOf, orderOf } from './groupPlaces';

export type GroupOptions = {
  /** the places in every group (the table's number) */
  size: number;
  /** how a group looks: a toy bike with its wheels */
  look: 'bike';
  /** the things' name for the pin past the most in front ("9999 wheels") */
  many: string;
  /** the short lines for a wrong tap, heard once a lesson (slips.ts): `full`, a group that has its things already;
   *  `place`, a thing in the wrong place of its group */
  slips?: { full?: string; place?: string };
  /** Show me's pace: `gap`, ms from one group's things to the next (650 if not given): past the longest count word,
   *  every number is heard to its end; `slipLen`, seconds: a wrong tap's line said just before Show me is asked is
   *  heard to its end before Show me's hand starts (0 if not given: it starts at once) */
  showMe?: { gap?: number; slipLen?: number };
};

/** the table top's height, in metres */
const TY = 0.48;
/** the board is 600 units across; this is its middle */
const MID_X = 300;
/** a wheel's radius, the gap between two places of a row, between two rows and between two columns of rows */
const WR = 19, PL = 58, RP = 54, COL = 140;
/** the first row, the most rows in one column, and things with no row: in lines of 5, 42 apart, in front of the
 *  near row */
const TOP = 70, PER = 5, FRONT_GAP = 42, FRONT_LINE = 5;
/** the most things with no row that stand in front */
const MOST = 10;
/** how steeply the camera looks down at the bikes on a wide screen: steeply enough that a bike's wheels stand clear
 *  of the bike behind it */
const WIDE_PITCH = 0.75;
/** Pebble's bench, off to the right, where wheels come from and go back to */
const BENCH = { x: MID_X + 300, y: TOP + 80 };
type Layout = { zoom: number; bounds: { x: number; y: number; w: number; h: number } };
const WIDE: Layout = { zoom: 1.9, bounds: { x: 110, y: 10, w: 380, h: 450 } };
const TALL: Layout = { zoom: 4.4, bounds: { x: 136, y: 20, w: 328, h: 420 } };
const smooth = (k: number) => k * k * (3 - 2 * k);
const clamp01 = (k: number) => Math.max(0, Math.min(1, k));

type Move = { from: THREE.Vector3; to: THREE.Vector3; t0: number; dur: number; arc: number; spin: boolean; done?: () => void };
type Row = { g: THREE.Group; bars: THREE.Mesh; shakeUntil: number; nums: number[] };
type Thing = { g: THREE.Group; tyre: THREE.Mesh; key: string; row: Row | null; place: number; over: number; rings: THREE.Mesh[] };
type Job = { kind: 'pairs'; done: () => void; given: number; misses: Misses } | { kind: 'row'; place: number; done: () => void; misses: Misses }
  | { kind: 'slip'; want: number; done: (r: 'yes' | 'no' | 'shown') => void };
type Mats = Record<'wood' | 'frame' | 'bars' | 'barsLit' | 'tyre' | 'a' | 'b' | 'c' | 'hub' | 'ghost' | 'faint' | 'mark' | 'bad' | 'tip', THREE.Material>;

export class GroupKit implements GroupWorld {
  readonly root = new THREE.Group();
  pins: Pin[] = [];
  onChange: (() => void) | null = null;
  onWord: ((id: string) => void) | null = null;
  onStuck: (() => void) | null = null;
  /** the count words (heard as each group is filled) and the short lines for a wrong tap */
  readonly words: readonly string[];
  private once = new OnceEach(id => this.onWord?.(id));
  /** when a wrong tap's line was last said (scene seconds) */
  private slipAt = -Infinity;
  private readonly size: number;
  private now = 0;
  private s = 0.0032;
  private L: Layout = innerWidth < innerHeight * 0.9 ? TALL : WIDE;
  private rows: Row[] = [];
  private things: Thing[] = [];
  private moves = new Map<THREE.Object3D, Move>();
  /** what the child's taps do now (null: nothing). The play-through driver reads this name */
  private job: Job | null = null;
  private auto = 0;
  private waits = new SceneWaits();
  /** every move waits for the one before it, so a line's pictures given all at once (no voice) still happen in turn */
  private busy: Promise<unknown> = Promise.resolve();
  private mat: Mats | null = null;
  private geo: Record<'tyre' | 'hub' | 'spoke' | 'ring' | 'bad' | 'group' | 'tip', THREE.BufferGeometry> | null = null;
  private lit = { groups: false, bike: null as number | null, cols: new Set<number>(), bars: false };
  private groupRings: THREE.Mesh[] = [];
  private faint: THREE.Mesh[] = [];
  private bad: THREE.Mesh[] = [];
  private ghosts: THREE.Object3D[] = [];
  private tip: THREE.Mesh | null = null;
  private tipRow: Row | null = null;
  private sum: Pin | null = null;
  private asking = false;

  constructor(private sc: EpisodeScene, private o: GroupOptions) {
    this.size = Math.max(1, Math.floor(o.size));
    this.words = [...COUNT_WORDS.map(l => l.id), ...[o.slips?.full, o.slips?.place].filter((x): x is string => !!x)];
    sc.root.add(this.root);
    if (this.L === WIDE) { sc.closeUp(); sc.widePitch = WIDE_PITCH; } else sc.tallShare = 0.5;
    sc.workZoom = this.L.zoom;
    sc.extraWork = () => this.rows.map(r => r.g);
  }

  async load() {
    const std = (color: number, roughness = 0.6) => new THREE.MeshStandardMaterial({ color, roughness });
    const see = (color: number, opacity: number) => new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false });
    this.mat = {
      wood: std(0xc89a62, 0.75), frame: std(0x2f8f9d, 0.45), bars: std(0x3a3a40, 0.5), barsLit: new THREE.MeshStandardMaterial({ color: 0xffd24a, emissive: 0xffb000, emissiveIntensity: 0.6 }),
      tyre: std(0x2b2b30, 0.8), a: std(0x3a7bd5, 0.5), b: std(0xe0559a, 0.5), c: std(0x8a5cd6, 0.5), hub: std(0xdedede, 0.35),
      ghost: see(0x2b2b30, 0.28), faint: see(0xffffff, 0.55), mark: see(0xffc93d, 0.95), bad: see(0xe0413a, 0.95), tip: std(0xffc93d, 0.4),
    };
  }
  bounds() { return this.L.bounds; }
  refit() {
    const a = this.sc.boardPoint(0, 0), b = this.sc.boardPoint(100, 0); this.s = (b.x - a.x) / 100;
    // (made once: things already on the table keep theirs)
    if (this.geo) return;
    const s = this.s;
    this.geo = {
      tyre: new THREE.TorusGeometry(WR * s * 0.8, WR * s * 0.22, 8, 30), hub: new THREE.CylinderGeometry(WR * s * 0.22, WR * s * 0.22, 5 * s, 16),
      spoke: new THREE.BoxGeometry(WR * s * 1.5, 1.6 * s, 1.6 * s), ring: new THREE.TorusGeometry(WR * s, 1.3 * s, 6, 30), bad: new THREE.TorusGeometry(WR * s * 1.28, 2.2 * s, 6, 32),
      group: new THREE.TorusGeometry(1, 0.07, 6, 48), tip: new THREE.ConeGeometry(7 * s, 16 * s, 16),
    };
  }

  // ---------- the small tools ----------
  private wait(ms: number) { return this.waits.wait(ms); }
  private later(ms: number, fn: () => void) { this.waits.later(ms, fn); }
  private changed() { this.onChange?.(); }
  private run<T>(f: () => Promise<T>): Promise<T> { const p = this.busy.then(f); this.busy = p.catch(() => undefined); return p; }
  private pin(p: Pin) { this.pins = [...this.pins.filter(x => x.id !== p.id), p]; this.changed(); }
  private unpin(test: (p: Pin) => boolean) { this.pins = this.pins.filter(p => !test(p)); this.changed(); }
  /** a point on the table, in board units */
  private P(x: number, y: number) { const p = this.sc.boardPoint(x, y); p.y = TY; return p; }
  /** where a point in the room is on the screen (the play-through driver reads this name) */
  private screenOf(p: THREE.Vector3) { const v = p.clone().project(stage.camera); return { x: ((v.x + 1) / 2) * innerWidth, y: ((1 - v.y) / 2) * innerHeight }; }
  private go(o: THREE.Object3D, to: THREE.Vector3, dur: number, o2: { delay?: number; arc?: number; spin?: boolean; done?: () => void } = {}) {
    this.moves.set(o, { from: o.position.clone(), to: to.clone(), t0: this.now + (o2.delay ?? 0), dur, arc: o2.arc ?? 0, spin: !!o2.spin, done: o2.done });
  }
  /** a move that the narrator talks over takes up to half as long again, never less than usual */
  private stretch(usual: number, over?: number) { return over ? Math.min(usual * 1.5, Math.max(usual, over - 0.2)) : usual; }

  // ---------- where things are ----------
  /** row r's spot on the table, when there are `n` rows */
  private rowSpot(r: number, n = this.rows.length) {
    const per = this.perCol(n), cols = Math.ceil(Math.max(1, n) / per), col = Math.floor(r / per), k = r % per;
    return this.P(MID_X + (col - (cols - 1) / 2) * COL, TOP + k * RP);
  }
  /** how many rows stand in one column, when there are `n` */
  private perCol(n = this.rows.length) { return n <= PER ? Math.max(1, n) : Math.ceil(n / 2); }
  /** the first line of things with no row: just in front of the near row */
  private frontY() { return TOP + this.perCol() * RP + 20; }
  /** what the camera frames: the bikes, with room over the top row for its numbers (and the sum when it is
   *  written), and the things in front when there are any; not the whole cloth, so the bikes come up big */
  private frame() {
    // (with no bikes yet, the room four bikes take, so the camera does not swing out to the bare cloth between two sets)
    const n = this.rows.length || 4;
    const per = this.perCol(n), cols = Math.ceil(n / per);
    const many = this.pins.some(p => p.id === 'many');
    const front = this.things.some(t => !t.row) || this.ghosts.some(g => g.parent === this.root) || many;
    let half = ((cols - 1) / 2) * COL + ((this.size - 1) * PL) / 2 + WR + 14;
    if (front) half = Math.max(half, ((FRONT_LINE - 1) / 2) * FRONT_GAP + WR + 10);
    const under = this.under();
    const top = TOP - (this.sum && !under ? 96 : 46);
    // (the bikes: room in front only for the lines of wheels there are, so two wheels left over don't send the
    // camera back for a second line that is empty)
    const lines = this.o.look === 'bike' && !many ? Math.max(1, this.frontLines()) : 2;
    let bottom = front ? this.frontY() + (lines - 1) * FRONT_GAP + WR + (many ? 40 : 12) : TOP + (per - 1) * RP + 30;
    if (under) { const room = this.underRoom(); if (room) bottom = Math.max(bottom, this.underY() + room); }
    this.sc.frameBox = { x: MID_X - half, y: top, w: 2 * half, h: bottom - top };
  }
  /** the lines of things with no row in front, as many as are in use */
  private frontLines() {
    let n = this.ghosts.filter(g => g.parent === this.root).length;
    for (const t of this.things) if (!t.row) n = Math.max(n, t.over + 1);
    return Math.ceil(n / FRONT_LINE);
  }
  /** on a phone, the bikes' sum and their front, back and all numbers stand under the bikes and the wheels in front:
   *  over the top row they stood on the friends' faces */
  private under() { return this.o.look === 'bike' && this.L === TALL; }
  /** the board's y just under the bikes, and under the things in front when there are any */
  private underY() {
    if (this.pins.some(p => p.id === 'many')) return this.frontY() + 2 * FRONT_GAP + 34;
    const lines = this.frontLines();
    if (lines) return this.frontY() + (lines - 1) * FRONT_GAP + WR + 8;
    return TOP + (this.perCol(this.rows.length || 4) - 1) * RP + 22;
  }
  /** the numbers under the bikes (two on one line, their total under them), then the sum's one or two lines */
  private knownRoom() { return this.pins.some(p => p.id.startsWith('k-')) ? 84 : 0; }
  private underRoom() { return this.knownRoom() + (this.pins.some(p => p.id === 'sum2') ? 150 : this.sum ? 80 : 0); }
  /** where a sum's line stands under the bikes: `line` 0 or 1 */
  private underSum(line: number) { return this.P(MID_X, this.underY() + this.knownRoom() + 40 + line * 70).add(new THREE.Vector3(0, WR * this.s, 0)); }
  private placeX(p: number) { return (p - (this.size - 1) / 2) * PL * this.s; }
  /** where a thing rests: on its row's place, or in front */
  private home(t: Thing) {
    if (t.row) return t.row.g.position.clone().add(new THREE.Vector3(this.placeX(t.place), WR * this.s, 0));
    const line = Math.floor(t.over / FRONT_LINE), k = t.over % FRONT_LINE;
    return this.P(MID_X + (k - (FRONT_LINE - 1) / 2) * FRONT_GAP, this.frontY() + line * FRONT_GAP).add(new THREE.Vector3(0, WR * this.s, 0));
  }
  private bench() { return this.P(BENCH.x, BENCH.y).add(new THREE.Vector3(0, WR * this.s, 0)); }
  private top(r: Row) { return r.g.position.clone().add(new THREE.Vector3(0, WR * this.s * 2.7, 0)); }
  private thingAt(row: Row, place: number) { return this.things.find(t => t.row === row && t.place === place) ?? null; }
  private full(row: Row) { for (let p = 0; p < this.size; p++) if (!this.thingAt(row, p)) return false; return true; }

  // ---------- making things ----------
  private makeRow(): Row {
    const m = this.mat!, s = this.s, g = new THREE.Group(), len = (this.size - 1) * PL * s;
    const box = (w: number, h: number, d: number, mat: THREE.Material, x: number, y: number) => {
      const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); b.position.set(x, y, 0); b.castShadow = true; g.add(b); return b;
    };
    // (the rack's slot, then the frame between the wheels, the post and handlebars at the front, the seat at the back)
    box(len + 2 * WR * s + 14 * s, 4 * s, 24 * s, m.wood, 0, 2 * s).receiveShadow = true;
    box(len + 4 * s, 4 * s, 4 * s, m.frame, 0, WR * s * 1.35);
    box(4 * s, WR * s * 1.1, 4 * s, m.frame, -len / 2, WR * s * 1.7);
    const bars = box(5 * s, 5 * s, 30 * s, m.bars, -len / 2 - 2 * s, WR * s * 2.25);
    box(3 * s, WR * s * 0.6, 3 * s, m.frame, len / 2 - 6 * s, WR * s * 1.65);
    box(16 * s, 4 * s, 9 * s, m.bars, len / 2 - 6 * s, WR * s * 1.98);
    this.root.add(g);
    return { g, bars, shakeUntil: 0, nums: [] };
  }
  private makeThing(ghost = false): Thing {
    const m = this.mat!, G = this.geo!, g = new THREE.Group();
    const tyre = new THREE.Mesh(G.tyre, ghost ? m.ghost : m.tyre); tyre.castShadow = !ghost;
    g.add(tyre);
    if (!ghost) {
      const hub = new THREE.Mesh(G.hub, m.hub); hub.rotation.x = Math.PI / 2;
      const s1 = new THREE.Mesh(G.spoke, m.hub), s2 = new THREE.Mesh(G.spoke, m.hub); s2.rotation.z = Math.PI / 2;
      g.add(hub, s1, s2);
    }
    this.root.add(g);
    return { g, tyre, key: '', row: null, place: 0, over: 0, rings: [] };
  }
  /** a thing for a key (`r3p0`, `f2`), resting there */
  private place(t: Thing, key: string) {
    const r = /^r(\d+)p(\d+)$/.exec(key), f = /^f(\d+)$/.exec(key);
    t.key = key;
    if (r) { t.row = this.rows[Number(r[1])] ?? null; t.place = Number(r[2]); } else if (f) { t.row = null; t.over = Number(f[1]); }
  }
  private ring(on: THREE.Object3D, geo: THREE.BufferGeometry, mat: THREE.Material, at = new THREE.Vector3()) {
    const r = new THREE.Mesh(geo, mat); r.position.copy(at); r.renderOrder = 5; on.add(r); return r;
  }
  private drop(list: THREE.Mesh[]) { for (const r of list) r.removeFromParent(); list.length = 0; }

  // ---------- lights and pins ----------
  private applyLight() {
    const m = this.mat; if (!m) return;
    for (const t of this.things) t.tyre.material = t.row && this.lit.cols.has(t.place) ? (t.place === 0 ? m.a : t.place === this.size - 1 ? m.b : m.c) : m.tyre;
    for (const r of this.rows) r.bars.material = this.lit.bars ? m.barsLit : m.bars;
    this.drop(this.groupRings);
    const len = (this.size - 1) * PL * this.s;
    this.rows.forEach((r, i) => {
      if (!this.lit.groups && this.lit.bike !== i) return;
      const ring = this.ring(r.g, this.geo!.group, m.mark, new THREE.Vector3(0, WR * this.s, 0.002));
      ring.scale.set(len / 2 + WR * this.s + 9 * this.s, WR * this.s + 9 * this.s, 1);
      this.groupRings.push(ring);
    });
  }
  light(what: Lit) {
    const L = this.lit;
    if (what === 'front' || what === 'back') { L.groups = false; L.bike = null; L.cols.add(what === 'front' ? 0 : this.size - 1); }
    else if (what === 'bars') L.bars = true;
    else {
      L.groups = what === 'groups'; L.bike = what && what.startsWith('bike:') ? Number(what.slice(5)) : null; L.cols.clear(); L.bars = false;
    }
    this.applyLight();
  }
  /** the count's numbers on a row: side by side when there are two, so neither covers the other */
  private numAt(r: Row, i: number) {
    const n = r.nums.length, dx = n > 1 ? (i - (n - 1) / 2) * 24 * this.s : 0;
    return this.top(r).add(new THREE.Vector3(dx, 0, 0));
  }
  private pinNums(r: Row, hot: (n: number) => boolean = () => false) {
    const k = this.rows.indexOf(r);
    this.unpin(p => p.id.startsWith(`c${k}-`));
    r.nums.forEach((n, i) => this.pin({ id: `c${k}-${i}`, text: String(n), kind: 'tick', big: true, ...(hot(n) ? { hot: true } : {}), at: () => this.numAt(r, i) }));
  }
  private addNum(r: Row, n: number, hot = false) {
    for (const x of this.rows) if (x !== r && x.nums.length) this.pinNums(x);
    r.nums.push(n); this.pinNums(r, v => hot && v === n);
  }
  glow(values: number[] | null) { for (const r of this.rows) if (r.nums.length) this.pinNums(r, v => !!values?.includes(v)); }
  countOff() { for (const r of this.rows) r.nums = []; this.unpin(p => /^c\d+-/.test(p.id)); this.pointTo(null); }
  known(where: 'front' | 'back' | 'all', n: number | null) {
    const id = `k-${where}`;
    if (n == null) { this.unpin(p => p.id === id); return; }
    const first = this.rows[0];
    // (on a phone: under the bikes, the front's number and the back's side by side, all of them under the two)
    const under = () => this.P(MID_X + (where === 'front' ? -30 : where === 'back' ? 30 : 0), this.underY() + (where === 'all' ? 62 : 20)).add(new THREE.Vector3(0, WR * this.s, 0));
    const at = this.under() ? under : () => {
      const base = first ? first.g.position.clone() : this.P(MID_X, TOP);
      const x = where === 'front' ? this.placeX(0) : where === 'back' ? this.placeX(this.size - 1) : 0;
      return base.add(new THREE.Vector3(x - (where === 'all' ? 0 : 0), WR * this.s * (where === 'all' ? 5.2 : 3.6), -RP * this.s * 0.55));
    };
    this.pin({ id, text: String(n), kind: 'tick', big: true, ...(where === 'front' ? { c: 'a' as const } : where === 'back' ? { c: 'b' as const } : {}), at });
  }
  private sumParts(text: string, colour: boolean) {
    let numbers = 0;
    return text.split(' ').map(t => {
      if (!/^\d+$/.test(t) || !colour) return { t };
      numbers++;
      return numbers === 1 ? { t, c: 'a' as const } : numbers === 2 ? { t, c: 'b' as const } : { t };
    });
  }
  writeSum(times: string, plus?: string, upTo = 5) {
    this.unpin(p => /^c\d+-/.test(p.id));
    this.asking = false;
    const at = this.P(MID_X, TOP - 70).add(new THREE.Vector3(0, 0.14, 0)), at2 = this.P(MID_X, TOP - 38).add(new THREE.Vector3(0, 0.1, 0));
    const parts = this.sumParts(times, false), under = this.under();
    this.sum = { id: 'sum', text: times, kind: 'sum', parts, at: under ? () => this.underSum(0) : () => at };
    this.pin(this.sum);
    if (plus) { const p2 = this.sumParts(plus, true).slice(0, upTo); this.pin({ id: 'sum2', text: p2.map(x => x.t).join(' '), kind: 'sum', parts: p2, at: under ? () => this.underSum(1) : () => at2 }); }
  }
  writeAsk(text: string) {
    const at = this.P(MID_X, TOP - 70).add(new THREE.Vector3(0, 0.14, 0));
    this.asking = true;
    this.sum = { id: 'sum', text, kind: 'sum', parts: this.sumParts(text, false), at: this.under() ? () => this.underSum(0) : () => at };
    this.pin(this.sum);
  }
  /** Pebble's pointer over a row while it counts (null: gone) */
  private pointTo(r: Row | null) {
    this.tipRow = r;
    if (!r) { this.tip?.removeFromParent(); this.tip = null; return; }
    if (!this.tip) { this.tip = new THREE.Mesh(this.geo!.tip, this.mat!.tip); this.tip.rotation.x = Math.PI; this.root.add(this.tip); }
  }

  // ---------- what the script can ask for ----------
  places(on: boolean) {
    this.drop(this.faint);
    if (!on) return;
    for (const r of this.rows) for (let p = 0; p < this.size; p++) if (!this.thingAt(r, p)) this.faint.push(this.ring(r.g, this.geo!.ring, this.mat!.faint, new THREE.Vector3(this.placeX(p), WR * this.s, 0)));
  }
  pretend(kind: 'few' | 'many' | null) {
    for (const g of this.ghosts) g.removeFromParent();
    this.ghosts = [];
    this.drop(this.faint);
    if (!kind) return;
    const n = this.rows.length;
    this.rows.forEach((r, i) => {
      for (let p = 0; p < this.size; p++) {
        const at = new THREE.Vector3(this.placeX(p), WR * this.s, 0);
        if (kind === 'few' && i === n - 1) { this.faint.push(this.ring(r.g, this.geo!.ring, this.mat!.mark, at)); continue; }
        const t = this.makeThing(true); r.g.add(t.g); t.g.position.copy(at); this.ghosts.push(t.g);
      }
    });
    if (kind === 'many') for (let i = 0; i < 2; i++) {
      const t = this.makeThing(true); t.over = i; t.g.position.copy(this.home(t)); this.ghosts.push(t.g);
      this.ring(t.g, this.geo!.bad, this.mat!.mark);
    }
  }
  bikesIn(n: number, over?: number, filled = false) {
    return this.run(async () => {
      this.leaveAll(0.6, false);
      const gap = Math.max(0.1, Math.min(0.3, ((over ?? 0) - 0.8) / Math.max(1, n - 1))), slide = 0.7;
      for (let i = 0; i < n; i++) this.rows.push(this.makeRow());
      this.rows.forEach((r, i) => {
        const to = this.rowSpot(i, n);
        r.g.position.copy(to).add(new THREE.Vector3(-3.2, 0, 0));
        this.go(r.g, to, slide, { delay: i * gap, done: () => bSfx.clack() });
        if (filled) for (let p = 0; p < this.size; p++) { const t = this.makeThing(); this.place(t, keyOf({ row: i, place: p })); t.g.position.copy(this.home(t)); this.things.push(t); }
      });
      this.applyLight(); this.changed();
      await this.wait(((n - 1) * gap + slide) * 1000 + 60);
    });
  }
  addBike(over?: number) {
    return this.run(async () => {
      const r = this.makeRow(), n = this.rows.length + 1, slide = this.stretch(0.8, over);
      this.rows.push(r);
      // (when the rows take a new shape the others move to theirs as it comes)
      this.rows.forEach((x, i) => { if (x !== r && !x.g.position.equals(this.rowSpot(i, n))) this.go(x.g, this.rowSpot(i, n), 0.5); });
      const to = this.rowSpot(n - 1, n);
      r.g.position.copy(to).add(new THREE.Vector3(-3.2, 0, 0));
      this.go(r.g, to, slide, { done: () => bSfx.clack() });
      this.applyLight(); this.changed();
      await this.wait(slide * 1000 + 60);
    });
  }
  /** things come out from the bench and land on these keys, together */
  private comeOut(keys: string[], slide: number) {
    keys.forEach((k, j) => {
      const t = this.makeThing(); this.place(t, k);
      t.g.position.copy(this.bench());
      this.go(t.g, this.home(t), slide, { delay: j * 0.04, arc: 0.03, spin: true, done: j === keys.length - 1 ? () => bSfx.clack() : undefined });
      this.things.push(t);
    });
    this.applyLight();
  }
  private sendBack(t: Thing, delay = 0) {
    this.things = this.things.filter(x => x !== t);
    for (const r of t.rings) { r.removeFromParent(); this.bad = this.bad.filter(b => b !== r); }
    t.rings = [];
    this.go(t.g, this.bench(), 0.6, { delay, spin: true, done: () => t.g.removeFromParent() });
  }
  /** row k gets its missing things, and its count's number (`count` false: no number, when the line says the total
   *  itself later) */
  pairOn(k: number, over?: number, count = true) {
    return this.run(async () => {
      const r = this.rows[k]; if (!r) return;
      const missing: string[] = [];
      for (let p = 0; p < this.size; p++) if (!this.thingAt(r, p)) missing.push(keyOf({ row: k, place: p }));
      const slide = Math.min(0.45, this.stretch(0.4, over));
      this.comeOut(missing, slide);
      if (count) this.addNum(r, this.size * (k + 1), true);
      bSfx.tick(Math.min(8, k + 1));
      await this.wait(slide * 1000 + 60);
    });
  }
  /** the things on the rows become `n`: only the difference moves */
  setWheels(n: number, over?: number) {
    return this.run(async () => {
      this.pointTo(null); this.ghostsOff();
      const { back, out } = change(this.things.map(t => t.key), n, this.rows.length, this.size, MOST);
      back.forEach((k, j) => { const t = this.things.find(x => x.key === k); if (t) this.sendBack(t, j * 0.03); });
      const slide = this.stretch(1.0, over);
      this.comeOut(out, slide);
      const extra = n - this.rows.length * this.size;
      if (extra > MOST) this.pin({ id: 'many', text: `${n} ${this.o.many}`, kind: 'word', at: () => this.P(MID_X, this.frontY() + 2 * FRONT_GAP + 10).add(new THREE.Vector3(0, 0.06, 0)) });
      else this.unpin(p => p.id === 'many');
      this.changed();
      await this.wait((out.length ? slide + out.length * 0.04 : back.length ? 0.6 : 0) * 1000 + 60);
    });
  }
  tryWheels(n: number, over?: number) { return this.setWheels(n, over); }
  private ghostsOff() { for (const g of this.ghosts) g.removeFromParent(); this.ghosts = []; }
  showLeft(on = true) {
    this.drop(this.bad);
    for (const t of this.things) t.rings = [];
    if (!on) return;
    for (const r of this.rows) for (let p = 0; p < this.size; p++) if (!this.thingAt(r, p)) this.bad.push(this.ring(r.g, this.geo!.bad, this.mat!.bad, new THREE.Vector3(this.placeX(p), WR * this.s, 0.002)));
    for (const t of this.things) if (!t.row) { const ring = this.ring(t.g, this.geo!.bad, this.mat!.bad); t.rings.push(ring); this.bad.push(ring); }
    for (const r of this.rows) if (!this.full(r)) r.shakeUntil = this.now + 0.4;
  }
  wheelsOff(keep?: 'count') {
    return this.run(async () => {
      this.showLeft(false); this.unpin(p => p.id === 'many' || p.id.startsWith('k-'));
      if (keep !== 'count') this.countOff();
      this.pointTo(null);
      const gone = [...this.things].sort((a, b) => orderOf(b.key, this.rows.length, this.size) - orderOf(a.key, this.rows.length, this.size));
      gone.forEach((t, j) => this.sendBack(t, j * 0.03));
      this.lit.cols.clear(); this.applyLight();
      await this.wait(gone.length ? 600 + gone.length * 30 : 0);
    });
  }
  fillRow(which: 'front' | 'back', over?: number) {
    return this.run(async () => {
      const p = which === 'front' ? 0 : this.size - 1, keys: string[] = [];
      this.rows.forEach((r, i) => { if (!this.thingAt(r, p)) keys.push(keyOf({ row: i, place: p })); });
      this.lit.groups = false; this.lit.bike = null; this.lit.cols.add(p);
      const slide = this.stretch(0.8, over);
      this.comeOut(keys, slide);
      await this.wait(keys.length ? (slide + keys.length * 0.04) * 1000 + 60 : 0);
    });
  }
  fillAll(over?: number) {
    return this.run(async () => {
      const keys: string[] = [];
      this.rows.forEach((r, i) => { for (let p = 0; p < this.size; p++) if (!this.thingAt(r, p)) keys.push(keyOf({ row: i, place: p })); });
      this.showLeft(false);
      const slide = this.stretch(0.8, over);
      this.comeOut(keys, slide);
      await this.wait(keys.length ? (slide + keys.length * 0.04) * 1000 + 60 : 0);
    });
  }
  palCount(k: number, n: number) {
    const r = this.rows[k]; if (!r) return;
    this.pointTo(r);
    this.addNum(r, n);
    bSfx.tick(Math.min(8, n / this.size));
  }
  /** every row lets go of the table at once and slides away with its things and pins; the sum stays unless `all` */
  private leaveAll(over: number, all: boolean) {
    const rows = this.rows, things = this.things;
    this.rows = []; this.things = []; this.job = null; this.auto++;
    this.drop(this.bad); this.drop(this.faint); this.drop(this.groupRings); this.ghostsOff(); this.pointTo(null);
    this.lit = { groups: false, bike: null, cols: new Set(), bars: false };
    this.unpin(p => all || (p.id !== 'sum' && p.id !== 'sum2'));
    if (all || this.asking) { this.sum = null; this.asking = false; if (!all) this.unpin(p => p.id === 'sum'); }
    const away = new THREE.Vector3(3.2, 0, 0);
    for (const r of rows) this.go(r.g, r.g.position.clone().add(away), over, { done: () => r.g.removeFromParent() });
    for (const t of things) this.go(t.g, (t.row ? this.home(t) : t.g.position.clone()).add(away), over, { spin: true, done: () => t.g.removeFromParent() });
    return rows.length + things.length > 0;
  }
  rollOff(over?: number) {
    return this.run(async () => { const any = this.leaveAll(this.stretch(0.8, over), false); this.changed(); await this.wait(any ? this.stretch(0.8, over) * 1000 + 60 : 0); });
  }
  dropBike(over?: number) {
    return this.run(async () => {
      const r = this.rows.at(-1); if (!r) return;
      const k = this.rows.length - 1, dur = this.stretch(0.8, over);
      this.unpin(p => p.id.startsWith(`c${k}-`));
      const mine = this.things.filter(t => t.row === r);
      this.things = this.things.filter(t => t.row !== r);
      this.rows = this.rows.slice(0, -1);
      const away = new THREE.Vector3(3.2, 0, 0);
      this.go(r.g, r.g.position.clone().add(away), dur, { done: () => r.g.removeFromParent() });
      for (const t of mine) this.go(t.g, this.home(t).add(away), dur, { spin: true, done: () => t.g.removeFromParent() });
      this.applyLight(); this.changed();
      await this.wait(dur * 1000 + 60);
    });
  }
  clear(over = 0.7) {
    return this.run(async () => { this.leaveAll(over, true); this.changed(); await this.wait(over * 1000 + 60); });
  }
  clearForCard() { this.leaveAll(0.4, true); this.changed(); }

  // ---------- the child's hands ----------
  /** give a row its missing things now, with the next number of the count on it and its count word */
  private give(r: Row, j: Extract<Job, { kind: 'pairs' }>) {
    const k = this.rows.indexOf(r), keys: string[] = [];
    for (let p = 0; p < this.size; p++) if (!this.thingAt(r, p)) keys.push(keyOf({ row: k, place: p }));
    this.comeOut(keys, 0.35);
    j.given++;
    const n = this.size * j.given;
    this.addNum(r, n, true);
    bSfx.tick(Math.min(8, j.given));
    this.onWord?.(countWord(n));
    if (this.rows.every(x => this.full(x))) { this.job = null; this.changed(); this.later(450, j.done); }
    this.changed();
  }
  tapPairs() {
    return new Promise<void>(res => {
      this.job = { kind: 'pairs', done: res, given: 0, misses: new Misses() };
      this.changed();
    });
  }
  tapRow(which: 'front') {
    void which;
    return new Promise<void>(res => { this.job = { kind: 'row', place: 0, done: res, misses: new Misses() }; this.changed(); });
  }
  tapSlip() {
    return new Promise<'yes' | 'no' | 'shown'>(res => {
      const want = this.rows.findIndex(r => r.nums.length > 1);
      this.job = { kind: 'slip', want, done: res };
      this.changed();
    });
  }
  /** the right tap of a row job: every thing in that place lights (how many is the lesson's to put, as it is said) */
  private lightCol(j: Extract<Job, { kind: 'row' }>) {
    this.job = null;
    this.lit.groups = false; this.lit.bike = null; this.lit.bars = false; this.lit.cols.add(j.place);
    this.applyLight();
    bSfx.tick(4);
    this.changed();
    this.later(400, j.done);
  }
  finish() {
    const j = this.job;
    if (!j) return;
    // (a wrong tap's line still being said is heard out first)
    const hold = (this.slipAt + (this.o.showMe?.slipLen ?? 0) - this.now) * 1000;
    if (hold > 0) {
      const run = ++this.auto;
      this.later(hold, () => { if (run === this.auto && this.job === j) { this.slipAt = -Infinity; this.finish(); } });
      return;
    }
    if (j.kind === 'row') { this.lightCol(j); return; }
    if (j.kind === 'slip') {
      this.job = null;
      const r = this.rows[j.want];
      if (r) { this.lit.bike = j.want; this.applyLight(); this.pinNums(r, () => true); }
      this.changed(); j.done('shown');
      return;
    }
    // (one row, then the next, until every row has its things; `auto` changes when the job ends or Show me is asked
    // again, which stops an older run)
    const run = ++this.auto;
    const step = () => {
      if (run !== this.auto || this.job !== j) return;
      const r = this.rows.find(x => !this.full(x));
      if (r) this.give(r, j);
      if (this.job === j) this.later(this.o.showMe?.gap ?? 650, step);
    };
    step();
  }
  private nearestRow(x: number, y: number) {
    let best: Row | null = null, bestD = Math.max(70, innerWidth * 0.06);
    for (const r of this.rows) { const p = this.screenOf(r.g.position.clone().add(new THREE.Vector3(0, WR * this.s, 0))), d = Math.hypot(p.x - x, p.y - y); if (d < bestD) { best = r; bestD = d; } }
    return best;
  }
  pointer(kind: 'down' | 'move' | 'up', x: number, y: number): boolean {
    const j = this.job;
    if (!j || kind !== 'down') return false;
    if (j.kind === 'row') {
      let best: Thing | null = null, bestD = Math.max(48, innerWidth * 0.04);
      for (const t of this.things) { if (!t.row) continue; const p = this.screenOf(t.g.position), d = Math.hypot(p.x - x, p.y - y); if (d < bestD) { best = t; bestD = d; } }
      if (!best) return false;
      if (best.place === j.place) { this.lightCol(j); return true; }
      best.row!.shakeUntil = this.now + 0.5; bSfx.tick(0);
      if (this.once.say(this.o.slips?.place)) this.slipAt = this.now;
      if (j.misses.miss()) this.onStuck?.();
      return true;
    }
    const r = this.nearestRow(x, y);
    if (!r) return false;
    if (j.kind === 'slip') { this.job = null; this.changed(); j.done(this.rows.indexOf(r) === j.want ? 'yes' : 'no'); return true; }
    if (this.full(r)) {
      r.shakeUntil = this.now + 0.5; bSfx.tick(0);
      if (this.once.say(this.o.slips?.full)) this.slipAt = this.now;
      if (j.misses.miss()) this.onStuck?.();
      return true;
    }
    this.give(r, j);
    return true;
  }
  /** where the hint hand shows (it bobs), and where a first touch should land. None in a find-it: where the count
   *  went wrong is the child's to find */
  private target() {
    const j = this.job;
    if (!j || j.kind === 'slip') return null;
    if (j.kind === 'row') { const t = this.things.find(x => x.row === this.rows[0] && x.place === j.place); return t ? t.g.position.clone() : null; }
    const r = this.rows.find(x => !this.full(x));
    return r ? r.g.position.clone().add(new THREE.Vector3(0, WR * this.s, 0)) : null;
  }
  handPoint() { const p = this.target(); return p ? p.add(new THREE.Vector3(0, -0.03 + Math.sin(this.now * 5) * 0.012, 0)) : null; }
  tryPoint() { return this.target(); }
  dragPath() { return null; }

  update(_dt: number, t: number) {
    this.now = t;
    this.waits.tick(t);
    const r0 = WR * this.s * 0.8;
    for (const [o, m] of this.moves) {
      if (t < m.t0) continue;
      const k = clamp01((t - m.t0) / m.dur), x0 = o.position.x;
      o.position.lerpVectors(m.from, m.to, smooth(k));
      o.position.y += Math.sin(Math.PI * k) * m.arc;
      if (m.spin) o.rotation.z -= (o.position.x - x0) / r0;
      if (k >= 1) { this.moves.delete(o); m.done?.(); }
    }
    // (a thing at rest stays on its place as its row moves)
    for (const th of this.things) if (!this.moves.has(th.g)) th.g.position.copy(this.home(th));
    this.frame();
    for (const r of this.rows) r.g.rotation.z = r.shakeUntil > t ? Math.sin(t * 40) * 0.08 * (r.shakeUntil - t) : 0;
    const pulse = 1 + Math.sin(t * 6) * 0.06;
    for (const m of this.bad) m.scale.setScalar(pulse);
    if (this.tip && this.tipRow) this.tip.position.copy(this.top(this.tipRow)).add(new THREE.Vector3(-30 * this.s, 0.02 + Math.sin(t * 6) * 0.008, 0));
  }
  dispose() {
    this.auto++; this.waits.clear();
    this.root.removeFromParent();
    for (const g of Object.values(this.geo ?? {})) g.dispose();
    for (const m of Object.values(this.mat ?? {})) m.dispose();
    this.sc.extraWork = () => [];
    this.sc.workZoom = 1; this.sc.tallShare = null; this.sc.widePitch = null; this.sc.frameBox = null;
  }
}
