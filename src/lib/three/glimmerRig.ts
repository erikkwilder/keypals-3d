// A Glimmer's skeleton, made in code when its model loads. The models are single meshes with no bones
// (image-to-3D), so each one gets a small skeleton from its body plan and a few landmarks (the middle of
// its head, its feet, the tip of its tail...), and every vertex of the mesh is tied to the bones near it
// (smooth weights by distance along each bone, normalised, softened where two bones meet so joints bend
// without creases). The result is a THREE.SkinnedMesh that glimmerMotion.ts poses: skinning runs on the
// GPU and a Glimmer has 10 to 24 bones.
//
// A NEW GLIMMER (41 still to come on 2026-11-21), once its model is in public/models/glimmers/<id>.glb and has a meta.json
// entry (height, head...):
//   1. Run `node scripts/glimmers/rig-tool.mjs` and open the address it prints with ?id=<id>.
//   2. Pick its body plan (four legs, two legs, flyer, swimmer, jelly, long, blob). Its landmarks are
//      guessed from the mesh straight away: dots on the model, the skeleton as lines and each bone's part
//      tinted (Weights).
//   3. If a dot is off, click its name in the list, then click the model where it should be (the click
//      lands in the middle of the body part under the pointer, not on its skin). Try the moves (Idle,
//      Walk, Happy, Attack...) to see it bend.
//   4. Save: it writes the "rig" entry into meta.json. That's all; the game picks it up.
// A Glimmer with no "rig" entry keeps the old wiggle (a vertex program that nods, wags and flaps).
// Then take its `pending` off and run the tests: glimmerRig.test.ts checks every Glimmer with a model.
// What went wrong most with the 29 of 2026-11-21, and the fix:
//   - a guessed wing tip or hand that lands on a foot, an ear or the tail (the furthest point that way):
//     place the tips yourself; the test names the two bones whose skin stretches
//   - a head dot in the wrong place on a model posed at an angle (a three-quarter painting): check the
//     head from the front; the face is often well off the middle
//   - a flyer or swimmer with no legs still gets legs guessed at its lowest points: save "feet": []
//   - eyes: mark the middle of each pupil on the front of the skin, not a dark spot found by colour (a
//     panda's patches, a mouth, the back of the head on a smooth face)
//   - something upside down or held (a hanging bat, a chick whose wing is joined to its face) moves more
//     safely as a blob
//
// Landmarks are in the model file's metres (y up, facing +z, standing on y = 0): the same space as the
// meta.json head, tail, wings and ears. Paired ones list the -x side first.
import * as THREE from 'three';

export type Plan = 'quad' | 'biped' | 'flyer' | 'swimmer' | 'jelly' | 'serpent' | 'blob';
export const PLANS: Plan[] = ['quad', 'biped', 'flyer', 'swimmer', 'jelly', 'serpent', 'blob'];
export const PLAN_NAME: Record<Plan, string> = { quad: 'Four legs', biped: 'Two legs', flyer: 'Flyer', swimmer: 'Swimmer', jelly: 'Jelly', serpent: 'Long', blob: 'Blob' };

export type V3 = [number, number, number];
/** A Glimmer's landmarks (meta.json "rig"). Only `plan` and `head` are needed; the rest are guessed from
 *  the mesh when missing. */
export type Landmarks = {
  plan: Plan;
  /** the middle of the head */
  head: V3;
  /** the middle of the front (or upper) body, where the neck starts */
  chest?: V3;
  /** the middle of the back (or lower) body */
  hips?: V3;
  /** from where it leaves the body to the tip (2 to 4 points); a long one's back half */
  tail?: V3[];
  /** four legs: front -x, front +x, back -x, back +x; two legs: -x, +x (the bottom of each foot) */
  feet?: V3[];
  /** arms: -x, +x (the hands) */
  hands?: V3[];
  /** [root, tip], -x then +x */
  wings?: [V3, V3][];
  /** a swimmer's side fins (or flippers): [root, tip], -x then +x */
  fins?: [V3, V3][];
  /** ears, horns, antennae, eye stalks: [base, tip] */
  ears?: [V3, V3][];
  /** its ears stand clear of its head (Sproutbun's leaves): past their roots they move as one piece, the
   *  head keeping no share of them (EAR_OWN). Not for ears that lie on the head: those it pulled off it. */
  earsFree?: boolean;
  /** its ears lie along its head, their skin tied to the head most of their length (Moonbeambat's,
   *  Hydrahatchling's): the head doesn't count as part of them when how freely they move is found
   *  (fitFreedom), so they move only as far as that skin can follow. Moved fully, they tore it. */
  earsFused?: boolean;
  /** its ears' skin is tied to other parts (a wing, the spine, the body: Moonbeambat's, Hydrahatchling's):
   *  the ear's own skin, the points nearer its bones than any other, rides the ear and the head alone
   *  (EARS_ON_HEAD), so the ear doesn't stretch between the head and a wing that moves another way. */
  earsOnHead?: boolean;
  /** what was taken for its ears grows from its body, not its head (Hydrahatchling's chest): those bones hang
   *  from the spine and keep still, so the skin tied to them goes with the body when the head turns. */
  earsOnBody?: boolean;
  /** an ear that runs down into its wing, one piece of skin with it (Moonbeambat's right ear, which droops down
   *  the side of its head to the wing's root and along its top edge): the ear's skin is shared out along the
   *  skin itself, riding the ear and the head where it joins the head and the wing where it joins the wing,
   *  smoothly between (EAR_SEAM), so neither a turn of the head nor a beat of the wing tears it. Each such ear's
   *  line, [where it leaves the head, its tip]: it marks the ear's skin only, so the bones and their reach stay as
   *  they were, and so does every weight away from the ear. */
  earsOnWings?: [V3, V3][];
  /** parts of its skin that move as one piece with its body, each [a point where the part meets the rest of it,
   *  a point in the part] (the Prism Peacock's tail wheel, which stands right behind its neck and reaches down
   *  beside its thin legs; the Spinwheel Peacock's wheel, a board standing behind it): the skin past the plane through the first
   *  point, square to the line to the second, rides alone the body bone (its hips or its middle) nearest the
   *  first point, eased in over BODY_PART_BAND in front of that plane. Tied to the bones near it, the wheel was
   *  pulled between the tail, the neck, the wings and the legs at once, and tore whichever way it was rigged. */
  ridesBody?: [V3, V3][];
  /** a jelly's tentacles: root ... tip each */
  tentacles?: V3[][];
  /** the middle of each eye, on its skin (-x first): the face round them rides the head bone alone, so
   *  the eyes keep their shape whatever moves near them */
  eyes?: V3[];
};

export type Role = 'root' | 'spine' | 'neck' | 'head' | 'tail' | 'leg' | 'arm' | 'wing' | 'fin' | 'ear' | 'tentacle';
export type BoneSpec = {
  name: string; role: Role;
  /** index of the parent bone, -1 for the root */
  parent: number;
  /** the joint, and the far end of the bone (model space) */
  at: THREE.Vector3; end: THREE.Vector3;
  /** how far from its line the bone reaches into the mesh (found from the mesh) */
  r: number;
  /** which side it's on (-1: -x, 1: +x, 0: the middle) */
  side: number;
  /** which limb of its kind (leg 0..3, tentacle 0..7), and where in that limb (0 nearest the body) */
  chain: number; link: number; links: number;
  /** a front leg */
  front: boolean;
  /** how freely its limb can move (0.25..1): a limb whose skin is fused to another part (a hand on the
   *  belly, a tail curled round a foot) would tear if it moved fully, so its moves are scaled down */
  free: number;
  /** turning about these (model space, at rest) moves the bone's tip: up, forward, away from the body's
   *  middle, toward +x; `dir` points along the bone */
  dir: THREE.Vector3; aUp: THREE.Vector3; aFwd: THREE.Vector3; aOut: THREE.Vector3; aSide: THREE.Vector3;
  /** only the mesh on this side of these planes is tied to the bone (soft edged) */
  cuts: { p: THREE.Vector3; n: THREE.Vector3 }[];
};
export type Rig = { plan: Plan; bones: BoneSpec[]; height: number; lm: Required<Pick<Landmarks, 'plan' | 'head' | 'chest' | 'hips'>> & Landmarks };

