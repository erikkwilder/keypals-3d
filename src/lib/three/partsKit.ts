// The world of Equal Parts (math/beats/halvesLesson.ts): a sandwich (a plain rectangle, 3 by 2, with no lines or
// squares on it) or a round pancake in the middle of the kitchen table, a plate for each friend in a row along
// the front, and a knife. A tap on the thing brings the knife straight across it at the nearest of five places
// (partsShape.ts), and the parts open a little so the cut shows. Any number of cuts each way can be made, so the
// same table gives halves, quarters, thirds, or parts that are not the same size.
//
// Whether parts are the same size is shown by putting one on top of the other, never by counting: the parts go
// one to each plate, then are laid in one pile on the plate of the biggest, smallest on top, each turned so its
// straight edges lie along the bottom one's. Parts the same size match and get a tick; a bigger one sticks out
// round the edge, and a red ring goes round what sticks out. The ring marks a mistake only: it never stands on a
// match, and the lesson takes it away before the next question.
//
// Lights are the pin colours: blue and pink for the two sides of a cut, each half, or every other quarter. Two
// more friends can walk in carrying their plates, stand at the ends of the table beside them, and eat with the others.
// Everything is placed in board units (the episode table's own) and turned into the room every frame.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { stage } from './stage';
import { SceneWaits } from './sceneWaits';
import { GlimmerModel } from './glimmerModel';
import { OnceEach } from './slips';
import type { EpisodeScene } from './episodeScene';
import type { Pin } from '../math/beats/types';
import type { HalvesWorld, Light, Owner } from '../math/beats/halvesLesson';
import { bSfx } from '../math/beats/sounds';
import { DEPTH, Misses, cells, cutsOf, onto, placeAt, shows, type Cell, type Dir, type Pt, type Shape } from './partsShape';

/** where things go, in board units: the thing's middle, its width, the first row of plates, the gap between two
 *  plates (across and front to back), a plate's size, the room the camera leaves round the thing at each side (for a
 *  tap that misses it), behind it (for the knife) and in front of it, how much bigger the table's things are, and the
 *  bounds the table is fitted to */
type Layout = { thingY: number; W: number; plateY: number; plateGap: number; plateR: number; room: number; back: number; front: number; zoom: number; bounds: { x: number; y: number; w: number; h: number } };
// (the plates stand in front of the thing two to a row, so the whole picture is only a little wider than the thing,
// and the camera frames what is in use (`frame`): the thing while it lies on the table, the plates once its parts are
// served. In a row of four the plates made it four times as wide as the thing, and the camera, framing all of it,
// drew the pancake 153 px across at 1440 px and 93 px at 390, the middle place a child taps 18 px wide.
// The bounds wrap the thing and the first row of plates closely, so the friends stand just behind the thing.
// The table's things are big against the friends, as Fair Shares' bar is (2 m long on a wide screen): the camera
// keeps the friends' heads in, so with the pancake half a metre across it stood back and drew it 206 px wide at
// 1440 px; at about 1.25 m it is the thing, not the heads, that sets how near the camera comes)
const WIDE: Layout = { thingY: 100, W: 120, plateY: 222, plateGap: 104, plateR: 46, room: 60, back: 26, front: 36, zoom: 4.2, bounds: { x: 180, y: 35, w: 240, h: 300 } };
// (a phone held upright: the camera keeps the friends' heads in at the top, so it was the height of the shot, not its
// width, that ran out: with the pancake 1.3 m across and room of 26 behind it and 36 in front, it was 198 px across at
// 390 px and the middle place 40 px. Now the pancake is about 1.9 m across (Fair Shares' bar is up to 2.1 m), so the
// heads are a smaller share of the height, and the room round it is smaller (still about 40 px off the food each side
// for a tap that misses): about 240 px across and the middle place about 48 px)
const TALL: Layout = { thingY: 100, W: 120, plateY: 218, plateGap: 98, plateR: 44, room: 18, back: 18, front: 24, zoom: 4.4, bounds: { x: 200, y: 35, w: 200, h: 325 } };
/** on a phone, how steeply the camera looks down while the child cuts side to side: the middle place is then a fifth
 *  of the thing front to back, and seen from higher up the thing is deeper on the screen (the pancake about 250 px
 *  front to back at 390 px, where the usual 0.9 gives about 220) */
const SIDE_PITCH = 1.2;
/** how far a friend who walks in stands from the plates' outer edge, board units */
const GUEST_GAP = 20;
const CX = 300;
/** the gap a cut opens between two parts, board units */
const GAP = 5;
/** how thick a pancake is, and a sandwich's three layers (bread, filling, bread), in metres */
const PANCAKE_T = 0.02, BREAD_T = 0.011, FILL_T = 0.007;
const PLATE_TOP = 0.008;
/** the two friends who come with their plates: neither the buddy nor the kitchen's own Glimmer */
const GUESTS = ['popcornpuff', 'mushmouse'] as const;
/** the pin colours: blue (`.t-a`) and pink (`.t-b`) */
const TINT = { a: 0x3f8dff, b: 0xff5fa8 };
const smooth = (k: number) => k * k * (3 - 2 * k);
const clamp01 = (k: number) => Math.max(0, Math.min(1, k));

/** where a part is: on the board, how high, and whether it is turned over on either axis (-1) */
type Pose = { x: number; y: number; up: number; mx: number; mz: number };
type Part = { cell: Cell; g: THREE.Group; meshes: THREE.Mesh[]; from: Pose; to: Pose; t0: number; dur: number; arc: number; plate: number; gone?: boolean };
type Thing = { shape: Shape; downs: number[]; sides: number[]; parts: Part[]; where: 'table' | 'plates' | 'pile'; pile: number[]; onHalf: boolean; dot: THREE.Mesh | null };
type Job = { dir: Dir; hint: number | null; want: number; done: (p: number | 'shown') => void };
type Spot = { x: number; y: number; up: number };
type Plate = { m: THREE.Mesh; from: Spot; to: Spot; t0: number; dur: number; arc: number; born: number; carrier: Guest | null };
type Guest = { gm: GlimmerModel; from: Spot; to: Spot; t0: number; dur: number; in: boolean };
type Fly = { o: THREE.Object3D; from: THREE.Vector3; sc0: THREE.Vector3; to: () => THREE.Vector3; t0: number; dur: number };

