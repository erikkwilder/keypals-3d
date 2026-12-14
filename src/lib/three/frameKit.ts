// A ten frame and counters in two colours, for the beat lessons that add and take away on a frame (the first
// is Make Ten, math/beats/tenLesson.ts; written so that the teen-number lesson and grade 1's adding lessons can
// use it too: `frames` in the constructor's options gives a second frame, and places are counted across them).
//
// On the table: a flat tray with two rows of five places. A counter of the first colour (blue) sits in each
// place that was full when the tray came. Counters of the second colour (pink) come one after another, each
// into an empty place; one that finds no place stops in a row in front of the tray. So a number that is too
// small shows as a place still empty, and one that is too big as counters with no place. A yellow ring is a
// light on what the narrator is talking about (a row, every place, the empty places, one colour's counters, or
// the place being counted, which also gets its number). A red ring marks what is left over. In Make Ten the
// tray is a bun tray and the counters are buns with blue and pink icing: a brown bun with a coloured top.
//
// The same layout serves a wide screen and a phone: the tray is five places across, and the counters with no place
// stand in rows of five in front of it, so the camera can come close. The numeral on a place is a big tick.
//
// With two frames the second can also be a tray of its own (Doubles, math/beats/twinLesson.ts): blue buns on the
// first tray, pink buns on the second, and a place's partner is the same place on the other tray. In Plus 10 and
// Plus 9 (math/beats/nineLesson.ts) one pink bun moves over into the first tray's empty place and is kept as the
// bun that moved, and the toppers are birthday candles. In Make Ten First (math/beats/bridgeLesson.ts) several
// pink buns move over to fill a tray of 8, 7 or 6, the child's taps fill it, and the toppers are raisins. In
// Count Back (math/beats/backLesson.ts) pink buns go: each hops off the tray to stand in front with the number of
// buns left on it, a flat cloth can cover the blue buns that stay, and the toppers are strawberries. In Doubles
// Back (math/beats/dbackLesson.ts) the second tray goes from the table whole and comes again, the same cloth can
// lie over the whole first tray, and the candles of a try land all at once. In Think Addition
// (math/beats/thinkLesson.ts) each place of a party has a paper case, and on the child's own trays one flat cloth
// lies over both trays, cases and buns, until the buns are tried.
import * as THREE from 'three';
import { stage } from './stage';
import { SceneWaits } from './sceneWaits';
import type { EpisodeScene } from './episodeScene';
import type { Pin } from '../math/beats/types';
import type { FrameWorld, Lit } from '../math/beats/tenLesson';
import type { TeenWorld } from '../math/beats/teenLesson';
import type { OnWorld, Same } from '../math/beats/countonLesson';
import type { TwinWorld } from '../math/beats/twinLesson';
import type { NineWorld } from '../math/beats/nineLesson';
import type { BridgeWorld, Gap } from '../math/beats/bridgeLesson';
import type { BackWorld } from '../math/beats/backLesson';
import type { DbackWorld, Off } from '../math/beats/dbackLesson';
import type { FromtenWorld } from '../math/beats/fromtenLesson';
import type { ThinkWorld } from '../math/beats/thinkLesson';
import { partner } from '../math/beats/twin';
import { OnceEach, slipIds, type Slips } from './slips';
import { bSfx } from '../math/beats/sounds';
import { COUNT_WORDS, countWord } from '../content/voice';

/** the table top's height, in metres */
const TY = 0.48;
/** the board is 600 units across; this is its middle */
const MID_X = 300;
/** a place's size, in board units, and how many places a row has */
const C = 54, ROW = 5;
/** the frame's top edge, and the gap between the frame and the row of counters with no place */
const TOP = 96, FRONT_GAP = 18;
/** how far apart the rows of counters with no place are, in places */
const SPARE_ROW = 0.8;
/** the most counters shown with no place (two rows of five); a bigger number says so in words */
const MOST_SPARE = 10;
/** the two colours: the sum's first and second numbers are written in the same ones (BeatEpisode .t-a, .t-b) */
const INK = { a: 0x1f6fd1, b: 0xd63c7c };
/** the camera's knobs when there are two frames (Ten and Some More): a phone stands one under the other. A lesson
 *  whose child taps a bun on the trays may ask for a bigger `tallZoom` (Doubles, Plus 10 and Plus 9, Make Ten First):
 *  on a phone the friends stand at the same spots whatever the trays' size, so the trays and their places come bigger
 *  on the screen */
const TWO = { tallZoom: 2.7, tallShare: 0.64, wideZoom: 1.3 };
/** two frames on a phone: the gap between the one and the one under it (a count's numbers stand in it) */
const STACK_GAP = 30;
/** the toppers that found no counter stand in one row of ten in front, this far apart, in places */
const LOOSE = 0.5;
/** how long a counter takes to hop off the tray to its place in front, in seconds */
const HOP = 0.45;
/** how long a counter takes to move over to the first tray, in seconds (it may take longer, up to MOVE_MOST, never less) */
const MOVE_S = 0.8;
/** the longest a move over may take: one shown slowly while its line says it (the demo's runs 3.9 s, from "So") */
const MOVE_MOST = 4;
/** the places of one frame */
const TEN_PLACES = 10;
const smooth = (k: number) => k * k * (3 - 2 * k);
const clamp01 = (k: number) => Math.max(0, Math.min(1, k));

type Move = { from: THREE.Vector3; to: THREE.Vector3; t0: number; dur: number; arc: number; done?: () => void };
type Counter = { g: THREE.Group; c: 'a' | 'b'; /** its place, or -1 when it has none */ place: number; shakeUntil: number; /** the small thing put on top of it (a marshmallow) */ top?: THREE.Object3D | null; /** the number the child's count gave it */ n?: number; /** it moved over from the second tray to the first */ moved?: boolean;
  /** it has gone from the tray, the `went`th to go, and stands in front or aside */ went?: number; /** which call last gave it a number (a later one wins) */ seq?: number };
type Tray = {
  g: THREE.Group; /** which counter is in each place */ at: (Counter | null)[]; /** the places that had no counter of the first colour, in order */ open: number[]; spare: Counter[]; counted: number;
  /** the toppers that found no counter, in rows in front; and whether toppers have been asked for (then what is left over is counters with none, or these) */
  loose: THREE.Object3D[]; topped: boolean;
  /** the flat cloth over the blue counters' places, while it is on (their counters are hidden and take no tap);
   *  with paper cases, over every place of both trays, the cases and every counter hidden */
  cloth?: THREE.Mesh | null;
  /** two trays, the second a tray of its own (`trayGoes`): its base, its places and its counters, which ride with
   *  it; and, while it is away from the table, its counters, which are then in no place */
  b?: THREE.Group; away?: Counter[] | null;
  /** the counters `takeOff` sent from the first tray, while they are off the table (each keeps its place, to come
   *  back to it) */
  took?: Counter[] | null;
  /** every counter `takeOff` has sent from this tray, away or back (one may still be sliding back, out of the
   *  tray's group). One that is away is hidden, with its case, once its slide off is over, so that on a phone,
   *  where the camera draws back after a job, none is seen again at the screen's edge */
  sent?: Counter[];
  /** how far, in the room, the counters `takeOff` sent slid from their places (the tray leaving takes those still
   *  away further the same way) */
  offBy?: THREE.Vector3;
  /** paper cases on (`cases`): the case in each place (null: none, so the place is not a place); and each place's
   *  flat square on the tray */
  cased?: (THREE.Object3D | null)[]; squares?: THREE.Mesh[];
};

export class FrameKit implements FrameWorld, TeenWorld, OnWorld, TwinWorld, NineWorld, BridgeWorld, BackWorld, DbackWorld, FromtenWorld, ThinkWorld {
  readonly root = new THREE.Group();
  /** the count words it says as a place is filled or a counter counted by the child (a young child hears the count: rule 31) */
  readonly words: string[];
  pins: Pin[] = [];
  onChange: (() => void) | null = null;
  /** a count word to be heard as a place is counted (the page sets it) */
  onWord: ((id: string) => void) | null = null;
  /** the child's hand has gone wrong twice in a job of their own, so "Show me" comes now (the page sets it) */
  onStuck: (() => void) | null = null;
  private now = 0;
  /** metres to a board unit (set in refit) */
  private s = 0.0032;
  private tall = innerWidth < innerHeight * 0.9;
  private frames: number;
  /** the tray on the table (null: none) */
  private tray: Tray | null = null;
  private marks: THREE.Mesh[] = [];
  private moves = new Map<THREE.Object3D, Move>();
  /** what the child's taps do now (null: nothing). The play-through driver reads this name */
  private job: { kind: 'fill' | 'find' | 'bare' | 'count' | 'same' | 'match' | 'odd' | 'move' | 'moved' | 'moves' | 'own' | 'gap' | 'back' | 'first' | 'off' | 'take' | 'stay'; from?: number; /** the colour being counted */ c?: 'a' | 'b'; /** the wrong taps so far */ miss?: number;
    /** 'take': how many go, and whether the hint hand points */ away?: number; hint?: boolean;
    /** 'fill': only the first tray's empty places; 'gap': false when a tap on a counter of the second tray is a miss
     *  like any other; 'take': which counters go ('a': the first colour's, wherever they are) */ only?: 'first'; bun?: boolean; which?: 'last' | 'a';
    /** the counters the child's own taps have moved over */ own?: number; /** 'first': the number on the counter a wrong tap hit */ n?: number;
    done: (how?: Same | Gap | Off) => void } | null = null;
  /** what the small things put on top of counters are called, for a number too big to show */
  private topper: string;
  /** the small things are cherries (dark red and round) and not marshmallows */
  private cherry: boolean;
  /** the small things are chocolate chips (small dark brown cones) and not marshmallows */
  private chip: boolean;
  /** the small things are birthday candles (a thin cream stick with a small orange flame) and not marshmallows */
  private candle: boolean;
  /** the small things are raisins (small dark brown balls pressed a little flat) and not marshmallows */
  private raisin: boolean;
  /** the small things are strawberries (a red cone, point down, with a small green cap) and not marshmallows */
  private berry: boolean;
  /** counters that have gone may stand aside, beside the tray on a wide screen: the camera frames room for them */
  private asideRoom: boolean;
  /** the small things of a try land all at once, in one short drop, those with no counter in their row at the
   *  same moment, so nothing on the way looks like a count */
  private together: boolean;
  /** two frames: the second is a tray of its own, which can go from the table whole and come again */
  private trayGoes: boolean;
  /** paper cases: a party's cases stand in the places (`casesIn`), and a place with no case is not a place */
  private cases: boolean;
  /** cases and tray squares that wobble after a tap where nothing can go */
  private shaking = new Set<THREE.Object3D>();
  /** the card over the trays is a take-away still to be answered (`writeAsk`): it goes with the trays */
  private asking = false;
  /** counts the calls that give a counter that has gone its number, so that a later one wins */
  private seq = 0;
  /** the scene's second when the cloth that is lifting has gone (toppers wait for it) */
  private clothGoneAt = 0;
  /** the cloth fading as it lifts */
  private fade: { m: THREE.Mesh; t0: number; dur: number } | null = null;
  /** the scene's second when the last counter now moving over lands */
  private landsAt = 0;
  /** the lesson's lines for a wrong tap while counting (three/slips.ts), each said once at most */
  private slips: Slips;
  private once = new OnceEach(id => this.onWord?.(id));
  private auto = 0;
  /** the written sum, which stays when the tray has gone (the end card shows it) */
  private sum: Pin | null = null;
  /** two trays: the place of the counter the last find-it tap missed, for light('missed') */
  private missed: number | null = null;
  /** the take-away card's rows under it (`writeTake`'s `under`), and how many of them are written so far */
  private takeRows: string[] | null = null;
  private takeShown = 0;
  /** the short line for a tap on the other tray while some are sent from the first has been asked for */
  private smallHeard = false;
  /** what the friends keep clear of in place of the tray (keepClear) */
  private trayBox: THREE.Mesh | null = null;
  /** (waits on the scene's clock, as the movements are: never setTimeout, rule 34) */
  private waits = new SceneWaits();
  private geo: Record<string, THREE.BufferGeometry> = {};
  private mat: Record<string, THREE.Material> = {};

  constructor(private sc: EpisodeScene, o: { frames?: 1 | 2; topper?: string; cherry?: boolean; chip?: boolean; candle?: boolean; raisin?: boolean; berry?: boolean; aside?: boolean; together?: boolean; trayGoes?: boolean; cases?: boolean; slips?: Slips; tallZoom?: number } = {}) {
    this.frames = o.frames ?? 1; this.topper = o.topper ?? 'toppers'; this.cherry = !!o.cherry; this.chip = !o.cherry && !!o.chip; this.slips = o.slips ?? {};
    this.candle = !o.cherry && !o.chip && !!o.candle;
    this.raisin = !o.cherry && !o.chip && !o.candle && !!o.raisin;
    this.berry = !o.cherry && !o.chip && !o.candle && !o.raisin && !!o.berry;
    this.asideRoom = !!o.aside; this.together = !!o.together; this.trayGoes = this.frames === 2 && !!o.trayGoes; this.cases = !!o.cases;
    this.words = [...COUNT_WORDS.slice(0, 10 * this.frames).map(l => l.id), ...slipIds(this.slips)];
    sc.root.add(this.root);
    if (this.frames === 2) { if (this.tall) { sc.workZoom = o.tallZoom ?? TWO.tallZoom; sc.tallShare = TWO.tallShare; } else { sc.closeUp(); sc.workZoom = TWO.wideZoom; } }
    else if (this.tall) { sc.workZoom = 2.4; sc.tallShare = 0.5; } else { sc.closeUp(); sc.workZoom = 1.6; }
    sc.extraWork = () => (this.tray ? [this.keepClear(this.tray), ...this.tray.spare.map(c => c.g), ...this.tray.loose] : []);
  }
  /** the box, not drawn, that the friends keep clear of in place of the tray: round the tray and its counters,
   *  without the cherries, chips, candles or strawberries on them. (A cherry is round and sits high: with cherries on,
   *  the tray was taller than anything the scene sends the friends round, so they stepped in behind it, and on a phone
   *  the known number stood on the buddy. A candle is tall for the same reason; a flame casts no shadow and is left
   *  out with the meshes that cast none. A strawberry sits as high as a cherry, its green cap with the meshes that
   *  cast no shadow. A chip drops onto its bun from well above it and lifts away the same way, so while chips came
   *  or went the friends stepped in behind the trays, and on a phone the camera moved in with them). It is measured
   *  where the tray comes to rest, as the scene measures a tin still growing in: measured as it slid in from the
   *  left, the tray pushed the buddy off the screen's edge each time new trays came */
  private keepClear(t: Tray) {
    const box = new THREE.Box3(), b = new THREE.Box3(), at = t.g.position.clone();
    // (a counter `takeOff` sent that is hidden, away, is never in the box, wherever it is)
    const hid = new Set<THREE.Object3D>((t.sent ?? []).filter(k => !k.g.visible).map(k => k.g));
    const gone = (o: THREE.Object3D) => { for (let p: THREE.Object3D | null = o; p && p !== t.g; p = p.parent) if (hid.has(p)) return true; return false; };
    t.g.position.set(0, 0, 0);
    t.g.updateMatrixWorld(true);
    t.g.traverse(o => {
      const m = o as THREE.Mesh;
      if (!m.isMesh || !m.castShadow || (hid.size && gone(m)) || ((this.cherry || this.chip || this.candle) && m.geometry === this.geo.topper) || (this.berry && m.geometry === this.geo.topper)) return;
      m.geometry.computeBoundingBox(); box.union(b.copy(m.geometry.boundingBox!).applyMatrix4(m.matrixWorld));
    });
    t.g.position.copy(at); t.g.updateMatrixWorld(true);
    if (box.isEmpty()) return t.g;
    if (!this.trayBox) {
      this.geo.box = new THREE.BoxGeometry(1, 1, 1);
      this.trayBox = new THREE.Mesh(this.geo.box, this.mat.tray); this.trayBox.visible = false; this.trayBox.castShadow = true;
      this.root.add(this.trayBox);
    }
    box.getCenter(this.trayBox.position); box.getSize(this.trayBox.scale);
    return this.trayBox;
  }