const X = new THREE.Vector3(1, 0, 0), Y = new THREE.Vector3(0, 1, 0), Z = new THREE.Vector3(0, 0, 1);
const v = (a: V3 | THREE.Vector3) => (a instanceof THREE.Vector3 ? a.clone() : new THREE.Vector3(a[0], a[1], a[2]));
const arr = (p: THREE.Vector3): V3 => [r3(p.x), r3(p.y), r3(p.z)];
const r3 = (x: number) => Math.round(x * 1000) / 1000;

/** The mesh's points, for measuring. */
export type Cloud = { pos: Float32Array; n: number; min: THREE.Vector3; max: THREE.Vector3; height: number };
export function cloudOf(pos: Float32Array): Cloud {
  const n = pos.length / 3, min = new THREE.Vector3(Infinity, Infinity, Infinity), max = new THREE.Vector3(-Infinity, -Infinity, -Infinity);
  for (let i = 0; i < n; i++) {
    const x = pos[i * 3], y = pos[i * 3 + 1], z = pos[i * 3 + 2];
    if (x < min.x) min.x = x; if (y < min.y) min.y = y; if (z < min.z) min.z = z;
    if (x > max.x) max.x = x; if (y > max.y) max.y = y; if (z > max.z) max.z = z;
  }
  return { pos, n, min, max, height: Math.max(1e-3, max.y - min.y) };
}
const P = (c: Cloud, i: number, out = new THREE.Vector3()) => out.set(c.pos[i * 3], c.pos[i * 3 + 1], c.pos[i * 3 + 2]);

/** The middle of the part of the mesh near `q` (the average of the points within `r`, twice, shrinking). */
export function snap(c: Cloud, q: THREE.Vector3, r: number): THREE.Vector3 {
  const at = q.clone(), s = new THREE.Vector3(), p = new THREE.Vector3();
  for (const rr of [r, r * 0.75]) {
    let k = 0; s.set(0, 0, 0);
    for (let i = 0; i < c.n; i++) if (P(c, i, p).distanceToSquared(at) < rr * rr) { s.add(p); k++; }
    if (k >= 4) at.copy(s.multiplyScalar(1 / k));
  }
  return at;
}
function centroid(c: Cloud, keep: (p: THREE.Vector3) => boolean): THREE.Vector3 | null {
  const s = new THREE.Vector3(), p = new THREE.Vector3(); let k = 0;
  for (let i = 0; i < c.n; i++) if (keep(P(c, i, p))) { s.add(p); k++; }
  return k >= 4 ? s.multiplyScalar(1 / k) : null;
}
function argmax(c: Cloud, score: (p: THREE.Vector3) => number): THREE.Vector3 | null {
  let best = -Infinity, at: THREE.Vector3 | null = null; const p = new THREE.Vector3();
  for (let i = 0; i < c.n; i++) { const s = score(P(c, i, p)); if (s > best) { best = s; at = p.clone(); } }
  return best > -Infinity ? at : null;
}
/** a chain from `a` to `b` (through `mid` points), resampled to `n` + 1 evenly spaced points */
function resample(pts: THREE.Vector3[], n: number): THREE.Vector3[] {
  const lens = [0];
  for (let i = 1; i < pts.length; i++) lens.push(lens[i - 1] + pts[i].distanceTo(pts[i - 1]));
  const total = lens[lens.length - 1] || 1, out: THREE.Vector3[] = [];
  for (let k = 0; k <= n; k++) {
    const d = (k / n) * total;
    let i = 1; while (i < pts.length - 1 && lens[i] < d) i++;
    const f = (d - lens[i - 1]) / Math.max(1e-6, lens[i] - lens[i - 1]);
    out.push(pts[i - 1].clone().lerp(pts[i], Math.min(1, Math.max(0, f))));
  }
  return out;
}
const pathLen = (pts: THREE.Vector3[]) => pts.reduce((a, p, i) => (i ? a + p.distanceTo(pts[i - 1]) : 0), 0);

/** A chain from root to tip that follows the mesh: points along the straight line pulled to the middle of
 *  the part round them (a curled tail, a tentacle on the ground). */
function trace(c: Cloud, a: THREE.Vector3, b: THREE.Vector3, r: number, n = 3): THREE.Vector3[] {
  const pts = [a.clone()];
  for (let k = 1; k < n; k++) pts.push(snap(c, a.clone().lerp(b, k / n), r));
  pts.push(b.clone());
  return pts;
}

// ---------------------------------------------------------------------------------------------------
// Guessing the landmarks from the mesh

/** What the meta.json entry already says (the old wiggle points): used as a start. */
export type OldMeta = { head: number[]; tail?: number[] | null; wings?: number[][] | null; ears?: number[][] | null };

/** Fill in every landmark the plan uses that `lm` doesn't have yet, from the mesh. Points the meta already
 *  has (head, the tail's root, the wings' and ears' roots) are kept. */