export class PartsKit implements HalvesWorld {
  readonly root = new THREE.Group();
  /** the friends who walk in: apart from the table's things, so the camera and the cast don't make room for them */
  private crowd = new THREE.Group();
  pins: Pin[] = [];
  onChange: (() => void) | null = null;
  onWord: ((id: string) => void) | null = null;
  onStuck: (() => void) | null = null;
  /** the short line for a tap off the thing, heard once a lesson (slips.ts) */
  readonly words: readonly string[];
  private once = new OnceEach(id => this.onWord?.(id));
  private now = 0;
  private s = 0.0032;
  private L: Layout = innerWidth < innerHeight * 0.9 ? TALL : WIDE;
  private thing: Thing | null = null;
  private plateList: Plate[] = [];
  private guests: Guest[] = [];
  private flies: Fly[] = [];
  /** what the child's taps do now (null: nothing). The play-through driver reads this name */
  private job: Job | null = null;
  /** the child's cuts that missed, in a row: from two on, "Show me" comes at once */
  private misses = new Misses();
  private waits = new SceneWaits();
  /** every move waits for the one before it, so a line's pictures given all at once (no voice) still happen in turn */
  private busy: Promise<unknown> = Promise.resolve();
  private mat: Record<'pancake' | 'bread' | 'fill' | 'plate' | 'ghost' | 'ring' | 'strip' | 'dot', THREE.Material> | null = null;
  private litMats = new Map<string, THREE.Material>();
  private lit: Light = null;
  private knifeG = new THREE.Group();
  private knifeDir: Dir | null = null;
  private stroke: { dir: Dir; at: number; t0: number; dur: number } | null = null;
  private shakeUntil = 0;
  private ghosts: THREE.Mesh[] = [];
  private ring: THREE.Mesh | null = null;
  private strip = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1));
  private stripAt: { dir: Dir; at: number; half: number } | null = null;
  private ray = new THREE.Raycaster();
  private meBox: THREE.Box3 | null = null;

  constructor(private sc: EpisodeScene, slip: { off?: string } = {}) {
    this.words = slip.off ? [slip.off] : [];
    this.slipOff = slip.off;
    sc.root.add(this.root, this.crowd);
    if (this.L === TALL) sc.tallShare = 0.5;
    sc.workZoom = this.L.zoom;
    sc.extraWork = () => [this.root];
  }
  private slipOff?: string;

  async load() {
    const std = (color: number, roughness = 0.6) => new THREE.MeshStandardMaterial({ color, roughness });
    this.mat = {
      pancake: std(0xd99a4e, 0.55), bread: std(0xf1d39a, 0.7), fill: std(0x7fbf4d, 0.6), plate: new THREE.MeshStandardMaterial({ color: 0xf6f1e7, roughness: 0.35, metalness: 0.02 }),
      ghost: new THREE.MeshStandardMaterial({ color: 0xe8c48a, transparent: true, opacity: 0.55, roughness: 0.5 }),
      ring: new THREE.MeshBasicMaterial({ color: 0xe0413a, transparent: true, opacity: 0.95, depthWrite: false }),
      strip: new THREE.MeshBasicMaterial({ color: 0xfff3b0 }), dot: new THREE.MeshBasicMaterial({ color: 0x5a3a22 }),
    };
    this.strip.material = this.mat.strip;
    this.strip.visible = false; this.strip.scale.setScalar(1e-4);
    this.root.add(this.strip);
    // (a table knife lying flat: its length runs the way it will cut, the blade's tip first)
    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.026, 0.003, 0.15), new THREE.MeshStandardMaterial({ color: 0xdfe4ea, metalness: 0.85, roughness: 0.2 }));
    const handle = new THREE.Mesh(new RoundedBoxGeometry(0.03, 0.016, 0.085, 2, 0.006), new THREE.MeshStandardMaterial({ color: 0x8a5a33, roughness: 0.7 }));
    blade.position.z = 0.03; handle.position.z = -0.085; handle.position.y = 0.005;
    this.knifeG.add(blade, handle);
    this.knifeG.visible = false;
    this.root.add(this.knifeG);
    // (the two friends are ready before they are needed; one that cannot be loaded is left out, and its plate
    // comes the way the others do)
    const got = await Promise.allSettled(GUESTS.map(id => GlimmerModel.create(id, 0.5)));
    for (const g of got) if (g.status === 'fulfilled') {
      const gm = g.value;
      gm.root.visible = false;
      gm.root.traverse(o => { if ((o as THREE.Mesh).isMesh) o.castShadow = true; });
      this.crowd.add(gm.root);
      this.guests.push({ gm, from: { x: 0, y: 0, up: 0 }, to: { x: 0, y: 0, up: 0 }, t0: -9, dur: 1, in: false });
    }
  }
  bounds() { return this.L.bounds; }
  refit() { const a = this.sc.boardPoint(0, 0), b = this.sc.boardPoint(100, 0); this.s = (b.x - a.x) / 100; }

  // ---------- the small tools every kit has ----------
  private wait(ms: number) { return this.waits.wait(ms); }
  private later(ms: number, fn: () => void) { this.waits.later(ms, fn); }
  private q<T>(fn: () => Promise<T> | T): Promise<T> { const r = this.busy.then(fn); this.busy = r.catch(() => {}); return r; }
  private changed() { this.onChange?.(); }
  private pin(p: Pin) { this.pins = [...this.pins.filter(x => x.id !== p.id), p]; this.changed(); }
  private unpin(test: (p: Pin) => boolean) { this.pins = this.pins.filter(p => !test(p)); this.changed(); }
  private world(x: number, y: number, up = 0) { return this.sc.boardPoint(x, y, up); }
  /** where a point in the room is on the screen (the play-through driver reads this name) */
  private screenOf(p: THREE.Vector3) { const v = p.clone().project(stage.camera); return { x: ((v.x + 1) / 2) * innerWidth, y: ((1 - v.y) / 2) * innerHeight }; }
  /** board units for one thing unit (half the thing's width) */
  private get k() { return this.L.W / 2; }
  /** how long a move takes: its usual time, or longer when the narrator talks over it (never quicker) */
  private span(base: number, over?: number) { return Math.max(base, over ?? 0); }
  private thick(shape: Shape) { return shape === 'circle' ? PANCAKE_T : 2 * BREAD_T + FILL_T; }
  /** plate i of n: two to a row in front of the thing (the buddy's and the Glimmer's at the back, left and right; a
   *  friend's in front of each), one alone in the middle */
  private plateAt(i: number, n = this.plateList.length): Spot {
    const g = this.L.plateGap, col = n <= 1 ? 0.5 : i % 2;
    return { x: CX + (col - 0.5) * g, y: this.L.plateY + Math.floor(i / 2) * g, up: 0.004 };
  }
  /** where a friend who comes stands: at the end of the table, beside its plate (one each side) */
  private seatBy(to: Spot, side: number): Spot { return { x: CX + side * (this.L.plateGap / 2 + this.L.plateR + GUEST_GAP), y: to.y, up: 0 }; }
  /** what the camera frames, in board units: the thing and the room round it while it lies on the table (so the
   *  places a child taps are big); once its parts are served, every plate and the friends who came with theirs */
  private frame() {
    const L = this.L, t = this.thing;
    if (t?.where === 'table' || !this.plateList.length) {
      const hd = (DEPTH[t?.shape ?? 'circle'] * L.W) / 2;
      // (behind the thing, the knife lying ready to cut side to side; in front, room for a tap that misses it)
      return { x: CX - L.W / 2 - L.room, y: L.thingY - hd - L.back, w: L.W + 2 * L.room, h: 2 * hd + L.back + L.front };
    }
    let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
    const take = (x: number, y: number, r: number, ry = r) => { x0 = Math.min(x0, x - r); x1 = Math.max(x1, x + r); y0 = Math.min(y0, y - ry); y1 = Math.max(y1, y + ry); };
    for (const pl of this.plateList) take(pl.to.x, pl.to.y, L.plateR + 4);
    for (const g of this.guests) if (g.in) take(g.to.x, g.to.y, 16, 22);
    return { x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
  }

  // ---------- making things ----------
  private makePart(shape: Shape, cell: Cell): Part {
    const g = new THREE.Group(), m = this.s * this.k, meshes: THREE.Mesh[] = [], mat = this.mat!;
    const sh = new THREE.Shape(cell.poly.map(([x, z]) => new THREE.Vector2((x - cell.c[0]) * m, -(z - cell.c[1]) * m)));
    const layers: [THREE.Material, number, number][] = shape === 'circle' ? [[mat.pancake, 0, PANCAKE_T]] : [[mat.bread, 0, BREAD_T], [mat.fill, BREAD_T, FILL_T], [mat.bread, BREAD_T + FILL_T, BREAD_T]];
    for (const [mt, y0, h] of layers) {
      const geo = new THREE.ExtrudeGeometry(sh, { depth: h, bevelEnabled: false });
      geo.rotateX(-Math.PI / 2); geo.translate(0, y0, 0);
      const mesh = new THREE.Mesh(geo, mt);
      mesh.castShadow = true; mesh.receiveShadow = true;
      (mesh.userData as { base: THREE.Material }).base = mt;
      g.add(mesh); meshes.push(mesh);
    }
    this.root.add(g);
    const z: Pose = { x: CX, y: this.L.thingY, up: 0, mx: 1, mz: 1 };
    return { cell, g, meshes, from: z, to: z, t0: -9, dur: 0.1, arc: 0, plate: -1 };
  }
  private dropPart(p: Part) { p.g.removeFromParent(); for (const m of p.meshes) m.geometry.dispose(); }
  /** a part's place on the table, the thing whole but for the cuts, which open `gap` */
  private home(t: Thing, p: Part, gap = GAP): Pose {
    const { xs, zs } = cutsOf(t.shape, t.downs, t.sides), c = p.cell;
    return { x: CX + c.c[0] * this.k + (c.col - xs.length / 2) * gap, y: this.L.thingY + c.c[1] * this.k + (c.row - zs.length / 2) * gap, up: 0.002, mx: 1, mz: 1 };
  }
  /** where a part lies with every cut closed */
  private closed(c: Cell): Pose { return { x: CX + c.c[0] * this.k, y: this.L.thingY + c.c[1] * this.k, up: 0.002, mx: 1, mz: 1 }; }
  private poseOf(p: Part): Pose {
    const k = smooth(clamp01((this.now - p.t0) / p.dur)), f = p.from, t = p.to, l = (a: number, b: number) => a + (b - a) * k;
    return { x: l(f.x, t.x), y: l(f.y, t.y), up: l(f.up, t.up) + Math.sin(Math.PI * k) * p.arc, mx: l(f.mx, t.mx), mz: l(f.mz, t.mz) };
  }
  private moveTo(p: Part, to: Pose, dur: number, delay = 0, arc = 0) { p.from = this.poseOf(p); p.to = to; p.t0 = this.now + delay; p.dur = dur; p.arc = arc; }
  /** the thing's parts, made again from its cuts, each at its place on the table */
  private remake(t: Thing, from?: (c: Cell) => Pose) {
    for (const p of t.parts) this.dropPart(p);
    t.parts = cells(t.shape, t.downs, t.sides).map(c => this.makePart(t.shape, c));
    for (const p of t.parts) { const h = this.home(t, p); p.from = from?.(p.cell) ?? h; p.to = h; p.t0 = this.now; p.dur = 0.25; }
    t.where = 'table'; t.pile = []; t.onHalf = false;
    this.paint();
  }

  // ---------- the film (each move resolves when it is over) ----------
  thingIn(shape: Shape, over?: number, cutInto?: 4) { return this.q(() => this.doThingIn(shape, over, cutInto)); }
  private async doThingIn(shape: Shape, over?: number, cutInto?: 4) {
    if (this.thing) await this.doThingOut();
    const t: Thing = { shape, downs: cutInto === 4 ? [3] : [], sides: cutInto === 4 ? [3] : [], parts: [], where: 'table', pile: [], onHalf: false, dot: null };
    this.thing = t;
    this.remake(t);
    const dur = Math.min(this.span(0.7, over), 1.05);
    t.parts.forEach((p, i) => { const h = this.home(t, p); p.from = { ...h, x: h.x + 520 }; p.to = h; p.t0 = this.now + i * 0.04; p.dur = dur; });
    bSfx.clack();
    await this.wait(this.span(0.9, over) * 1000);
  }
  thingOut() { return this.q(() => this.doThingOut()); }
  private async doThingOut() {
    const t = this.thing; if (!t) return;
    this.tidy(); this.unpin(p => p.id.startsWith('name-') || p.id === 'match');
    this.knifeDir = null; this.lit = null;
    for (const p of t.parts) { const c = this.poseOf(p); this.moveTo(p, { ...c, x: c.x + 520 }, 0.6); }
    this.thing = null;
    await this.wait(700);
    for (const p of t.parts) this.dropPart(p);
    t.dot?.removeFromParent();
  }
  plates(n: number, owners?: readonly Owner[]) { return this.q(() => this.doPlates(n, owners)); }
  private async doPlates(n: number, owners?: readonly Owner[]) {
    const had = this.plateList.length;
    // (the plates already there move along to make room)
    this.plateList.forEach((pl, i) => { pl.from = this.plateSpot(pl); pl.to = this.plateAt(i, Math.max(n, had)); pl.t0 = this.now; pl.dur = 0.6; pl.arc = 0; });
    let guest = 0, walk = 0;
    for (let i = had; i < n; i++) {
      const m = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.42, 1, 36), this.mat!.plate);
      m.receiveShadow = true;
      this.root.add(m);
      const to = this.plateAt(i, n), g = owners?.[i] === 'friend' ? this.guests[guest++] : undefined;
      const pl: Plate = { m, from: to, to, t0: this.now, dur: 0.1, arc: 0, born: this.now + (i - had) * 0.18, carrier: null };
      if (g) {
        // (a friend walks in from the side of the room carrying it, to the end of the table beside its plate's
        // place, and puts it down there; the two come from either side, so neither stands in front of anyone)
        const side = to.x < CX ? -1 : 1, seat = this.seatBy(to, side);
        g.from = { x: CX + side * 520, y: seat.y, up: 0 }; g.to = seat; g.t0 = this.now + walk * 0.3; g.dur = 2.2; g.in = true;
        g.gm.root.visible = true; g.gm.play('hop');
        pl.carrier = g; pl.born = this.now;
        this.later((walk * 0.3 + 2.2) * 1000, () => { pl.from = { ...this.carried(g), up: 0.2 }; pl.to = to; pl.t0 = this.now; pl.dur = 0.6; pl.arc = 0.05; pl.carrier = null; bSfx.clack(); });
        this.later((walk * 0.3 + 0.9) * 1000, () => g.gm.play('hop'));
        walk++;
      }
      this.plateList.push(pl);
    }
    if (n > had && !walk) bSfx.clack();
    await this.wait(walk ? (walk - 1) * 300 + 2200 + 700 : 400 + (n - had) * 180);
  }
  /** where a friend holds the plate it carries: in front of it, chest high */
  private carried(g: Guest): Spot { const a = this.guestSpot(g); return { x: a.x, y: a.y + 18, up: 0.2 }; }
  knife(dir: Dir | null) { void this.q(() => { this.knifeDir = dir; this.stroke = null; }); }
  cutAt(dir: Dir, place: number, over?: number) { return this.q(() => this.doCut(dir, place, Math.min(this.span(0.45, (over ?? 0) * 0.6), 0.8), over)); }
  /** the knife goes straight across the thing at `place`, and the parts open */
  private async doCut(dir: Dir, place: number, strokeS = 0.35, over?: number) {
    const t = this.thing; if (!t) return;
    this.tidy();
    const at = (place / 3 - 1) * (dir === 'down' ? 1 : DEPTH[t.shape]);
    this.stroke = { dir, at, t0: this.now, dur: strokeS };
    await this.wait(strokeS * 1000);
    if (dir === 'down') t.downs = [...t.downs, place]; else t.sides = [...t.sides, place];
    // (the new parts start where the thing lay closed, and part)
    this.remake(t, c => this.closed(c));
    bSfx.clack();
    this.stroke = null;
    await this.wait(this.span(0.3, over ? over - strokeS : 0) * 1000);
  }
  uncut(dir?: Dir) { return this.q(() => this.doUncut(dir)); }
  private async doUncut(dir?: Dir) {
    const t = this.thing; if (!t) return;
    this.tidy();
    for (const p of t.parts) this.moveTo(p, this.home(t, p, 0), 0.4);
    await this.wait(450);
    if (!dir || dir === 'down') t.downs = [];
    if (!dir || dir === 'side') t.sides = [];
    this.remake(t, c => this.closed(c));
    await this.wait(250);
  }
  serve(over?: number) { return this.q(() => this.doServe(over)); }
  private async doServe(over?: number) {
    const t = this.thing; if (!t || t.where !== 'table') return;
    this.tidy();
    const n = t.parts.length, total = this.span(0.6 + (n - 1) * 0.3, over), dur = Math.min(0.9, total * 0.6), gap = n > 1 ? (total - dur) / (n - 1) : 0;
    t.parts.forEach((p, i) => { p.plate = i; this.moveTo(p, this.onPlate(p), dur, i * gap, 0.05); });
    t.where = 'plates';
    await this.wait(total * 1000);
    bSfx.clack();
  }
  private onPlate(p: Part): Pose { const a = this.plateAt(p.plate); return { x: a.x, y: a.y, up: PLATE_TOP + 0.001, mx: 1, mz: 1 }; }
  /** the pile: the biggest at the bottom, then smaller and smaller on top of it */
  private pileOrder(t: Thing) { return t.parts.map((_, i) => i).sort((a, b) => t.parts[b].cell.size - t.parts[a].cell.size || a - b); }
  lay(over?: number) { return this.q(() => this.doLay(over)); }
  private async doLay(over?: number) {
    const t = this.thing; if (!t || t.where === 'pile') return;
    if (t.where === 'table') await this.doServe();
    this.tidy();
    const order = this.pileOrder(t), bottom = t.parts[order[0]], cuts = cutsOf(t.shape, t.downs, t.sides), th = this.thick(t.shape);
    const total = this.span(0.9 + (order.length - 2) * 0.35, over), dur = Math.min(1.1, total * 0.7), gap = order.length > 2 ? (total - dur) / (order.length - 2) : 0;
    order.slice(1).forEach((i, k) => this.moveTo(t.parts[i], this.inPile(t, t.parts[i], bottom, k + 1, cuts, th), dur, k * gap, 0.09));
    t.where = 'pile'; t.pile = order;
    await this.wait(total * 1000);
    bSfx.clack();
  }
  private inPile(t: Thing, p: Part, bottom: Part, level: number, cuts: { xs: number[]; zs: number[] }, th: number): Pose {
    const o = onto(p.cell, bottom.cell, cuts), b = this.onPlate(bottom);
    return { x: b.x + (o.at[0] - bottom.cell.c[0]) * this.k, y: b.y + (o.at[1] - bottom.cell.c[1]) * this.k, up: b.up + level * (th + 0.002), mx: o.m[0], mz: o.m[1] };
  }
  unlay(over?: number) { return this.q(() => this.doUnlay(over)); }
  private async doUnlay(over?: number) {
    const t = this.thing; if (!t || t.where !== 'pile') return;
    this.tidy(); this.unpin(p => p.id === 'match');
    const dur = Math.min(this.span(0.6, over), 0.9);
    for (const i of t.pile.slice(1)) this.moveTo(t.parts[i], this.onPlate(t.parts[i]), dur, 0, 0.09);
    t.where = 'plates'; t.pile = [];
    await this.wait(dur * 1000 + 50);
  }
  join(over?: number) { return this.q(() => this.doJoin(over)); }
  private async doJoin(over?: number) {
    const t = this.thing; if (!t || t.where === 'table') return;
    this.tidy(); this.unpin(p => p.id === 'match');
    const dur = Math.min(this.span(0.7, over), 1.05);
    for (const p of t.parts) { p.plate = -1; this.moveTo(p, this.home(t, p), dur, 0, 0.06); }
    t.where = 'table'; t.pile = [];
    await this.wait(dur * 1000 + 50);
  }
  quarterOnHalf(over?: number) { return this.q(() => this.doQuarterOnHalf(over)); }
  private async doQuarterOnHalf(over?: number) {
    const t = this.thing; if (!t || t.parts.length !== 4 || t.onHalf) return;
    if (t.where !== 'table') await this.doJoin();
    // (the far left quarter is turned over onto the far right one, its corner on the middle: the near right
    // quarter, the rest of that half, shows)
    const q = t.parts[0], under = t.parts[1], o = onto(q.cell, under.cell, cutsOf(t.shape, t.downs, t.sides)), h = this.home(t, under);
    const to: Pose = { x: h.x + (o.at[0] - under.cell.c[0]) * this.k, y: h.y + (o.at[1] - under.cell.c[1]) * this.k, up: h.up + this.thick(t.shape) + 0.002, mx: o.m[0], mz: o.m[1] };
    const dur = Math.min(this.span(1.0, over), 1.5);
    this.moveTo(q, to, dur, 0, 0.12);
    t.onHalf = true;
    await this.wait(dur * 1000 + 50);
    bSfx.clack();
  }
  quarterBack() { return this.q(async () => {
    const t = this.thing; if (!t || !t.onHalf) return;
    this.moveTo(t.parts[0], this.home(t, t.parts[0]), 0.7, 0, 0.12);
    t.onHalf = false;
    await this.wait(750);
  }); }

  // ---------- pictures that go with the words ----------
  /** the pictures that went with the words go when the next thing happens on the table */
  private tidy() { this.ringOff(); this.stripAt = null; for (const g of this.ghosts) g.visible = false; this.unpin(p => p.id === 'mark'); }
  private ringOff() { this.ring?.removeFromParent(); this.ring?.geometry.dispose(); this.ring = null; }
  showOver(on: boolean) { void this.q(() => this.doShowOver(on)); }
  private doShowOver(on: boolean) {
    this.ringOff();
    const t = this.thing; if (!on || !t) return;
    const cuts = cutsOf(t.shape, t.downs, t.sides);
    let pts: Pt[] = [], base: Pose, from: Cell, up: number;
    if (t.onHalf) {
      // (what shows of the half under the quarter: the rest of that half)
      const rest = t.parts[3];
      pts = rest.cell.poly; base = this.home(t, rest); from = rest.cell; up = base.up + this.thick(t.shape) + 0.004;
    } else if (t.where === 'pile') {
      const bottom = t.parts[t.pile[0]], top = t.parts[t.pile[t.pile.length - 1]];
      pts = shows(top.cell, bottom.cell, cuts); base = this.onPlate(bottom); from = bottom.cell; up = base.up + t.pile.length * (this.thick(t.shape) + 0.002) + 0.004;
    } else return;
    // (nothing sticks out: a match gets no ring)
    if (pts.length < 3) return;
    const xs = pts.map(p => p[0]), zs = pts.map(p => p[1]), k = this.k;
    const cx = (Math.min(...xs) + Math.max(...xs)) / 2, cz = (Math.min(...zs) + Math.max(...zs)) / 2;
    // (a ring thick enough to read on a phone: about 8 px at 390 px)
    const rx = ((Math.max(...xs) - Math.min(...xs)) / 2) * k + 8, rz = ((Math.max(...zs) - Math.min(...zs)) / 2) * k + 8, w = 5;
    const sh = new THREE.Shape(), hole = new THREE.Path(), m = this.s;
    sh.absellipse(0, 0, rx * m, rz * m, 0, Math.PI * 2, false, 0);
    hole.absellipse(0, 0, (rx - w) * m, (rz - w) * m, 0, Math.PI * 2, true, 0);
    sh.holes.push(hole);
    const geo = new THREE.ShapeGeometry(sh, 48); geo.rotateX(-Math.PI / 2);
    const ring = new THREE.Mesh(geo, this.mat!.ring);
    ring.renderOrder = 5;
    ring.position.copy(this.world(base.x + (cx - from.c[0]) * k, base.y + (cz - from.c[1]) * k, up));
    this.root.add(ring);
    this.ring = ring;
    bSfx.tick(0);
  }
  match(on: boolean) { void this.q(() => {
    this.unpin(p => p.id === 'match');
    if (!on) return;
    this.pin({ id: 'match', text: '✓', kind: 'tick', big: true, c: 'yes', at: () => this.topOf() });
    bSfx.tick(2);
  }); }
  /** over the pile, or over the middle of the thing */
  private topOf() {
    const t = this.thing;
    if (t?.where === 'pile') { const b = this.poseOf(t.parts[t.pile[0]]); return this.world(b.x, b.y, b.up + 0.11); }
    return this.world(CX, this.L.thingY, 0.13);
  }
  lightCut(dir: Dir | null) { void this.q(() => {
    const t = this.thing; this.stripAt = null;
    if (!dir || !t) return;
    const { xs, zs } = cutsOf(t.shape, t.downs, t.sides), at = (dir === 'down' ? xs : zs)[0];
    if (at == null) return;
    // (as long as the thing is across, at that line)
    const half = t.shape === 'circle' ? Math.sqrt(Math.max(0, 1 - at * at)) : dir === 'down' ? DEPTH.rect : 1;
    this.stripAt = { dir, at, half };
  }); }
  light(what: Light) { void this.q(() => { this.lit = what; this.paint(); if (what) bSfx.tick(1); }); }
  /** each part in its light, or in its own colours */
  private paint() {
    const t = this.thing; if (!t) return;
    const n = t.parts.length, w = this.lit, tint: ('a' | 'b' | null)[] = t.parts.map(() => null);
    if (Array.isArray(w)) w.forEach((p, i) => { if (p < n) tint[p] = i % 2 ? 'b' : 'a'; });
    else if (w === 'half' && n === 4) { tint[1] = 'a'; tint[3] = 'a'; }
    else if (w === 'halves' && n === 4) { tint[0] = 'a'; tint[2] = 'a'; tint[1] = 'b'; tint[3] = 'b'; }
    else if (w === 'quarters') t.parts.forEach((p, i) => { tint[i] = (p.cell.col + p.cell.row) % 2 ? 'b' : 'a'; });
    t.parts.forEach((p, i) => { for (const m of p.meshes) m.material = this.tinted((m.userData as { base: THREE.Material }).base, tint[i]); });
  }
  private tinted(base: THREE.Material, c: 'a' | 'b' | null) {
    if (!c) return base;
    const key = `${base.uuid}${c}`;
    let m = this.litMats.get(key);
    if (!m) { const g = (base as THREE.MeshStandardMaterial).clone(); g.emissive.set(TINT[c]); g.emissiveIntensity = 0.55; m = g; this.litMats.set(key, m); }
    return m;
  }
  label(text: string | null, where: 'each' | 'one' | 'half' = 'each') { void this.q(() => {
    this.unpin(p => p.id.startsWith('name-'));
    const t = this.thing; if (!text || !t) return;
    const on = where === 'one' ? [0] : where === 'half' ? [1, 3] : t.parts.map((_, i) => i);
    if (where === 'half') this.pin({ id: 'name-h', text, kind: 'word', at: () => this.partTop(1).lerp(this.partTop(3), 0.5) });
    else for (const i of on) this.pin({ id: `name-${i}`, text, kind: 'word', at: () => this.partTop(i) });
  }); }
  private partTop(i: number) {
    const p = this.thing?.parts[i]; if (!p) return this.world(CX, this.L.thingY, 0.05);
    const a = this.poseOf(p); return this.world(a.x, a.y, a.up + 0.05);
  }
  pretend(sizes: number[] | null, mark?: 'yes' | 'no') { return this.q(async () => {
    this.unpin(p => p.id === 'mark');
    for (const g of this.ghosts) g.visible = false;
    if (!sizes) { await this.wait(200); return; }
    const k = this.k, d = (this.thing ? DEPTH[this.thing.shape] : DEPTH.rect) * 2 * k, th = this.thick(this.thing?.shape ?? 'rect');
    sizes.forEach((sz, i) => {
      let g = this.ghosts[i];
      if (!g) { g = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), this.mat!.ghost); this.root.add(g); this.ghosts[i] = g; }
      const a = this.plateAt(i);
      g.position.copy(this.world(a.x, a.y, PLATE_TOP + th / 2 + 0.002));
      g.scale.set(Math.max(1e-4, sz * 2 * k * this.s), th, d * this.s);
      g.visible = true;
    });
    bSfx.clack();
    await this.wait(500);
    if (mark) { const a = this.plateAt(0), b = this.plateAt(1); this.pin({ id: 'mark', text: mark === 'yes' ? '✓' : '✗', kind: 'tick', big: true, c: mark, at: () => this.world((a.x + b.x) / 2, a.y, 0.12) }); }
    await this.wait(200);
  }); }
  markMiddle(dir: Dir | null) { void this.q(() => {
    const t = this.thing; if (!t) return;
    t.dot?.removeFromParent(); t.dot = null;
    if (!dir) return;
    // (a small dot just inside the far edge, at the very middle: where an up and down cut through the middle starts)
    const dot = new THREE.Mesh(new THREE.CircleGeometry(3.2 * this.s, 20), this.mat!.dot);
    dot.rotation.x = -Math.PI / 2;
    const k = this.k, d = DEPTH[t.shape];
    dot.position.copy(dir === 'down' ? this.world(CX, this.L.thingY - (d - 0.09) * k, this.thick(t.shape) + 0.003) : this.world(CX - (1 - 0.09) * k, this.L.thingY, this.thick(t.shape) + 0.003));
    this.root.add(dot);
    t.dot = dot;
    bSfx.tick(1);
  }); }

  // ---------- eating ----------
  /** the buddy's mouth: found once and kept in its Head bone's own space, so it turns and tips with the head */
  private mouthInHead: THREE.Vector3 | null | undefined;
  private born: number | null = null;
  private buddyMouth() {
    const me = this.sc.me, head = me.bones.Head;
    const box = (this.meBox ??= new THREE.Box3().setFromObject(me.root)), tall = box.max.y - box.min.y;
    if (!head) return me.root.getWorldPosition(new THREE.Vector3()).add(new THREE.Vector3(0, tall * 0.8, tall * 0.1));
    if (this.mouthInHead === undefined) this.mouthInHead = this.findMouth(head, tall);
    if (this.mouthInHead) return this.mouthInHead.clone().applyMatrix4(head.matrixWorld);
    const fwd = new THREE.Vector3(0, 0, 1).applyQuaternion(me.root.getWorldQuaternion(new THREE.Quaternion()));
    return head.getWorldPosition(new THREE.Vector3()).addScaledVector(fwd, tall * 0.13).add(new THREE.Vector3(0, tall * 0.05, 0));
  }
  /** (as Fair Shares' kit finds it: the first spot on the buddy the camera sees in front of its head, a touch
   *  nearer the camera, so a piece flying there doesn't vanish into a long snout) */
  private findMouth(head: THREE.Bone, tall: number) {
    const me = this.sc.me, fwd = new THREE.Vector3(0, 0, 1).applyQuaternion(me.root.getWorldQuaternion(new THREE.Quaternion()));
    const at = head.getWorldPosition(new THREE.Vector3()).addScaledVector(fwd, tall * 0.13).add(new THREE.Vector3(0, tall * 0.05, 0));
    const cam = stage.camera.getWorldPosition(new THREE.Vector3()), dir = at.clone().sub(cam).normalize(), far = cam.distanceTo(at);
    const ray = new THREE.Raycaster(cam, dir, 0, far + tall * 0.3);
    ray.camera = stage.camera;
    const hit = ray.intersectObject(me.root, true)[0];
    const p = hit && hit.distance < far ? hit.point.clone().addScaledVector(dir, -tall * 0.03) : at;
    return head.worldToLocal(p);
  }
  eat() { return this.q(async () => {
    const t = this.thing; if (!t) return;
    this.tidy(); this.unpin(() => true);
    if (t.where === 'pile') await this.doUnlay();
    // (each friend eats what is on its own plate: the buddy's, Sprout Bunny's, then the two who came with theirs)
    const mouths: (() => THREE.Vector3)[] = [() => this.buddyMouth(), () => this.sc.pal.mouthAt(), ...this.guests.map(g => () => g.gm.mouthAt())];
    const eaters = t.parts.filter(p => p.plate >= 0 && p.plate < mouths.length && !p.gone);
    eaters.forEach((p, i) => this.later(i * 380, () => {
      p.gone = true;
      this.flies.push({ o: p.g, from: p.g.position.clone(), sc0: p.g.scale.clone(), to: mouths[p.plate], t0: this.now, dur: 0.8 });
      if (p.plate === 1) this.sc.palDo('act'); else if (p.plate >= 2) this.guests[p.plate - 2]?.gm.play('eat');
      this.later(850, () => {
        bSfx.gulp();
        if (p.plate === 1) this.sc.palDo('happy'); else if (p.plate === 0) this.sc.nod(); else this.guests[p.plate - 2]?.gm.play('happy');
        this.sc.fx.emit({ at: mouths[p.plate](), count: 10, shape: ['spark'], color: [0xd9a35e, 0xffffff], speed: [0.3, 0.7], life: [0.25, 0.5], size: [0.012, 0.03], gravity: 1.2 });
      });
    }));
    await this.wait(eaters.length * 380 + 1400);
  }); }
  clearForCard() {
    this.unpin(() => true);
    if (this.thing) { for (const p of this.thing.parts) this.dropPart(p); this.thing.dot?.removeFromParent(); this.thing = null; }
    for (const pl of this.plateList) pl.m.visible = false;
    this.crowd.visible = false;
  }

  // ---------- the child's hand ----------
  /** The child's cut: a tap on the thing cuts straight across it, the way `dir` says, through the nearest of the
   *  5 places, and resolves with that place; a tap off the thing shakes the knife. "Show me" cuts at `hint`, or
   *  with no hint cuts nothing; either way it resolves with 'shown'. No hand points and nothing is lit: where to
   *  cut is the child's to choose. After two cuts in a row that missed, or when `offer` (the narrator has just said
   *  it can be tapped), "Show me" comes at once. */
  cut(dir: Dir, hint: number | null, offer = false) {
    return this.busy.then(() => new Promise<number | 'shown'>(res => {
      this.tidy();
      this.knifeDir = dir;
      this.job = { dir, hint, want: hint ?? 3, done: res };
      this.changed();
      if (this.misses.open() || offer) this.onStuck?.();
    }));
  }
  /** a tap at a point in the thing's own units (null: not on the table at all) */
  private tapThing(u: number | null, v: number) {
    const j = this.job, t = this.thing; if (!j || !t) return false;
    const on = u != null && (t.shape === 'circle' ? u * u + v * v <= 1.1 * 1.1 : Math.abs(u) <= 1.08 && Math.abs(v) <= DEPTH.rect + 0.08);
    if (!on) {
      this.shakeUntil = this.now + 0.5;
      bSfx.tick(0);
      this.once.say(this.slipOff);
      if (this.misses.offThing()) this.onStuck?.();
      return true;
    }
    const place = j.dir === 'down' ? placeAt(u!) : placeAt(v / DEPTH[t.shape], true);
    this.job = null;
    this.misses.cut(place, j.want);
    void this.doCut(j.dir, place, 0.3).then(() => j.done(place));
    this.changed();
    return true;
  }
  finish() {
    const j = this.job; if (!j) return;
    this.job = null; this.misses.shown();
    if (j.hint == null) { j.done('shown'); this.changed(); return; }
    void this.doCut(j.dir, j.hint, 0.45).then(() => j.done('shown'));
    this.changed();
  }
  pointer(kind: 'down' | 'move' | 'up', x: number, y: number): boolean {
    if (kind !== 'down' || !this.job || !this.thing) return false;
    this.ray.setFromCamera(new THREE.Vector2((x / innerWidth) * 2 - 1, -(y / innerHeight) * 2 + 1), stage.camera);
    const top = this.world(CX, this.L.thingY, this.thick(this.thing.shape));
    const hit = this.ray.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 1, 0), -top.y), new THREE.Vector3());
    if (!hit) return this.tapThing(null, 0);
    const o = this.sc.boardPoint(0, 0), ax = this.sc.boardPoint(100, 0), az = this.sc.boardPoint(0, 100);
    const bx = ((hit.x - o.x) / (ax.x - o.x)) * 100, by = ((hit.z - o.z) / (az.z - o.z)) * 100;
    return this.tapThing((bx - CX) / this.k, (by - this.L.thingY) / this.k);
  }
  /** no hint hand: where to cut is the child's to choose */
  handPoint() { return null; }
  dragPath() { return null; }
  /** the middle of the thing, where the play-through driver's right child taps */
  tryPoint() { return this.job && this.thing ? this.world(CX, this.L.thingY, this.thick(this.thing.shape)) : null; }

  // ---------- every frame ----------
  private plateSpot(pl: Plate): Spot {
    if (pl.carrier) return this.carried(pl.carrier);
    const k = smooth(clamp01((this.now - pl.t0) / pl.dur)), f = pl.from, t = pl.to;
    return { x: f.x + (t.x - f.x) * k, y: f.y + (t.y - f.y) * k, up: f.up + (t.up - f.up) * k + Math.sin(Math.PI * k) * pl.arc };
  }
  private guestSpot(g: Guest): Spot {
    const k = smooth(clamp01((this.now - g.t0) / g.dur)), f = g.from, t = g.to;
    return { x: f.x + (t.x - f.x) * k, y: f.y + (t.y - f.y) * k, up: 0 };
  }
  update(dt: number, t: number) {
    this.now = t; this.born ??= t;
    this.waits.tick(t);
    if (this.mouthInHead === undefined && t - this.born > 5 && this.sc.me.bones.Head) this.buddyMouth();
    const s = this.s, th = this.thing;
    this.sc.frameBox = this.frame();
    if (this.L === TALL) this.sc.tallPitch = this.job?.dir === 'side' || this.stroke?.dir === 'side' ? SIDE_PITCH : null;
    const parts = th ? th.parts : [];
    for (const p of parts) {
      if (p.gone) continue;
      const a = this.poseOf(p);
      p.g.visible = t >= p.t0 - 0.001 || p.from.x === p.to.x;
      p.g.position.copy(this.world(a.x, a.y, a.up));
      const sx = Math.abs(a.mx) < 0.03 ? 0.03 * Math.sign(a.mx || 1) : a.mx, sz = Math.abs(a.mz) < 0.03 ? 0.03 * Math.sign(a.mz || 1) : a.mz;
      p.g.scale.set(sx, 1, sz);
    }
    // the plates pop in, or come in a friend's hands, and move along to make room
    for (const pl of this.plateList) {
      const k = clamp01((t - pl.born) / 0.3), r = this.L.plateR * 2 * s, a = this.plateSpot(pl);
      pl.m.visible = k > 0;
      pl.m.position.copy(this.world(a.x, a.y, a.up));
      pl.m.scale.set(r * smooth(k), 0.008, r * smooth(k));
    }
    // the friends who came with their plates, walking in, then at the back of the table, facing it
    for (const g of this.guests) {
      if (!g.in) continue;
      const a = this.guestSpot(g);
      g.gm.root.position.copy(this.world(a.x, a.y, 0));
      g.gm.face = this.world(CX, a.y - 20, 0);
      g.gm.update(dt, t);
    }
    // the knife: lying at the thing's edge, pointing the way it will cut; across the thing while it cuts
    const kn = this.knifeG, d = th ? DEPTH[th.shape] : 1, k = this.k;
    if (th && this.stroke) {
      const st = this.stroke, e = smooth(clamp01((t - st.t0) / st.dur)), up = this.thick(th.shape) + 0.012;
      kn.visible = true;
      if (st.dir === 'down') { kn.rotation.set(0, 0, 0); kn.position.copy(this.world(CX + st.at * k, this.L.thingY + (-d - 0.25 + (2 * d + 0.5) * e) * k, up)); }
      else { kn.rotation.set(0, Math.PI / 2, 0); kn.position.copy(this.world(CX + (-1.25 + 2.5 * e) * k, this.L.thingY + st.at * k, up)); }
    } else if (th && this.knifeDir) {
      const sh = this.shakeUntil > t ? Math.sin(t * 40) * 3 * (this.shakeUntil - t) : 0;
      kn.visible = true;
      if (this.knifeDir === 'down') { kn.rotation.set(0, 0, 0); kn.position.copy(this.world(CX - 1.3 * k + sh, this.L.thingY, 0.004)); }
      else { kn.rotation.set(0, Math.PI / 2, 0); kn.position.copy(this.world(CX + sh, this.L.thingY - d * k - 22, 0.004)); }
    } else kn.visible = false;
    kn.scale.setScalar(s / 0.0032);
    // the lit cut line, on top of the thing: only while it lies together on the table, never on the bare cloth
    // once its parts are on the plates or in a pile
    const sa = th?.where === 'table' ? this.stripAt : null;
    this.strip.visible = !!sa;
    if (sa && th) {
      const up = this.thick(th.shape) + 0.002, len = 2 * sa.half * k * s;
      if (sa.dir === 'down') { this.strip.position.copy(this.world(CX + sa.at * k, this.L.thingY, up)); this.strip.scale.set(3 * s, 0.002, len); }
      else { this.strip.position.copy(this.world(CX, this.L.thingY + sa.at * k, up)); this.strip.scale.set(len, 0.002, 3 * s); }
    } else this.strip.scale.setScalar(1e-4);
    if (this.ring) this.ring.scale.setScalar(1 + Math.sin(t * 6) * 0.04);
    // parts flying to a mouth: bite-sized by the time they reach it, then gone
    this.flies = this.flies.filter(f => {
      const k2 = (t - f.t0) / f.dur, h = (t - f.t0 - f.dur) / 0.45;
      if (h >= 1) { f.o.visible = false; return false; }
      const e = smooth(clamp01(k2)), sz = k2 < 1 ? 1 - 0.6 * e : 0.4 * (1 - h);
      f.o.position.lerpVectors(f.from, f.to(), e);
      if (k2 < 1) f.o.position.y += Math.sin(Math.PI * k2) * 0.08;
      f.o.scale.copy(f.sc0).multiplyScalar(sz);
      return true;
    });
  }

  dispose() {
    this.waits.clear(); this.job = null;
    if (this.thing) for (const p of this.thing.parts) this.dropPart(p);
    for (const pl of this.plateList) { pl.m.removeFromParent(); pl.m.geometry.dispose(); }
    for (const g of this.guests) { g.gm.root.removeFromParent(); g.gm.dispose(); }
    for (const g of this.ghosts) { g.removeFromParent(); g.geometry.dispose(); }
    this.ringOff();
    this.strip.removeFromParent(); this.strip.geometry.dispose();
    this.knifeG.traverse(o => { const m = o as THREE.Mesh; if (m.isMesh) { m.geometry.dispose(); (m.material as THREE.Material).dispose(); } });
    for (const m of [...Object.values(this.mat ?? {}), ...this.litMats.values()]) m.dispose();
    this.root.removeFromParent(); this.crowd.removeFromParent();
    this.sc.extraWork = () => [];
    this.sc.workZoom = 1; this.sc.tallShare = null; this.sc.tallPitch = null; this.sc.frameBox = null;
  }
}