  async load() {
    this.mat.tray = new THREE.MeshStandardMaterial({ color: 0x8d97a6, metalness: 0.35, roughness: 0.5 });
    this.mat.place = new THREE.MeshStandardMaterial({ color: 0xdfe5ec, roughness: 0.8 });
    this.mat.bun = new THREE.MeshStandardMaterial({ color: 0xd9a05b, roughness: 0.75 });
    this.mat.a = new THREE.MeshStandardMaterial({ color: INK.a, roughness: 0.45 });
    this.mat.b = new THREE.MeshStandardMaterial({ color: INK.b, roughness: 0.45 });
    this.mat.mark = new THREE.MeshBasicMaterial({ color: 0xffc93d, transparent: true, opacity: 0.95, depthWrite: false });
    this.mat.bad = new THREE.MeshBasicMaterial({ color: 0xe0413a, transparent: true, opacity: 0.95, depthWrite: false });
    this.mat.topper = this.cherry ? new THREE.MeshStandardMaterial({ color: 0xa3122a, roughness: 0.22 })
      : this.chip ? new THREE.MeshStandardMaterial({ color: 0x4a2a16, roughness: 0.45 })
      : this.candle ? new THREE.MeshStandardMaterial({ color: 0xfff1d0, roughness: 0.5 })
      : this.raisin ? new THREE.MeshStandardMaterial({ color: 0x4a2c2a, roughness: 0.7 })
      : this.berry ? new THREE.MeshStandardMaterial({ color: 0xd8263a, roughness: 0.35 }) : new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.55 });
    if (this.candle) this.mat.flame = new THREE.MeshBasicMaterial({ color: 0xff9a2e });
    if (this.berry) this.mat.cap = new THREE.MeshStandardMaterial({ color: 0x3f8f3a, roughness: 0.6 });
    // (a paper case is pale cream, the same in every place, and seen from inside as well)
    if (this.cases) this.mat.case = new THREE.MeshStandardMaterial({ color: 0xfbf0d8, roughness: 0.85, side: THREE.DoubleSide });
  }
  /** the part of the board the camera frames: the tray, and the two rows in front of it for counters with no place */
  bounds() {
    // (counters standing aside beside the tray, on a wide screen: room for their column at the side)
    const w = this.width() + 30 + (this.asideRoom && !this.tall ? 130 : 0);
    // (two frames on a phone are deep, and the depth is what limits their size there: only the one row of
    // toppers stands in front of them, so the bounds are wrapped closer)
    if (this.frames === 2 && this.tall) return { x: MID_X - w / 2, y: TOP - 8, w, h: this.depth() + FRONT_GAP + LOOSE * C + 18 };
    return { x: MID_X - w / 2, y: TOP - 16, w, h: this.depth() + FRONT_GAP + 2 * SPARE_ROW * C + 32 };
  }
  /** how deep the frames are together, in board units */
  private depth() { return this.frames === 2 && this.tall ? 4 * C + STACK_GAP : 2 * C; }
  refit() {
    const a = this.sc.boardPoint(0, 0), b = this.sc.boardPoint(100, 0); this.s = (b.x - a.x) / 100;
    // (made once: things already on the table keep theirs)
    if (this.geo.place) return;
    const c = C * this.s;
    this.geo.place = new THREE.BoxGeometry(c * 0.9, c * 0.05, c * 0.9);
    this.geo.bun = new THREE.SphereGeometry(c * 0.36, 24, 14);
    this.geo.top = new THREE.SphereGeometry(c * 0.3, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2);
    this.geo.mark = new THREE.TorusGeometry(c * 0.43, c * 0.045, 6, 36);
    this.geo.topper = this.cherry ? new THREE.SphereGeometry(c * 0.15, 18, 12)
      : this.chip ? new THREE.ConeGeometry(c * 0.17, c * 0.2, 18)
      : this.candle ? new THREE.CylinderGeometry(c * 0.055, c * 0.055, c * 0.26, 14)
      // (a raisin is as wide as a marshmallow and half as tall, so it sits no higher than one: it stays in the box
      // the friends keep clear of)
      : this.raisin ? new THREE.SphereGeometry(c * 0.16, 18, 12).scale(1, 0.5, 1)
      // (a strawberry is a chocolate chip's cone made a third bigger, turned point down)
      : this.berry ? new THREE.ConeGeometry(c * 0.225, c * 0.27, 18).rotateX(Math.PI) : new THREE.CylinderGeometry(c * 0.16, c * 0.16, c * 0.17, 18);
    if (this.candle) this.geo.flame = new THREE.SphereGeometry(c * 0.045, 12, 8);
    if (this.berry) this.geo.cap = new THREE.CylinderGeometry(c * 0.17, c * 0.2, c * 0.035, 14);
    if (this.cases) {
      // (a paper case: a shallow cup, its rim wider than its foot and fluted all round, nearly as wide as its place,
      // so an empty one reads as a case and not as a bun)
      const cup = new THREE.CylinderGeometry(c * 0.47, c * 0.36, c * 0.17, 64, 1, true), v = cup.attributes.position;
      for (let i = 0; i < v.count; i++) { const f = 1 + 0.06 * Math.cos(16 * Math.atan2(v.getZ(i), v.getX(i))); v.setX(i, v.getX(i) * f); v.setZ(i, v.getZ(i) * f); }
      cup.computeVertexNormals();
      this.geo.case = cup; this.geo.caseFoot = new THREE.CircleGeometry(c * 0.36, 32).rotateX(-Math.PI / 2);
    }
  }
  /** one small thing for the top of a counter. A candle is a group, its stick's base where a marshmallow's base
   *  is and its flame on top, so it stands where a marshmallow would, on a counter and on the table */
  private makeTopper(): THREE.Object3D {
    const m = new THREE.Mesh(this.geo.topper, this.mat.topper);
    m.castShadow = true;
    if (this.berry) {
      // (the cap lies on the strawberry's wide top)
      const g = new THREE.Group(), cap = new THREE.Mesh(this.geo.cap, this.mat.cap);
      cap.position.y = C * this.s * 0.15; g.add(m, cap);
      return g;
    }
    if (!this.candle) return m;
    const c = C * this.s, g = new THREE.Group(), flame = new THREE.Mesh(this.geo.flame, this.mat.flame);
    m.position.y = c * 0.045; flame.position.y = c * 0.225; flame.scale.y = 1.5;
    g.add(m, flame);
    return g;
  }

  // ---------- the small tools every kit has ----------
  private wait(ms: number) { return this.waits.wait(ms); }
  private later(ms: number, fn: () => void) { this.waits.later(ms, fn); }
  private changed() { this.onChange?.(); }
  /** a word card on a point in the room (the same id again replaces it); the sum is kept with them */
  private pin(p: Pin) { this.pins = [...this.pins.filter(x => x.id !== p.id), p]; this.changed(); }
  private unpin(test: (p: Pin) => boolean) { this.pins = this.pins.filter(p => p.kind === 'sum' ? p === this.sum : !test(p)); this.changed(); }
  /** a point on the table, in board units */
  private P(x: number, y: number) { const p = this.sc.boardPoint(x, y); p.y = TY; return p; }
  /** where a point in the room is on the screen (the play-through driver reads this name) */
  private screenOf(p: THREE.Vector3) { const v = p.clone().project(stage.camera); return { x: ((v.x + 1) / 2) * innerWidth, y: ((1 - v.y) / 2) * innerHeight }; }
  /** a thing moves to a place in `dur` seconds of the scene's time */
  private go(o: THREE.Object3D, to: THREE.Vector3, dur: number, o2: { delay?: number; arc?: number; done?: () => void } = {}) {
    this.moves.set(o, { from: o.position.clone(), to: to.clone(), t0: this.now + (o2.delay ?? 0), dur, arc: o2.arc ?? 0, done: o2.done });
  }
  /** how wide the frames are together, in board units (two frames stand side by side, or one under the other on a phone) */
  private width() { return this.frames === 2 && !this.tall ? 2 * ROW * C + 40 : ROW * C; }
  private places() { return this.frames * 10; }
  /** where a place is on the board: 0 to 4 a frame's top row from the left, 5 to 9 its bottom row */
  private placeXY(p: number): [number, number] {
    const f = Math.floor(p / 10), i = p % 10, side = this.frames === 2 && !this.tall;
    const x0 = MID_X - this.width() / 2 + (side ? f * (ROW * C + 40) : 0), y0 = TOP + (side ? 0 : f * (2 * C + STACK_GAP));
    return [x0 + ((i % ROW) + 0.5) * C, y0 + (Math.floor(i / ROW) + 0.5) * C];
  }
  /** where the `j`th counter with no place stops, in front of the tray: rows of five */
  private spareXY(j: number): [number, number] {
    const y0 = TOP + this.depth() + FRONT_GAP;
    return [MID_X - (ROW * C) / 2 + ((j % ROW) + 0.5) * C, y0 + (Math.floor(j / ROW) + 0.5) * SPARE_ROW * C];
  }
  /** a place's point in the room, as the tray stands when it has come to rest */
  private placeAt(p: number) { const [x, y] = this.placeXY(p); return this.P(x, y); }
  /** a little above a place or a counter: where its number stands */
  private over(p: THREE.Vector3) { return p.clone().add(new THREE.Vector3(0, C * this.s * 0.75, 0)); }
  /** where a place's number stands: on the place when it is empty, on its counter when it has one. (Not above
   *  it: a wide screen looks low across the table, and a number held above a front-row place stood over the
   *  counter in the row behind, as if that one were being counted) */
  private numAt(p: number) {
    if (this.frames === 2 && this.tray?.at[p]) {
      // (two frames, a count that goes on over counters: the number stands beside its counter, so the counter is
      // still seen. Beyond a far-row counter (held up on a wide screen, which looks low; on a phone in the gap
      // between the frames), and in front of a near-row one, on the table)
      const [x, y] = this.placeXY(p), far = p % 10 < ROW;
      const at = this.P(x, far ? y - C / 2 - (this.tall && p >= 10 ? STACK_GAP / 2 : 16) : y + C / 2 + 20);
      at.y = TY + C * this.s * (far && !this.tall ? 0.75 : 0.1);
      return at;
    }
    const at = this.placeAt(p); at.y = TY + C * this.s * (this.tray?.at[p] ? 0.42 : 0.14); return at;
  }
  /** where the `j`th topper with no counter stops: one row of ten in front of the frames */
  private looseXY(j: number): [number, number] {
    return [MID_X - (10 * LOOSE * C) / 2 + ((j % 10) + 0.5) * LOOSE * C, TOP + this.depth() + FRONT_GAP + LOOSE * C / 2];
  }
  /** the empty places; with paper cases, only the places that have a case */
  private empties() { const t = this.tray; return t ? t.at.map((c, p) => (c || (t.cased && !t.cased[p]) ? -1 : p)).filter(p => p >= 0) : []; }

  // ---------- making things ----------
  private makeTray(): Tray {
    const g = new THREE.Group(), c = C * this.s;
    // (`trayGoes`: the second frame's base and places are a group of their own inside the tray, which stands where
    // the tray does, so the two still ride in and leave together)
    const b = this.trayGoes ? new THREE.Group() : undefined;
    if (b) g.add(b);
    const holder = (p: number) => (b && p >= 10 ? b : g);
    for (let f = 0; f < this.frames; f++) {
      const [x0, y0] = this.placeXY(f * 10), [x1, y1] = this.placeXY(f * 10 + 9);
      const a = this.P(x0, y0), b = this.P(x1, y1);
      const base = new THREE.Mesh(new THREE.BoxGeometry(b.x - a.x + c * 1.16, c * 0.1, b.z - a.z + c * 1.16), this.mat.tray);
      base.position.set((a.x + b.x) / 2, TY + c * 0.05, (a.z + b.z) / 2); base.castShadow = true; base.receiveShadow = true;
      holder(f * 10).add(base);
    }
    const squares: THREE.Mesh[] = [];
    for (let p = 0; p < this.places(); p++) {
      const m = new THREE.Mesh(this.geo.place, this.mat.place);
      m.position.copy(this.placeAt(p)); m.position.y = TY + c * 0.1; m.receiveShadow = true;
      holder(p).add(m); squares.push(m);
    }
    this.root.add(g);
    return { g, at: Array.from({ length: this.places() }, () => null), open: [], spare: [], counted: 0, loose: [], topped: false, squares, ...(b ? { b } : {}) };
  }
  /** a bun with coloured icing: `parent` is the tray (it rides with it) or the table */
  private makeCounter(c: 'a' | 'b', parent: THREE.Object3D): Counter {
    const g = new THREE.Group(), r = C * this.s;
    const body = new THREE.Mesh(this.geo.bun, this.mat.bun); body.scale.y = 0.6; body.position.y = r * 0.2; body.castShadow = true;
    const top = new THREE.Mesh(this.geo.top, this.mat[c]); top.scale.y = 0.75; top.position.y = r * 0.26;
    g.add(body, top);
    parent.add(g);
    return { g, c, place: -1, shakeUntil: 0 };
  }
  /** where a counter rests in a place, in the tray's own space */
  private restIn(p: number) { const at = this.placeAt(p); at.y = TY + C * this.s * 0.125; return at; }
  /** rings on these points of the tray or the table: yellow for what is being talked about, red for what is left over */
  private ring(parent: THREE.Object3D, at: THREE.Vector3, bad: boolean) {
    const m = new THREE.Mesh(this.geo.mark, bad ? this.mat.bad : this.mat.mark);
    m.rotation.x = -Math.PI / 2; m.position.copy(at); m.position.y = TY + C * this.s * 0.14; m.renderOrder = 5;
    parent.add(m); this.marks.push(m);
  }
  private unmark() { for (const m of this.marks) m.removeFromParent(); this.marks = []; }
  private ringPlaces(ps: number[], bad = false) {
    const t = this.tray; if (!t) return;
    // (a counter standing on a cloth is ringed on the cloth's top)
    for (const p of ps) { this.ring(t.g, this.placeAt(p), bad); if (t.cloth && t.at[p]?.g.visible) this.marks.at(-1)!.position.y += this.clothUp(); if (t.cased?.[p]) this.marks.at(-1)!.position.y = TY + C * this.s * 0.31; }
  }

  // ---------- what the script can ask for (FrameWorld) ----------
  async trayIn(n: number, over = 0, more = 0, cloth = false) {
    // (the tray before lets go of the table at once and leaves by itself: with the voice off every picture of
    // a line comes at once, and the new tray must be whole)
    this.leave(0.7);
    const t = this.makeTray(); this.tray = t;
    for (let p = 0; p < Math.min(n, this.places()); p++) { const k = this.makeCounter('a', t.g); k.place = p; k.g.position.copy(this.restIn(p)); t.at[p] = k; }
    t.open = this.empties();
    // (`more` counters of the second colour ride in with it, in the next places: a full frame and some more. With
    // a `cloth` they stand on top of it in the last places, at its far end, so where they stand tells nothing of
    // how many are under it)
    const under = cloth && n > 0, pinks = under ? (more > 0 ? t.open.slice(-more) : []) : t.open.slice(0, more);
    for (const p of pinks) { const k = this.makeCounter('b', t.g); k.place = p; k.g.position.copy(this.restIn(p)); if (under) k.g.position.y += this.clothUp(); t.at[p] = k; }
    // (`cloth`: the blue counters ride in under one flat cloth over every place, out of sight)
    if (under) this.cover(t);
    await this.slideIn(t, over);
  }
  /** how far the cloth's top is over the places: a counter standing on it, and its ring, are that much higher */
  private clothUp() { return C * this.s * 0.48; }
  /** the cloth: one flat cream piece over all ten places, the same shape whatever is under it, about as high as a
   *  counter, with soft corners and no bumps or lines between places, so what is under it cannot be counted. The
   *  counters of the first colour are hidden under it; those of the second stand on its top */
  private cover(t: Tray, all = false) {
    const c = C * this.s, m = C * 0.1, [x0, y0] = this.placeXY(0);
    let L = x0 - C / 2 + m, T = y0 - C / 2 + m, R = x0 + (ROW - 0.5) * C - m, B = y0 + 1.5 * C - m;
    // (`all`: one piece over every place of both trays, side by side or one under the other)
    if (all) {
      const xy = Array.from({ length: this.places() }, (_, p) => this.placeXY(p)), xs = xy.map(q => q[0]), ys = xy.map(q => q[1]);
      L = Math.min(...xs) - C / 2 + m; R = Math.max(...xs) + C / 2 - m; T = Math.min(...ys) - C / 2 + m; B = Math.max(...ys) + C / 2 - m;
    }
    const corners: [number, number][] = [[L, T], [R, T], [R, B], [L, B]];
    // (the outline on the table, as x across and z towards the front; each corner rounded)
    const pts = corners.map(([x, y]) => { const q = this.P(x, y); return new THREE.Vector2(q.x, q.z); }), r = c * 0.18, shape = new THREE.Shape();
    pts.forEach((q, i) => {
      const a = pts[(i + pts.length - 1) % pts.length], b = pts[(i + 1) % pts.length];
      const qa = q.clone().add(a.clone().sub(q).normalize().multiplyScalar(r)), qb = q.clone().add(b.clone().sub(q).normalize().multiplyScalar(r));
      if (i === 0) shape.moveTo(qa.x, qa.y); else shape.lineTo(qa.x, qa.y);
      shape.quadraticCurveTo(q.x, q.y, qb.x, qb.y);
    });
    shape.closePath();
    const bevel = c * 0.05, h = this.clothUp() - 2 * bevel;
    // (extruded downwards from its top once turned flat: its top face looks up)
    const geo = new THREE.ExtrudeGeometry(shape, { depth: h, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 3, curveSegments: 6 }).rotateX(Math.PI / 2);
    if (this.fade) { this.fade.m.removeFromParent(); this.fade = null; }
    this.mat.cloth ??= new THREE.MeshStandardMaterial({ color: 0xf3e5c6, roughness: 0.95, transparent: true });
    (this.mat.cloth as THREE.MeshStandardMaterial).opacity = 1;
    const cl = new THREE.Mesh(geo, this.mat.cloth);
    cl.position.y = TY + c * 0.1 + bevel + h; cl.castShadow = true; cl.receiveShadow = true;
    t.g.add(cl); t.cloth = cl;
    for (const k of t.at) if (k && (all || k.c === 'a')) k.g.visible = false;
    if (all) for (const cs of t.cased ?? []) if (cs) cs.visible = false;
  }
  /** the cloth lifts and fades (`dur` seconds), and the counters under it stand in the open */
  private lift(t: Tray, cl: THREE.Mesh, dur: number) {
    for (const k of t.at) if (k) k.g.visible = true;
    for (const cs of t.cased ?? []) if (cs) cs.visible = true;
    this.go(cl, cl.position.clone().add(new THREE.Vector3(0, C * this.s * 0.8, 0)), dur);
    this.fade = { m: cl, t0: this.now, dur };
    this.changed();
  }
  /** a cloth is on the tray (for the tests and the play-through driver) */
  get covered() { return !!this.tray?.cloth; }
  /** the first half of a try: the pink counters slide away as in `moreOff` (every pin goes), then a cloth lifts
   *  and fades and the counters under it stand in the open. With no cloth it is `moreOff` */
  async uncover() {
    const t = this.tray; if (!t) return;
    const off = this.moreOff(), cl = t.cloth;
    if (!cl) return off;
    t.cloth = null;
    this.clothGoneAt = this.now + 1.05;
    this.later(450, () => this.lift(t, cl, 0.6));
    await this.wait(1110);
  }
  /** the cloth lifts and fades (`over` seconds), and the counters under it stand in the open. With no cloth it
   *  does nothing; it never comes back on the same tray. Toppers asked for meanwhile wait until it has gone */
  async clothOff(over = 0.6) {
    const t = this.tray, cl = t?.cloth; if (!t || !cl) return;
    const dur = Math.max(0.6, Math.min(over, 1));
    t.cloth = null;
    this.clothGoneAt = this.now + dur;
    this.lift(t, cl, dur);
    await this.wait(dur * 1000 + 60);
  }
  /** two trays, the second a tray of its own (`trayGoes`): it slides away whole, its counters riding on it, to the
   *  side trays leave by, and is kept off the table. Its places are empty at once, so toppers, lights and what is
   *  left over see the first tray only; the lights go, and so do the numbers no longer true of the table (the
   *  second tray's and the one of all the counters; the first tray's stays). While it is away, or with no such
   *  tray, it does nothing. Called while the trays are still sliding in, it leaves from where it is. `dim`: the
   *  number of all the counters stays, dimmed, for a take-away said from it (`known('ab', null)` takes it away) */
  async trayOff(over = 1, dim = false) {
    const t = this.tray, b = t?.b; if (!t || !b || t.away) return;
    this.unmark(); this.unpin(p => p.id === 'k-b' || (!dim && p.id === 'k-ab'));
    const all = this.pins.find(p => p.id === 'k-ab');
    if (all) this.pin({ ...all, dim: true });
    t.away = t.at.filter((k, p): k is Counter => !!k && p >= 10);
    // (each keeps its place, to come back to it)
    for (const k of t.away) t.at[k.place] = null;
    // (out of the tray's group at once: the friends keep clear of the tray, not of a tray that has gone)
    this.root.attach(b);
    const dur = Math.max(0.6, Math.min(over, 1.6));
    this.go(b, new THREE.Vector3(2.4, 0, 0), dur);
    this.changed();
    await this.wait(dur * 1000 + 60);
  }
  /** the second tray comes again (`over`), with the same counters in the same places; toppers lift and the rings
   *  go. One call, so that a line's pictures all at once still find it whole. No cloth comes back and no number
   *  stands again. When it is on the table already, only the toppers lift */
  async trayAgain(over = 1) {
    const t = this.tray; if (!t) return;
    const topped = t.loose.length > 0 || t.at.some(k => !!k?.top);
    void this.topOff();
    this.unmark();
    const b = t.b, back = t.away;
    if (!b || !back) { await this.wait(topped ? 450 : 0); return; }
    t.away = null;
    // (its places are full again at once, whatever is still sliding in)
    for (const k of back) t.at[k.place] = k;
    const dur = Math.max(0.6, Math.min(over, 1.6));
    this.go(b, new THREE.Vector3(0, 0, 0), dur, { done: () => { if (this.tray === t && !t.away) t.g.attach(b); bSfx.thunk(); } });
    this.changed();
    await this.wait(dur * 1000 + 60);
  }
  /** two trays: the place of the counter the last wrong find-it tap was on (null: none yet) */
  missedAt() { return this.missed; }
  /** two trays: the last `n` counters of the first tray (from its last place back) slide off the table together,
   *  as one group, and are kept: to the side trays leave by when the trays stand one under the other (a phone), and
   *  to the left, past the edge of the screen, when they stand side by side (the second tray stands on the right,
   *  and they must not land on it). Their places are empty at once, so a topper, a light or
   *  a red ring in the same line finds only the counters that stay. The first tray's number goes, the rings go,
   *  and the number `pair` stood on the counters that go goes with them. Called while they are still coming back
   *  (`takeAgain`), they leave from where they are. Never takes from the second tray. Resolves, when the slide is
   *  over, with how many seconds it took (`over`: 0.6 to 1.6) */
  async takeOff(n: number, over = 1.2, which: 'last' | 'a' = 'last') {
    const t = this.tray; if (!t) return 0;
    // ('a': the last `n` counters of the first colour, wherever they are, each with its paper case: their places
    // are left bare, with no case, so nothing there reads as still empty)
    const going = t.at.filter((k, p): k is Counter => !!k && (which === 'a' ? k.c === 'a' : p < 10)).slice(-n);
    this.unmark(); this.unpin(p => p.id === 'k-a' || p.id === 'p-go');
    if (!going.length || n <= 0) return 0;
    t.took = [...(t.took ?? []), ...going];
    t.sent = [...new Set([...(t.sent ?? []), ...going])];
    const dur = Math.max(0.6, Math.min(over, 1.6)), by = this.offBy(going.map(k => k.place));
    t.offBy = by;
    for (const k of going) {
      t.at[k.place] = null;
      // (out of the tray's group at once: the friends keep clear of the tray, not of counters that have gone)
      this.root.attach(k.g);
      const cs = which === 'a' ? t.cased?.[k.place] : null;
      if (cs && t.cased) { k.g.attach(cs); t.cased[k.place] = null; }
      this.go(k.g, this.restIn(k.place).add(by), dur, { done: () => { if (t.took?.includes(k)) k.g.visible = false; } });
    }
    this.changed();
    await this.wait(dur * 1000 + 60);
    return dur;
  }
  /** where the counters at these places of the first tray slide to when `takeOff` sends them, from their places,
   *  as one group: on a phone 2.4 to the right, off the screen beside the top tray; side by side to the left, as far
   *  as takes each of them past the screen's left edge by a place */
  private offBy(ps: number[]) {
    if (this.frames !== 2 || this.tall) return new THREE.Vector3(2.4, 0, 0);
    let d = 2.4;
    for (const p of ps) {
      const at = this.restIn(p), a = this.screenOf(at), b = this.screenOf(at.clone().add(new THREE.Vector3(-2.4, 0, 0)));
      // (how far across the screen a metre to the left goes, at this place's depth)
      const px = (a.x - b.x) / 2.4;
      if (px > 0) d = Math.max(d, a.x / px + C * this.s);
    }
    return new THREE.Vector3(-d, 0, 0);
  }
  /** two trays: toppers lift and the rings go, and the counters `takeOff` sent come back to their own places
   *  (`over`), which are full again at once, whatever is still sliding. One call, so that a line's pictures all at
   *  once still find them there. No number stands again, and the number `pair` left on the counters that stayed
   *  goes. With nothing away, only the toppers lift */
  async takeAgain(over = 1) {
    const t = this.tray; if (!t) return;
    const topped = t.loose.length > 0 || t.at.some(k => !!k?.top);
    void this.topOff();
    this.unmark(); this.unpin(p => p.id === 'p-go' || p.id === 'p-stay');
    const back = t.took;
    if (!back?.length) { await this.wait(topped ? 450 : 0); return; }
    t.took = null;
    for (const k of back) { t.at[k.place] = k; k.g.visible = true; }
    const dur = Math.max(0.6, Math.min(over, 1.6));
    back.forEach((k, i) => this.go(k.g, this.restIn(k.place), dur, { done: () => { if (this.tray === t && t.at[k.place] === k) t.g.attach(k.g); if (!i) bSfx.thunk(); } }));
    this.changed();
    await this.wait(dur * 1000 + 60);
  }
  /** two trays: a ten pair on the first tray. Yellow rings on its last `n` counters with the number `n` on the
   *  middle of their places, and the number 10 − n on the counters that stay; null: the rings and both numbers go.
   *  `takeOff` takes the first number with its counters; the second stays on the counters that stayed until the
   *  first tray's own number comes (`known('a', …)`), `takeAgain`, new trays or `clear` */
  pair(n: number | null) {
    this.unmark(); this.unpin(p => p.id === 'p-go' || p.id === 'p-stay');
    const t = this.tray;
    if (n == null || !t) return;
    const on = t.at.map((k, p) => (k && p < 10 ? p : -1)).filter(p => p >= 0), go = on.slice(-n), stay = on.slice(0, Math.max(0, on.length - n));
    // (on the middle of the places, at a counter's top: not above them, where it would stand over the row behind)
    const mid = (ps: number[]) => { const xy = ps.map(p => this.placeXY(p)), at = this.P(xy.reduce((s, q) => s + q[0], 0) / xy.length, xy.reduce((s, q) => s + q[1], 0) / xy.length); at.y = TY + C * this.s * 0.42; return at; };
    this.ringPlaces(go);
    if (go.length) { const at = mid(go); this.pin({ id: 'p-go', text: String(n), kind: 'tick', big: true, c: 'a', at: () => at }); }
    if (stay.length) { const at = mid(stay); this.pin({ id: 'p-stay', text: String(TEN_PLACES - n), kind: 'tick', big: true, c: 'a', at: () => at }); }
    bSfx.tink();
  }
  /** the counters that have gone from the tray, standing in front or aside */
  private goneOnes() { const t = this.tray; return t ? t.spare.filter(k => k.went) : []; }
  /** a counter of the second colour hops off the tray to the `j`th place in front, leaving its place empty at once */
  private hopOff(k: Counter, j: number) {
    const t = this.tray; if (!t) return;
    if (k.place >= 0) t.at[k.place] = null;
    k.place = -1; k.went = j; k.n = undefined;
    this.root.attach(k.g); t.spare.push(k);
    const [x, y] = this.spareXY(j - 1), to = this.P(x, y); to.y = TY + C * this.s * 0.02;
    this.go(k.g, to, HOP, { arc: C * this.s * 0.7, done: () => bSfx.clack() });
    this.changed();
  }
  /** a yellow ring and the number `n` come onto a counter that has gone; the tray's number turns into `n` when it
   *  has just hopped and the number is standing */
  private numberGone(k: Counter, n: number, hopped: boolean) {
    this.unmark(); this.ring(this.root, k.g.position, false);
    k.n = n;
    this.pin({ id: `o${k.went}`, text: String(n), kind: 'tick', big: true, at: () => { const at = k.g.position.clone(); at.y = TY + C * this.s * 0.42; return at; } });
    if (hopped && this.pins.some(p => p.id === 'k-ab')) this.trayNumber(n);
    bSfx.tick(Math.min(8, k.went ?? 1));
  }
  /** the number of counters on the tray, over the middle of its far edge, in no colour */
  private trayNumber(n: number, id = 'k-ab') {
    // (two trays of their own on a phone, one under the other: in the gap between them, at their right, clear of
    // every counter and of the cloth; on a wide screen the middle of the far edge is between the two trays)
    const at = this.trayGoes && this.tall ? this.over(this.P(MID_X + (ROW * C) / 2 + 30, TOP + 2 * C + STACK_GAP / 2))
      : this.over(this.P(MID_X, this.placeXY(0)[1] - C * 0.5 - 16));
    this.pin({ id, text: String(n), kind: 'tick', big: true, at: () => at });
  }
  /** the `j`th counter to go (the second colour's, in turn from the last place) hops off to its place in front if
   *  it is still on the tray; `over` seconds on, and never before it has landed, a ring and the number `n` come
   *  onto it. Called for one in front already, it only rings it and sets its number */
  back(j: number, n: number, over = 0) {
    const t = this.tray; if (!t) return Promise.resolve();
    let k = t.spare.find(x => x.went === j), hopped = false;
    if (!k) {
      const p = this.own('b').filter(q => t.at[q]!.g.visible).at(-1);
      if (p == null) return Promise.resolve();
      k = t.at[p]!; this.hopOff(k, j); hopped = true;
    }
    const one = k, seq = (one.seq = ++this.seq), ms = Math.max(over, hopped ? HOP : 0) * 1000;
    if (!ms) { this.numberGone(one, n, false); return Promise.resolve(); }
    return new Promise<void>(res => this.later(ms, () => { if (this.tray === t && one.seq === seq && one.went === j) this.numberGone(one, n, hopped); res(); }));
  }
  /** the tray as it was before any counter went, in the open: toppers lift, counters that have gone come to their
   *  places again and lose their numbers (when they have gone for good, `away` new ones come), and the tray's
   *  number is `start`. Called when the tray is already so, it only puts the number there */
  async again(start: number, away: number) {
    const t = this.tray; if (!t) return;
    void this.topOff();
    this.unmark(); this.unpin(p => /^[oe]\d/.test(p.id));
    if (t.cloth) { const cl = t.cloth; t.cloth = null; this.lift(t, cl, 0.4); }
    // (the last to go into the first empty place: they are all alike)
    const gone = this.goneOnes().sort((a, b) => b.went! - a.went!), free = this.empties();
    t.spare = t.spare.filter(k => !k.went);
    gone.forEach((k, i) => {
      const p = free[i]; if (p == null) { k.g.removeFromParent(); return; }
      t.g.attach(k.g); k.went = undefined; k.n = undefined; k.seq = ++this.seq; k.place = p; t.at[p] = k;
      this.go(k.g, this.restIn(p), 0.5, { arc: C * this.s * 0.5, done: () => bSfx.clack() });
    });
    t.counted = 0;
    const missing = away - this.own('b').length;
    if (missing > 0) void this.more(missing);
    this.trayNumber(start); bSfx.tink();
    await this.wait(gone.length || missing > 0 ? 620 : 0);
  }
  /** the counters that have gone slide, with their numbers and in the order they went, well clear of the band in
   *  front where toppers with no counter lie: beside the tray on a wide screen, and on a phone in a row of their
   *  own further to the front. They can still be tapped there */
  async aside(over = 0.6) {
    const gone = this.goneOnes().sort((a, b) => a.went! - b.went!), dur = Math.max(0.6, Math.min(over, 1.2));
    this.unmark();
    gone.forEach((k, i) => {
      const [x, y] = this.tall ? [MID_X + (i - (gone.length - 1) / 2) * C, TOP + this.depth() + FRONT_GAP + LOOSE * C + C / 2 + 8] : [MID_X + (ROW * C) / 2 + 0.58 * C + 12 + C / 2, TOP + (i + 0.5) * 0.9 * C];
      const to = this.P(x, y); to.y = TY + C * this.s * 0.02;
      this.go(k.g, to, dur, { arc: C * this.s * 0.3 });
    });
    if (gone.length) await this.wait(dur * 1000 + 60);
  }
  /** two frames as two trays: `a` counters of the first colour in the first tray's first places, and `b` of the
   *  second colour in the second tray's own first places (either may be 0). The tray before leaves at once, as in
   *  `trayIn`, and everything is in its place before the slide, so a picture of the same line finds it there.
   *  `moved`: they come as they were left after a move over, the last counter of the second colour in the first
   *  tray's empty place and kept as the counter that moved. 'cloth': the first tray comes under the flat cloth,
   *  over all ten of its places, so its outline says nothing of how many counters it hides */
  async trays(a: number, b: number, over = 0, how: boolean | 'cloth' = false) {
    const moved = how === true;
    this.leave(0.7);
    const t = this.makeTray(); this.tray = t;
    const put = (c: 'a' | 'b', p: number) => { const k = this.makeCounter(c, p >= 10 && t.b ? t.b : t.g); k.place = p; k.g.position.copy(this.restIn(p)); t.at[p] = k; };
    for (let i = 0; i < Math.min(a, 10); i++) put('a', i);
    if (this.frames === 2) for (let i = 0; i < Math.min(b, 10); i++) put('b', 10 + i);
    const k = moved && this.frames === 2 && a < 10 && b > 0 ? t.at[10 + Math.min(b, 10) - 1] : null;
    if (k) { t.at[k.place] = null; t.at[a] = k; k.place = a; k.moved = true; k.g.position.copy(this.restIn(a)); }
    t.open = this.empties();
    if (how === 'cloth') this.cover(t);
    await this.slideIn(t, over);
  }
  /** paper cases: two trays slide in as `trays` does (any trays there leave at once), a paper case in each place
   *  from 0 to `whole` − 1 (the first tray's ten, then the other tray's first ones), `made` counters of the first
   *  colour in the first cases, and with `filled` one of the second colour in every other case. `cloth`: they come
   *  under one flat cloth over both trays, so neither the cases nor the counters can be counted (`clothOff`) */
  async casesIn(whole: number, made: number, over = 0, filled = false, cloth = false) {
    this.leave(0.7);
    const t = this.makeTray(); this.tray = t;
    t.cased = t.at.map((_, p) => (p < whole ? this.makeCase(t.g, p) : null));
    for (let p = 0; p < Math.min(whole, this.places()); p++) {
      if (p >= made && !filled) continue;
      const k = this.makeCounter(p < made ? 'a' : 'b', t.g); k.place = p; k.g.position.copy(this.restIn(p)); t.at[p] = k;
    }
    t.open = this.empties();
    if (cloth) this.cover(t, true);
    await this.slideIn(t, over);
  }
  /** one paper case on a place, standing under where a counter rests */
  private makeCase(parent: THREE.Object3D, p: number) {
    const c = C * this.s, g = new THREE.Group(), cup = new THREE.Mesh(this.geo.case, this.mat.case), foot = new THREE.Mesh(this.geo.caseFoot, this.mat.case);
    cup.position.y = c * 0.085; foot.position.y = c * 0.002; cup.receiveShadow = true; foot.receiveShadow = true;
    g.add(cup, foot); g.position.copy(this.placeAt(p)); g.position.y = TY + c * 0.125;
    parent.add(g);
    return g;
  }
  /** a tray that has just been made slides onto the table (`over`: it takes that many seconds, 0.9 to 1.6) */
  private async slideIn(t: Tray, over: number) {
    const dur = Math.max(0.9, Math.min(over, 1.6));
    t.g.position.set(-2.2, 0, 0);
    this.go(t.g, new THREE.Vector3(0, 0, 0), dur, { done: () => bSfx.thunk() });
    this.changed();
    await this.wait(Math.max(dur, over) * 1000 + 60);
  }
  /** one more counter of the second colour slides onto the second tray, into its next empty place. Unlike `more`,
   *  the lights and the count's numbers stay (the lesson changes that tray's known number as it lands) */
  async oneMore(over = 0) {
    const t = this.tray, p = this.empties().find(q => q >= 10);
    if (!t || p == null) return;
    const k = this.makeCounter('b', t.g), to = this.restIn(p);
    k.place = p; t.at[p] = k; t.open = this.empties();
    // (it may slide a little slower, to end with the words about it: 1.5 times at most)
    const slide = Math.max(0.5, Math.min(0.75, over));
    k.g.position.copy(to).add(new THREE.Vector3(1.6, 0, 0.3));
    this.go(k.g, to, slide, { arc: 0.07, done: () => bSfx.clack() });
    this.changed();
    await this.wait(slide * 1000 + 60);
  }
  /** two trays: the counter in place `from` lifts and crosses in an arc into the first tray's first empty place,
   *  and is kept as the counter that moved. The table changes at once, before the slide, so a picture of the same
   *  line finds it on the first tray. The known numbers go as it lifts (they were the trays' before the move), and
   *  the light that was on goes as it lands. Returns the slide's seconds (0: nothing moved). (`delay`: it lifts
   *  that many seconds from now; `keep`: the other rings stay, and only one on the place it lands in goes) */
  private moveOne(from: number, over = 0, delay = 0, keep = false) {
    const t = this.tray, k = t?.at[from], to = this.empties().find(p => p < 10);
    if (!t || !k || to == null) return 0;
    t.at[from] = null; t.at[to] = k; k.place = to; k.moved = true; t.open = this.empties();
    this.unpin(p => p.id.startsWith('k-'));
    const at = this.placeAt(to), lit = this.marks.filter(m => !keep || (Math.abs(m.position.x - at.x) < 1e-6 && Math.abs(m.position.z - at.z) < 1e-6)), slide = Math.max(MOVE_S, Math.min(MOVE_MOST, over));
    this.go(k.g, this.restIn(to), slide, { delay, arc: C * this.s * 0.9, done: () => { bSfx.clack(); for (const m of lit) m.removeFromParent(); this.marks = this.marks.filter(m => !lit.includes(m)); } });
    this.landsAt = Math.max(this.landsAt, this.now + delay + slide);
    this.changed();
    return slide;
  }
  /** two trays: up to `n` counters of the second colour move over, the last on the second tray first, one after
   *  another into the first tray's empty places in order, never more than it has room for. The table changes at
   *  once for all of them. A light that was on goes as the last lands. `over` stretches the gaps between them
   *  first, then each slide a little. Returns the seconds until the last has landed (0: nothing moved) */
  private moveSome(n: number, over = 0) {
    const ps = this.movable().slice(0, Math.max(0, Math.min(n, this.empties().filter(p => p < 10).length)));
    if (ps.length <= 1) return this.moveOne(ps[0] ?? -1, over);
    const gap = Math.max(0.35, Math.min(0.9, (over - MOVE_S) / (ps.length - 1)));
    const slide = Math.max(MOVE_S, Math.min(MOVE_S * 1.5, over - (ps.length - 1) * gap));
    ps.forEach((p, i) => this.moveOne(p, slide, i * gap, i < ps.length - 1));
    return (ps.length - 1) * gap + slide;
  }
  /** two trays: the last counter of the second colour on the second tray moves over into the first tray's empty
   *  place (`over`: it may take up to MOVE_MOST seconds). Nothing moves when there is no empty place or no counter.
   *  (`n`: that many move, one after another, as in moveSome) */
  async moveOver(over = 0, n = 1) {
    const s = this.moveSome(n, over);
    if (s) await this.wait(s * 1000 + 60);
  }
  /** how long until the last counter now moving over has landed, in seconds */
  private landing() { return Math.max(0, this.landsAt - this.now); }
  async fill(n: number, over = 0) {
    const t = this.tray; if (!t) return;
    const ps = this.empties().slice(0, n), gap = Math.max(0.12, Math.min(0.6, (over - 0.5) / Math.max(1, ps.length - 1)));
    ps.forEach((p, i) => {
      const k = this.makeCounter('a', t.g), to = this.restIn(p);
      k.place = p; t.at[p] = k;
      k.g.position.copy(to).add(new THREE.Vector3(0, 0.5, 0)); k.g.visible = false;
      this.later(i * gap * 1000, () => { k.g.visible = true; });
      this.go(k.g, to, 0.42, { delay: i * gap, done: () => bSfx.clack() });
    });
    t.open = this.empties();
    await this.wait(Math.max(0, ps.length - 1) * gap * 1000 + 480);
  }
  /** (`from` 'other': the second tray's empty places first, then the first tray's; 'first' is 'top'. `together`:
   *  every counter of the call slides in at once and lands at once, with one sound, so nothing looks like a count) */
  async more(n: number, over = 0, from: 'top' | 'bottom' | 'first' | 'other' = 'top', together = false) {
    const t = this.tray; if (!t) return;
    this.unmark(); this.unpin(p => p.id.startsWith('e'));
    const free = this.empties(), order = from === 'bottom' ? [...free.filter(p => p % 10 >= ROW), ...free.filter(p => p % 10 < ROW)]
      : from === 'other' ? [...free.filter(p => p >= 10), ...free.filter(p => p < 10)] : free;
    const show = Math.max(0, Math.min(n, order.length + MOST_SPARE - t.spare.length));
    const gap = together ? 0 : Math.max(0.22, Math.min(0.9, (over - 0.5) / Math.max(1, show - 1)));
    // (one counter alone may slide a little slower, to end with the words about it: 1.5 times at most)
    const slide = show === 1 || together ? Math.max(0.5, Math.min(0.75, over)) : 0.5;
    for (let j = 0; j < show; j++) {
      const p = order[j], k = this.makeCounter('b', p == null ? this.root : t.g);
      let to: THREE.Vector3;
      if (p != null) { k.place = p; t.at[p] = k; to = this.restIn(p); }
      else { const [x, y] = this.spareXY(t.spare.length); to = this.P(x, y); to.y = TY + C * this.s * 0.02; t.spare.push(k); }
      k.g.position.copy(to).add(new THREE.Vector3(1.6, 0, 0.3)); k.g.visible = false;
      this.later(j * gap * 1000, () => { k.g.visible = true; });
      this.go(k.g, to, slide, { delay: j * gap, arc: 0.07, ...(together && j ? {} : { done: () => bSfx.clack() }) });
    }
    // (a silly number is acted out up to a cap, and says the rest in words)
    if (n > show) this.pin({ id: 'many', text: `${n} buns`, kind: 'word', at: () => this.over(this.P(MID_X, TOP + this.depth() + FRONT_GAP + 2 * SPARE_ROW * C + 8)) });
    this.changed();
    await this.wait(Math.max(0, show - 1) * gap * 1000 + slide * 1000 + 60);
  }
  async moreOff() {
    const t = this.tray; if (!t) return;
    this.unmark(); this.unpin(() => true);
    const gone = [...t.at.filter((k): k is Counter => !!k && k.c === 'b'), ...t.spare];
    if (!gone.length) return;
    // (the places are empty at once, whatever is still sliding away)
    t.at = t.at.map(k => (k && k.c === 'b' ? null : k)); t.spare = []; t.counted = 0;
    for (const k of gone) this.go(k.g, k.g.position.clone().add(new THREE.Vector3(1.6, 0, 0.3)), 0.45, { done: () => k.g.removeFromParent() });
    await this.wait(500);
  }
  /** the counters with no place slide away, the last one that came first; the ones in the tray stay. Given
   *  `over` seconds they go one after another to fill it, never quicker than all together. The lights go too */
  async spareOff(over = 0) {
    const t = this.tray; if (!t) return;
    this.unmark(); this.unpin(p => p.id === 'many' || /^o\d/.test(p.id));
    const gone = [...t.spare].reverse();
    if (!gone.length) return;
    // (they are no longer beside the tray at once, whatever is still sliding away)
    t.spare = [];
    const slide = 0.45, gap = Math.max(0, Math.min(0.5, (over - slide) / Math.max(1, gone.length - 1)));
    gone.forEach((k, j) => this.go(k.g, k.g.position.clone().add(new THREE.Vector3(1.6, 0, 0.3)), slide, { delay: j * gap, done: () => k.g.removeFromParent() }));
    await this.wait((gone.length - 1) * gap * 1000 + slide * 1000 + 50);
  }
  /** `n` small things (marshmallows) come one after another, one onto each counter that has none, in the
   *  order of the places; one with no counter stops in the rows in front. The count numbers go. With `order`
   *  'b' the second colour's counters get theirs first, and then the first colour's; with 'last' they go onto the
   *  last counters, from the last place back, so the counters left with none are the first ones. With `together`
   *  they all land at once, in one drop of `over` seconds (0.4 to 0.8), with one sound */
  async top(n: number, over = 0, order: 'a' | 'b' | 'last' = 'a') {
    // (a cloth that is lifting goes first: with the voice off a try's cloth and its toppers are asked for at once)
    const hold = this.clothGoneAt - this.now;
    if (hold > 0) await this.wait(hold * 1000);
    const t = this.tray; if (!t) return;
    this.unmark(); this.unpin(p => p.id.startsWith('e'));
    t.topped = true;
    const bare = this.bares().map(p => t.at[p]!), c = C * this.s;
    // (a stable sort: within each colour the order of the places stays)
    if (order === 'b') bare.sort((x, y) => (x.c === y.c ? 0 : x.c === 'b' ? -1 : 1));
    if (order === 'last') bare.reverse();
    const show = Math.max(0, Math.min(n, bare.length + MOST_SPARE - t.loose.length));
    const drop = this.together ? Math.max(0.4, Math.min(over || 0.5, 0.8)) : 0.4;
    const gap = this.together ? 0 : Math.max(0.05, Math.min(0.5, (over - 0.45) / Math.max(1, show - 1)));
    for (let j = 0; j < show; j++) {
      const k = bare[j], m = this.makeTopper();
      let to: THREE.Vector3;
      // (a cherry is round, so it rests a little higher than a marshmallow, on a counter and on the table; a chip's
      // base rests where a marshmallow's does)
      if (k) { k.top = m; k.g.add(m); to = new THREE.Vector3(0, c * (this.cherry ? 0.59 : this.chip ? 0.545 : this.raisin ? 0.54 : this.berry ? 0.58 : 0.53), 0); }
      else { const [x, y] = this.looseXY(t.loose.length); to = this.P(x, y); to.y = TY + c * (this.cherry ? 0.15 : this.chip ? 0.105 : this.raisin ? 0.08 : this.berry ? 0.14 : 0.09); this.root.add(m); t.loose.push(m); }
      m.position.copy(to).add(new THREE.Vector3(0, 0.45, 0)); m.visible = false;
      this.later(j * gap * 1000, () => { m.visible = true; });
      this.go(m, to, drop, { delay: j * gap, done: this.together && j > 0 ? undefined : () => bSfx.clack() });
    }
    // (a silly number is acted out up to a cap, and says the rest in words)
    // (the card lies on the table in front of the row, not held up: held up, it stood over the row)
    if (n > show) this.pin({ id: 'many', text: `${n} ${this.topper}`, kind: 'word', at: () => { const at = this.P(MID_X, TOP + this.depth() + FRONT_GAP + LOOSE * C + (this.tall ? 30 : 44)); at.y = TY + 0.02; return at; } });
    this.changed();
    await this.wait(Math.max(0, show - 1) * gap * 1000 + drop * 1000 + 60);
  }
  /** (`order`: as in `top`) */
  dress(n: number, over = 0, order: 'a' | 'b' | 'last' = 'a') { return this.top(n, over, order); }
  async topOff() {
    const t = this.tray; if (!t) return;
    this.unmark(); this.unpin(p => p.id === 'many');
    const gone = [...t.loose];
    for (const k of t.at) if (k?.top) { gone.push(k.top); k.top = null; }
    // (they are no longer there at once, whatever is still lifting away)
    t.loose = []; t.topped = false;
    if (!gone.length) return;
    for (const m of gone) this.go(m, m.position.clone().add(new THREE.Vector3(0, 0.5, 0)), 0.4, { done: () => m.removeFromParent() });
    await this.wait(450);
  }
  /** the places whose counter has nothing on top, and the second colour's counters the child has not counted yet */
  private bares() { const t = this.tray; return t ? t.at.map((k, p) => (k && !k.top ? p : -1)).filter(p => p >= 0) : []; }
  private uncounted(c: 'a' | 'b' = 'b') { const t = this.tray; return t ? t.at.map((k, p) => (k && k.c === c && !k.n ? p : -1)).filter(p => p >= 0) : []; }
  /** the places of one colour's counters, in order */
  private own(c: 'a' | 'b') { const t = this.tray; return t ? t.at.map((k, p) => (k?.c === c ? p : -1)).filter(p => p >= 0) : []; }
  /** two trays: the places of the counters whose partner place (the same place on the other tray) has a counter
   *  too, and of those whose partner place is empty */
  private paired() { const t = this.tray; return t ? t.at.map((k, p) => (k && t.at[partner(p)] ? p : -1)).filter(p => p >= 0) : []; }
  private unpaired() { const t = this.tray; return t ? t.at.map((k, p) => (k && !t.at[partner(p)] ? p : -1)).filter(p => p >= 0) : []; }
  /** the second tray's empty places whose partner on the first tray has a counter of the first colour */
  private toMatch() { const t = this.tray; return t ? this.empties().filter(p => p >= 10 && t.at[partner(p)]?.c === 'a') : []; }
  /** these counters hop where they stand, a small jump and back into their places */
  private hop(ps: number[]) { const t = this.tray; if (t) for (const p of ps) { const k = t.at[p]; if (k) this.go(k.g, this.restIn(p), 0.45, { arc: C * this.s * 0.4 }); } }
  /** two trays: the places of the counters that moved over, and the second tray's counters of the second
   *  colour, the last first (any of them may be moved over; "Show me" moves the last) */
  private movedOnes() { const t = this.tray; return t ? t.at.map((k, p) => (k?.moved ? p : -1)).filter(p => p >= 0) : []; }
  private movable() { return this.own('b').filter(p => p >= 10).reverse(); }
  /** ('missed': the counter the last find-it tap missed, and its partner on the other tray. Two trays: 'gap' the
   *  first tray's empty places, 'first' and 'second' every counter on that tray, 'moved' the counter that moved
   *  over, which hops) */
  light(what: Lit | 'ab' | 'pairs' | 'odd' | 'missed' | 'gap' | 'first' | 'second' | 'firstB' | 'moved' | 'gone' | 'every' | 'sign' | 'under1' | 'under2' | 'cases') {
    this.unmark();
    // (a part of the sum lit at its words goes out with the next light)
    if (this.sum?.parts?.some(x => x.hot)) { this.sum = { ...this.sum, parts: this.sum.parts.map(x => ({ t: x.t, ...(x.c ? { c: x.c } : {}) })) }; this.pin(this.sum); }
    // ('sign': the take-away sum's minus sign alone glows, at "take away", and every counter's light goes)
    if (what === 'sign') { if (this.sum?.parts) { this.sum = { ...this.sum, parts: this.sum.parts.map(x => (x.t === '−' ? { ...x, hot: true } : x)) }; this.pin(this.sum); bSfx.tink(); } return; }
    // ('under1', 'under2': the take-away card's first or second row (`writeTake`'s `under`) is written as it is
    // said, if it is not there yet, and the number it is about glows: the number that went, then the answer. The
    // counters are ringed as 'first' and as 'ab')
    if ((what === 'under1' || what === 'under2') && this.sum?.parts && this.takeRows) {
      const row = what === 'under1' ? 1 : 2, hot = what === 'under1' ? 2 : 4;
      this.takeShown = Math.max(this.takeShown, row);
      // (the player joins the strings of `under` with an equals sign, so the rows written go in one string, a wide
      // space between them)
      const under = this.takeRows.slice(0, this.takeShown).join('\u2003\u2003');
      this.sum = { ...this.sum, parts: this.sum.parts.map((x, i) => (i === hot ? { ...x, hot: true } : x)), ...(under ? { under: [under] } : {}) };
      this.pin(this.sum);
      what = what === 'under1' ? 'first' : 'ab';
    }
    const t = this.tray; if (!t || !what) return;
    // ('gone': each counter that has gone, in front or aside; 'every': those and every counter on the tray)
    if (what === 'gone' || what === 'every') {
      if (what === 'every') this.ringPlaces(t.at.map((k, p) => (k && k.g.visible ? p : -1)).filter(p => p >= 0));
      for (const k of this.goneOnes()) this.ring(this.root, k.g.position, false);
      bSfx.tink();
      return;
    }
    const all = t.at.map((_, p) => p);
    // (nothing under a cloth is lit)
    const seen = (ps: number[]) => ps.filter(p => (!t.at[p] || t.at[p]!.g.visible) && t.cased?.[p]?.visible !== false);
    this.ringPlaces(seen(what === 'all' ? all : what === 'top' ? all.filter(p => p % 10 < ROW) : what === 'bottom' ? all.filter(p => p % 10 >= ROW)
      : what === 'cases' ? all.filter(p => !!t.cased?.[p]) : what === 'empty' ? this.empties() : what === 'ab' ? all.filter(p => t.at[p]) : what === 'pairs' ? this.paired() : what === 'odd' ? this.unpaired()
      : what === 'missed' ? (this.missed == null ? [] : [this.missed, partner(this.missed)])
      : what === 'gap' ? this.empties().filter(p => p < 10) : what === 'first' ? all.filter(p => p < 10 && t.at[p]) : what === 'second' ? all.filter(p => p >= 10 && t.at[p])
      : what === 'firstB' ? all.filter(p => p < 10 && t.at[p]?.c === 'b')
      : what === 'moved' ? this.movedOnes() : all.filter(p => t.at[p]?.c === what)));
    // (the counter with no partner, or the one that moved, hops as it is lit, under a yellow ring: what matters
    // most must not look like a mistake, so it has no red ring and no shake)
    if (what === 'odd') this.hop(this.unpaired());
    if (what === 'moved') this.hop(this.movedOnes());
    bSfx.tink();
  }
  /** the sum's number in a colour glows as it is said, the first one in that colour (it goes out with the next
   *  light); the rings on the counters stay */
  lightSum(c: 'a' | 'b') {
    if (!this.sum?.parts) return;
    const i = this.sum.parts.findIndex(x => x.c === c);
    if (i < 0) return;
    this.sum = { ...this.sum, parts: this.sum.parts.map((x, j) => (j === i ? { ...x, hot: true } : x)) };
    this.pin(this.sum);
    bSfx.tink();
  }
  /** (`from`: the count goes on from this number, so the `k`th place gets `from + k`) */
  point(k: number, from = 0) {
    const t = this.tray, p = t?.open[k - 1];
    if (!t || p == null) return;
    this.unmark(); this.ringPlaces([p]);
    this.pin({ id: `e${p}`, text: String(from + k), kind: 'tick', big: true, at: () => this.numAt(p) });
    bSfx.tick(Math.min(8, k));
  }
  /** the number 10 stands over the far edge of the first frame (it goes with the count numbers) */
  ten() {
    if (!this.tray) return;
    const [x0, y0] = this.placeXY(0), [x1] = this.placeXY(ROW - 1);
    const at = this.over(this.P((x0 + x1) / 2, y0 - C * 0.5 - 16));
    this.pin({ id: 'e-ten', text: '10', kind: 'tick', big: true, at: () => at });
    bSfx.tink();
  }
  /** a colour's known number stands over the tray's far edge, behind that colour's counters and in their
   *  colour. It stays while the other counters are counted on from it, and goes with the tray or when the sum
   *  is written */
  known(c: 'a' | 'b' | 'ab' | 'cases', n: number | null) {
    // ('ab': the number of every counter on the tray, over the middle of its far edge, in no colour. null: a
    // number goes)
    // (the first tray's own number takes the place of the one `pair` left on the counters that stayed)
    if (c === 'a') this.unpin(p => p.id === 'p-stay');
    if (n == null) { this.unpin(p => p.id === `k-${c}`); return; }
    if (c === 'ab') { if (this.tray) { this.trayNumber(n); bSfx.tink(); } return; }
    // ('cases': how many paper cases there are, where 'ab' stands, in no colour)
    if (c === 'cases') { if (this.tray) { this.trayNumber(n, 'k-cases'); bSfx.tink(); } return; }
    // (once a counter has moved over, a number is a tray's: 'a' the first tray's counters, the one that moved
    // among them, and 'b' the second tray's)
    // (with paper cases, so too once a counter of the second colour is on the first tray)
    const t = this.tray, byTray = this.frames === 2 && (!!t?.at.some(k => k?.moved) || (this.cases && !!t?.at.some((k, p) => p < 10 && k?.c === 'b')));
    const own = byTray && t ? t.at.map((k, p) => (k && (p < 10) === (c === 'a') ? p : -1)).filter(p => p >= 0) : this.own(c), far = own.filter(p => p % 10 < ROW), ps = far.length ? far : own;
    if (!ps.length) return;
    const x = ps.reduce((sum, p) => sum + this.placeXY(p)[0], 0) / ps.length;
    let at = this.over(this.P(x, this.placeXY(0)[1] - C * 0.5 - 16));
    // (two trays, each colour on its own: the number goes with its tray. On a phone, where one stands under the
    // other, it stands at the right of its tray, clear of the tray above and of a count's numbers between them; on
    // a wide screen over its tray's far edge, held higher than a count's numbers that stand there)
    if (this.frames === 2) at = this.tall ? this.over(this.P(MID_X + (ROW * C) / 2 + 30, this.placeXY(Math.floor(ps[0] / 10) * 10)[1] + C * 0.5)) : at.add(new THREE.Vector3(0, C * this.s * 0.8, 0));
    // (the first tray's number, once a counter of the second colour is in it, is in neither colour: in the first
    // colour it would read as that many counters of the first colour)
    this.pin({ id: `k-${c}`, text: String(n), kind: 'tick', big: true, ...(byTray && c === 'a' ? {} : { c }), at: () => at });
    bSfx.tink();
  }
  /** the light goes to the `k`th counter of a colour, in the order of the places, and the number `n` stands
   *  on it (for a count said in a line that goes over counters already on the tray: rule 42) */
  count(k: number, n: number, c: 'a' | 'b' = 'b') {
    const p = this.own(c)[k - 1];
    if (p == null) return;
    this.unmark(); this.ringPlaces([p]);
    this.pin({ id: `e${p}`, text: String(n), kind: 'tick', big: true, at: () => this.numAt(p) });
    bSfx.tick(Math.min(8, k));
  }
  /** a count's numbers and its light go, and no counter is counted any more (a known number stays) */
  uncount() {
    const t = this.tray; if (!t) return;
    this.unmark(); this.unpin(p => /^e\d/.test(p.id));
    t.counted = 0; for (const k of t.at) if (k) k.n = undefined;
  }
  async showLeft() {
    const t = this.tray; if (!t) return;
    this.unmark();
    if (t.topped) {
      // (toppers were asked for: what is left over is each counter with none, or each topper with no counter)
      this.ringPlaces(this.bares(), true);
      for (const m of t.loose) this.ring(this.root, m.position, true);
    } else {
      this.ringPlaces(this.empties(), true);
      for (const k of t.spare) { this.ring(this.root, k.g.position, true); k.shakeUntil = this.now + 0.5; }
    }
    bSfx.tick(0);
    await this.wait(500);
  }
  /** (`under`: lines written under the sum, such as the double and one more. `rows`: how much of it is written
   *  so far, for a sum written as it is said: 1 is the sum without its answer, each one more adds the next line
   *  under it, and the answer comes after the last line; 0 is the first number alone; unset, all of it at once) */
  writeSum(a: number, b: number, under?: string[], rows?: number) {
    // (it stands where the tray's far edge is, and stays there when the tray has gone)
    const at = this.over(this.P(MID_X, TOP - 30)).add(new THREE.Vector3(0, 0.1, 0));
    // (the count numbers on the places go: on a phone a number's card nearly covers the bun under it, and the
    // sum's line names the buns by their colours)
    this.unpin(p => p.id.startsWith('e') || p.id.startsWith('k-'));
    this.takeRows = null; this.takeShown = 0; this.asking = false;
    const lines = under ?? [], upTo = rows ?? lines.length + 2, whole = upTo > lines.length + 1, below = lines.slice(0, Math.max(0, upTo - 1));
    const parts: { t: string; c?: 'a' | 'b' }[] = upTo === 0 ? [{ t: String(a), c: 'a' }] : [{ t: String(a), c: 'a' }, { t: '+' }, { t: String(b), c: 'b' }, ...(whole ? [{ t: '=' }, { t: String(a + b) }] : [])];
    this.sum = { id: 'sum', text: parts.map(x => x.t).join(' '), kind: 'sum', parts, ...(below.length ? { under: below } : {}), at: () => at };
    this.pin(this.sum);
  }
  /** the take-away sum where `writeSum` puts its sum: start − away = what is left, the counters that went in the
   *  second colour and those left in the first. The numbers over the tray go; the numbers on the counters that
   *  went stay, as the count it writes. `then`, a number: it is written up to that piece, so that it can be written
   *  as it is read (1: the start; 2: and the sign; 3: and the number that went; 5: all of it). `then`, true: it is
   *  written whole as a second line under the sum `writeSum` wrote, which stays. `o.away`, `o.left`: the colour
   *  of the number that went and of the answer (null: none), unless told the second colour's and the first's.
   *  `o.under`: rows that go under the card, each written as `light('under1')` or `light('under2')` says it */
  writeTake(start: number, away: number, then: number | boolean = 5, o: { away?: 'a' | 'b'; left?: 'a' | 'b' | null; under?: string[] } = {}) {
    const at = this.over(this.P(MID_X, TOP - 30)).add(new THREE.Vector3(0, 0.1, 0));
    this.unpin(p => p.id.startsWith('e') || p.id.startsWith('k-'));
    this.asking = false;
    if (then === true && this.sum) { this.sum = { ...this.sum, under: [...(this.sum.under ?? []), `${start} − ${away} = ${start - away}`] }; this.pin(this.sum); return; }
    const ca = o.away ?? 'b', cl = o.left === undefined ? 'a' : o.left;
    const all: { t: string; c?: 'a' | 'b' }[] = [{ t: String(start) }, { t: '−' }, { t: String(away), c: ca }, { t: '=' }, { t: String(start - away), ...(cl ? { c: cl } : {}) }];
    this.takeRows = o.under ?? null; this.takeShown = 0;
    const parts = all.slice(0, typeof then === 'number' ? then : 5);
    this.sum = { id: 'sum', text: parts.map(x => x.t).join(' '), kind: 'sum', parts, at: () => at };
    this.pin(this.sum);
  }
  /** a take-away still to be answered, start − away = ?, on a card in no colour where `writeSum` puts its sum.
   *  `moreOff` leaves it, `writeSum` takes its place, and it goes with the trays */
  writeAsk(start: number, away: number) {
    const at = this.over(this.P(MID_X, TOP - 30)).add(new THREE.Vector3(0, 0.1, 0));
    this.asking = true;
    this.sum = { id: 'sum', text: `${start} − ${away} = ?`, kind: 'sum', parts: [{ t: String(start) }, { t: '−' }, { t: String(away) }, { t: '=' }, { t: '?' }], at: () => at };
    this.pin(this.sum);
  }
  /** the tray on the table lets go of it and slides away, with everything on it and beside it */
  private leave(over: number) {
    const t = this.tray; if (!t) return;
    this.tray = null; this.job = null; this.auto++;
    if (this.asking) { this.asking = false; this.sum = null; }
    this.unmark(); this.unpin(() => true);
    const away = new THREE.Vector3(2.4, 0, 0);
    // (a second tray of its own that has gone, or is coming again, is out of the tray's group: it goes too)
    const b = t.b && t.b.parent !== t.g ? [t.b] : [];
    // (counters `takeOff` sent, or that are coming back, are out of the tray's group too: those still away go on
    // the way they went, so that none comes back into sight)
    const gone = new Set<THREE.Object3D>((t.took ?? []).map(k => k.g)), by = t.offBy ?? away;
    const took = (t.sent ?? []).filter(k => k.g.parent !== t.g).map(k => k.g);
    for (const o of [t.g, ...b, ...took, ...t.spare.map(k => k.g), ...t.loose]) this.go(o, o.position.clone().add(gone.has(o) ? by : away), over, { done: () => o.removeFromParent() });
  }
  async clear(over = 0.8) {
    if (!this.tray) return;
    this.leave(Math.max(0.8, over));
    await this.wait(Math.max(0.8, over) * 1000 + 60);
  }
  clearForCard() { this.leave(0.6); }

  // ---------- the child's hands ----------
  /** the next number goes to a place the child (or "Show me") filled */
  private fillOne(p: number) {
    const t = this.tray; if (!t) return;
    const k = this.makeCounter('b', t.g), to = this.restIn(p), n = ++t.counted;
    k.place = p; t.at[p] = k;
    k.g.position.copy(to).add(new THREE.Vector3(0, 0.3, 0));
    this.go(k.g, to, 0.3, { done: () => bSfx.clack() });
    this.unmark(); this.ringPlaces([p]);
    this.pin({ id: `e${p}`, text: String(n), kind: 'tick', big: true, at: () => this.numAt(p) });
    bSfx.tick(Math.min(8, n));
    this.onWord?.(countWord(n));
  }
  /** (`only` 'first': the first tray's empty places only, over when it is full. Resolves with how many places the
   *  child's own taps filled) */
  tapFill(): Promise<void>;
  tapFill(only: 'first'): Promise<number>;
  tapFill(only?: 'first'): Promise<void | number> {
    return new Promise<number>(res => {
      this.unmark();
      if (this.tray) this.tray.counted = 0;
      const j: NonNullable<FrameKit['job']> = { kind: 'fill', ...(only ? { only } : {}), done: () => { this.job = null; this.changed(); this.later(450, () => res(j.own ?? 0)); } };
      this.job = j;
      this.changed();
    });
  }
  tapEmpty() {
    return new Promise<void>(res => {
      this.unmark();
      this.job = { kind: 'find', done: () => { this.job = null; this.changed(); this.later(450, res); } };
      this.changed();
    });
  }
  /** the child's tap on one counter that has nothing on top (a counter that has something shakes) */
  tapBare() {
    return new Promise<void>(res => {
      this.unmark();
      this.job = { kind: 'bare', done: () => { this.job = null; this.changed(); this.later(450, res); } };
      this.changed();
    });
  }
  /** the child's taps count one colour's counters (`c`: the second colour's unless said) on from `from`: each
   *  one tapped gets the next number and its count word; a counter of the other colour, or one already counted,
   *  shakes. A moment after the last one the numbers go, because a question about them follows (rule 13a);
   *  with `keep` they stay, for a line that speaks of them */
  tapCount(from = 0, c: 'a' | 'b' = 'b', keep = false) {
    return new Promise<void>(res => {
      this.unmark();
      if (this.tray) { this.tray.counted = 0; for (const k of this.tray.at) if (k) k.n = undefined; }
      this.job = { kind: 'count', from, c, done: () => { this.job = null; this.changed(); this.later(keep ? 450 : 1300, () => { if (!keep) { this.unmark(); this.unpin(p => /^e\d/.test(p.id)); } res(); }); } };
      this.changed();
    });
  }
  /** the child's one tap to find the second colour's first counter (the one a count that began on the known
   *  number gave that same number). It ends on the first tap on a counter: 'found' when it is that one, which
   *  gets a yellow ring; 'missed' when it is any other, which shakes. "Show me" ends it as 'shown', and the
   *  lesson's next line points the counter out */
  tapSame() {
    return new Promise<Same>(res => {
      this.unmark();
      this.job = { kind: 'same', done: how => { this.job = null; this.changed(); this.later(450, () => res((how ?? 'shown') as Same)); } };
      this.changed();
    });
  }
  /** two trays: the child's taps give each counter of the first colour a partner. A tap on an empty place of the
   *  second tray whose partner has one brings a counter of the second colour there, with the next number and its
   *  count word. Any other tap only shakes what is there, and the first time a short line says why, if the lesson
   *  has one: that tray is the first colour's, or that place has nothing to match. A moment after the last
   *  partner the numbers go, as after a count */
  tapMatch() {
    return new Promise<void>(res => {
      this.unmark();
      if (this.tray) this.tray.counted = 0;
      this.job = { kind: 'match', done: () => { this.job = null; this.changed(); this.later(1300, () => { this.unmark(); this.unpin(p => /^e\d/.test(p.id)); res(); }); } };
      this.changed();
      if (!this.wanted().length) this.job.done();
    });
  }
  /** two trays: the child's one tap to find the counter whose partner place is empty. It ends on the first tap on
   *  a counter: 'found' when it is that one, which gets a yellow ring; 'missed' when it is any other, which shakes.
   *  "Show me" rings it and ends it as 'shown' */
  tapOdd() {
    return new Promise<Same>(res => {
      this.unmark();
      this.job = { kind: 'odd', done: how => { this.job = null; this.changed(); this.later(450, () => res((how ?? 'shown') as Same)); } };
      this.changed();
    });
  }
  /** two trays: the child's tap on any counter of the second colour on the second tray moves it over, as
   *  `moveOver` does, and the job ends when it lands. Any other tap shakes what is there, and the first time a
   *  short line says why, if the lesson has one: the first colour's counters stay on their tray, or the empty
   *  place is where a counter will go. No hand points: which counter moves is the child's to choose, and a second
   *  wrong tap brings "Show me" at once (onStuck). A light that is on stays until the counter lands */
  tapMove() {
    return new Promise<void>(res => {
      this.job = { kind: 'move', miss: 0, done: () => { this.job = null; this.changed(); this.later(MOVE_S * 1000 + 120, res); } };
      this.changed();
      if (!this.wanted().length) this.job.done();
    });
  }
  /** two trays: the child's one tap to find the counter that moved over. It ends on the first tap on a counter:
   *  'found' when it is that one, which gets a yellow ring; 'missed' when it is any other, which shakes. "Show me"
   *  rings it and ends it as 'shown' */
  tapMoved() {
    return new Promise<Same>(res => {
      this.unmark();
      this.job = { kind: 'moved', done: how => { this.job = null; this.changed(); this.later(450, () => res((how ?? 'shown') as Same)); } };
      this.changed();
    });
  }
  /** two trays: each tap on a counter of the second colour on the second tray moves it over into the first tray's
   *  next empty place, as `moveOver` does; its place is taken at the tap, so a tap while one is in the air counts.
   *  The job ends when the first tray is full, once the last has landed. Wrong taps as in `tapMove` (a counter
   *  already moved over only shakes), but the hint hand points at the last counter of the second colour, and a
   *  light on the empty places goes from each as it is filled. "Show me" moves the rest. Resolves with how many
   *  the child's own taps moved */
  tapToFill() {
    return new Promise<number>(res => {
      const j: NonNullable<FrameKit['job']> = { kind: 'moves', miss: 0, own: 0, done: () => { this.job = null; this.changed(); this.later(this.landing() * 1000 + 120, () => res(j.own ?? 0)); } };
      this.job = j;
      this.changed();
      if (!this.wanted().length) j.done();
    });
  }
  /** two trays: from now until `stopMove`, each tap on a counter of the second colour on the second tray moves it
   *  over as in `tapToFill`, while other things (the number keys) wait for the child. Nothing ends it by itself:
   *  how many move is the child's to decide, and a full first tray refuses another (the counter shakes, and the
   *  first time the lesson's `move.full` line, if it has one, says why). Wrong
   *  taps as in `tapMove`. No hand points, and no "Show me" */
  freeMove() {
    this.job = { kind: 'own', miss: 0, own: 0, done: () => {} };
    this.changed();
  }
  /** the taps of `freeMove` end; returns how many counters on the first tray have moved over */
  stopMove() {
    if (this.job?.kind === 'own') { this.job = null; this.changed(); }
    return this.movedOnes().length;
  }
  /** two trays: the child's one tap for what is missing on a first tray that is not full. 'gap': an empty place
   *  of the first tray; 'bun': a counter of the second colour still on the second tray (one more must move): both
   *  ring the empty place, with the bell. Any other tap ends it as 'missed': a counter shakes (the first colour's,
   *  or one that moved over), an empty place of the second tray only ticks. "Show me" rings the empty place:
   *  'shown'. No hand points at it */
  /** (`bun` false: a tap on a counter of the second tray is a miss like any other, not the 'bun' answer) */
  tapGap(bun = true) {
    return new Promise<Gap>(res => {
      this.unmark();
      this.job = { kind: 'gap', bun, done: how => { this.job = null; this.changed(); this.later(450, () => res((how ?? 'shown') as Gap)); } };
      this.changed();
    });
  }
  /** the child's taps count back from `from`: each counter of the second colour tapped on the tray hops off as
   *  `back` sends it, with the next number down and its count word, and the ones behind it slide along to close
   *  the gap. A counter of the first colour, or one that has gone, shakes, and the first time a short line says
   *  why. Over a moment after the last has gone ('done'), or when "Show me" has sent the rest ('shown') */
  tapBack(from: number) {
    return new Promise<'done' | 'shown'>(res => {
      this.unmark();
      if (this.tray) this.tray.counted = 0;
      this.job = { kind: 'back', from, done: how => { this.job = null; this.changed(); this.later(450, () => res(how === 'shown' ? 'shown' : 'done')); } };
      this.changed();
      if (!this.wanted().length) this.job.done();
    });
  }
  /** the child's one tap for the counter where a count back first went wrong: the first that went. It gets a
   *  ring and the bell ('found'); another that went shakes ('missed', with the number on it as `n`); one on the
   *  tray shakes, the first time a short line says why, and the job goes on. "Show me" ends it ('shown') and marks
   *  nothing */
  tapFirst() {
    return new Promise<{ how: Same; n?: number }>(res => {
      this.unmark();
      const j: NonNullable<FrameKit['job']> = { kind: 'first', done: how => { this.job = null; this.changed(); this.later(450, () => res({ how: (how ?? 'shown') as Same, n: j.n })); } };
      this.job = j;
      this.changed();
    });
  }
  /** two trays, the second a tray of its own: the child's one tap on it, or on any counter of it, sends it off
   *  whole, as `trayOff` does, and the job is over when it has gone ('done'). A tap on the first tray or its
   *  counters shakes them, and the first time a short line says why; after that only the shake. "Show me" sends
   *  it off ('shown'). It slides away in `over` seconds; `dim`, as in `trayOff` */
  tapOff(over = 1.2, dim = false) {
    return new Promise<Off>(res => {
      const t = this.tray;
      this.unmark();
      if (!t?.b || t.away) { res('done'); return; }
      this.job = { kind: 'off', done: how => { this.job = null; this.changed(); void this.trayOff(over, dim).then(() => res(how === 'shown' ? 'shown' : 'done')); } };
      this.changed();
    });
  }
  /** two trays: the child's one tap on the first tray, or on any counter of it, sends `n` of its counters off as
   *  `takeOff` does, and the job is over when they have gone ('done'). A tap on the second tray or its counters
   *  shakes them: the first such tap in the lesson asks for the short line `take.small` (three/slips.ts), and after
   *  that, in a job with no hint hand (`hint` false), the first wrong tap of the job asks for `take.again`; any
   *  other wrong tap only shakes. "Show me" sends them ('shown'). The hint hand points at the middle of the first
   *  tray when `hint`, and at nothing when not (then the line has not named the tray) */
  /** (`which` 'a': the counters of the first colour are sent, wherever they are, as `takeOff(n, over, 'a')` sends
   *  them; a tap on any of them sends them, and a tap on a counter of the second colour shakes it and the first time
   *  asks for `take.small`. The hint hand points at the middle of them) */
  tapTake(n: number, hint = true, which: 'last' | 'a' = 'last') {
    return new Promise<'done' | 'shown'>(res => {
      const t = this.tray;
      if (!t || !t.at.some((k, p) => k && (which === 'a' ? k.c === 'a' : p < 10))) { res('done'); return; }
      this.job = { kind: 'take', away: n, hint, which, done: how => { this.job = null; this.changed(); void this.takeOff(n, 1.2, which).then(() => res(how === 'shown' ? 'shown' : 'done')); } };
      this.changed();
    });
  }
  /** two trays: the child's one tap for a counter still on the first tray. It gets a yellow ring and the bell
   *  ('found'); a tap on a counter of the second tray shakes it and ends the job ('missed'); a tap on an empty place
   *  does nothing. "Show me" ends it ('shown') and marks nothing. No hand points at it */
  tapStay() {
    return new Promise<Same>(res => {
      this.unmark();
      this.job = { kind: 'stay', done: how => { this.job = null; this.changed(); this.later(450, () => res((how ?? 'shown') as Same)); } };
      this.changed();
    });
  }
  /** two trays: which of them a point on the screen is on (0 the first, 1 the second), anywhere over its base or
   *  a little beyond it, or null */
  private trayHit(x: number, y: number) {
    for (const f of [1, 0]) {
      const ps = [f * 10, f * 10 + ROW - 1, f * 10 + 9, f * 10 + ROW].map(p => this.screenOf(this.placeAt(p)));
      const pad = Math.hypot(ps[1].x - ps[0].x, ps[1].y - ps[0].y) / (ROW - 1) * 0.7;
      const xs = ps.map(q => q.x), ys = ps.map(q => q.y);
      if (x >= Math.min(...xs) - pad && x <= Math.max(...xs) + pad && y >= Math.min(...ys) - pad && y <= Math.max(...ys) + pad) return f;
    }
    return null;
  }
  /** a counter the child (or "Show me") sent off: it hops with the next number down, and its count word is heard */
  private sendOff(p: number) {
    const t = this.tray, j = this.job, k = t?.at[p]; if (!t || !j || !k) return;
    const went = Math.max(0, ...t.spare.map(x => x.went ?? 0)) + 1, n = (j.from ?? 0) - ++t.counted, after = this.own('b').filter(q => q > p);
    this.hopOff(k, went);
    for (const q of after) { const b = t.at[q]!; t.at[q] = null; t.at[q - 1] = b; b.place = q - 1; this.go(b.g, this.restIn(q - 1), 0.35); }
    const seq = (k.seq = ++this.seq);
    this.onWord?.(countWord(n));
    this.later(HOP * 1000, () => { if (this.tray === t && k.seq === seq) this.numberGone(k, n, true); });
  }
  /** a tap while counting back or finding where a count went wrong: on the nearest counter that can be seen, on
   *  the tray or gone from it */
  private tapGone(j: NonNullable<FrameKit['job']>, x: number, y: number) {
    const t = this.tray!;
    let hit: Counter | null = null, place = -1, bestD = Math.max(64, innerWidth * 0.05);
    for (let p = 0; p < t.at.length; p++) { const k = t.at[p]; if (k && !k.g.visible) continue; const s = this.screenOf(this.placeAt(p)), d = Math.hypot(s.x - x, s.y - y); if (d < bestD) { bestD = d; place = p; hit = k; } }
    for (const k of this.goneOnes()) { const s = this.screenOf(k.g.position), d = Math.hypot(s.x - x, s.y - y); if (d < bestD) { bestD = d; place = -1; hit = k; } }
    if (!hit && place < 0) return false;
    if (!hit) { bSfx.tick(0); return true; }
    if (j.kind === 'first') {
      if (hit.went === 1) { this.unmark(); this.ring(this.root, hit.g.position, false); bSfx.bell(); j.done('found'); return true; }
      hit.shakeUntil = this.now + 0.5; bSfx.tick(0);
      if (hit.went) { j.n = hit.n; j.done('missed'); } else this.once.say(this.slips.back?.find ?? this.slips.back?.stay);
      return true;
    }
    if (!hit.went && hit.c === 'b') {
      this.auto++;
      this.sendOff(place);
      if (!this.wanted().length) j.done();
      this.changed();
      return true;
    }
    hit.shakeUntil = this.now + 0.5; bSfx.tick(0);
    this.once.say(hit.went ? this.slips.back?.gone : this.slips.back?.stay);
    return true;
  }
  /** the next number goes to a counter the child (or "Show me") counted */
  private countOne(p: number, from: number) {
    const t = this.tray, k = t?.at[p]; if (!t || !k) return;
    const n = from + ++t.counted;
    k.n = n;
    this.unmark(); this.ringPlaces([p]);
    this.pin({ id: `e${p}`, text: String(n), kind: 'tick', big: true, at: () => this.numAt(p) });
    bSfx.tick(Math.min(8, t.counted));
    this.onWord?.(countWord(n));
  }
  private found(p: number, how?: Same | Gap) { this.unmark(); this.ringPlaces([p]); bSfx.bell(); this.job?.done(how); }
  /** the places a tap is wanted on now, the first of them where the hint hand shows */
  private wanted() {
    const j = this.job;
    if (j?.kind === 'back') { const t = this.tray; return t ? this.own('b').filter(p => t.at[p]!.g.visible).reverse() : []; }
    if (j?.kind === 'first' || j?.kind === 'take') return [];
    if (j?.kind === 'stay') { const t = this.tray; return t ? t.at.map((k, p) => (k && p < 10 ? p : -1)).filter(p => p >= 0) : []; }
    return !j ? [] : j.kind === 'bare' ? this.bares() : j.kind === 'count' ? this.uncounted(j.c) : j.kind === 'same' ? this.own('b').slice(0, 1)
      : j.kind === 'match' ? this.toMatch() : j.kind === 'odd' ? this.unpaired() : j.kind === 'move' ? this.movable() : j.kind === 'moved' ? this.movedOnes()
      : j.kind === 'moves' || j.kind === 'own' ? (this.empties().some(p => p < 10) ? this.movable() : []) : j.kind === 'gap' || (j.kind === 'fill' && j.only) ? this.empties().filter(p => p < 10) : this.empties();
  }
  finish() {
    const j = this.job;
    if (!j) return;
    if (j.kind === 'same' || j.kind === 'first' || j.kind === 'off' || j.kind === 'take' || j.kind === 'stay') { j.done('shown'); return; }
    if (j.kind === 'own') return;
    if (j.kind === 'moves') { this.moveSome(this.wanted().length); j.done(); return; }
    if (j.kind === 'gap') { const p = this.wanted()[0]; this.unmark(); if (p != null) this.ringPlaces([p]); j.done('shown'); return; }
    if (j.kind === 'move') { const p = this.wanted()[0]; if (p != null) this.moveOne(p); j.done(); return; }
    if (j.kind === 'odd' || j.kind === 'moved') { const p = this.wanted()[0]; this.unmark(); if (p != null) this.ringPlaces([p]); j.done('shown'); return; }
    if (j.kind === 'find' || j.kind === 'bare') { const p = this.wanted()[0]; if (p != null) this.found(p); else j.done(); return; }
    if (j.kind === 'back') {
      // (one counter, then the next from the end, 900 ms apart, until none of the second colour is on the tray)
      const run = ++this.auto;
      const step = () => {
        if (run !== this.auto || this.job !== j) return;
        const p = this.wanted()[0];
        if (p != null) this.sendOff(p);
        if (!this.wanted().length) j.done('shown'); else this.later(900, step);
      };
      step();
      return;
    }
    // (one place, then the next, until the tray is full or every counter is counted; `auto` changes when the
    // job ends or "Show me" is asked again, which stops an older run)
    const run = ++this.auto;
    const step = () => {
      if (run !== this.auto || this.job !== j) return;
      const p = this.wanted()[0];
      if (p != null) { if (j.kind === 'count') this.countOne(p, j.from ?? 0); else this.fillOne(p); }
      if (!this.wanted().length) j.done(); else this.later(j.kind === 'count' ? 900 : 700, step);
    };
    step();
  }
  pointer(kind: 'down' | 'move' | 'up', x: number, y: number): boolean {
    const t = this.tray;
    if (!this.job || !t || kind !== 'down') return false;
    if (this.job.kind === 'back' || this.job.kind === 'first') return this.tapGone(this.job, x, y);
    if (this.job.kind === 'off') {
      const f = this.trayHit(x, y);
      if (f == null) return false;
      if (f === 1) { this.job.done('done'); return true; }
      // (the first tray stays: its counters shake, and the first time a short line says why)
      for (const k of t.at) if (k && k.place < 10) k.shakeUntil = this.now + 0.5;
      bSfx.tick(0);
      this.once.say(this.slips.off?.blue);
      return true;
    }
    if (this.job.kind === 'take' && this.job.which === 'a') {
      const j = this.job;
      let hit: Counter | null = null, bestD = Math.max(64, innerWidth * 0.05);
      for (const k of t.at) if (k) { const s = this.screenOf(this.placeAt(k.place)), d = Math.hypot(s.x - x, s.y - y); if (d < bestD) { bestD = d; hit = k; } }
      if (!hit) return false;
      if (hit.c === 'a') { j.done('done'); return true; }
      hit.shakeUntil = this.now + 0.5; bSfx.tick(0);
      if (!this.smallHeard) { this.smallHeard = true; this.once.say(this.slips.take?.small); }
      return true;
    }
    if (this.job.kind === 'take') {
      const f = this.trayHit(x, y), j = this.job;
      if (f == null) return false;
      if (f === 0) { j.done('done'); return true; }
      // (the other tray has too few: its counters shake; the first time in the lesson a short line says why, and on
      // a later tray with no hint hand, the first wrong tap there gets a shorter one)
      for (const k of t.at) if (k && k.place >= 10) k.shakeUntil = this.now + 0.5;
      bSfx.tick(0);
      const firstHere = !j.miss;
      j.miss = (j.miss ?? 0) + 1;
      if (!this.smallHeard) { this.smallHeard = true; this.once.say(this.slips.take?.small); }
      else if (!j.hint && firstHere) this.once.say(this.slips.take?.again);
      return true;
    }
    let best = -1, bestD = Math.max(64, innerWidth * 0.05);
    for (let p = 0; p < t.at.length; p++) { const s = this.screenOf(this.placeAt(p)), d = Math.hypot(s.x - x, s.y - y); if (d < bestD) { best = p; bestD = d; } }
    if (best < 0) return false;
    const k = t.at[best], j = this.job;
    if (j.kind === 'moves' || j.kind === 'own') {
      if (k?.c === 'b' && best >= 10) {
        // (a full first tray takes no more: the counter shakes, and the first time a short line says why)
        if (!this.wanted().length) { k.shakeUntil = this.now + 0.5; bSfx.tick(0); this.once.say(this.slips.move?.full); return true; }
        const last = this.empties().filter(p => p < 10).length === 1;
        j.own = (j.own ?? 0) + 1;
        this.moveOne(best, 0, 0, !last);
        if (last && j.kind === 'moves') j.done();
        return true;
      }
      // (as in tapMove: what is there shakes, and the first time a short line says why)
      if (k) k.shakeUntil = this.now + 0.5;
      bSfx.tick(0);
      if (k?.c === 'a') this.once.say(this.slips.move?.blue); else if (!k && best < 10) this.once.say(this.slips.move?.place);
      if (j.kind === 'moves' && (j.miss = (j.miss ?? 0) + 1) === 2) this.onStuck?.();
      return true;
    }
    if (j.kind === 'gap') {
      if (!k && this.noCase(best)) return true;
      if (this.wanted().includes(best)) { this.found(best, 'gap'); return true; }
      const p = this.wanted()[0];
      if (j.bun !== false && k?.c === 'b' && best >= 10 && p != null) { this.found(p, 'bun'); return true; }
      if (k) k.shakeUntil = this.now + 0.5;
      bSfx.tick(0);
      j.done('missed');
      return true;
    }
    if (j.kind === 'match') {
      if (!this.wanted().includes(best)) {
        // (a touch that goes wrong does something: what is there shakes, and the first time a short line says why:
        // the first tray is the first colour's, or an empty place there has no counter across from it to match)
        if (k) k.shakeUntil = this.now + 0.5;
        bSfx.tick(0);
        if (best < 10) this.once.say(this.slips.match?.first); else if (!k) this.once.say(this.slips.match?.place);
        return true;
      }
      this.auto++;
      this.fillOne(best);
      if (!this.wanted().length) j.done();
      this.changed();
      return true;
    }
    if (j.kind === 'move') {
      if (!this.wanted().includes(best)) {
        // (a touch that goes wrong does something: what is there shakes, and the first time a short line says why:
        // the first colour's counters stay on their tray, or the first tray's empty place is where one will go)
        if (k) k.shakeUntil = this.now + 0.5;
        bSfx.tick(0);
        if (k?.c === 'a') this.once.say(this.slips.move?.blue); else if (!k && best < 10) this.once.say(this.slips.move?.place);
        if ((j.miss = (j.miss ?? 0) + 1) === 2) this.onStuck?.();
        return true;
      }
      this.auto++;
      this.moveOne(best);
      j.done();
      return true;
    }
    if (j.kind === 'same' || j.kind === 'odd' || j.kind === 'moved' || j.kind === 'stay') {
      // (one tap on a counter ends it either way; a place with no counter is not an answer)
      if (!k) { bSfx.tick(0); return true; }
      if (this.wanted().includes(best)) this.found(best, 'found');
      else { k.shakeUntil = this.now + 0.5; bSfx.tick(0); if (j.kind === 'odd') this.missed = best; j.done('missed'); }
      return true;
    }
    if (j.kind === 'bare' || j.kind === 'count') {
      // (a touch that goes wrong does something: a counter that has its topper, or is not to be counted, shakes)
      if (!this.wanted().includes(best)) {
        if (k) k.shakeUntil = this.now + 0.5;
        bSfx.tick(0);
        // (the first time in a count, a short line says why, if the lesson has one: the other colour's counter, or one counted already)
        if (j.kind === 'count' && k) this.once.say(k.c !== (j.c ?? 'b') ? this.slips.count?.[j.c ?? 'b'] : this.slips.twice);
        return true;
      }
      if (j.kind === 'bare') { this.found(best); return true; }
      this.auto++;
      this.countOne(best, j.from ?? 0);
      if (!this.wanted().length) j.done();
      this.changed();
      return true;
    }
    // (a touch that goes wrong does something: a place that has a bun shakes it, and nothing is counted)
    if (k) { k.shakeUntil = this.now + 0.5; bSfx.tick(0); if (j.kind === 'fill') this.once.say(this.slips.fill?.bun); return true; }
    if (this.noCase(best)) return true;
    // (an empty case the fill is not for, on the other tray: it wobbles, and the first time a short line says why)
    if (j.kind === 'fill' && !this.wanted().includes(best)) { const cs = t.cased?.[best]; if (cs) this.wobble(cs); bSfx.tick(0); this.once.say(this.slips.fill?.other); return true; }
    if (this.job.kind === 'find') { this.found(best); return true; }
    this.auto++;
    if (j.kind === 'fill') j.own = (j.own ?? 0) + 1;
    this.fillOne(best);
    if (!this.wanted().length) this.job.done();
    this.changed();
    return true;
  }
  /** paper cases: a tap on a place with no case is not a tap on a place. Its square wobbles, and the first time in
   *  the lesson a short line says why; it is never a miss. False when the place has a case, or cases are off */
  private noCase(p: number) {
    const t = this.tray;
    if (!t?.cased || t.cased[p]) return false;
    const sq = t.squares?.[p];
    if (sq) this.wobble(sq);
    bSfx.tick(0);
    this.once.say(this.slips.fill?.none);
    return true;
  }
  private wobble(o: THREE.Object3D) { o.userData.shakeUntil = this.now + 0.5; this.shaking.add(o); }
  /** where the hint hand shows (it bobs), and where a first touch should land: the first empty place */
  handPoint() {
    // (the one counter to be found is the answer to a question, and which counter to move over is the child's
    // to choose: no hand points at it)
    if (this.job?.kind === 'same' || this.job?.kind === 'odd' || this.job?.kind === 'moved' || this.job?.kind === 'move') return null;
    // (how many to move is the child's to decide on their own trays, and what is missing is the answer)
    if (this.job?.kind === 'own' || this.job?.kind === 'gap') return null;
    // (where a count back first went wrong is the answer too)
    if (this.job?.kind === 'first') return null;
    // (which counter stayed is the answer; and on a tray the child takes from alone, the tray is not named)
    if (this.job?.kind === 'stay' || (this.job?.kind === 'take' && !this.job.hint)) return null;
    const p = this.tryPoint(); return p ? p.add(new THREE.Vector3(0, 0.03 + Math.sin(this.now * 5) * 0.012, 0)) : null;
  }
  tryPoint() {
    // (where a count back first went wrong: the first counter that went, for the play-through driver)
    if (this.job?.kind === 'first') { const k = this.goneOnes().find(x => x.went === 1); return k ? k.g.position.clone().add(new THREE.Vector3(0, C * this.s * 0.15, 0)) : null; }
    // (a whole tray to send off: the middle of it, which the line names)
    if (this.job?.kind === 'off') return this.placeAt(10).add(this.placeAt(19)).multiplyScalar(0.5).add(new THREE.Vector3(0, C * this.s * 0.15, 0));
    // (some to send from the first tray: the middle of it, for the hint hand and for the play-through driver)
    if (this.job?.kind === 'take' && this.job.which === 'a') {
      const xy = this.own('a').map(p => this.placeXY(p));
      return xy.length ? this.P(xy.reduce((s, q) => s + q[0], 0) / xy.length, xy.reduce((s, q) => s + q[1], 0) / xy.length).add(new THREE.Vector3(0, C * this.s * 0.15, 0)) : null;
    }
    if (this.job?.kind === 'take') return this.placeAt(0).add(this.placeAt(9)).multiplyScalar(0.5).add(new THREE.Vector3(0, C * this.s * 0.15, 0));
    const p = this.wanted()[0]; return p == null ? null : this.placeAt(p).add(new THREE.Vector3(0, C * this.s * 0.15, 0)); }
  dragPath() { return null; }

  update(_dt: number, t: number) {
    this.now = t;
    this.waits.tick(t);
    for (const [o, m] of this.moves) {
      if (t < m.t0) continue;
      const k = clamp01((t - m.t0) / m.dur);
      o.position.lerpVectors(m.from, m.to, smooth(k));
      o.position.y += Math.sin(Math.PI * k) * m.arc;
      if (k >= 1) { this.moves.delete(o); m.done?.(); }
    }
    const tr = this.tray;
    if (tr) for (const k of [...tr.at, ...tr.spare]) if (k) k.g.rotation.z = k.shakeUntil > t ? Math.sin(t * 40) * 0.16 * (k.shakeUntil - t) : 0;
    for (const o of this.shaking) { const left = (o.userData.shakeUntil as number) - t; o.rotation.z = left > 0 ? Math.sin(t * 40) * 0.16 * left : 0; if (left <= 0) this.shaking.delete(o); }
    if (this.fade) {
      const k = clamp01((t - this.fade.t0) / this.fade.dur);
      (this.fade.m.material as THREE.MeshStandardMaterial).opacity = 1 - k;
      if (k >= 1) { this.fade.m.removeFromParent(); this.fade = null; }
    }
    const pulse = 1 + Math.sin(t * 6) * 0.06;
    for (const m of this.marks) m.scale.setScalar(pulse);
  }
  dispose() {
    this.auto++; this.waits.clear();
    this.root.removeFromParent();
    this.root.traverse(o => { const g = (o as THREE.Mesh).geometry; if (g && !Object.values(this.geo).includes(g)) g.dispose(); });
    for (const g of Object.values(this.geo)) g.dispose();
    for (const m of Object.values(this.mat)) m.dispose();
    this.sc.extraWork = () => [];
    this.sc.workZoom = 1; this.sc.tallShare = null;
  }
}