export function guessLandmarks(c: Cloud, plan: Plan, lm: Partial<Landmarks> = {}, old?: OldMeta): Landmarks {
  const H = c.height, cx = (c.min.x + c.max.x) / 2, cz = (c.min.z + c.max.z) / 2;
  const head = v((lm.head ?? old?.head ?? [cx, c.min.y + H * 0.75, c.max.z * 0.5]) as V3);
  const out: Landmarks = { ...lm, plan, head: arr(head) };
  const headR = 0.2 * H;
  const upright = plan === 'biped' || plan === 'flyer' || plan === 'blob' || plan === 'jelly';
  const oldTail = old?.tail ? v(old.tail as V3) : null;

  // the body: the mesh away from the head (and the feet), split front and back (or top and bottom)
  const body = (p: THREE.Vector3) => p.distanceTo(head) > headR * 1.2 && p.y > c.min.y + H * 0.12;
  if (!out.hips || !out.chest) {
    if (plan === 'jelly') {
      out.hips ??= arr(centroid(c, p => p.y > c.min.y + H * 0.36 && p.y < c.min.y + H * 0.5) ?? new THREE.Vector3(cx, H * 0.43, cz));
      out.chest ??= arr(centroid(c, p => p.y > c.min.y + H * 0.5 && p.y < head.y) ?? new THREE.Vector3(cx, H * 0.58, cz));
    } else if (upright) {
      let lo = Infinity, hi = -Infinity; const p = new THREE.Vector3();
      for (let i = 0; i < c.n; i++) if (body(P(c, i, p))) { lo = Math.min(lo, p.y); hi = Math.max(hi, p.y); }
      const span = Math.max(1e-3, Math.min(hi, head.y) - lo);
      const near = (q: THREE.Vector3) => Math.abs(q.z - head.z) < H * 0.35;
      out.hips ??= arr(centroid(c, q => body(q) && near(q) && q.y < lo + span * 0.4) ?? new THREE.Vector3(cx, H * 0.3, cz));
      out.chest ??= arr(centroid(c, q => body(q) && near(q) && q.y > lo + span * 0.55 && q.y < head.y - headR * 0.6) ?? new THREE.Vector3(cx, H * 0.5, cz));
    } else {
      // along z: the back third and the front third of the body (a tail's own points left out)
      const behind = (q: THREE.Vector3) => (oldTail ? q.z < oldTail.z - H * 0.05 && q.distanceTo(oldTail) > H * 0.08 : false);
      let lo = Infinity, hi = -Infinity; const p = new THREE.Vector3();
      for (let i = 0; i < c.n; i++) if (body(P(c, i, p)) && !behind(p)) { lo = Math.min(lo, p.z); hi = Math.max(hi, Math.min(p.z, head.z)); }
      const span = Math.max(1e-3, hi - lo);
      const above = (q: THREE.Vector3) => q.y > c.min.y + H * (plan === 'swimmer' || plan === 'serpent' ? 0.05 : 0.2);
      out.hips ??= arr(centroid(c, q => body(q) && above(q) && !behind(q) && q.z < lo + span * 0.38) ?? new THREE.Vector3(cx, H * 0.4, cz - span * 0.2));
      out.chest ??= arr(centroid(c, q => body(q) && above(q) && !behind(q) && q.z > hi - span * 0.38 && q.z < head.z) ?? new THREE.Vector3(cx, H * 0.45, cz + span * 0.2));
    }
  }
  const hips = v(out.hips!), chest = v(out.chest!);
  const mid = hips.clone().lerp(chest, 0.5);

  // a tail: from its root to the point of the mesh furthest out that way
  const wantTail = plan !== 'jelly' && plan !== 'blob' && (oldTail || plan === 'swimmer' || plan === 'serpent');
  if (!out.tail && wantTail) {
    const root = oldTail ?? hips.clone().add(new THREE.Vector3(0, 0, -H * 0.15));
    const away = root.clone().sub(mid).normalize();
    const tip = argmax(c, p => (p.clone().sub(root).dot(away) > 0 && p.distanceTo(head) > headR ? p.distanceTo(mid) : -Infinity));
    if (tip && tip.distanceTo(root) > H * 0.08) out.tail = trace(c, root, tip, H * 0.07, 3).map(arr);
  }

  // feet: the lowest points, gathered round where each foot should be
  const nFeet = plan === 'quad' ? 4 : plan === 'biped' || plan === 'flyer' || plan === 'blob' ? 2 : 0;
  if (!out.feet && nFeet) {
    const low: THREE.Vector3[] = []; const p = new THREE.Vector3();
    for (let i = 0; i < c.n; i++) if (P(c, i, p).y < c.min.y + H * 0.07 && p.distanceTo(head) > headR) low.push(p.clone());
    const zs = [chest.z, hips.z], halfW = Math.max(0.05 * H, (c.max.x - c.min.x) * 0.22);
    const seeds = nFeet === 4 ? [[-1, 0], [1, 0], [-1, 1], [1, 1]].map(([s, f]) => new THREE.Vector3(cx + s * halfW, 0, zs[f]))
      : [-1, 1].map(s => new THREE.Vector3(cx + s * halfW, 0, (hips.z + chest.z) / 2));
    // (a foot the mesh had nothing near stays where it was seeded)
    const feet = kmeans(low, seeds);
    if (feet && low.length >= 8) out.feet = feet.map(f => arr(new THREE.Vector3(f.x, c.min.y + H * 0.035, f.z)));
  }

  // arms: two-legged ones' hands, the points furthest out at the sides between the hips and the head
  if (!out.hands && (plan === 'biped' || plan === 'blob')) {
    const hands: V3[] = [];
    for (const s of [-1, 1]) {
      const h = argmax(c, p => (p.y > hips.y && p.y < head.y - headR * 0.5 && p.distanceTo(head) > headR * 1.1 ? s * (p.x - cx) : -Infinity));
      if (h) hands.push(arr(snap(c, h.clone().lerp(new THREE.Vector3(cx, h.y, h.z), 0.08), H * 0.05)));
    }
    if (hands.length === 2) out.hands = hands;
  }

  // wings (and a swimmer's fins): from each root, the furthest point of the mesh on that side
  const roots = (old?.wings as V3[] | undefined)?.map(w => v(w));
  const tipFrom = (root: THREE.Vector3, s: number, reach: number) => argmax(c, p => {
    if (s * (p.x - cx) < s * (root.x - cx) || p.distanceTo(head) < headR || p.y < c.min.y + H * 0.08) return -Infinity;
    const d = p.distanceTo(root); return d < reach ? d : -Infinity;
  });
  if (!out.wings && plan === 'flyer' || !out.wings && roots && plan !== 'swimmer' && plan !== 'jelly') {
    const rs = roots ?? [-1, 1].map(s => chest.clone().add(new THREE.Vector3(s * H * 0.12, H * 0.05, -H * 0.05)));
    const w: [V3, V3][] = [];
    rs.forEach((r, i) => { const s = i === 0 ? -1 : 1, t = tipFrom(r, s, H * 0.9); if (t) w.push([arr(r), arr(t)]); });
    if (w.length === 2) out.wings = w;
  }
  if (!out.fins && plan === 'swimmer') {
    const rs = roots ?? [-1, 1].map(s => chest.clone().add(new THREE.Vector3(s * H * 0.15, -H * 0.1, 0)));
    const w: [V3, V3][] = [];
    rs.forEach((r, i) => { const s = i === 0 ? -1 : 1, t = tipFrom(r, s, H * 0.45); if (t) w.push([arr(r), arr(t)]); });
    if (w.length === 2) out.fins = w;
  }

  // ears: from each base, the point furthest out from the middle of the head
  if (!out.ears && old?.ears) {
    out.ears = old.ears.map(e => {
      const b = v(e as V3), dir = b.clone().sub(head).normalize();
      const t = argmax(c, p => (p.distanceTo(b) < H * 0.3 ? p.clone().sub(b).dot(dir) : -Infinity)) ?? b.clone().addScaledVector(dir, H * 0.1);
      return [arr(b), arr(t)] as [V3, V3];
    });
  }

  // a jelly's tentacles: round the body below its middle, the points that reach furthest (down and out),
  // one per bump in that reach
  if (!out.tentacles && plan === 'jelly') {
    const N = 36, reach = new Array(N).fill(-Infinity), tips: (THREE.Vector3 | null)[] = new Array(N).fill(null), p = new THREE.Vector3();
    for (let i = 0; i < c.n; i++) {
      P(c, i, p); if (p.y > hips.y) continue;
      const dx = p.x - hips.x, dz = p.z - hips.z, a = Math.atan2(dx, dz), b = ((Math.round((a / (Math.PI * 2)) * N) % N) + N) % N;
      // tentacles hang (or curl on the ground): low points count most, the bell's rim not at all
      if (p.y > hips.y - H * 0.15) continue;
      const rch = Math.hypot(dx, dz) * 0.4 + (hips.y - p.y);
      if (rch > reach[b]) { reach[b] = rch; tips[b] = p.clone(); }
    }
    // smooth round the circle, then the bumps
    const sm = reach.map((_, i) => (reach[(i + N - 1) % N] + 2 * reach[i] + reach[(i + 1) % N]) / 4);
    let peaks: number[] = [];
    for (let i = 0; i < N; i++) if (tips[i] && sm[i] >= sm[(i + N - 1) % N] && sm[i] > sm[(i + 1) % N]) peaks.push(i);
    // keep the biggest up to 8, at least 3 bins apart
    peaks.sort((a, b) => sm[b] - sm[a]);
    const kept: number[] = [];
    for (const i of peaks) if (kept.length < 8 && kept.every(j => Math.min(Math.abs(i - j), N - Math.abs(i - j)) >= 3)) kept.push(i);
    peaks = kept.sort((a, b) => a - b);
    if (peaks.length < 4) peaks = [0, 6, 12, 18, 24, 30].filter(i => tips[i]);
    const bellR = Math.max(H * 0.08, (c.max.x - c.min.x) * 0.2);
    out.tentacles = peaks.map(i => {
      const tip = tips[i]!, o = new THREE.Vector3(tip.x - hips.x, 0, tip.z - hips.z).normalize();
      const root = hips.clone().addScaledVector(o, bellR * 0.7).add(new THREE.Vector3(0, -H * 0.03, 0));
      return trace(c, root, tip, H * 0.06, 2).map(arr);
    });
  }
  return out;
}

