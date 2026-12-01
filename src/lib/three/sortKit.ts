// Things sorted into rows by what they are, one row lined up against the next. The world of Sort and Count
// (math/beats/sortLesson.ts), and written to be used again: a kind and a colour are plain words (SHAPES and HUES
// say how each is drawn), and there can be any number of rows and of places in a row.
//
// On the table: one row for each kind, a strip of green felt with a white model of its kind on a dark mat at
// its head (the row's sign, for a child who cannot read). The rows lie one behind another with their places
// lined up, so the third thing of one row stands right across from the third thing of the next: its partner.
// New things tumble down mixed up in front of the rows, in two loose lines.
//
// What each mark means:
// - a yellow circle round a thing or a sign: the one being talked about, held or counted;
// - a white circle round a sign: the row the child chose;
// - a yellow bar from a thing to the one across from it: they are partners;
// - a red circle: a thing with no partner, which is what "more" looks like when rows are lined up;
// - a number on a thing: its place in its row's count. It is pinned on the thing, so it travels with it when
//   a row is pushed apart (the row gets longer and every number stays).
// The circles face the screen and the bars are drawn over the things: from the side a block in the near row
// hides the table behind it, and a mark lying on the table there could not be seen.
//
// A right drop lands in the row's next place with a clack. A wrong drop shakes where it was dropped, thuds, and
// goes back to where it lay. A shake always means "not that one": a wrong drop, a thing tapped twice in a count,
// a thing of the other row. The first time each happens, a short line says why (three/slips.ts), if the lesson
// gave the kit one. A thing with no partner is not a mistake: it gets its red circle and one small hop.
// A thing can be dragged, or tapped and then its row tapped. A place is 62 board
// units wide (56 on a phone) and a ball fills 0.84 of it, a block 0.74. A row is never wrapped on a phone: that
// would break the lining up.
//
// Sizes on a phone (390 wide), where a thing must be at least 44 px across. Played in the old Chrome 128 with the
// first layout (a full place for the sign, the whole table framed all the time), a place was 48 px, a ball 41
// to 45 and a block 38: too small. Framing only the rows gave a place of 54 px, and looking down more or less
// steeply changed nothing (the picture is as wide as the screen lets it be). So on a phone the sign has half a
// place, the edges are narrower, a thing is a tenth bigger, and the camera comes in on the rows whenever nothing
// lies loose in front of them (on a wide screen too: a place 93 px where it was 76). By the arithmetic that is a
// block of about 45 px while the loose things are there and 49 px when they are not: NOT YET SEEN, measure it.
//
// Read as bars (Build a Bar Graph, math/beats/barsLesson.ts), with options a lesson that sorts never sets: the
// things are cubes that fill nearly all of a place, so a row's cubes touch and make one bar (`fill`); a flat tile
// in the row's colour is its sign (`signs: 'tile'`: a cube at the head would be counted as one of the row's); a
// white line runs across all rows where the first place begins (`line`); the rows lie further apart (`gap`), and
// with `bars` a light is a white frame round a bar or a cube (a circle round each of a bar's cubes would cross its
// neighbours), the partner bar is white, and yellow is kept for a number being tried. Further marks there:
// - a yellow light on a cube's top: a number being tried (`tryMany`), all the lit cubes at once;
// - an amber light on a cube's top: a cube found to stick out past the other bar (no partner);
// - a red frame round a cube: a lit cube that has a partner, so it does not stick out (a mistake); a lit cube the
//   child's tap found gets a white frame instead (found, not a mistake);
// - a white outline on an empty place: where a new cube will go (it goes as the cube comes in);
// - a rope across the heads of the two bars, from one tile to the other: the tug of war (`tug`);
// - the numbers 1 to `cols` under the near row (`numbers`), shown only while nothing lies loose in front, where
//   the loose cubes lie; a ring on a number is the one talked about.
import * as THREE from 'three';
import { stage } from './stage';
import { SceneWaits } from './sceneWaits';
import type { EpisodeScene } from './episodeScene';
import type { Pin } from '../math/beats/types';
import type { SortWorld } from '../math/beats/sortLesson';
import type { BarsWorld } from '../math/beats/barsLesson';
import { bSfx } from '../math/beats/sounds';
import { COUNT_WORDS, countWord } from '../content/voice';
import { OnceEach, slipIds, type Slips } from './slips';

/** something to sort: what it is, and what colour it is */
export type Item = { kind: string; hue: string };
export type Shape = 'sphere' | 'box' | 'cone';
/** how each kind is drawn (a kind that is not here is a box) */
export const SHAPES: Record<string, Shape> = { ball: 'sphere', block: 'box' };
/** each colour's paint (a colour that is not here is grey) */
export const HUES: Record<string, number> = { red: 0xe5483c, blue: 0x2f7fe0, green: 0x3fae5a, pink: 0xd63c7c };
/** how tall each shape stands, in places */
const HIGH: Record<Shape, number> = { sphere: 0.84, box: 0.74, cone: 0.84 };

/** the table top's height, in metres */
const TY = 0.48;
/** the board is 600 units across; this is its middle */
const MID_X = 300;
/** the far row's middle, in board units (y runs toward the child) */
const ROW_Y = 70;
/** the felt between one row and the next, in board units */
const ROW_GAP = 6;
/** how high a thing is lifted while it is held, in metres */
const LIFT = 0.035;
// A place's width in board units, and how much bigger than usual things are on the table. The camera frames
// `bounds()`, which wraps the rows and the loose things closely.
// `sign`: the share of a place the row's sign has at its head; `big`: how much bigger than HIGH a thing is;
// `edge`: the bare felt past each end of a row, in board units.
type Layout = { c: number; zoom: number; sign: number; big: number; edge: number };
const WIDE: Layout = { c: 62, zoom: 1.6, sign: 1, big: 1, edge: 10 };
const TALL: Layout = { c: 56, zoom: 2.4, sign: 0.5, big: 1.1, edge: 4 };
/** How steeply a wide screen looks down at the rows. At the usual 0.32 a block in the near row hid half of
 *  the ball behind it; from 0.7 the far row stands clear. (A phone already looks down more steeply than this.) */
const WIDE_PITCH = 0.7;
const smooth = (k: number) => k * k * (3 - 2 * k);
const clamp01 = (k: number) => Math.max(0, Math.min(1, k));
const up = (m: number) => new THREE.Vector3(0, m, 0);

type Move = { from: THREE.Vector3; to: THREE.Vector3; t0: number; dur: number; arc: number; done?: () => void };
/** `row`: the row it is in (-1: loose in front); `num`: its number in its row's count (0: not counted);
 *  `home`: where it lay when it tumbled down; `h`: how tall it stands, in metres */
type Thing = { id: number; g: THREE.Group; kind: string; hue: string; h: number; row: number; num: number; home: THREE.Vector3; shakeUntil: number };
type Row = { kind: string; g: THREE.Group; sign: THREE.Group; things: Thing[] };
type Tap = 'found' | 'missed' | 'shown';
/** what the child's hands are doing: 'sort' every loose thing into its row, 'count' the things of one row,
 *  find the 'odd' one that is in the wrong row, count the things of one row that have no partner ('stick'), or
 *  'find' a lit thing that has a partner (`slip`: the line for the first wrong tap; `misses`: wrong taps so far) */
type Job = { kind: 'sort' | 'count' | 'odd' | 'stick' | 'find'; row: number; done: (how?: Tap) => void; slip?: string; misses?: number };
type Tone = 'try' | 'found';
/** a frame's kind: white round what is talked about, red round a lit cube with a partner, white on an empty place */
type Frame = 'talk' | 'bad' | 'gap';
const range = (from: number, to: number) => Array.from({ length: Math.max(0, to - from + 1) }, (_, i) => from + i);

