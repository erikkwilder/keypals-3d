// The clock the measuring lessons draw, shared by MeasureKit (the old measuring lessons) and ClockKit (O'clock
// and Half Past): a round face with its twelve numbers, the short dark blue hand for the hour and the long red
// hand for the minutes, and twelve yellow rings that can light round the numbers. Two looks: 'brass', the shop's
// clock with a brass rim on a little brass stand, and 'card', a plain painted clock with a coloured rim on a
// wooden foot, so a child can tell two clocks apart while their hands are the same colours on both.
//
// Below the model, the arithmetic of the child's hands on it, with no pictures in it, so a test can hold it: where
// a drag of either hand leaves the time (the two hands are geared), the snap to whole steps when a hand is let go,
// which hand a touch takes, and the shade a run leaves on the face where the long hand has swept.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import type { Face } from '../math/skills/measure';
import { minuteOf } from '../math/beats/clock';

export type ClockLook = 'brass' | 'card';
export type ClockModel = {
  /** the whole clock, standing on the table at its foot */
  group: THREE.Group;
  /** the face and its hands, which lean back to face the child */
  tilt: THREE.Group;
  face: THREE.Mesh;
  hourHand: THREE.Group;
  minHand: THREE.Group;
  /** the rings round the twelve numbers (index 0 is the 1), hidden until lit */
  numSpots: THREE.Mesh[];
  R: number;
};

const std = (color: number, o: Partial<THREE.MeshStandardMaterialParameters> = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.55, ...o });
const brass = () => std(0xd9a441, { metalness: 0.75, roughness: 0.3 });
function mesh(geo: THREE.BufferGeometry, mat: THREE.Material, shadow = true) { const m = new THREE.Mesh(geo, mat); m.castShadow = shadow; m.receiveShadow = true; return m; }
const fontUi = () => (getComputedStyle(document.documentElement).getPropertyValue('--font-ui').trim() || 'Fredoka, sans-serif');
/** the card clock's rim */
const CARD_RIM = 0x2fa7a0;