/** k-means on the floor (x, z) from these seeds; null if a cluster ends up empty */
function kmeans(pts: THREE.Vector3[], seeds: THREE.Vector3[]): THREE.Vector3[] | null {
  if (!pts.length) return null;
  const cs = seeds.map(s => s.clone());
  for (let it = 0; it < 12; it++) {
    const sum = cs.map(() => new THREE.Vector3()), k = cs.map(() => 0);
    for (const p of pts) {
      let bi = 0, bd = Infinity;
      cs.forEach((c, i) => { const d = (p.x - c.x) ** 2 + (p.z - c.z) ** 2; if (d < bd) { bd = d; bi = i; } });
      sum[bi].add(p); k[bi]++;
    }
    cs.forEach((c, i) => { if (k[i]) c.copy(sum[i].multiplyScalar(1 / k[i])); });
  }
  return cs;
}

// ---------------------------------------------------------------------------------------------------
// The skeleton

const R0: Record<Role, number> = { root: 0.22, spine: 0.22, neck: 0.13, head: 0.2, tail: 0.07, leg: 0.07, arm: 0.06, wing: 0.1, fin: 0.07, ear: 0.045, tentacle: 0.055 };

/** The bones for these landmarks. */
export function buildRig(lmIn: Landmarks, c: Cloud): Rig {
  const H = c.height, cx = (c.min.x + c.max.x) / 2;
  const lm = guessLandmarks(c, lmIn.plan, lmIn) as Rig['lm'];
  const head = v(lm.head), chest = v(lm.chest), hips = v(lm.hips);
  const bones: BoneSpec[] = [];
  const add = (name: string, role: Role, parent: number, at: THREE.Vector3, end: THREE.Vector3, o: Partial<BoneSpec> = {}) => {
    bones.push({ name, role, parent, at: at.clone(), end: end.clone(), r: R0[role] * H, side: 0, chain: 0, link: 0, links: 1, front: false, free: 1, cuts: [], ...o,
      dir: new THREE.Vector3(), aUp: new THREE.Vector3(), aFwd: new THREE.Vector3(), aOut: new THREE.Vector3(), aSide: new THREE.Vector3() });
    return bones.length - 1;
  };
  // the trunk: hips, back, neck, head
  const midB = hips.clone().lerp(chest, 0.5);
  const neckAt = chest.clone().lerp(head, 0.5);
  const root = add('root', 'root', -1, hips, midB);
  const spine = add('spine', 'spine', root, midB, chest);
  const neck = add('neck', 'neck', spine, chest, neckAt);
  const headEnd = head.clone().add(head.clone().sub(neckAt).multiplyScalar(0.6));
  const headB = add('head', 'head', neck, neckAt, headEnd);
  const midX = (hips.x + chest.x) / 2;
  const sideCut = (s: number, x: number) => ({ p: new THREE.Vector3(x, 0, 0), n: new THREE.Vector3(s, 0, 0) });

  // the tail (a long one's back half): 2 or 3 bones along its points
  if (lm.tail && lm.tail.length >= 2) {
    const pts = [hips.clone().lerp(v(lm.tail[0]), 0.35), ...lm.tail.map(v)];
    const n = pathLen(pts) > H * 0.35 || lm.plan === 'serpent' || lm.plan === 'swimmer' ? 3 : 2;
    const q = resample(pts, n);
    let parent = root;
    for (let i = 0; i < n; i++) parent = add(`tail${i}`, 'tail', parent, q[i], q[i + 1], { link: i, links: n });
  }
  // legs: hip (or shoulder) joint above each foot inside the body, a knee half way, the foot
  if (lm.feet) {
    const four = lm.feet.length === 4;
    const zMid = four ? (lm.feet[0][2] + lm.feet[1][2] + lm.feet[2][2] + lm.feet[3][2]) / 4 : 0;
    lm.feet.forEach((f3, i) => {
      const f = v(f3), front = four && i < 2;
      const s = i % 2 === 0 ? -1 : 1;
      // the trunk's point nearest this foot along the body
      const t = four ? Math.min(1, Math.max(0, (f.z - hips.z) / ((chest.z - hips.z) || 1e-3))) : 0;
      const T = hips.clone().lerp(chest, t);
      const top = four ? T.y : hips.y;
      const j = new THREE.Vector3(T.x + (f.x - T.x) * 0.8, f.y + (top - f.y) * 0.72, T.z + (f.z - T.z) * 0.6);
      const k = j.clone().lerp(f, 0.5);
      const cuts = [sideCut(s, (lm.feet![s < 0 ? i : i - 1][0] + lm.feet![s < 0 ? i + 1 : i][0]) / 2)];
      if (four) cuts.push({ p: new THREE.Vector3(0, 0, zMid), n: new THREE.Vector3(0, 0, front ? 1 : -1) });
      const parent = front ? spine : root;
      const u = add(`leg${i}a`, 'leg', parent, j, k, { side: s, chain: i, link: 0, links: 2, front, cuts });
      add(`leg${i}b`, 'leg', u, k, f, { side: s, chain: i, link: 1, links: 2, front, cuts });
    });
  }
  // arms: shoulder a little out from the chest, elbow half way, the hand
  if (lm.hands) lm.hands.forEach((h3, i) => {
    const h = v(h3), s = i === 0 ? -1 : 1;
    const sh = chest.clone().lerp(h, 0.42); sh.y = Math.max(sh.y, Math.min(chest.y + H * 0.04, (chest.y + neckAt.y) / 2));
    const el = sh.clone().lerp(h, 0.5);
    const cuts = [sideCut(s, midX)];
    const u = add(`arm${i}a`, 'arm', spine, sh, el, { side: s, chain: i, link: 0, links: 2, cuts });
    add(`arm${i}b`, 'arm', u, el, h, { side: s, chain: i, link: 1, links: 2, cuts });
  });
  // wings: two bones each; fins: one (two when long)
  for (const [key, role] of [['wings', 'wing'], ['fins', 'fin']] as const) {
    lm[key]?.forEach(([r3, t3], i) => {
      const a = v(r3), b = v(t3), s = i === 0 ? -1 : 1, n = role === 'wing' || a.distanceTo(b) > H * 0.3 ? 2 : 1;
      const q = resample([a, b], n), cuts = [sideCut(s, midX)];
      let parent = spine;
      for (let k = 0; k < n; k++) parent = add(`${role}${i}${'ab'[k]}`, role, parent, q[k], q[k + 1], { side: s, chain: i, link: k, links: n, cuts });
    });
  }
  // ears: one bone each (two when long and floppy)
  if (lm.ears) lm.ears.forEach(([b3, t3], i) => {
    const a = v(b3), b = v(t3), n = a.distanceTo(b) > H * 0.2 ? 2 : 1;
    const s = lm.ears!.length === 2 ? (i === 0 ? -1 : 1) : 0;
    const cuts = s ? [sideCut(s, (lm.ears![0][0][0] + lm.ears![1][0][0]) / 2)] : [];
    const q = resample([a, b], n);
    let parent = lm.earsOnBody ? spine : headB;
    for (let k = 0; k < n; k++) parent = add(`ear${i}${'ab'[k]}`, 'ear', parent, q[k], q[k + 1], { side: s, chain: i, link: k, links: n, cuts });
  });
  // tentacles: two or three bones each, from the body
  if (lm.tentacles) lm.tentacles.forEach((t, i) => {
    // (three bones each for long ones, unless there are so many the skeleton would pass 24 bones)
    const pts = t.map(v), n = pathLen(pts) > H * 0.32 && lm.tentacles!.length <= 6 ? 3 : 2, q = resample(pts, n);
    let parent = root;
    for (let k = 0; k < n; k++) parent = add(`tent${i}${k}`, 'tentacle', parent, q[k], q[k + 1], { chain: i, link: k, links: n });
  });

  // each bone's turning axes
  for (const b of bones) {
    b.dir.subVectors(b.end, b.at); if (b.dir.lengthSq() < 1e-10) b.dir.copy(Y); b.dir.normalize();
    const out = b.role === 'tentacle' ? new THREE.Vector3(b.at.x - hips.x, 0, b.at.z - hips.z) : b.role === 'ear' ? b.at.clone().sub(head).setY(0) : new THREE.Vector3(b.side || Math.sign(b.at.x - cx) || 1, 0, 0);
    if (out.lengthSq() < 1e-8) out.set(b.side || 1, 0, 0);
    out.normalize();
    axis(b.aUp, b.dir, Y, out); axis(b.aFwd, b.dir, Z, Y.clone().negate()); axis(b.aOut, b.dir, out, Z.clone().negate()); axis(b.aSide, b.dir, X, Y);
  }
  fitRadii(bones, c);
  return { plan: lm.plan, bones, height: H, lm };
}
/** the axis that turns `dir` toward `want` (or toward `alt` when they're nearly the same line) */
function axis(out: THREE.Vector3, dir: THREE.Vector3, want: THREE.Vector3, alt: THREE.Vector3) {
  out.crossVectors(dir, want);
  if (out.length() < 0.25) out.crossVectors(dir, alt);
  if (out.lengthSq() < 1e-8) out.set(1, 0, 0);
  out.normalize();
}