export class SortKit implements SortWorld, BarsWorld {
  readonly root = new THREE.Group();
  /** the count words it says as each thing is counted (a young child hears the count: rule 31) */
  readonly words: string[];
  pins: Pin[] = [];
  onChange: (() => void) | null = null;
  /** a count word to be heard as a thing is counted (the page sets it) */
  onWord: ((id: string) => void) | null = null;
  private now = 0;
  /** metres to a board unit (set in refit) */
  private s = 0.0032;
  /** the layout, chosen once by the screen's shape */
  private L: Layout = innerWidth < innerHeight * 0.9 ? TALL : WIDE;
  /** the kind each row is for, the far row first */
  private kinds: string[];
  /** how many places a row has */
  private cols: number;
  private rows: Row[] = [];
  /** the things not in a row yet */
  private loose: Thing[] = [];
  /** a thing put in a row that is not its own */
  private odd: Thing | null = null;
  private lines: { m: THREE.Mesh; t0: number; len: number }[] = [];
  private marks: THREE.Mesh[] = [];
  private flag: THREE.Mesh | null = null;
  private moves = new Map<THREE.Object3D, Move>();
  /** what the child's taps and drags do now (null: nothing). The play-through driver reads this name */
  private job: Job | null = null;
  /** the thing under the child's finger, and where the finger went down */
  private drag: { t: Thing; x: number; y: number; moved: boolean } | null = null;
  /** a thing that was tapped and waits, lifted, for a tap on a row */
  private held: Thing | null = null;
  /** a thing that came late and lies in front of the rows until it is put in one (the camera keeps it in) */
  private inFront: Thing | null = null;
  private auto = 0;
  /** goes up each time the table is cleared, so a move that was waiting its turn knows its things have gone */
  private gen = 0;
  private ids = 0;
  /** (waits on the scene's clock, as the movements are: never setTimeout, rule 34) */
  private waits = new SceneWaits();
  private ray = new THREE.Raycaster();
  private geo: { sphere?: THREE.BufferGeometry; box?: THREE.BufferGeometry; cone?: THREE.BufferGeometry; ring?: THREE.BufferGeometry; flag?: THREE.BufferGeometry; runner?: THREE.BufferGeometry; mat?: THREE.BufferGeometry; line?: THREE.BufferGeometry; unit?: THREE.BufferGeometry; top?: THREE.BufferGeometry; rope?: THREE.BufferGeometry } = {};
  private mat: { felt?: THREE.Material; pad?: THREE.Material; white?: THREE.Material; mark?: THREE.MeshBasicMaterial; bad?: THREE.MeshBasicMaterial; flag?: THREE.MeshBasicMaterial; line?: THREE.MeshBasicMaterial; try?: THREE.MeshBasicMaterial; found?: THREE.MeshBasicMaterial; rope?: THREE.Material; knot?: THREE.Material } = {};
  private paint = new Map<string, THREE.Material>();
  /** the lines for a wrong move, each said once at most */
  private slips: Slips;
  private once = new OnceEach(id => this.onWord?.(id));
  /** the options for bars (see the top of the file): a cube's share of a place (null: a block's 0.74), tiles for
   *  signs, the start line, the felt between rows, and a row read as one bar */
  private fill: number | null;
  private tiles: boolean;
  private hasLine: boolean;
  private gap: number;
  private bars: boolean;
  /** the white line all rows start from, and until when it glows */
  private startLine: THREE.Mesh | null = null;
  private lineLit = 0;
  /** the numbers under the near row are wanted, and which of them are lit */
  private numOn = false;
  private numHot = new Set<number>();
  /** frames drawn over the table: white round what is talked about, red round a lit cube with a partner, and a
   *  white outline on an empty place where a new cube will go (`at`: its row and place) */
  private frames: { g: THREE.Group; key: Frame; at?: string }[] = [];
  /** the tug of war's rope (`tug`): its cord grows from the middle from `t0` to `len` metres */
  private rope: { g: THREE.Group; cord: THREE.Mesh; t0: number; len: number } | null = null;
  /** the light on a cube's top: yellow for a number being tried, amber for a cube found to stick out */
  private tones = new Map<Thing, { m: THREE.Mesh; tone: Tone; t0: number }>();
  /** the last number tried on a bar (tryMany), for markTry */
  private tried: { r: number; n: number } | null = null;
  /** the place of the cube the child's tap found (tapFind) */
  private picked = 0;

  /** `rows`: the kind each row is for, the far row first; `cols`: how many places a row has; `slips`: the
   *  lesson's lines for a wrong move (three/slips.ts); `fill`, `signs`, `line`, `gap`, `bars`: for bars (the top
   *  of the file), each left out by a lesson that sorts */
  constructor(private sc: EpisodeScene, o: { rows?: string[]; cols?: number; slips?: Slips; fill?: number; signs?: 'white' | 'tile'; line?: boolean; gap?: number; bars?: boolean } = {}) {
    this.kinds = o.rows ?? ['ball', 'block']; this.cols = o.cols ?? 5; this.slips = o.slips ?? {};
    this.fill = o.fill ?? null; this.tiles = o.signs === 'tile'; this.hasLine = !!o.line; this.gap = o.gap ?? ROW_GAP; this.bars = !!o.bars;
    this.words = [...COUNT_WORDS.slice(0, this.cols).map(l => l.id), ...slipIds(this.slips)];
    sc.root.add(this.root);
    // (close and from higher up on a wide screen, so the far row is seen over the near one; on a phone the
    // picture sits in the middle of the screen with the room above it)
    if (this.L === WIDE) { sc.closeUp(); sc.widePitch = WIDE_PITCH; } else sc.tallShare = 0.5;
    sc.workZoom = this.L.zoom;
    // (The rows and the things are not handed to the scene as work to keep clear of: `bounds()` already wraps them
    // all, and the friends stand behind the table's back edge. The scene steps a friend to the side of anything on
    // the table 8 to 30 cm tall that lies within half a metre in front of it. That is right for a bowl a friend
    // would stand in and not wanted for a row's sign: on a phone the buddy left the picture as it shrugged, arms
    // out, and stayed out to the end of the lesson.)
  }