/** A clock of radius `R` metres. Its hands point at 12 o'clock until turned (handAngles). */
export function makeClock(R: number, look: ClockLook = 'brass'): ClockModel {
  const g = new THREE.Group(), tilt = new THREE.Group();
  if (look === 'brass') {
    // the brass rim, the dark wood back and the face
    const rim = mesh(new THREE.TorusGeometry(R * 1.06, R * 0.11, 20, 72), std(0xf0b94e, { metalness: 0.55, roughness: 0.32 })); rim.scale.z = 0.75; tilt.add(rim);
    const back = mesh(new THREE.CylinderGeometry(R * 1.08, R * 1.08, R * 0.12, 48).rotateX(Math.PI / 2), std(0x6b4220, { roughness: 0.6 })); back.position.z = -R * 0.07; tilt.add(back);
    for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2; const rv = mesh(new THREE.SphereGeometry(R * 0.035, 10, 8), brass()); rv.position.set(Math.sin(a) * R * 1.04, Math.cos(a) * R * 1.04, R * 0.07); tilt.add(rv); }
  } else {
    // a painted rim and a cream back: no brass anywhere
    const rim = mesh(new THREE.TorusGeometry(R * 1.04, R * 0.08, 16, 72), std(CARD_RIM, { roughness: 0.5 })); rim.scale.z = 0.7; tilt.add(rim);
    const back = mesh(new THREE.CylinderGeometry(R * 1.06, R * 1.06, R * 0.08, 48).rotateX(Math.PI / 2), std(0xf4efe6, { roughness: 0.7 })); back.position.z = -R * 0.05; tilt.add(back);
  }
  const face = mesh(new THREE.CircleGeometry(R, 64), new THREE.MeshStandardMaterial({ roughness: 0.7 }), false);
  face.position.z = 0.002; tilt.add(face);
  // the hands: the short dark one for the hour, the long red one for the minutes
  const handGeo = (len: number, w: number) => { const sh = new THREE.Shape(); sh.moveTo(-w * 0.5, -len * 0.18); sh.lineTo(w * 0.5, -len * 0.18); sh.lineTo(w * 0.32, len * 0.86); sh.lineTo(0, len); sh.lineTo(-w * 0.32, len * 0.86); sh.closePath(); return new THREE.ExtrudeGeometry(sh, { depth: 0.006, bevelEnabled: true, bevelSize: 0.002, bevelThickness: 0.002, bevelSegments: 2 }); };
  const hourHand = new THREE.Group(); hourHand.add(mesh(handGeo(R * 0.55, R * 0.11), std(0x2c3e66, { metalness: 0.3, roughness: 0.35 }))); hourHand.position.z = 0.012;
  const minHand = new THREE.Group(); minHand.add(mesh(handGeo(R * 0.86, R * 0.075), std(0xe0503a, { metalness: 0.2, roughness: 0.35 }))); minHand.position.z = 0.024;
  const cap = mesh(new THREE.CylinderGeometry(R * 0.07, R * 0.07, 0.02, 24).rotateX(Math.PI / 2), look === 'brass' ? brass() : std(0x3a3a44)); cap.position.z = 0.036;
  tilt.add(hourHand, minHand, cap);
  if (look === 'brass') {
    tilt.position.y = R * 1.16;
    // a little brass stand: two legs and a foot (their feet on the stand's foot, never through the table)
    const legM = brass();
    for (const sx of [-1, 1]) { const leg = mesh(new THREE.CylinderGeometry(0.012, 0.016, R * 1.0, 10), legM); leg.position.set(sx * R * 0.45, R * 0.5, -R * 0.12); leg.rotation.z = sx * 0.28; g.add(leg); }
    const foot = mesh(new RoundedBoxGeometry(R * 1.5, 0.03, R * 0.5, 3, 0.012), std(0x7a4a24, { roughness: 0.55 })); foot.position.y = 0.015; g.add(foot);
  } else {
    // standing on a low wooden foot, a prop behind it
    tilt.position.y = R * 1.1;
    const foot = mesh(new RoundedBoxGeometry(R * 1.3, 0.03, R * 0.5, 3, 0.012), std(0x9a6a3a, { roughness: 0.55 })); foot.position.y = 0.015; g.add(foot);
    const prop = mesh(new THREE.BoxGeometry(R * 0.12, R * 1.1, 0.012), std(0x9a6a3a)); prop.position.set(0, R * 0.55, -R * 0.2); prop.rotation.x = -0.2; g.add(prop);
  }
  g.add(tilt);
  g.userData.tilt = tilt;
  // the twelve number spots: rings on the face, round each number
  const numSpots = Array.from({ length: 12 }, (_, i) => {
    const n = i + 1, a = (n / 12) * Math.PI * 2;
    const sp = new THREE.Mesh(new THREE.RingGeometry(R * 0.1, R * 0.135, 32), new THREE.MeshBasicMaterial({ color: 0xffc83a, transparent: true, opacity: 0.9, depthWrite: false }));
    sp.position.set(Math.sin(a) * R * 0.74, Math.cos(a) * R * 0.74, 0.03); sp.visible = false; sp.userData.n = n; sp.renderOrder = 4;
    tilt.add(sp); return sp;
  });
  return { group: g, tilt, face, hourHand, minHand, numSpots, R };
}

/** paints the face: the minute marks, and the numbers ('all', every third, or none) */
export function paintClockFace(face: THREE.Mesh, kind: Face, look: ClockLook = 'brass') {
  const c = document.createElement('canvas'); c.width = 1024; c.height = 1024;
  const g = c.getContext('2d')!, m = 512, r = 512;
  if (look === 'brass') {
    const grd = g.createRadialGradient(m, m * 0.9, r * 0.1, m, m, r); grd.addColorStop(0, '#fffaf0'); grd.addColorStop(0.85, '#f6e8c8'); grd.addColorStop(1, '#e7cf9c');
    g.fillStyle = grd;
  } else g.fillStyle = '#fffaf0';
  g.fillRect(0, 0, 1024, 1024);
  g.strokeStyle = look === 'brass' ? '#c9a25a' : '#2fa7a0'; g.lineWidth = 10; g.beginPath(); g.arc(m, m, r * 0.97, 0, Math.PI * 2); g.stroke();
  for (let i = 0; i < 60; i++) {
    const a = (i / 60) * Math.PI * 2, big = i % 5 === 0;
    g.strokeStyle = big ? '#3a2410' : '#8f7650'; g.lineWidth = big ? 14 : 6; g.lineCap = 'round';
    g.beginPath(); g.moveTo(m + Math.sin(a) * r * (big ? 0.8 : 0.85), m - Math.cos(a) * r * (big ? 0.8 : 0.85)); g.lineTo(m + Math.sin(a) * r * 0.91, m - Math.cos(a) * r * 0.91); g.stroke();
  }
  g.fillStyle = '#2f2010'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `600 112px ${fontUi()}`;
  for (let n = 1; n <= 12; n++) {
    if (kind === 'none' || (kind === 'quarters' && n % 3)) continue;
    const a = (n / 12) * Math.PI * 2; g.fillText(String(n), m + Math.sin(a) * r * 0.64, m - Math.cos(a) * r * 0.64 + 6);
  }
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
  const mat = face.material as THREE.MeshStandardMaterial;
  mat.map?.dispose(); mat.map = tex; mat.needsUpdate = true;
}