// ---------------------------------------------------------------------------------------------------
// The weights

const segD = (p: THREE.Vector3, a: THREE.Vector3, b: THREE.Vector3, ab: THREE.Vector3, abl2: number) => {
  const t = abl2 > 0 ? Math.min(1, Math.max(0, ((p.x - a.x) * ab.x + (p.y - a.y) * ab.y + (p.z - a.z) * ab.z) / abl2)) : 0;
  const dx = p.x - (a.x + ab.x * t), dy = p.y - (a.y + ab.y * t), dz = p.z - (a.z + ab.z * t);
  return Math.sqrt(dx * dx + dy * dy + dz * dz);
};
/** how much of a bone's pull a point on this side of its cut planes keeps: 1 well inside, 0 well outside */
function cutK(b: BoneSpec, p: THREE.Vector3, band: number) {
  let k = 1;
  for (const c of b.cuts) {
    const d = (p.x - c.p.x) * c.n.x + (p.y - c.p.y) * c.n.y + (p.z - c.p.z) * c.n.z;
    const f = Math.min(1, Math.max(0, (d + band) / (2 * band)));
    k *= f * f * (3 - 2 * f);
  }
  return k;
}
/** each bone's reach: how far from its line the part of the mesh nearest to it goes (nearest by plain
 *  distance, so a thick body never claims a thin limb next to it and grows from it) */
function fitRadii(bones: BoneSpec[], c: Cloud) {
  const ab = bones.map(b => b.end.clone().sub(b.at)), l2 = ab.map(x => x.lengthSq()), H = c.height;
  const step = Math.max(1, Math.floor(c.n / 8000)), p = new THREE.Vector3();
  const ds: number[][] = bones.map(() => []);
  for (let i = 0; i < c.n; i += step) {
    P(c, i, p);
    let bi = -1, bd = Infinity;
    bones.forEach((b, j) => { if (cutK(b, p, 0.02 * H) < 0.5) return; const d = segD(p, b.at, b.end, ab[j], l2[j]); if (d < bd) { bd = d; bi = j; } });
    if (bi >= 0) ds[bi].push(bd);
  }
  bones.forEach((b, j) => {
    const d = ds[j].sort((x, y) => x - y);
    if (d.length < 6) return;
    const base = R0[b.role] * H;
    b.r = Math.min(base * 2, Math.max(base * 0.5, d[Math.floor(d.length * 0.75)]));
  });
}

/** Ties each point of the mesh to up to four bones: weights from its distance to each bone (over that
 *  bone's reach), normalised. Bones that meet at a joint (a bone, its parent, its children) share the
 *  mesh round the joint softly so it bends smoothly; bones that don't (a tail and a foot, a hand and the
 *  belly) share it only where they truly touch, so one moving doesn't drag the other's skin along. */