  async load() {
    this.mat.felt = new THREE.MeshStandardMaterial({ color: 0x3d6b58, roughness: 1 });
    this.mat.pad = new THREE.MeshStandardMaterial({ color: 0x24382f, roughness: 1 });
    this.mat.white = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.5 });
    // (the marks are drawn over everything: see the top of the file)
    const over = { transparent: true, opacity: 0.95, depthWrite: false, depthTest: false };
    // (as bars, what is talked about and the partner bar are white: yellow is a number being tried)
    this.mat.mark = new THREE.MeshBasicMaterial({ color: this.bars ? 0xffffff : 0xffc93d, ...over });
    this.mat.bad = new THREE.MeshBasicMaterial({ color: 0xe0413a, ...over });
    this.mat.flag = new THREE.MeshBasicMaterial({ color: 0xffffff, ...over });
    this.mat.line = new THREE.MeshBasicMaterial({ color: this.bars ? 0xffffff : 0xffc93d, ...over });
    this.mat.try = new THREE.MeshBasicMaterial({ color: 0xffe14a, ...over });
    this.mat.found = new THREE.MeshBasicMaterial({ color: 0xf28c18, ...over });
  }
  private get C() { return this.L.c; }
  /** the rows' left edge, in board units: the sign's place, then `cols` places */
  private get x0() { return MID_X - ((this.cols + this.L.sign) * this.C) / 2; }
  private rowY(r: number) { return ROW_Y + r * (this.C + this.gap); }
  /** the middle of the first loose line, in front of the near row */
  private get pileY() { return this.rowY(this.kinds.length - 1) + this.C * 1.2; }
  bounds() {
    const C = this.C, e = this.L.edge;
    return { x: this.x0 - e, y: ROW_Y - C / 2 - 15, w: (this.cols + this.L.sign) * C + 2 * e, h: (this.kinds.length - 1) * (C + this.gap) + 3.3 * C + 30 };
  }
  /** the rows alone, without the room in front where loose things lie: what the camera frames when nothing is loose */
  private rowsBox() {
    const b = this.bounds();
    // (and the numbers under the near row, when they are there)
    return { x: b.x, y: b.y, w: b.w, h: (this.kinds.length - 1) * (this.C + this.gap) + this.C + 30 + (this.numOn ? this.C * 0.6 : 0) };
  }
  refit() {
    const a = this.sc.boardPoint(0, 0), b = this.sc.boardPoint(100, 0); this.s = (b.x - a.x) / 100;
    // (made once: things already on the table keep theirs)
    if (this.geo.ring) return;
    const c = this.C * this.s;
    this.geo.sphere = new THREE.SphereGeometry(c * 0.42, 28, 20);
    this.geo.box = new THREE.BoxGeometry(c * this.boxF, c * this.boxF, c * this.boxF);
    this.geo.cone = new THREE.ConeGeometry(c * 0.4, c * 0.84, 28);
    this.geo.ring = new THREE.TorusGeometry(c * 0.62, c * 0.05, 8, 44);
    this.geo.flag = new THREE.TorusGeometry(c * 0.8, c * 0.06, 8, 48);
    this.geo.runner = new THREE.BoxGeometry((this.cols + this.L.sign) * c, 0.004, c * 0.96);
    this.geo.mat = new THREE.BoxGeometry(c * 0.9, 0.003, c * 0.9);
    this.geo.line = new THREE.BoxGeometry(c * 0.1, c * 0.02, 1);
    this.geo.unit = new THREE.BoxGeometry(1, 1, 1);
    this.geo.top = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
  }
  /** a box's share of a place: a block's, or the option's (never so big on a phone that two neighbours meet) */
  private get boxF() { return this.fill ? Math.min(this.fill, 0.96 / this.L.big) : HIGH.box; }
  /** a cube's width on the table, in metres */
  private cubeW() { return this.boxF * this.C * this.s * this.L.big; }

  // ---------- the small tools every kit has ----------
  private wait(ms: number) { return this.waits.wait(ms); }
  private later(ms: number, fn: () => void) { this.waits.later(ms, fn); }
  private changed() { this.onChange?.(); }
  /** a word card on a point in the room (the same id again replaces it) */
  private pin(p: Pin) { this.pins = [...this.pins.filter(x => x.id !== p.id), p]; this.changed(); }
  private unpin(test: (p: Pin) => boolean) { this.pins = this.pins.filter(p => !test(p)); this.changed(); }
  /** a point on the table, in board units */
  private P(x: number, y: number) { const p = this.sc.boardPoint(x, y); p.y = TY; return p; }
  /** where a point in the room is on the screen (the play-through driver reads this name) */
  private screenOf(p: THREE.Vector3) { const v = p.clone().project(stage.camera); return { x: ((v.x + 1) / 2) * innerWidth, y: ((1 - v.y) / 2) * innerHeight }; }
  /** a thing moves to a place in `dur` seconds of the scene's time (one waiting its turn is not seen until then) */
  private go(o: THREE.Object3D, to: THREE.Vector3, dur: number, o2: { delay?: number; arc?: number; done?: () => void } = {}) {
    this.moves.set(o, { from: o.position.clone(), to: to.clone(), t0: this.now + (o2.delay ?? 0), dur, arc: o2.arc ?? 0, done: o2.done });
  }
  private all() { return [...this.loose, ...this.rows.flatMap(r => r.things)]; }
  /** the loose things that have a row to go to */
  private todo() { return this.loose.filter(t => this.kinds.includes(t.kind)); }
  private mid(t: Thing) { return t.g.getWorldPosition(new THREE.Vector3()).add(up(t.h / 2)); }
  private topOf(t: Thing) { return t.g.getWorldPosition(new THREE.Vector3()).add(up(t.h)); }
  /** how far a point in the room is from a spot on the screen, in px */
  private far(p: THREE.Vector3, x: number, y: number) { const q = this.screenOf(p); return Math.hypot(q.x - x, q.y - y); }
  /** a place's width on the screen, in px */
  private cellPx() { const a = this.screenOf(this.slotAt(0, 0)), b = this.screenOf(this.slotAt(0, 1)); return Math.hypot(a.x - b.x, a.y - b.y); }
  /** the thing nearest a touch, within a small child's reach */
  private nearest(list: Thing[], x: number, y: number) {
    let best: Thing | null = null, bestD = Math.max(64, innerWidth * 0.05);
    for (const t of list) { if (!t.g.visible) continue; const d = this.far(this.mid(t), x, y); if (d < bestD) { best = t; bestD = d; } }
    return best;
  }
  /** the row nearest a touch (its sign counts as one of its places), and how far off it is in px */
  private rowAt(x: number, y: number) {
    let r = -1, d = Infinity;
    const half = up(this.C * this.s * 0.37);
    this.rows.forEach((_, i) => { for (let c = -1; c < this.cols; c++) { const q = this.far(this.slotAt(i, c).add(half), x, y); if (q < d) { d = q; r = i; } } });
    return { r, d };
  }
  /** the point under a touch, on a level `high` metres above the table */
  private tableAt(x: number, y: number, high = 0) {
    this.ray.setFromCamera(new THREE.Vector2((x / innerWidth) * 2 - 1, 1 - (y / innerHeight) * 2), stage.camera);
    return this.ray.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 1, 0), -(TY + high)), new THREE.Vector3());
  }
  /** The place `col` of a row (by its number, the far row 0, or by its kind), on the table. A place can be
   *  between two others (a row pushed apart); -1 is the sign's place. The play-through driver reads this name. */
  slotAt(row: number | string, col: number) {
    const r = typeof row === 'number' ? row : this.kinds.indexOf(row);
    return this.P(col < 0 ? this.x0 + (this.L.sign * this.C) / 2 : this.x0 + this.C * (this.L.sign + col + 0.5), this.rowY(r));
  }
  /** where the `i`th of `n` loose things lies: two loose lines in front of the rows, never quite straight */
  private pilePlace(i: number, n: number): [number, number] {
    const C = this.C, per = Math.ceil(n / 2), line = i < per ? 0 : 1, k = line ? i - per : i, inLine = line ? n - per : per;
    const sp = Math.min(1.3 * C, ((this.cols + 0.4) * C) / Math.max(1, inLine));
    const off = [[0.05, -0.04], [-0.06, 0.05], [0.04, 0.06], [-0.03, -0.05], [0.06, 0.02], [-0.05, -0.02], [0.02, 0.05], [-0.04, 0.03]][i % 8];
    return [MID_X + (k - (inLine - 1) / 2) * sp + off[0] * C, this.pileY + line * 0.98 * C + off[1] * C];
  }

  // ---------- making things ----------
  private shapeOf(kind: string): Shape { return SHAPES[kind] ?? 'box'; }
  /** how big a row's sign and the circle on it are, against one that has a whole place */
  private get signSize() { return Math.min(1, this.L.sign * 1.25); }
  private paintOf(hue: string) {
    let m = this.paint.get(hue);
    if (!m) { m = new THREE.MeshStandardMaterial({ color: HUES[hue] ?? 0x9aa3ad, roughness: 0.45 }); this.paint.set(hue, m); }
    return m;
  }
  private model(kind: string, m: THREE.Material, size = 1) {
    const shape = this.shapeOf(kind), h = (shape === 'box' ? this.boxF : HIGH[shape]) * this.C * this.s * size;
    const mesh = new THREE.Mesh(this.geo[shape], m);
    mesh.scale.setScalar(size); mesh.position.y = h / 2 + 0.004; mesh.castShadow = true; mesh.receiveShadow = true;
    return { mesh, h };
  }
  private make(kind: string, hue: string): Thing {
    const g = new THREE.Group(), { mesh, h } = this.model(kind, this.paintOf(hue), this.L.big);
    g.add(mesh); g.userData.h = h;
    this.root.add(g);
    return { id: ++this.ids, g, kind, hue, h, row: -1, num: 0, home: new THREE.Vector3(), shakeUntil: 0 };
  }
  /** a row: its strip of felt, and at its head a white model of its kind on a dark mat */
  private makeRow(kind: string, r: number): Row {
    const g = new THREE.Group(), sign = new THREE.Group(), c = this.C * this.s;
    const felt = new THREE.Mesh(this.geo.runner, this.mat.felt); felt.position.y = 0.002; felt.receiveShadow = true;
    // (a sign with less than a whole place is smaller, and its mat narrower)
    if (this.tiles) {
      // (a flat tile in the row's colour: a cube at the head would be counted as one of the row's)
      const tile = new THREE.Mesh(this.geo.mat, this.paintOf(kind)); tile.position.y = 0.0045; tile.scale.set(this.L.sign, 2, 1);
      sign.add(tile); sign.userData.h = 0.01;
    } else {
      const pad = new THREE.Mesh(this.geo.mat, this.mat.pad); pad.position.y = 0.0045; pad.scale.x = this.L.sign;
      const { mesh, h } = this.model(kind, this.mat.white!, 0.85 * this.signSize);
      sign.add(pad, mesh); sign.userData.h = h;
    }
    sign.position.x = (-this.cols * c) / 2;
    g.add(felt, sign);
    g.position.copy(this.P(MID_X, this.rowY(r)));
    this.root.add(g);
    return { kind, g, sign, things: [] };
  }
  /** a circle round each of these, facing the screen: yellow for the one talked about, red for one with no partner */
  private markOn(objs: THREE.Object3D[], bad = false) {
    this.unmark();
    for (const o of objs) {
      const m = new THREE.Mesh(this.geo.ring, bad ? this.mat.bad : this.mat.mark);
      m.position.y = (o.userData.h ?? 0) / 2; m.renderOrder = 6; o.add(m); this.marks.push(m);
    }
  }
  private unmark() { for (const m of this.marks) m.removeFromParent(); this.marks = []; }
  /** the white circle on the sign of the row the child chose (null: it goes) */
  private setFlag(on: THREE.Object3D | null) {
    this.flag?.removeFromParent(); this.flag = null;
    if (!on) return;
    this.flag = new THREE.Mesh(this.geo.flag, this.mat.flag);
    this.flag.position.y = (on.userData.h ?? 0) / 2; this.flag.renderOrder = 6; this.flag.scale.setScalar(this.signSize); on.add(this.flag);
  }
  private unline() { for (const l of this.lines) l.m.removeFromParent(); this.lines = []; }
  /** a yellow bar from one thing's place to its partner's, growing out from its middle, `delay` seconds from now */
  private join(a: Thing, b: Thing, delay: number) {
    const p = this.slotAt(a.row, a.row < 0 ? 0 : this.rows[a.row].things.indexOf(a)), q = this.slotAt(b.row, this.rows[b.row].things.indexOf(b));
    const m = new THREE.Mesh(this.geo.line, this.mat.line);
    m.position.copy(p).lerp(q, 0.5).add(up(Math.min(a.h, b.h) / 2)); m.lookAt(q.clone().add(up(Math.min(a.h, b.h) / 2)));
    m.scale.z = 0.001; m.visible = false; m.renderOrder = 5;
    this.root.add(m);
    this.lines.push({ m, t0: this.now + delay, len: p.distanceTo(q) });
    const gen = this.gen;
    this.later(delay * 1000, () => { if (gen === this.gen) bSfx.tink(); });
  }
  /** a number on a thing: its place in its row's count */
  private number(t: Thing, n: number) {
    t.num = n;
    this.pin({ id: `n${t.id}`, text: String(n), kind: 'tick', big: true, at: () => this.mid(t) });
  }
  /** the ring that says which number is being talked about goes to this thing's number (null: to none) */
  private heat(t: Thing | null) {
    this.pins = this.pins.map(p => (p.kind === 'tick' && !p.id.startsWith('num') ? { ...p, hot: !!t && p.id === `n${t.id}` } : p));
    this.changed();
  }
  /** a thing goes into a row's next place (it is in the row at once; the slide takes `dur` seconds) */
  private place(t: Thing, r: number, dur: number, o: { delay?: number; arc?: number } = {}) {
    const row = this.rows[r];
    this.loose = this.loose.filter(q => q !== t);
    t.row = r; row.things.push(t); t.g.rotation.y = 0;
    this.go(t.g, this.slotAt(r, row.things.length - 1), dur, { ...o, done: () => bSfx.clack() });
  }
  private putBack(t: Thing, delay = 0) { this.go(t.g, t.home, 0.35, { delay }); }
  /** everything that was sorted or waiting to be lets go of the table at once and slides away; the rows stay.
   *  (A new pile that comes while the old one is still leaving is whole: the player acts out every picture of a
   *  line together when a clip can't play.) */
  private letGo(over: number) {
    const gone = this.all();
    this.loose = []; for (const r of this.rows) r.things = [];
    this.odd = null; this.drag = null; this.held = null; this.inFront = null; this.gen++; this.auto++;
    this.unline(); this.unmark(); this.setFlag(null); this.unpin(() => true);
    // (the lights on cubes leave with their cubes)
    this.unframe(); this.tones.clear(); this.tried = null; this.picked = 0; this.lineLit = 0;
    this.rope?.g.removeFromParent(); this.rope = null;
    for (const t of gone) {
      // (one that had not dropped yet never shows)
      if (!t.g.visible) { this.moves.delete(t.g); t.g.removeFromParent(); continue; }
      this.go(t.g, t.g.position.clone().add(new THREE.Vector3(1.8, 0, 0)), over, { done: () => t.g.removeFromParent() });
    }
  }

  // ---------- what the script can ask for (SortWorld) ----------
  async rowsIn(over?: number) {
    if (this.rows.length) return;
    const n = this.kinds.length, gap = Math.max(0.2, Math.min(0.6, ((over ?? 0) - 0.55) / Math.max(1, n - 1)));
    this.kinds.forEach((kind, r) => {
      const row = this.makeRow(kind, r), to = row.g.position.clone();
      row.g.position.add(new THREE.Vector3(-1.8, 0, 0)); row.g.visible = false;
      this.go(row.g, to, 0.55, { delay: r * gap, done: () => bSfx.thunk() });
      this.rows.push(row);
    });
    if (this.hasLine && !this.startLine) {
      // (across every row where the first place begins, coming in with the last row)
      const c = this.C * this.s, a = this.P(this.x0 + this.L.sign * this.C, this.rowY(0)), b = this.P(this.x0 + this.L.sign * this.C, this.rowY(n - 1));
      const m = new THREE.Mesh(this.geo.unit, this.mat.white); m.userData.w = c * 0.07;
      m.scale.set(m.userData.w, 0.006, Math.abs(b.z - a.z) + c * 0.96);
      const to = a.clone().lerp(b, 0.5).add(up(0.004));
      m.position.copy(to).add(new THREE.Vector3(-1.8, 0, 0)); m.visible = false;
      this.go(m, to, 0.55, { delay: (n - 1) * gap });
      this.root.add(m); this.startLine = m;
    }
    this.changed();
    await this.wait((n - 1) * gap * 1000 + 620);
  }
  async jumble(things: Item[], over?: number) {
    this.letGo(0.5);
    const n = things.length, gap = Math.max(0.12, Math.min(0.5, ((over ?? 0) - 0.5) / Math.max(1, n - 1)));
    things.forEach((p, i) => {
      const t = this.make(p.kind, p.hue), [x, y] = this.pilePlace(i, n);
      t.home = this.P(x, y);
      // (a block lies a little askew while it is loose, and squares up in its row)
      t.g.position.copy(t.home).add(up(0.5)); t.g.rotation.y = ((i % 3) - 1) * 0.3; t.g.visible = false;
      this.go(t.g, t.home, 0.45, { delay: i * gap, done: () => bSfx.clack() });
      this.loose.push(t);
    });
    this.changed();
    await this.wait(Math.max(0, n - 1) * gap * 1000 + 500);
  }
  light(kind: string | null, place?: number) {
    if (this.bars) { this.talk(); if (kind) this.lightBar(kind, place); return; }
    if (kind) this.markOn(this.all().filter(t => t.kind === kind).map(t => t.g)); else this.unmark();
  }
  lightRow(kind: string) {
    if (this.bars) this.talk();
    const rows = kind === 'both' ? this.rows : this.rows.filter((_, r) => this.kinds[r] === kind);
    if (rows.length) this.markOn(rows.map(r => r.sign));
  }
  async toRow(kind: string, over?: number) {
    const r = this.kinds.indexOf(kind), list = this.loose.filter(t => t.kind === kind);
    if (r < 0 || !this.rows[r] || !list.length) return;
    // (as bars, the cubes may go in as slowly as the words about them: the last one lands as they end)
    const gap = Math.max(0.3, Math.min(this.bars ? 3 : 0.9, ((over ?? 0) - 0.55) / Math.max(1, list.length - 1)));
    list.forEach((t, i) => this.place(t, r, 0.5, { delay: i * gap, arc: 0.04 }));
    await this.wait((list.length - 1) * gap * 1000 + 560);
  }
  sortAll() {
    return new Promise<void>(res => {
      this.unmark();
      if (!this.todo().length) { res(); return; }
      this.job = { kind: 'sort', row: -1, done: () => { this.job = null; this.drag = null; this.held = null; this.unmark(); this.changed(); this.later(450, res); } };
      this.changed();
    });
  }
  tapCount(kind: string) {
    return new Promise<void>(res => {
      this.unmark();
      const r = this.kinds.indexOf(kind);
      if (r < 0 || !this.rows[r]?.things.some(t => !t.num)) { res(); return; }
      this.job = { kind: 'count', row: r, done: () => { this.job = null; this.changed(); this.later(350, res); } };
      this.changed();
    });
  }
  private countOne(t: Thing) {
    const n = this.rows[t.row].things.filter(q => q.num).length + 1;
    this.number(t, n); this.heat(t);
    // (counting the cubes that stick out, each one counted turns amber: found)
    if (this.job?.kind === 'stick') this.toneOn(t, 'found'); else this.markOn([t.g]);
    bSfx.tick(Math.min(8, n));
    this.onWord?.(countWord(n));
  }
  finish() {
    const j = this.job;
    if (!j) return;
    if (j.kind === 'odd' || j.kind === 'find') { j.done('shown'); return; }
    // (one thing, then the next, until the job is done; `auto` changes when the table is cleared or "Show me" is
    // asked again, which stops an older run)
    const run = ++this.auto;
    if (this.drag) { this.putBack(this.drag.t); this.drag = null; }
    this.held = null; this.unmark();
    const step = () => {
      if (run !== this.auto || this.job !== j) return;
      if (j.kind === 'sort') {
        const t = this.todo()[0];
        if (t) this.place(t, this.kinds.indexOf(t.kind), 0.45, { arc: 0.05 });
        if (!this.todo().length) j.done(); else this.later(620, step);
      } else {
        const list = j.kind === 'stick' ? this.sticks(j.row) : this.rows[j.row].things;
        const t = list.find(q => !q.num);
        if (t) this.countOne(t);
        if (!list.some(q => !q.num)) j.done(); else this.later(620, step);
      }
    };
    step();
  }
  async match(over?: number) {
    this.unline();
    const pairs: [Thing, Thing][] = [];
    for (let r = 0; r + 1 < this.rows.length; r++) {
      const a = this.rows[r].things, b = this.rows[r + 1].things;
      for (let i = 0; i < Math.min(a.length, b.length); i++) pairs.push([b[i], a[i]]);
    }
    // (pair by pair, the last one `over` seconds from now)
    const n = pairs.length, gap = n > 1 ? Math.max(0.4, ((over ?? 0) - 0.3) / (n - 1)) : 0;
    pairs.forEach(([a, b], i) => this.join(a, b, i * gap));
    await this.wait(Math.max(0, n - 1) * gap * 1000 + 300);
  }
  async tryMore(kind: string, over?: number, wait = 0) {
    this.unmark(); this.heat(null);
    const row = this.rows[this.kinds.indexOf(kind)], gen = this.gen;
    if (row) this.setFlag(row.sign);
    if (wait > 0) await this.wait(wait * 1000);
    if (gen !== this.gen) return;
    await this.match(over);
  }
  async showLeft() {
    // (lined up one to one, a thing has a partner when every row reaches its place)
    const least = Math.min(...this.rows.map(r => r.things.length));
    const bare = this.rows.flatMap(r => r.things.slice(least));
    this.markOn(bare.map(t => t.g), true);
    // (one small hop where it stands, never a shake: a shake is what a wrong move gets)
    for (const t of bare) if (!this.moves.has(t.g)) this.go(t.g, t.g.position, 0.45, { arc: t.h * 0.3 });
    await this.wait(500);
  }
  count(kind: string) {
    const row = this.rows[this.kinds.indexOf(kind)];
    if (!row) return;
    let n = row.things.filter(t => t.num).length;
    for (const t of row.things) if (!t.num) { this.number(t, ++n); bSfx.tick(Math.min(8, n)); }
    this.heat(row.things.find(t => t.num === n) ?? null);
  }
  async spread(kind: string, over?: number) {
    const r = this.kinds.indexOf(kind), row = this.rows[r];
    if (!row) return;
    // (the bars and circles go, and with them the white circle on the row the child chose: that try is over)
    this.unline(); this.unmark(); this.setFlag(null);
    // (the far end goes first, so no thing passes another; the first one stays where it is)
    const n = row.things.length;
    const movers = row.things.map((t, i) => ({ t, to: n > 1 ? (i * (this.cols - 1)) / (n - 1) : i, i })).filter(m => m.to !== m.i).reverse();
    const k = movers.length, dur = Math.max(0.7, Math.min(1.05, (over ?? 0) / Math.max(1, k)));
    const gap = k > 1 ? Math.max(0.25, ((over ?? 0) - dur) / (k - 1)) : 0;
    movers.forEach((m, j) => this.go(m.t.g, this.slotAt(r, m.to), dur, { delay: j * gap, done: () => bSfx.clack() }));
    await this.wait(Math.max(0, k - 1) * gap * 1000 + dur * 1000 + 60);
  }
  async lineUp(over?: number) {
    const dur = Math.max(0.6, Math.min(0.9, over ?? 0));
    this.rows.forEach((row, r) => row.things.forEach((t, i) => this.go(t.g, this.slotAt(r, i), dur)));
    await this.wait(dur * 1000 + 60);
  }
  async late(thing: Item, rowKind: string, over?: number) {
    const r = this.kinds.indexOf(rowKind), row = this.rows[r];
    if (!row) return;
    // (the red circle from before would now stand across from the new thing: it goes)
    this.unmark();
    const t = this.make(thing.kind, thing.hue), slide = 0.8, total = Math.max(2.2, over ?? 0), gen = this.gen;
    t.home = this.P(MID_X, this.pileY + this.C * 0.3);
    t.g.position.copy(t.home).add(up(0.5));
    this.go(t.g, t.home, 0.45, { done: () => bSfx.clack() });
    // (it is in the row at once, so what follows finds it there even when every picture comes together)
    t.row = r; row.things.push(t);
    if (row.kind !== t.kind) this.odd = t;
    this.inFront = t;
    this.changed();
    await this.wait((total - slide) * 1000);
    if (gen !== this.gen) return;
    this.inFront = null;
    this.go(t.g, this.slotAt(r, row.things.indexOf(t)), slide, { arc: 0.04, done: () => bSfx.clack() });
    await this.wait(slide * 1000 + 60);
  }
  tapOdd() {
    return new Promise<Tap>(res => {
      this.unmark();
      this.job = { kind: 'odd', row: -1, done: how => { this.job = null; this.changed(); this.later(350, () => res(how ?? 'shown')); } };
      this.changed();
    });
  }
  async fix(over?: number) {
    const t = this.odd;
    if (!t) return;
    const from = this.rows[t.row], r = this.kinds.indexOf(t.kind), to = this.rows[r], slide = 1.4, gen = this.gen;
    this.odd = null;
    this.markOn([t.g]);
    if (!to) return;
    // (it is in its own row at once, so a count in the next line finds it there)
    from.things = from.things.filter(q => q !== t); t.row = r; to.things.push(t);
    await this.wait(Math.max(0, (over ?? 0) - slide) * 1000);
    if (gen !== this.gen) return;
    this.go(t.g, this.slotAt(r, to.things.indexOf(t)), slide, { arc: 0.07, done: () => bSfx.clack() });
    await this.wait(slide * 1000 + 60);
  }
  writeMore(big: number, small: number) {
    // (in front of the near row, where the loose things were and nothing is now, far enough forward to stand
    // clear of that row's things and of a ring round one of them. Behind the far row it stood on the friends. No
    // colours on its parts: colour is what the rows are not for)
    const at = this.P(MID_X, this.rowY(this.kinds.length - 1) + this.C * 1.7).add(up(0.04));
    this.pin({ id: 'sum', text: `${big} is more than ${small}`, kind: 'sum', parts: [{ t: String(big) }, { t: 'is more than' }, { t: String(small) }], at: () => at });
  }
  async clear(over = 0.7) {
    this.letGo(over);
    const gone: THREE.Object3D[] = this.rows.map(r => r.g);
    if (this.startLine) { gone.push(this.startLine); this.startLine = null; }
    this.rows = []; this.job = null;
    for (const o of gone) this.go(o, o.position.clone().add(new THREE.Vector3(1.8, 0, 0)), over, { done: () => o.removeFromParent() });
    await this.wait(over * 1000 + 60);
  }

  // ---------- bars: what Build a Bar Graph asks for (BarsWorld) ----------
  /** (bars) what was talked about stops being lit: circles, white frames, the line's glow */
  private talk() { this.unmark(); this.unframe('talk'); this.lineLit = 0; }
  /** (bars) a white frame round a whole bar (both: round each), or round its cube at `place`; a loose cube of
   *  that kind gets a white circle */
  private lightBar(kind: string, place?: number) {
    if (kind !== 'both') this.markOn(this.loose.filter(t => t.kind === kind).map(t => t.g));
    this.rows.forEach((row, r) => {
      if ((kind !== 'both' && this.kinds[r] !== kind) || !row.things.length) return;
      if (place) this.frameOn(r, place, place, 'talk'); else this.frameOn(r, 1, row.things.length, 'talk');
    });
  }
  /** a flat frame round the cubes at places `from` to `to` of row `r`, over their tops and drawn over everything
   *  (seen where a near cube stands in front): white for what is talked about, red for a lit cube with a partner,
   *  just inside the cube so two red ones side by side stay two; on an empty place ('gap'), a thin white outline
   *  of a cube lying on the felt */
  private frameOn(r: number, from: number, to: number, key: Frame) {
    const row = this.rows[r];
    if (!row) return;
    const a = this.slotAt(r, from - 1), b = this.slotAt(r, to - 1), c = this.C * this.s;
    const half = this.cubeW() / 2 + (key === 'talk' ? c * 0.06 : key === 'bad' ? -c * 0.03 : 0), th = c * (key === 'bad' ? 0.09 : key === 'talk' ? 0.06 : 0.045);
    const h = Math.max(0, ...row.things.slice(from - 1, to).map(t => t.h)) + 0.008, w = Math.abs(b.x - a.x) + 2 * half;
    const g = new THREE.Group();
    g.position.copy(a).lerp(b, 0.5).add(up(h));
    for (const [x, z, sx, sz] of [[0, -half, w + th, th], [0, half, w + th, th], [-w / 2, 0, th, 2 * half], [w / 2, 0, th, 2 * half]]) {
      const m = new THREE.Mesh(this.geo.unit, key === 'bad' ? this.mat.bad : this.mat.flag);
      m.position.set(x, 0, z); m.scale.set(sx, 0.002, sz); m.renderOrder = 7; g.add(m);
    }
    this.root.add(g); this.frames.push({ g, key, at: key === 'gap' ? `${r}:${from}` : undefined });
  }
  /** frames go: all, or those of one kind, or (`at`) the outline on one place */
  private unframe(key?: Frame, at?: string) {
    this.frames = this.frames.filter(f => { if ((key && f.key !== key) || (at && f.at !== at)) return true; f.g.removeFromParent(); return false; });
  }
  /** a light on a cube's top (it grows in over 0.3 s) */
  private toneOn(t: Thing, tone: Tone) {
    const had = this.tones.get(t);
    if (had?.tone === tone) return;
    had?.m.removeFromParent();
    const m = new THREE.Mesh(this.geo.top, tone === 'try' ? this.mat.try : this.mat.found);
    m.position.y = t.h + 0.007; m.renderOrder = 6; m.scale.set(0.001, 1, 0.001);
    t.g.add(m); this.tones.set(t, { m, tone, t0: this.now });
  }
  private toneOff(t: Thing) { const had = this.tones.get(t); if (had) { had.m.removeFromParent(); this.tones.delete(t); } }
  /** a cube has a partner when another row reaches its place */
  private partnered(t: Thing) { const i = this.rows[t.row]?.things.indexOf(t) ?? -1; return i >= 0 && this.rows.some((row, r) => r !== t.row && row.things.length > i); }
  /** the cubes of a row with no partner: those past the end of the other rows */
  private sticks(r: number) { return this.rows[r]?.things.filter(t => !this.partnered(t)) ?? []; }
  /** the numbers 1 to `cols` under the near row, one under each place, while they are wanted, there are rows and
   *  nothing lies loose in front (where the loose cubes lie) */
  private syncNumbers() {
    const want = this.numOn && this.rows.length > 0 && !this.loose.length && !this.inFront, has = this.pins.some(p => p.id === 'num1');
    if (want === has) return;
    if (!want) { this.unpin(p => p.id.startsWith('num')); return; }
    const near = this.kinds.length - 1;
    for (let k = 1; k <= this.cols; k++) {
      const at = () => this.P(this.x0 + this.C * (this.L.sign + k - 0.5), this.rowY(near) + this.C * 0.78);
      this.pin({ id: `num${k}`, text: String(k), kind: 'tick', c: 'ink', hot: this.numHot.has(k), at });
    }
  }
  /** the white start line glows for a moment */
  lightLine() { if (this.bars) this.talk(); this.lineLit = this.now + 2.5; }
  /** the numbers under the bars come (they wait while anything lies loose in front) or go */
  numbers(on: boolean) { this.numOn = on; if (!on) this.numHot.clear(); this.syncNumbers(); }
  /** a ring on the number `k` under the bars (null: on none); `keep`: the ones lit stay lit */
  lightNum(k: number | null, keep = false) {
    if (!keep) this.numHot.clear();
    if (k) this.numHot.add(k);
    this.pins = this.pins.map(p => (p.id.startsWith('num') ? { ...p, hot: this.numHot.has(Number(p.id.slice(3))) } : p));
    this.changed();
  }
  /** a light on the tops of these cubes of a bar, by place from the line, and none on the rest of that bar */
  lightCubes(kind: string, places: number[], tone: Tone) {
    const row = this.rows[this.kinds.indexOf(kind)];
    row?.things.forEach((t, i) => { if (places.includes(i + 1)) this.toneOn(t, tone); else this.toneOff(t); });
  }
  /** the light goes from these cubes of a bar */
  unlight(kind: string, places: number[]) {
    const row = this.rows[this.kinds.indexOf(kind)];
    for (const p of places) { const t = row?.things[p - 1]; if (t) this.toneOff(t); }
  }
  /** a red frame round these cubes of a bar: lit cubes with a partner */
  ringCubes(kind: string, places: number[]) {
    const r = this.kinds.indexOf(kind);
    for (const p of places) this.frameOn(r, p, p, 'bad');
  }
  /** a white frame round the cube the child's tap found (tapFind): found, so never red */
  lightFound(kind: string) {
    this.talk();
    if (this.picked) this.frameOn(this.kinds.indexOf(kind), this.picked, this.picked, 'talk');
  }
  /** every mark goes: lights, frames, partner bars, numbers on cubes, word pins; rows, line and numbers stay */
  unmarkAll() {
    this.talk(); this.unframe(); this.unline(); this.setFlag(null);
    for (const t of [...this.tones.keys()]) this.toneOff(t);
    for (const t of this.all()) t.num = 0;
    this.unpin(p => /^n\d/.test(p.id) || p.kind === 'word');
    this.lightNum(null); this.tried = null;
  }
  /** a number tried on a bar: that many cubes at its end lit yellow, all at once (more than the bar: all of it) */
  async tryMany(kind: string, n: number) {
    const r = this.kinds.indexOf(kind), len = this.rows[r]?.things.length ?? 0;
    if (!len) return;
    this.tried = { r, n };
    this.lightCubes(kind, n > 0 ? range(Math.max(1, len - n + 1), len) : [], 'try');
    bSfx.tink();
    await this.wait(320);
  }
  /** what the last try showed, after its line: a red frame round each lit cube that has a partner, and when the
   *  number was more than the bar, a word at the bar's head: "only 5" */
  async markTry() {
    const tr = this.tried, row = tr && this.rows[tr.r];
    if (!tr || !row) return;
    const len = row.things.length, reach = Math.min(...this.rows.filter((_, i) => i !== tr.r).map(x => x.things.length));
    const bad = range(Math.max(1, len - tr.n + 1), Math.min(len, reach));
    for (const p of bad) this.frameOn(tr.r, p, p, 'bad');
    if (tr.n > len) this.pin({ id: 'only', text: `only ${len}`, kind: 'word', at: () => this.slotAt(tr.r, -1).add(up(0.05)) });
    if (bad.length || tr.n > len) bSfx.thunk();
    await this.wait(800);
  }
  /** the child's taps: each cube of this bar with no partner gets the next number, its count word is heard, and
   *  it turns amber; a cube with a partner, or one counted already, shakes (the first time, a short line says why) */
  tapStick(kind: string) {
    return new Promise<void>(res => {
      this.unmark();
      const r = this.kinds.indexOf(kind);
      if (r < 0 || !this.sticks(r).some(t => !t.num)) { res(); return; }
      this.job = { kind: 'stick', row: r, done: () => { this.job = null; this.changed(); this.later(350, res); } };
      this.changed();
    });
  }
  /** the child's tap on a lit cube of this bar that has a partner ('found'); the first wrong tap shakes and `slip`
   *  is said, the second ends it ('missed'); "Show me" ('shown'). Only lit cubes answer a tap */
  tapFind(kind: string, slip: string) {
    return new Promise<Tap>(res => {
      this.unmark(); this.picked = 0;
      this.job = { kind: 'find', row: this.kinds.indexOf(kind), slip, misses: 0, done: how => { this.job = null; this.changed(); this.later(350, () => res(how ?? 'shown')); } };
      this.changed();
    });
  }
  private findTouch(j: Job, x: number, y: number) {
    const t = this.nearest(this.rows[j.row]?.things.filter(q => this.tones.has(q)) ?? [], x, y);
    if (!t) return false;
    if (this.partnered(t)) { this.picked = this.rows[j.row].things.indexOf(t) + 1; bSfx.tink(); j.done('found'); return true; }
    t.shakeUntil = this.now + 0.5; bSfx.thunk();
    j.misses = (j.misses ?? 0) + 1;
    if (j.misses >= 2) j.done('missed'); else this.once.say(j.slip);
    return true;
  }
  /** new bars: the cubes come straight down into their places, a bar after a bar (the old ones go first) */
  async barsIn(g: Record<string, number>, over?: number) {
    this.letGo(0.5);
    if (!this.rows.length) await this.rowsIn();
    const list = this.kinds.flatMap((kind, r) => Array.from({ length: Math.min(this.cols, g[kind] ?? 0) }, () => ({ kind, r })));
    const gap = Math.max(0.12, Math.min(0.35, ((over ?? 0) - 0.4) / Math.max(1, list.length - 1)));
    list.forEach(({ kind, r }, i) => {
      const t = this.make(kind, kind), row = this.rows[r];
      t.row = r; row.things.push(t); t.home = this.slotAt(r, row.things.length - 1);
      t.g.position.copy(t.home).add(up(0.3)); t.g.visible = false;
      this.go(t.g, t.home, 0.4, { delay: i * gap, done: () => bSfx.clack() });
    });
    this.changed();
    await this.wait(Math.max(0, list.length - 1) * gap * 1000 + 460);
  }
  /** a white outline on each of a bar's next `n` empty places (each goes as a cube comes into it: addCubes) */
  outlineEmpty(kind: string, n: number) {
    const r = this.kinds.indexOf(kind), row = this.rows[r];
    if (!row) return;
    for (let p = row.things.length + 1; p <= Math.min(this.cols, row.things.length + n); p++) { this.unframe('gap', `${r}:${p}`); this.frameOn(r, p, p, 'gap'); }
    this.changed();
  }
  /** `n` new cubes slide in along a bar from past its far end, each to the bar's next place (its outline, if it
   *  has one, goes as the cube lands) */
  async addCubes(kind: string, n: number, over?: number) {
    const r = this.kinds.indexOf(kind), row = this.rows[r];
    if (!row) return;
    const k = Math.max(0, Math.min(n, this.cols - row.things.length)), gap = Math.max(0.25, Math.min(0.8, ((over ?? 0) - 0.6) / Math.max(1, k - 1)));
    const gen = this.gen;
    for (let i = 0; i < k; i++) {
      const t = this.make(kind, kind);
      t.g.position.copy(this.slotAt(r, this.cols + 3)); t.g.visible = false;
      this.place(t, r, 0.6, { delay: i * gap });
      const at = `${r}:${row.things.length}`;
      this.later((i * gap + 0.6) * 1000, () => { if (gen === this.gen) this.unframe('gap', at); });
    }
    await this.wait(Math.max(0, k - 1) * gap * 1000 + 660);
  }
  /** (bars) the tug of war: a rope lies across the heads of the bars, from the far tile to the near one and a
   *  little past each, with a knot at its middle; it grows out from the knot, then both teams give it one pull:
   *  it slides toward the far row, then the near one, and comes back to the middle, as a fair game does */
  async tug() {
    if (this.rows.length < 2) return;
    this.rope?.g.removeFromParent();
    const c = this.C * this.s, head = (r: number) => this.rows[r].g.position.clone().add(this.rows[r].sign.position);
    const a = head(0), b = head(this.rows.length - 1), len = a.distanceTo(b) + c * 0.9;
    this.geo.rope ??= new THREE.CylinderGeometry(1, 1, 1, 10).rotateX(Math.PI / 2);
    this.mat.rope ??= new THREE.MeshStandardMaterial({ color: 0xd8b98a, roughness: 0.9 });
    this.mat.knot ??= new THREE.MeshStandardMaterial({ color: 0x8a6438, roughness: 0.9 });
    const g = new THREE.Group(), cord = new THREE.Mesh(this.geo.rope, this.mat.rope), knot = new THREE.Mesh(this.geo.sphere, this.mat.knot);
    cord.scale.set(c * 0.05, c * 0.05, 0.001); cord.castShadow = true;
    knot.scale.setScalar(0.24); knot.castShadow = true;
    g.add(cord, knot);
    g.position.copy(a).lerp(b, 0.5).add(up(c * 0.07)); g.lookAt(b.clone().add(up(c * 0.07)));
    this.root.add(g);
    this.rope = { g, cord, t0: this.now, len };
    bSfx.tink();
    await this.wait(450);
    // (one pull: toward the far row, then the near one, and back to the middle)
    const mid = g.position.clone(), dir = b.clone().sub(a).normalize().multiplyScalar(c * 0.22), gen = this.gen;
    this.go(g, mid.clone().sub(dir), 0.3, { done: () => { if (gen === this.gen) this.go(g, mid.clone().add(dir), 0.4, { done: () => { if (gen === this.gen) this.go(g, mid, 0.3); } }); } });
    bSfx.clack();
    await this.wait(1050);
  }
  /** every cube in the rows makes one small hop, all together */
  async hop() {
    for (const t of this.rows.flatMap(r => r.things)) if (!this.moves.has(t.g)) this.go(t.g, t.g.position, 0.45, { arc: t.h * 0.35 });
    await this.wait(500);
  }
  /** the written form in front of the near row: "5 is 3 more than 2", each team's number in its row's colour
   *  (the far row's 'a', the next 'b') and the number more in 'c' */
  writeMoreBy(big: number, by: number, small: number, bigKind: string, smallKind: string) {
    const at = this.P(MID_X, this.rowY(this.kinds.length - 1) + this.C * 1.7).add(up(0.04));
    const c = (k: string): 'a' | 'b' => (this.kinds.indexOf(k) === 0 ? 'a' : 'b');
    this.pin({ id: 'sum', text: `${big} is ${by} more than ${small}`, kind: 'sum', parts: [{ t: String(big), c: c(bigKind) }, { t: 'is' }, { t: String(by), c: 'c' }, { t: 'more than' }, { t: String(small), c: c(smallKind) }], at: () => at });
  }
  /** the written form goes */
  unwrite() { this.unpin(p => p.id === 'sum'); }

  // ---------- the child's hands ----------
  pointer(kind: 'down' | 'move' | 'up', x: number, y: number): boolean {
    const j = this.job;
    if (!j) return false;
    if (j.kind === 'sort') return this.sortTouch(j, kind, x, y);
    if (kind !== 'down') return false;
    if (j.kind === 'find') return this.findTouch(j, x, y);
    const t = this.nearest(this.rows.flatMap(r => r.things), x, y);
    if (!t) return false;
    if (j.kind === 'odd') {
      // one tap decides: the one in the wrong row is circled; any other shakes, and the answer comes in the next line
      if (t === this.odd) { this.markOn([t.g]); bSfx.tink(); j.done('found'); } else { t.shakeUntil = this.now + 0.5; bSfx.thunk(); j.done('missed'); }
      return true;
    }
    if (j.kind === 'stick') {
      // counting the cubes that stick out: one with a partner, or one counted already, shakes and gets no number
      if (t.row !== j.row || this.partnered(t) || t.num) { t.shakeUntil = this.now + 0.5; bSfx.tick(0); this.once.say(t.num ? this.slips.twice : this.slips.partner); return true; }
      this.countOne(t);
      if (!this.sticks(j.row).some(q => !q.num)) j.done();
      return true;
    }
    // counting: one already counted, or one in the other row, shakes and gets no number
    if (t.row !== j.row || t.num) {
      t.shakeUntil = this.now + 0.5; bSfx.tick(0);
      this.once.say(t.row !== j.row ? this.slips.count?.[this.kinds[j.row]] : this.slips.twice);
      return true;
    }
    this.countOne(t);
    if (!this.rows[j.row].things.some(q => !q.num)) j.done();
    return true;
  }
  /** Sorting by hand. Down picks up the nearest loose thing; moving drags it; letting go over a row judges it.
   *  Let go without moving and it waits, lifted, for a tap on a row (tap, then tap). */
  private sortTouch(j: Job, kind: 'down' | 'move' | 'up', x: number, y: number): boolean {
    if (kind === 'down') {
      const t = this.nearest(this.todo(), x, y), dT = t ? this.far(this.mid(t), x, y) : Infinity;
      if (this.held) {
        const at = this.rowAt(x, y);
        if (at.r >= 0 && at.d < this.cellPx() * 0.7 && at.d <= dT) { const h = this.held; this.held = null; this.drop(j, h, at.r); return true; }
      }
      if (!t) return false;
      if (this.held && this.held !== t) this.putBack(this.held);
      this.held = null;
      this.moves.delete(t.g);
      this.drag = { t, x, y, moved: false };
      t.g.position.y = TY + LIFT;
      this.markOn([t.g]);
      this.changed();
      return true;
    }
    const d = this.drag;
    if (!d) return false;
    if (kind === 'move') {
      if (Math.hypot(x - d.x, y - d.y) > 10) d.moved = true;
      const p = d.moved ? this.tableAt(x, y, LIFT + d.t.h / 2) : null;
      if (p) {
        // (it stays over the table)
        const b = this.bounds(), lo = this.P(b.x, b.y), hi = this.P(b.x + b.w, b.y + b.h);
        d.t.g.position.set(Math.max(lo.x, Math.min(hi.x, p.x)), TY + LIFT, Math.max(lo.z, Math.min(hi.z, p.z)));
      }
      return true;
    }
    this.drag = null;
    if (!d.moved) { this.held = d.t; this.changed(); return true; }
    // (let go nearer a row than where it lay: that row judges it. Anywhere else it just goes back)
    const at = this.rowAt(x, y), home = this.far(d.t.home.clone().add(up(d.t.h / 2)), x, y);
    if (at.r >= 0 && at.d < this.cellPx() * 0.9 && at.d < home) this.drop(j, d.t, at.r); else { this.unmark(); this.putBack(d.t); }
    this.changed();
    return true;
  }
  /** a loose thing is let go on a row: its own takes it; another shakes it off, and it goes back to where it lay */
  private drop(j: Job, t: Thing, r: number) {
    this.unmark();
    if (this.kinds[r] !== t.kind) { t.shakeUntil = this.now + 0.5; bSfx.thunk(); this.once.say(this.slips.drop?.[t.kind]); this.putBack(t, 0.3); return; }
    this.place(t, r, 0.25);
    if (!this.todo().length) j.done();
  }
  /** the thing the hand's hint is on: the one held, or the next loose one; in a count, the row's next */
  private next(): Thing | null {
    const j = this.job;
    if (!j || j.kind === 'odd' || j.kind === 'find' || this.drag) return null;
    if (j.kind === 'count') return this.rows[j.row].things.find(q => !q.num) ?? null;
    if (j.kind === 'stick') return this.sticks(j.row).find(q => !q.num) ?? null;
    return this.held ?? this.todo()[0] ?? null;
  }
  /** where the hint hand shows (it bobs). Finding the one in the wrong row gets no hint: it would give it away */
  handPoint() {
    const t = this.next();
    if (!t) return null;
    const bob = up(-0.03 + Math.sin(this.now * 5) * 0.012), r = this.kinds.indexOf(t.kind);
    // (a thing that is held: the hint goes to its row's next place)
    if (t === this.held && this.rows[r]) return this.slotAt(r, this.rows[r].things.length).add(up(t.h)).add(bob);
    return this.topOf(t).add(bob);
  }
  tryPoint() { const t = this.next(); return t ? this.topOf(t) : null; }
  /** the arrow for a drag: from the next loose thing to its place in its own row */
  dragPath() {
    const j = this.job, t = this.next();
    if (!j || j.kind !== 'sort' || !t) return null;
    const r = this.kinds.indexOf(t.kind);
    if (!this.rows[r]) return null;
    return { a: this.screenOf(this.mid(t)), b: this.screenOf(this.slotAt(r, this.rows[r].things.length).add(up(t.h / 2))) };
  }

  update(_dt: number, t: number) {
    this.now = t;
    this.waits.tick(t);
    // (the camera comes in on the rows when nothing lies loose in front of them, and takes in the whole table again
    // when something does: things are a tenth bigger on a phone and a fifth bigger on a wide screen for a count)
    this.sc.frameBox = this.rows.length && !this.loose.length && !this.inFront ? this.rowsBox() : null;
    this.syncNumbers();
    // (bars: the start line breathes wider while it glows; a light on a cube's top grows in)
    if (this.startLine) this.startLine.scale.x = this.startLine.userData.w * (this.lineLit > t ? 1.7 + Math.sin(t * 8) * 0.5 : 1);
    const tw = this.cubeW() * 0.74;
    for (const g of this.tones.values()) { const k = Math.max(0.001, smooth(clamp01((t - g.t0) / 0.3))); g.m.scale.set(tw * k, 1, tw * k); }
    if (this.rope) this.rope.cord.scale.z = Math.max(0.001, smooth(clamp01((t - this.rope.t0) / 0.4)) * this.rope.len);
    for (const [o, m] of this.moves) {
      if (t < m.t0) continue;
      o.visible = true;
      const k = clamp01((t - m.t0) / m.dur);
      o.position.lerpVectors(m.from, m.to, smooth(k));
      o.position.y += Math.sin(Math.PI * k) * m.arc;
      if (k >= 1) { this.moves.delete(o); m.done?.(); }
    }
    for (const th of this.all()) th.g.rotation.z = th.shakeUntil > t ? Math.sin(t * 40) * 0.14 * (th.shakeUntil - t) : 0;
    for (const l of this.lines) { const k = clamp01((t - l.t0) / 0.25); l.m.visible = k > 0; l.m.scale.z = Math.max(0.001, smooth(k) * l.len); }
    // (the circles face the screen whichever way their thing is turned, and breathe a little)
    const pulse = 1 + Math.sin(t * 6) * 0.07, q = new THREE.Quaternion();
    for (const m of this.flag ? [...this.marks, this.flag] : this.marks) {
      if (m.parent) m.quaternion.copy(m.parent.getWorldQuaternion(q).invert().multiply(stage.camera.quaternion));
      if (m !== this.flag) m.scale.setScalar(pulse);
    }
  }
  dispose() {
    this.auto++; this.gen++; this.waits.clear();
    this.root.removeFromParent();
    for (const g of Object.values(this.geo)) g?.dispose();
    for (const m of [...Object.values(this.mat), ...this.paint.values()]) m?.dispose();
    this.sc.workZoom = 1; this.sc.tallShare = null; this.sc.widePitch = null; this.sc.frameBox = null;
  }
}