/** the turn of each hand, in radians about the face (clockwise from the 12 is negative), for a time in minutes
 *  after 12 o'clock */
export const handAngles = (t: number) => ({ short: -(t / 720) * Math.PI * 2, long: -((t % 60) / 60) * Math.PI * 2 });

// ---------- the child's hands on the clock, in numbers ----------
const norm = (t: number) => ((Math.round(t) % 720) + 720) % 720;
const gap = (a: number, b: number) => { const q = Math.abs(a - b) % 360; return Math.min(q, 360 - q); };

/** the time nearest `t` that is a whole number of `snap` minutes (a hand let go settles there) */
export const snapTo = (t: number, snap: number) => Math.round(t / snap) * snap;
/** degrees round from the 12, clockwise, of a point on the face (x to the right of the middle, y up) */
export const degOf = (x: number, y: number) => ((Math.atan2(x, y) * 180) / Math.PI + 360) % 360;
/** the long hand dragged to `deg`: the time it makes from `t`. Over the 12 forward the short hand moves on to the
 *  next hour, back over it to the hour before */
export function dragLong(t: number, deg: number) {
  const m = ((t % 60) + 60) % 60;
  let d = deg / 6 - m;
  if (d > 30) d -= 60; else if (d < -30) d += 60;
  return t + d;
}
/** the short hand dragged to `deg`: the long hand goes round twelve times as fast with it */
export function dragShort(t: number, deg: number) {
  const here = ((t % 720) + 720) % 720;
  let d = deg * 2 - here;
  if (d > 360) d -= 720; else if (d < -360) d += 720;
  return t + d;
}
/** which hand a touch at `deg` round the face, `d` radii from the middle, takes on a clock at `t`: the short hand
 *  when the touch is within 25 degrees of it and near the middle or nearer it than the long hand */
export function pickHand(deg: number, d: number, t: number): 'short' | 'long' {
  const hd = (norm(t) / 720) * 360, md = (minuteOf(t) / 60) * 360;
  return gap(deg, hd) < 25 && (d < 0.55 || gap(deg, hd) + 8 < gap(deg, md)) ? 'short' : 'long';
}
/** whether a clock at `t` has `which` hand where a clock at `to` has it. The long hand stands for the minutes
 *  alone; the short hand is on its number at o'clock and halfway to the next at half past, so it stands for the
 *  whole time */
export const handRight = (t: number, which: 'short' | 'long', to: number) => (which === 'long' ? minuteOf(t) === minuteOf(to) : norm(t) === norm(to));
/** where "Show me" turns `which` hand to, from `t`: the short hand to `to`, the short way; the long hand to `to`'s
 *  minutes, forward or back, to `to` itself when either way gets there, else the shorter way (forward on a tie) */
export function handTarget(t: number, which: 'short' | 'long', to: number) {
  if (which === 'short') { let d = norm(to) - norm(t); if (d > 360) d -= 720; else if (d < -360) d += 720; return t + d; }
  const up = (((minuteOf(to) - (((t % 60) + 60) % 60)) % 60) + 60) % 60;
  if (!up) return t;
  const fwd = t + up, back = fwd - 60;
  if (norm(back) === norm(to)) return back;
  if (norm(fwd) === norm(to)) return fwd;
  return up <= 30 ? fwd : back;
}
/** The shades a run leaves on the face, with the clock at `now` going on from `a` to `b` (minutes, a before b):
 *  the long hand's sweep from where it was at `a`, at most the whole face, and when `a` to `b` is an hour or
 *  more, the short hand's sweep too (the long hand's alone could not show it). Degrees clockwise from the 12;
 *  null before the run reaches `a`. */
export function sweepOf(a: number, b: number, now: number) {
  const end = Math.min(Math.max(now, a), b);
  if (end <= a) return null;
  return {
    long: { from: (((a % 60) + 60) % 60) * 6, len: Math.min(360, (end - a) * 6) },
    short: b - a >= 60 ? { from: (norm(a) / 720) * 360, len: (end - a) / 2 } : null,
  };
}