export function skinWeights(rig: Rig, pos: Float32Array, tris?: ArrayLike<number> | null): { index: Uint16Array; weight: Float32Array } {
  const n = pos.length / 3, bones = rig.bones, B = bones.length, H = rig.height;
  const index = new Uint16Array(n * 4), weight = new Float32Array(n * 4);
  const ab = bones.map(b => b.end.clone().sub(b.at)), l2 = ab.map(x => x.lengthSq());
  const near = bones.map((b, i) => bones.map((c, j) => i === j || b.parent === j || c.parent === i));
  const sd = new Float64Array(B), pd = new Float64Array(B), ck = new Float64Array(B), w = new Float64Array(B), p = new THREE.Vector3(), band = 0.03 * H;
  // the eyes: each rides the head, or the part of it it's on (a snail's eye on its stalk); eyes on the head
  // get a stiff zone round the line from one to the other, eyes on stalks a ball each
  const hi = bones.findIndex(b => b.role === 'head'), eyes = (rig.lm.eyes ?? []).map(v);
  const onHead = (j: number): boolean => j === hi || (j >= 0 && bones[j].parent >= 0 && onHead(bones[j].parent));
  const eyeBone = eyes.map(e => {
    let best = hi, bd = Infinity;
    bones.forEach((b, j) => { if (!onHead(j)) return; const d = segD(e, b.at, b.end, ab[j], l2[j]) / b.r; if (d < bd) { bd = d; best = j; } });
    return best;
  });
  const together = eyes.length > 0 && eyeBone.every(j => j === eyeBone[0]);
  const eyeA = hi >= 0 && eyes.length ? eyes[0] : null, eyeB = eyeA ? eyes[eyes.length - 1] : null;
  const eyeAB = eyeA && eyeB ? eyeB.clone().sub(eyeA) : null, eyeL2 = eyeAB ? eyeAB.lengthSq() : 0;
  /** how much point q is an eye (or the face round the eyes), and which bone it rides */
  const eyeOf = (q: THREE.Vector3): [number, number] => {
    if (together) return [sstep(EYE_ZONE[1] * H, EYE_ZONE[0] * H, segD(q, eyeA!, eyeB!, eyeAB!, eyeL2)), eyeBone[0]];
    let f = 0, j = hi;
    eyes.forEach((e, k) => { const g = sstep(EYE_BALL[1] * H, EYE_BALL[0] * H, q.distanceTo(e)); if (g > f) { f = g; j = eyeBone[k]; } });
    return [f, j];
  };
  // each ear (horn, antenna): its bones, where it starts and which way it goes out
  const earParts = !(rig.lm.earsFree || rig.lm.earsOnHead) ? [] : [...new Set(bones.filter(b => b.role === 'ear').map(b => b.chain))].map(ch => {
    const chain = bones.map((b, j) => (b.role === 'ear' && b.chain === ch ? j : -1)).filter(j => j >= 0);
    const root = bones[chain[0]], out = bones[chain[chain.length - 1]].end.clone().sub(root.at);
    return { chain, root, out, L2: Math.max(1e-10, out.lengthSq()) };
  });
  // each part that rides the body as one piece (ridesBody): its plane, the way into it, and the body bone it rides
  const bodyParts = (rig.lm.ridesBody ?? []).map(([a3, b3]) => {
    const a = v(a3), into = v(b3).sub(a).normalize();
    let to = -1, bd = Infinity;
    bones.forEach((b, j) => { if (b.role !== 'root' && b.role !== 'spine') return; const d = segD(a, b.at, b.end, ab[j], l2[j]); if (d < bd) { bd = d; to = j; } });
    return { a, into, to };
  }).filter(q => q.to >= 0);
  for (let i = 0; i < n; i++) {
    p.set(pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]);
    let best = 0, bs = Infinity;
    for (let j = 0; j < B; j++) {
      const b = bones[j];
      ck[j] = b.cuts.length ? cutK(b, p, band) : 1;
      pd[j] = segD(p, b.at, b.end, ab[j], l2[j]);
      sd[j] = Math.max(0.02, pd[j] / b.r);
      if (ck[j] > 0.5 && sd[j] < bs) { bs = sd[j]; best = j; }
    }
    for (let j = 0; j < B; j++) w[j] = ck[j] <= 0 ? 0 : ck[j] * Math.pow(bs / sd[j], near[best][j] ? 5 : 14);
    // the four strongest
    for (let k = 0; k < 4; k++) {
      let bj = 0, bw = -1;
      for (let j = 0; j < B; j++) if (w[j] > bw) { bw = w[j]; bj = j; }
      index[i * 4 + k] = bj; weight[i * 4 + k] = Math.max(0, bw); w[bj] = -1;
    }
    let s = weight[i * 4] + weight[i * 4 + 1] + weight[i * 4 + 2] + weight[i * 4 + 3];
    if (!(s > 0)) { weight[i * 4] = 1; weight[i * 4 + 1] = weight[i * 4 + 2] = weight[i * 4 + 3] = 0; index[i * 4] = 0; s = 1; }
    for (let k = 0; k < 4; k++) weight[i * 4 + k] /= s;
    // an ear's own skin rides the ear and the head alone (EARS_ON_HEAD), eased in by how much nearer its bones it is
    if (rig.lm.earsOnHead) for (const e of earParts) {
      let dE = Infinity, dO = Infinity, to = e.chain[0];
      for (let j = 0; j < B; j++) { if (!e.chain.includes(j)) dO = Math.min(dO, pd[j]); else if (pd[j] < dE) { dE = pd[j]; to = j; } }
      const f = sstep(EAR_NEARER[0], EAR_NEARER[1], dE / Math.max(1e-9, dO));
      if (f > 0) give(index, weight, i, e.root.parent >= 0 ? [...e.chain, e.root.parent] : e.chain, to, f);
    }
    // an ear owns its skin past its root (EAR_OWN)
    if (rig.lm.earsFree) for (const e of earParts) {
      const a = e.root.at, t = ((p.x - a.x) * e.out.x + (p.y - a.y) * e.out.y + (p.z - a.z) * e.out.z) / e.L2;
      if (t <= EAR_OWN[0]) continue;
      let dE = Infinity, dO = Infinity, to = e.chain[0];
      for (let j = 0; j < B; j++) { if (!e.chain.includes(j)) dO = Math.min(dO, pd[j]); else if (pd[j] < dE) { dE = pd[j]; to = j; } }
      const pj = e.root.parent, outside = pj >= 0 ? pd[pj] / bones[pj].r : Infinity;
      const f = sstep(EAR_OWN[0], EAR_OWN[1], t) * sstep(EAR_OUT[0], EAR_OUT[1], outside) * sstep(EAR_NEARER[0], EAR_NEARER[1], dE / Math.max(1e-9, dO)) * (e.root.cuts.length ? cutK(e.root, p, band) : 1);
      if (f > 0) give(index, weight, i, e.chain, to, f);
    }
    // a part that rides the body (ridesBody): all of it past its plane, less and less over the band in front
    for (const q of bodyParts) {
      const s = (p.x - q.a.x) * q.into.x + (p.y - q.a.y) * q.into.y + (p.z - q.a.z) * q.into.z;
      const f = sstep(-BODY_PART_BAND * H, 0, s);
      if (f > 0) pin(index, weight, i, q.to, f);
    }
    // the eyes and the face between and round them ride the head and nothing else (an owl's eyes sit
    // right where its head meets its body, beside its wings' roots: they bent as it moved)
    if (eyeA) { const [f, j] = eyeOf(p); if (f > 0) pin(index, weight, i, j, f); }
  }
  // an ear whose skin runs into its wing's is shared out along the skin between them (EAR_SEAM); the eyes and
  // the face round them then ride the head again
  if (rig.lm.earsOnWings?.length && tris) for (const i of earSeams(rig, pos, tris, index, weight)) {
    if (!eyeA) break;
    p.set(pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]); const [f, j] = eyeOf(p); if (f > 0) pin(index, weight, i, j, f);
  }
  return { index, weight };
}

/** Moonbeambat's right ear droops down the side of its head and runs along the top edge of its wing, one piece
 *  of skin with both (2026-11-26). Tied to the wing (as its nearest bone made it), it stretched off the head
 *  whenever the head turned; tied to the head (earsOnHead), it tore along the wing's edge whenever the wing beat.
 *  So its skin is shared out by where it lies along the skin: each point of it rides the head and the wing's
 *  own bones in the measure of how far it is, along the skin, from where it joins the head and from
 *  the wing a little way (`wing`, a share of the height) past where it joins the wing; that strip of the wing
 *  takes its part too, and points where the ear meets the body keep the body's; round where it joins the head
 *  (`round`), the head's skin lets go of the wing by degrees. The stretch of a turn or a beat is spread over the
 *  whole ear instead of one seam, and the wing beats as far as it did (fitFreedom). Only for an ear that touches
 *  the wing on its side (the ears meta.json names in earsOnWings). */
export const EAR_SEAM = { wing: 0.1, round: 0.05 };
function earSeams(rig: Rig, pos: Float32Array, tris: ArrayLike<number>, index: Uint16Array, weight: Float32Array): number[] {
  const bones = rig.bones, n = pos.length / 3, H = rig.height, changed: number[] = [];
  // the skin's spots (a model's points are split along its texture's seams; welded here) and the edges between them
  const spot = new Int32Array(n), first: number[] = [], key = new Map<string, number>();
  for (let i = 0; i < n; i++) {
    const k = `${Math.round(pos[i * 3] * 1e5)},${Math.round(pos[i * 3 + 1] * 1e5)},${Math.round(pos[i * 3 + 2] * 1e5)}`;
    let s = key.get(k); if (s === undefined) { s = first.length; key.set(k, s); first.push(i); } spot[i] = s;
  }
  const S = first.length, adj: Map<number, number>[] = Array.from({ length: S }, () => new Map());
  for (let t = 0; t + 2 < tris.length; t += 3) for (let e = 0; e < 3; e++) {
    const a = tris[t + e], b = tris[t + ((e + 1) % 3)], sa = spot[a], sb = spot[b];
    if (sa === sb) continue;
    const L = Math.hypot(pos[a * 3] - pos[b * 3], pos[a * 3 + 1] - pos[b * 3 + 1], pos[a * 3 + 2] - pos[b * 3 + 2]);
    adj[sa].set(sb, L); adj[sb].set(sa, L);
  }
  const ab = bones.map(b => b.end.clone().sub(b.at)), l2 = ab.map(x => x.lengthSq()), p = new THREE.Vector3();
  const head = bones.findIndex(b => b.role === 'head');
  if (head < 0) return changed;
  for (const [a3, b3] of rig.lm.earsOnWings ?? []) {
    const la = new THREE.Vector3(...a3), lb = new THREE.Vector3(...b3), lab_ = lb.clone().sub(la), ll2 = lab_.lengthSq();
    const side = Math.sign(la.x - bones[head].at.x) || 1;
    const ear = bones.flatMap((b, j) => (b.role === 'ear' && b.side === side ? [j] : [])), wing = bones.flatMap((b, j) => (b.role === 'wing' && b.side === side ? [j] : []));
    if (!wing.length) continue;
    // 1 the ear: the skin nearer its line than to any other bone (its own bone may stand off it: Moonbeambat's
    // stands in the air above the ear, and its skin took in the back of the head beside the other ear); the rest
    // by its nearest bone but the ear's, 2 its wing, 3 the head, 0 the rest
    const lab = new Int8Array(S);
    for (let s = 0; s < S; s++) {
      const i = first[s]; p.set(pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]);
      let j = -1, dj = Infinity;
      for (let q = 0; q < bones.length; q++) if (!ear.includes(q)) { const d = segD(p, bones[q].at, bones[q].end, ab[q], l2[q]); if (d < dj) { dj = d; j = q; } }
      lab[s] = segD(p, la, lb, lab_, ll2) < dj ? 1 : wing.includes(j) ? 2 : j === head ? 3 : 0;
    }
    const touches = (s: number, l: number) => { for (const t of adj[s].keys()) if (lab[t] === l) return true; return false; };
    const atWing: number[] = [], atHead: number[] = [], atBody: number[] = [];
    for (let s = 0; s < S; s++) { if (lab[s] === 2 && touches(s, 1)) atWing.push(s); if (lab[s] === 1 && touches(s, 3)) atHead.push(s); if (lab[s] === 1 && touches(s, 0)) atBody.push(s); }
    if (!atWing.length || !atHead.length) continue;
    const intoWing = paths(adj, atWing, t => lab[t] === 2), reach = EAR_SEAM.wing * H;
    const far = [...atBody]; for (let s = 0; s < S; s++) if (lab[s] === 2 && intoWing[s] >= reach) far.push(s);
    const inside = (t: number) => lab[t] === 1 || lab[t] === 2, fromHead = paths(adj, atHead, inside), fromWing = paths(adj, far, inside);
    const own = [...ear, ...wing], drop = [...ear, head];
    for (let i = 0; i < n; i++) {
      const s = spot[i];
      if (!(lab[s] === 1 || (lab[s] === 2 && intoWing[s] < reach))) continue;
      const sum = fromHead[s] + fromWing[s], t = sum < Infinity ? fromHead[s] / Math.max(1e-9, sum) : lab[s] === 1 ? 0 : 1;
      blend(index, weight, i, own, head, drop, wing[0], t);
      changed.push(i);
    }
    // round where it joins the head, the head's skin lets go of the wing and the ear's bone too, less and less
    // over `round` of the height (their reach took in the back of its head, and the ear's root, the head's now,
    // tore from the skin beside it as the wing beat)
    const inSeam = (s: number) => lab[s] === 1 || (lab[s] === 2 && intoWing[s] < reach), R = EAR_SEAM.round * H;
    const round = paths(adj, atHead, t => !inSeam(t) && (lab[t] === 0 || lab[t] === 3));
    for (let i = 0; i < n; i++) { const s = spot[i]; if (inSeam(s) || !(round[s] < R)) continue; blend(index, weight, i, [], head, own, head, 1 - round[s] / R); changed.push(i); }
  }
  return changed;
}
/** Point i tied by a share 1 - t to the bones it is tied to outside `skip` (the head and body: or to `to` when
 *  it has none), and by t to those outside `drop` (the wing and body: or to `toRest`), the four strongest kept. */
function blend(index: Uint16Array, weight: Float32Array, i: number, skip: number[], to: number, drop: number[], toRest: number, t: number) {
  let sa = 0, sb = 0;
  for (let k = 0; k < 4; k++) { const j = index[i * 4 + k], w = weight[i * 4 + k]; if (w > 0) { if (!skip.includes(j)) sa += w; if (!drop.includes(j)) sb += w; } }
  const m = new Map<number, number>(), add = (j: number, w: number) => m.set(j, (m.get(j) ?? 0) + w);
  for (let k = 0; k < 4; k++) { const j = index[i * 4 + k], w = weight[i * 4 + k]; if (!(w > 0)) continue; if (sa > 0 && !skip.includes(j)) add(j, (w * (1 - t)) / sa); if (sb > 0 && !drop.includes(j)) add(j, (w * t) / sb); }
  if (sa <= 0) add(to, 1 - t);
  if (sb <= 0) add(toRest, t);
  const top = [...m].filter(([, w]) => w > 0).sort((a, b) => b[1] - a[1]).slice(0, 4), s = top.reduce((a, [, w]) => a + w, 0) || 1;
  for (let k = 0; k < 4; k++) { index[i * 4 + k] = top[k]?.[0] ?? 0; weight[i * 4 + k] = top[k] ? top[k][1] / s : 0; }
}
/** Shortest distances along the skin from `from` to every spot, through spots that pass `ok`. */
function paths(adj: Map<number, number>[], from: number[], ok: (s: number) => boolean): Float64Array {
  const d = new Float64Array(adj.length).fill(Infinity), heap: [number, number][] = [];
  const push = (x: [number, number]) => { heap.push(x); let i = heap.length - 1; while (i > 0) { const q = (i - 1) >> 1; if (heap[q][0] <= heap[i][0]) break; [heap[q], heap[i]] = [heap[i], heap[q]]; i = q; } };
  const pop = () => {
    const top = heap[0], last = heap.pop()!;
    if (heap.length) { heap[0] = last; let i = 0; for (;;) { const l = 2 * i + 1, r = l + 1; let m = i; if (l < heap.length && heap[l][0] < heap[m][0]) m = l; if (r < heap.length && heap[r][0] < heap[m][0]) m = r; if (m === i) break; [heap[m], heap[i]] = [heap[i], heap[m]]; i = m; } }
    return top;
  };
  for (const s of from) { d[s] = 0; push([0, s]); }
  while (heap.length) { const [ds, s] = pop(); if (ds > d[s]) continue; for (const [t, L] of adj[s]) { if (!ok(t)) continue; const nd = ds + L; if (nd < d[t]) { d[t] = nd; push([nd, t]); } } }
  return d;
}

/** Past its root, where it stands clear of the head, an ear (a horn, an antenna, an eye stalk) owns its
 *  skin. Weights come from each bone's distance over its reach, and the head's reach is wide (its round
 *  middle) while an ear's is narrow, so the head took a share of an ear's far end, well outside the head
 *  itself; when the ear turned, that share stayed with the head and the ear stretched between the two
 *  instead of moving (Sproutbun's right ear: in the cheer, 11% of its edges went past 1.5 times their
 *  length, some to 6 times). So a point out along an ear (EAR_OWN: shares of the way from its root to its
 *  tip), outside the head's own reach (EAR_OUT: times the head's reach from its bone) and nearer, by plain
 *  distance, to the ear's bones than to any other (EAR_NEARER: that distance over the nearest other's)
 *  moves with the ear alone, each fully from the second number. Where an ear lies on the head, or near
 *  its root, they still share it, so it bends where it joins the head. Only for a Glimmer whose ears
 *  stand clear of its head (`earsFree` in meta.json): measured over every move of the 16 Glimmers with
 *  ears, it took Sproutbun's right ear from 11.1% to 4.7% and its left from 6.7% to 1.0%, but pulled
 *  ears that lie on the head off it (bloomdrake's from 10.8% to 20.1%), so the others keep their weights. */
export const EAR_OWN: [number, number] = [0.25, 0.55];
export const EAR_OUT: [number, number] = [1.1, 1.35];
export const EAR_NEARER: [number, number] = [0.95, 0.7];
/** Hand share f of point i's ties to bones outside `chain` over to the chain: to the chain's bones it's
 *  already tied to, as they share it, or to bone `to` when it's tied to none of them. */
function give(index: Uint16Array, weight: Float32Array, i: number, chain: number[], to: number, f: number) {
  let inC = 0;
  for (let k = 0; k < 4; k++) if (chain.includes(index[i * 4 + k])) inC += weight[i * 4 + k];
  if (inC < 1e-6) { pin(index, weight, i, to, f); return; }
  const gain = (inC + f * (1 - inC)) / inC;
  for (let k = 0; k < 4; k++) weight[i * 4 + k] *= chain.includes(index[i * 4 + k]) ? gain : 1 - f;
}

/** round the eyes: all of it rides the head this close (a share of the Glimmer's height), none past this */
export const EYE_ZONE: [number, number] = [0.1, 0.16];
/** a part that rides the body (Landmarks.ridesBody): the band in front of its plane over which it lets go, a share
 *  of the Glimmer's height */
export const BODY_PART_BAND = 0.04;
/** an eye on a stalk: the ball round it that rides the stalk's tip */
export const EYE_BALL: [number, number] = [0.06, 0.09];
const sstep = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
/** Tie point i to bone `to` by share f more (the others give up that share). */
function pin(index: Uint16Array, weight: Float32Array, i: number, to: number, f: number) {
  for (let k = 0; k < 4; k++) weight[i * 4 + k] *= 1 - f;
  let at = -1;
  for (let k = 0; k < 4; k++) if (index[i * 4 + k] === to && (weight[i * 4 + k] > 0 || at < 0)) at = k;
  if (at < 0) { at = 0; for (let k = 1; k < 4; k++) if (weight[i * 4 + k] < weight[i * 4 + at]) at = k; }
  index[i * 4 + at] = to; weight[i * 4 + at] += f;
  let s = 0;
  for (let k = 0; k < 4; k++) s += weight[i * 4 + k];
  for (let k = 0; k < 4; k++) weight[i * 4 + k] /= s;
}
/** How freely each limb can move (BoneSpec.free). Image-to-3D models are one skin, so a hand resting on
 *  the belly, a wing folded against the side or a tail curled round a foot is fused to that part: moved
 *  fully, it would drag that part's skin with it. For each limb, the share of its outer half that is
 *  also tied to some part it doesn't join scales its moves down (never below a quarter). */
export function fitFreedom(rig: Rig, pos: Float32Array, wts: { index: Uint16Array; weight: Float32Array }): Record<string, number> {
  const bones = rig.bones, n = pos.length / 3, seen: Record<string, number> = {};
  const LIMBS: Role[] = ['tail', 'leg', 'arm', 'wing', 'fin', 'ear', 'tentacle'];
  const chains = new Map<string, number[]>();
  bones.forEach((b, i) => { if (LIMBS.includes(b.role)) { const k = `${b.role}${b.chain}`; (chains.get(k) ?? chains.set(k, []).get(k)!).push(i); } });
  for (const [name, chain] of chains) {
    const r = bones[chain[0]], own = new Uint8Array(bones.length);
    chain.forEach(i => { own[i] = 1; });
    // (the bone it grows from is its own, the joint at its root shared as it should be; but an ear that lies
    // along the head, its skin tied to it most of its length, is fused to the head like a hand on a belly)
    if (r.parent >= 0 && !(r.role === 'ear' && rig.lm.earsFused)) own[r.parent] = 1;
    const hb = bones.findIndex(b => b.role === 'head'), seamSides = hb < 0 ? [] : (rig.lm.earsOnWings ?? []).map(([a]) => Math.sign(a[0] - bones[hb].at.x) || 1);
    // (a wing whose ear runs into it shares that skin with the head and body on purpose, EAR_SEAM: it beats as far
    // as it did, and the ear spreads the stretch)
    if (r.role === 'wing' && seamSides.includes(r.side)) bones.forEach((b, i) => { if (['head', 'neck', 'spine', 'root'].includes(b.role)) own[i] = 1; });
    // tentacles brush each other and wave together: that's fine
    if (r.role === 'tentacle') bones.forEach((b, i) => { if (b.role === 'tentacle') own[i] = 1; });
    const tip = bones[chain[chain.length - 1]].end, along = tip.clone().sub(r.at), L2 = Math.max(1e-8, along.lengthSq());
    let all = 0, fused = 0;
    for (let i = 0; i < n; i++) {
      let wc = 0, other = 0;
      for (let k = 0; k < 4; k++) { const j = wts.index[i * 4 + k], w = wts.weight[i * 4 + k]; if (chain.includes(j)) wc += w; else if (!own[j]) other += w; }
      if (wc < 0.25) continue;
      // its outer half only (the joint at its root is shared with the body, as it should be)
      if ((pos[i * 3] - r.at.x) * along.x + (pos[i * 3 + 1] - r.at.y) * along.y + (pos[i * 3 + 2] - r.at.z) * along.z < 0.35 * L2) continue;
      all++; if (other > 0.2) fused++;
    }
    const f = all ? fused / all : 0;
    seen[name] = +f.toFixed(3);
    // (an ear that grows from the body keeps still: it moves with the body, EARS_ON_BODY)
    // (the bone of an ear that runs into its wing moves as little as a limb may: its skin is the head's and the
    // wing's now, EAR_SEAM, and what little it still holds moved so before)
    const onWing = r.role === 'ear' && seamSides.includes(r.side);
    const free = r.role === 'ear' && rig.lm.earsOnBody ? 0 : onWing ? 0.25 : Math.min(1, Math.max(0.25, 1 - (f - 0.04) * 4));
    chain.forEach(i => { bones[i].free = free; });
  }
  return seen;
}

// ---------------------------------------------------------------------------------------------------
// Turning a mesh into a skinned one

/** The bones as THREE.Bones (rest: no turn, each at its joint) and their bind inverses. */
export function makeBones(rig: Rig): { bones: THREE.Bone[]; inverses: THREE.Matrix4[] } {
  const bones = rig.bones.map(s => { const b = new THREE.Bone(); b.name = s.name; return b; });
  rig.bones.forEach((s, i) => {
    const par = s.parent >= 0 ? rig.bones[s.parent].at : new THREE.Vector3();
    bones[i].position.copy(s.at).sub(par);
    if (s.parent >= 0) bones[s.parent].add(bones[i]);
    // the moves set each bone's matrix themselves (a stretched bone doesn't stretch its children)
    bones[i].updateMatrix(); bones[i].matrixAutoUpdate = false;
  });
  const inverses = rig.bones.map(s => new THREE.Matrix4().makeTranslation(-s.at.x, -s.at.y, -s.at.z));
  return { bones, inverses };
}

/** Skinned geometry for a model's mesh (made once per model and shared). */
export type Skin = { rig: Rig; geometry: THREE.BufferGeometry };
const skins = new Map<string, Skin>();
/** `key`: the model and its landmarks, so a change in either makes it again. */
export function skinFor(key: string, geo: THREE.BufferGeometry, lm: Landmarks): Skin {
  let s = skins.get(key);
  if (!s) {
    const pos = positionsOf(geo);
    const c = cloudOf(pos), rig = buildRig(lm, c), wts = skinWeights(rig, pos, geo.index?.array);
    fitFreedom(rig, pos, wts);
    const g = new THREE.BufferGeometry();
    for (const [k, a] of Object.entries(geo.attributes)) g.setAttribute(k, a);
    g.setIndex(geo.index);
    g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(wts.index, 4));
    g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(wts.weight, 4));
    g.boundingBox = geo.boundingBox?.clone() ?? null;
    g.computeBoundingSphere();
    s = { rig, geometry: g };
    skins.set(key, s);
  }
  return s;
}
/** A geometry's points as a plain array (the models' vertex data may be interleaved). */
export function positionsOf(geo: THREE.BufferGeometry): Float32Array {
  const a = geo.attributes.position, out = new Float32Array(a.count * 3);
  for (let i = 0; i < a.count; i++) { out[i * 3] = a.getX(i); out[i * 3 + 1] = a.getY(i); out[i * 3 + 2] = a.getZ(i); }
  return out;
}
/** Forget a made skin (the landmark tool, after moving a point). */
export function dropSkin(key: string) { skins.delete(key); }

/** The meta.json "rig" entry for these landmarks: rounded, in a fixed order. */
export function landmarksJson(lm: Landmarks): Landmarks {
  const out: Landmarks = { plan: lm.plan, head: lm.head };
  for (const k of ['chest', 'hips', 'tail', 'feet', 'hands', 'wings', 'fins', 'ears', 'tentacles', 'eyes'] as const) if (lm[k]) (out as Record<string, unknown>)[k] = round(lm[k]);
  return out;
}
const round = (x: unknown): unknown => (Array.isArray(x) ? x.map(round) : typeof x === 'number' ? r3(x) : x);
