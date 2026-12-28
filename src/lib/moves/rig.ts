import type { Muscle } from "../fitness/types.ts";

/**
 * Exercise pictures are drawn, not photographed: a small jointed figure, described by where a move starts and where
 * it finishes, and shown from two sides. That keeps every move in one style, works offline, and weighs a few bytes.
 *
 * The page is seen from the side: u runs right, v runs down with the floor at 113, and w comes out toward the viewer.
 * Directions are angles on that page: 0 points down, 90 right, 180 up, 270 left. People face right unless told otherwise.
 */
export type Flat = [u: number, v: number];
export type Vec = [u: number, v: number, w: number];

/** Two directions, upper part then lower part, and how far each one leans out from the body, in degrees. */
export interface Turn {
  turn: [upper: number, lower: number, outUpper: number, outLower: number];
}
/** A place for the hand or foot, with w counted outward from the middle of the body, and where the joint points. */
export interface Reach {
  to: Vec;
  bend: Vec;
}
export type Limb = Turn | Reach;

export interface Pose {
  hip: Flat;
  /** From the hips to the neck. 180 stands up straight. */
  torso: number;
  head?: number;
  /** Slides the head without tilting it. */
  headShift?: Flat;
  /** Turns the face, in degrees. */
  look?: number;
  arm: Limb;
  arm2?: Limb;
  leg: Limb;
  leg2?: Limb;
  /** Which way the toes point. Left out, the foot is flat on the floor or square to the shin. */
  foot?: number;
  foot2?: number;
  /** Which way the hand points, when it isn't in line with the forearm, and how far out. */
  hand?: [number, number];
  /** The second hand. Left out, it does what the first does, unless its arm is on its own. */
  hand2?: [number, number];
  /** Which way the thumb points, for moves that turn the forearm. */
  thumb?: [number, number];
  /** Shoulders raised toward the ears. */
  lift?: number;
  /** Shoulders pulled back. */
  pinch?: number;
}

export type Anchor = "hand" | "hand2" | "hands" | "elbow" | "neck" | "hip" | "knee" | "knee2" | "knees" | "foot" | "foot2" | "feet" | "toe" | "palm";
type At = Vec | Anchor | [Anchor, number, number, number?];

export type Prop =
  /** Goes across the body, with a plate at each end. */
  | { k: "barbell"; at: At; r?: number; half?: number }
  /** A dumbbell. Which way its handle points at the start and the finish, and how far out. 90 out lies across the body. */
  | { k: "bell"; at: At; dir?: [Flat, Flat]; r?: number }
  | { k: "kettle"; at: At; dir?: [number, number] }
  /** r2 is its size at the finish, for something squeezed. */
  | { k: "ball"; at: At; r?: number; r2?: number; under?: boolean }
  /** A short handle or a pad's upright, on its own. */
  | { k: "stick"; at: At; dir?: [Flat, Flat]; half?: number; r?: number }
  /** Cloth on the floor, from its place at the start to its place at the finish. */
  | { k: "cloth"; a: Flat[]; b: Flat[] }
  | { k: "cable" | "band"; pts: At[] }
  /** A straight handle from hand to hand. */
  | { k: "handle"; over?: number }
  /** Something the body rests on. d is half its width. Nearer ones stand between the viewer and the person. */
  | { k: "pad"; pts: Flat[]; w?: number; d?: number; at?: number; near?: boolean; side?: boolean }
  /** Legs, rails and towers. With d, one on each side. */
  | { k: "frame"; pts: Flat[]; w?: number; d?: number; at?: number; near?: boolean; side?: boolean }
  /** A roller or a machine's arm that moves with the body. */
  | { k: "roller"; at: At; r?: number; d?: number; at2?: At; side?: boolean };

export interface Move {
  a: Pose;
  b?: Pose;
  /** -1 turns the chest the other way, for lying face down with the head on the left. */
  face?: 1 | -1;
  /** Lying on one side with the chest toward the viewer. The first arm and leg are the upper ones. */
  lie?: boolean;
  /** The second picture: from the front, from behind, or from above. */
  other?: "front" | "back" | "top";
  /** What the two pictures are called, where "Side" and "Front" would be wrong. */
  names?: [string, string];
  /** Shows only the part of the body around a joint. */
  focus?: { at: Anchor; size: number; shift?: Flat };
  /** Set where the second arm or leg is the one at work. */
  second?: boolean;
  /** What works, where the exercise's muscle group is too broad to draw. */
  area?: "forearm" | "inner thigh" | "neck";
  /** An open hand instead of a fist. */
  open?: boolean;
  props?: Prop[];
}

export type Tone = "skin" | "shirt" | "shorts" | "shoe" | "hair" | "eye" | "gear" | "plate" | "fixed" | "band" | "cable" | "work" | "floor";

export interface Shape {
  tone: Tone;
  pts: Flat[];
  /** 0 to 1, how far it sits behind the rest. */
  dim: number;
  alpha: number;
  /** Set on a line rather than a filled shape. */
  w?: number;
}
/** Things drawn together. The outline goes under the whole group, so a knee has no line across it. */
export interface Group {
  outline: boolean;
  shapes: Shape[];
}

const HEAD = 11;
const TORSO = 32;
const ARM: Flat = [17, 17];
const LEG: Flat = [25, 25];
const SHOULDERS = 9;
const HIPS = 5;
export const FLOOR = 113.5;

const add = (a: Vec, b: Vec, k = 1): Vec => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
const dot = (a: Vec, b: Vec) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const size = (a: Vec) => Math.hypot(a[0], a[1], a[2]);
const unit = (a: Vec): Vec => {
  const length = size(a) || 1;
  return [a[0] / length, a[1] / length, a[2] / length];
};
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const mixVec = (a: Vec, b: Vec, t: number): Vec => [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)];
const rad = (degrees: number) => (degrees * Math.PI) / 180;
const heading = (angle: number, out = 0): Vec => [Math.sin(rad(angle)) * Math.cos(rad(out)), Math.cos(rad(angle)) * Math.cos(rad(out)), Math.sin(rad(out))];

function mixLimb(a: Limb, b: Limb, t: number): Limb {
  if ("turn" in a && "turn" in b) return { turn: a.turn.map((value, index) => mix(value, b.turn[index]!, t)) as Turn["turn"] };
  if ("to" in a && "to" in b) return { to: mixVec(a.to, b.to, t), bend: mixVec(a.bend, b.bend, t) };
  throw new Error("Both ends of a move have to describe a limb the same way");
}

/** Where the elbow or knee goes, and where the hand or foot really ends up. side is which way out is. */
function bendLimb(root: Vec, limb: Limb, [upper, lower]: Flat, side: number): [Vec, Vec] {
  const out = (vec: Vec): Vec => [vec[0], vec[1], vec[2] * side];
  if ("turn" in limb) {
    const joint = add(root, out(heading(limb.turn[0], limb.turn[2])), upper);
    return [joint, add(joint, out(heading(limb.turn[1], limb.turn[3])), lower)];
  }
  const span = add(out(limb.to), root, -1);
  const way = unit(span);
  const reach = Math.min(size(span) || 0.01, upper + lower - 0.05);
  const along = (upper ** 2 - lower ** 2 + reach ** 2) / (2 * reach);
  const off = Math.sqrt(Math.max(0, upper ** 2 - along ** 2));
  const bend = out(limb.bend);
  const sideways = unit(add(bend, way, -dot(bend, way)));
  return [add(add(root, way, along), sideways, off), add(root, way, reach)];
}

interface Bones {
  root: Vec;
  joint: Vec;
  end: Vec;
  /** The hand, or the toes. */
  tip: Vec;
  thumb?: Vec;
}

interface Body {
  hip: Vec;
  neck: Vec;
  head: Vec;
  up: Vec;
  headUp: Vec;
  fore: Vec;
  faceFore: Vec;
  /** Toward the first arm. */
  out: Vec;
  arms: [Bones, Bones];
  legs: [Bones, Bones];
}

function solve(move: Move, t: number): Body {
  const a = move.a;
  const b = move.b ?? a;
  const face = move.face ?? 1;
  const hip: Vec = [mix(a.hip[0], b.hip[0], t), mix(a.hip[1], b.hip[1], t), 0];
  const up = heading(mix(a.torso, b.torso, t));
  const across: Vec = [-up[1] * face, up[0] * face, 0];
  const fore: Vec = move.lie ? [0, 0, 1] : across;
  const out: Vec = move.lie ? across : [0, 0, 1];
  const neck = add(hip, up, TORSO);
  const headUp = heading(mix(a.head ?? a.torso, b.head ?? b.torso, t));
  const head = add(neck, headUp, HEAD);
  head[0] += mix(a.headShift?.[0] ?? 0, b.headShift?.[0] ?? 0, t);
  head[1] += mix(a.headShift?.[1] ?? 0, b.headShift?.[1] ?? 0, t);
  const headFore: Vec = move.lie ? [0, 0, 1] : [-headUp[1] * face, headUp[0] * face, 0];
  const look = rad(mix(a.look ?? 0, b.look ?? 0, t));
  const faceFore = add([headFore[0] * Math.cos(look), headFore[1] * Math.cos(look), headFore[2] * Math.cos(look)], out, Math.sin(look));

  const lift = mix(a.lift ?? 0, b.lift ?? 0, t);
  const pinch = mix(a.pinch ?? 0, b.pinch ?? 0, t);
  const limbs = (key: "arm" | "leg", root: Vec, width: number, lengths: Flat) =>
    [0, 1].map((index): Bones => {
      const second = `${key}2` as "arm2" | "leg2";
      const from = index && a[second] ? a[second] : a[key];
      const goal = index && b[second] ? b[second] : b[key];
      const side = index ? -1 : 1;
      const at = add(root, out, width * side);
      const [joint, end] = bendLimb(at, mixLimb(from, goal, t), lengths, move.lie ? 1 : side);
      return { root: at, joint, end, tip: end };
    }) as [Bones, Bones];

  const arms = limbs("arm", add(add(neck, up, lift - 1), fore, -pinch), SHOULDERS - pinch * 0.35, ARM);
  const legs = limbs("leg", hip, HIPS, LEG);
  arms.forEach((bones, index) => {
    const given = index ? a.hand2 ?? (a.arm2 ? undefined : a.hand) : a.hand;
    const goal = index ? b.hand2 ?? (b.arm2 ? undefined : b.hand) : b.hand;
    const way = given ? heading(mix(given[0], (goal ?? given)[0], t), mix(given[1], (goal ?? given)[1], t)) : unit(add(bones.end, bones.joint, -1));
    bones.tip = add(bones.end, way, move.open && !index ? 9 : 4);
    if (!index && a.thumb) bones.thumb = heading(mix(a.thumb[0], (b.thumb ?? a.thumb)[0], t), mix(a.thumb[1], (b.thumb ?? a.thumb)[1], t));
  });
  legs.forEach((bones, index) => {
    const from = index ? a.foot2 ?? (a.leg2 ? undefined : a.foot) : a.foot;
    const goal = index ? b.foot2 ?? (b.leg2 ? undefined : b.foot) : b.foot;
    const shin = unit(add(bones.end, bones.joint, -1));
    const square: Vec = move.lie ? unit(add([0, 0, 1], shin, -shin[2])) : unit([shin[1] * face, -shin[0] * face, 0]);
    const way = from !== undefined ? heading(mix(from, goal ?? from, t)) : bones.end[1] >= 105 && !move.lie && face === 1 ? heading(90) : square;
    bones.tip = add(add(bones.end, shin, 1.2), way, 7);
  });
  return { hip, neck, head, up, headUp, fore, faceFore: unit(faceFore), out, arms, legs };
}

const middle = (a: Vec, b: Vec) => mixVec(a, b, 0.5);

function anchor(body: Body, name: Anchor): Vec {
  const [arm, arm2] = body.arms;
  const [leg, leg2] = body.legs;
  const grip = (bones: Bones) => mixVec(bones.end, bones.tip, 0.6);
  switch (name) {
    case "hand": return grip(arm);
    case "hand2": return grip(arm2);
    case "hands": return middle(grip(arm), grip(arm2));
    case "palm": return arm.tip;
    case "elbow": return arm.joint;
    case "neck": return body.neck;
    case "hip": return body.hip;
    case "knee": return leg.joint;
    case "knee2": return leg2.joint;
    case "knees": return middle(leg.joint, leg2.joint);
    case "foot": return leg.end;
    case "foot2": return leg2.end;
    case "feet": return middle(leg.end, leg2.end);
    case "toe": return leg.tip;
  }
}

/** Where the picture is taken from. */
export interface View {
  right: Vec;
  down: Vec;
  /** Toward the viewer. */
  near: Vec;
}

function lookFrom(turn: number, tilt: number): View {
  const level: Vec = [Math.sin(rad(turn)), 0, Math.cos(rad(turn))];
  return {
    right: [Math.cos(rad(turn)), 0, -Math.sin(rad(turn))],
    down: add([0, Math.cos(rad(tilt)), 0], level, Math.sin(rad(tilt))),
    near: add([0, -Math.sin(rad(tilt)), 0], level, Math.cos(rad(tilt))),
  };
}

export function viewsOf(move: Move): [View, View] {
  const main = lookFrom(move.lie ? 0 : 10, 6);
  const other = move.other ?? "front";
  return [main, other === "top" ? lookFrom(0, 78) : lookFrom(other === "back" ? -90 : 90, move.lie ? 14 : 8)];
}

export function namesOf(move: Move): [string, string] {
  return move.names ?? (move.lie ? ["Front", "From the feet"] : ["Side", { front: "Front", back: "Back", top: "From above" }[move.other ?? "front"]]);
}

/** The outline around a set of points. */
function hull(points: Flat[]): Flat[] {
  const sorted = [...points].sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const half = (list: Flat[]) => {
    const kept: Flat[] = [];
    for (const point of list) {
      while (kept.length > 1) {
        const [p, q] = [kept.at(-2)!, kept.at(-1)!];
        if ((q[0] - p[0]) * (point[1] - p[1]) - (q[1] - p[1]) * (point[0] - p[0]) > 0) break;
        kept.pop();
      }
      kept.push(point);
    }
    kept.pop();
    return kept;
  };
  return [...half(sorted), ...half(sorted.reverse())];
}

const RING = Array.from({ length: 18 }, (_, index): Flat => [Math.cos((index * Math.PI) / 9), Math.sin((index * Math.PI) / 9)]);
type Ball = [at: Vec, r: number];

/** Everything in one frame, from back to front. */
export function drawFrame(move: Move, view: View, t: number, works: readonly Muscle[] = [], glow = 1): Group[] {
  const body = solve(move, t);
  const flat = (point: Vec): Flat => [dot(point, view.right), dot(point, view.down)];
  const depth = (point: Vec) => dot(point, view.near);
  const middleDepth = depth(middle(body.hip, body.neck));
  const groups: { at: number; group: Group }[] = [];

  const solid = (tone: Tone, balls: Ball[], alpha = 1): Shape => {
    const at = balls.reduce((sum, [point]) => sum + depth(point), 0) / balls.length;
    const pts = hull(balls.flatMap(([point, r]) => {
      const [x, y] = flat(point);
      return RING.map(([cos, sin]): Flat => [x + cos * r, y + sin * r]);
    }));
    return { tone, pts, alpha, dim: Math.min(1, Math.max(0, (middleDepth - at) / 26)) };
  };
  /** A disc or a short cylinder. */
  const drum = (tone: Tone, at: Vec, axis: Vec, r: number, half: number, alpha = 1): Shape => {
    const along = unit(axis);
    const one = unit(Math.abs(along[1]) < 0.9 ? [along[2], 0, -along[0]] : [1, 0, 0]);
    const two: Vec = [along[1] * one[2] - along[2] * one[1], along[2] * one[0] - along[0] * one[2], along[0] * one[1] - along[1] * one[0]];
    const pts = hull([-half, half].flatMap((far) => RING.map(([cos, sin]) => flat(add(add(add(at, along, far), one, cos * r), two, sin * r)))));
    return { tone, pts, alpha, dim: 0 };
  };
  const put = (at: number, shapes: Shape[], outline = true) => groups.push({ at, group: { outline, shapes } });

  // The body
  const { hip, neck, head, up, headUp, fore, faceFore, out } = body;
  const isWorked = (muscle: Muscle) => !move.area && works.includes(muscle);
  const both = (make: (side: number) => void) => [1, -1].forEach(make);
  const seen = (way: Vec) => dot(way, view.near) > -0.25;
  const patch = (shapes: Shape[], way: Vec, balls: Ball[]) => {
    if (seen(way)) shapes.push({ ...solid("work", balls, 0.9 * glow), dim: 0 });
  };

  const trunk: Shape[] = [];
  const pair = (along: number, wide: number, r: number, push = 0): Ball[] => [1, -1].map((side): Ball => [add(add(add(hip, up, along), out, wide * side), fore, push), r]);
  trunk.push(solid("shorts", [...pair(1, 4, 5.4), ...pair(7, 3.4, 4.9)]));
  trunk.push(solid("shirt", [...pair(6.5, 3.4, 5), ...pair(13, 3.4, 5)]));
  trunk.push(solid("shirt", [...pair(12, 3.4, 5), ...pair(20, 4.8, 5.6, 0.5), ...pair(28, 6, 4.8)]));
  const back: Vec = [-fore[0], -fore[1], -fore[2]];
  if (isWorked("core")) patch(trunk, fore, [[add(add(hip, up, 6), fore, 2.6), 3.2], [add(add(hip, up, 17), fore, 2.6), 3.4]]);
  if (isWorked("chest")) both((side) => patch(trunk, fore, [[add(add(add(hip, up, 24), fore, 2.8), out, 2.8 * side), 3.4], [add(add(add(hip, up, 26), fore, 2), out, 6 * side), 2.7]]));
  if (isWorked("back")) both((side) => patch(trunk, back, [[add(add(add(hip, up, 25), fore, -2.4), out, 4.6 * side), 3.6], [add(add(add(hip, up, 14), fore, -2), out, 2.6 * side), 2.6]]));
  if (isWorked("glutes")) both((side) => patch(trunk, back, [[add(add(add(hip, up, 1), fore, -2.6), out, 3.6 * side), 3.9]]));
  if (isWorked("traps")) both((side) => patch(trunk, back, [[add(add(add(hip, up, 31), fore, -1.4), out, 1.6 * side), 2.6], [add(add(add(hip, up, 29), fore, -1.4), out, 6 * side), 2.6], [add(add(add(hip, up, 23), fore, -2), out, 1.4 * side), 2.2]]));
  put(middleDepth, trunk);

  const skull: Shape[] = [];
  const hair = solid("hair", [[add(add(head, faceFore, -1.6), headUp, 1.5), 6.9], [add(add(head, faceFore, -2.6), headUp, -1.5), 5.6]]);
  const mask = solid("skin", [[add(head, faceFore, 0.9), 6.2], [add(add(head, faceFore, 2), headUp, -3.6), 4.1]]);
  mask.dim = 0;
  const throat = solid("skin", [[add(neck, up, -1), 3.2], [add(head, headUp, -4), 3]]);
  const front = dot(faceFore, view.near);
  skull.push(throat, ...(front >= -0.3 ? [hair, mask] : [mask, hair]));
  const headOut: Vec = [faceFore[1] * headUp[2] - faceFore[2] * headUp[1], faceFore[2] * headUp[0] - faceFore[0] * headUp[2], faceFore[0] * headUp[1] - faceFore[1] * headUp[0]];
  both((side) => {
    const eye = add(add(add(head, faceFore, 5.2), headOut, 2.7 * side), headUp, 0.2);
    if (dot(add(eye, head, -1), view.near) > 1.4) skull.push({ ...solid("eye", [[eye, 0.95]]), dim: 0 });
    if (dot(headOut, view.near) * side > 0.5) skull.push({ ...solid("skin", [[add(add(head, headOut, 5 * side), faceFore, -0.8), 1.4]]), dim: 0.6 });
  });
  if (front > -0.3) skull.push(solid("skin", [[add(add(head, faceFore, 6.6), headUp, -1.4), 1.3]]));
  if (move.area === "neck") skull.push({ ...solid("work", [[add(neck, headUp, -0.4), 2.2], [add(neck, headUp, 2.6), 2]], 0.9 * glow), dim: 0 });
  put(depth(head) + (Math.abs(depth(head) - middleDepth) < 6 ? 1 : 0), skull);

  body.arms.forEach((bones, index) => {
    const { root, joint, end, tip } = bones;
    const shapes: Shape[] = [];
    const upper = unit(add(joint, root, -1));
    const lower = unit(add(end, joint, -1));
    // The biceps is on the side the forearm folds toward. A straight arm borrows the chest's side.
    const fold = add(lower, upper, -dot(lower, upper));
    const inner = size(fold) > 0.2 ? unit(fold) : unit(add(fore, upper, -dot(fore, upper)));
    const only = index === 0 || !move.a.arm2;
    shapes.push(solid("skin", [[mixVec(root, joint, 0.35), 3.8], [joint, 3.1]]));
    shapes.push(solid("skin", [[joint, 3.1], [mixVec(joint, end, 0.25), 3.3], [end, 2.2]]));
    shapes.push(solid("skin", [[mixVec(end, tip, 0.3), 2.3], [tip, move.open && !index ? 1.7 : 2.3]]));
    if (bones.thumb) shapes.push({ ...solid("skin", [[mixVec(end, tip, 0.2), 1.5], [add(mixVec(end, tip, 0.45), bones.thumb, 5), 1.3]]), dim: 0.35 });
    shapes.push(solid("shirt", [[root, 4.5], [mixVec(root, joint, 0.5), 4.1]]));
    if (only && isWorked("shoulders")) patch(shapes, view.near, [[add(root, upper, 0.5), 3.7], [add(root, upper, 5), 2.8]]);
    if (only && isWorked("biceps")) patch(shapes, inner, [[add(mixVec(root, joint, 0.4), inner, 1.4), 2.3], [add(mixVec(root, joint, 0.85), inner, 1), 2]]);
    if (only && isWorked("triceps")) patch(shapes, [-inner[0], -inner[1], -inner[2]], [[add(mixVec(root, joint, 0.3), inner, -1.5), 2.4], [add(mixVec(root, joint, 0.85), inner, -1), 2]]);
    if (only && move.area === "forearm") patch(shapes, view.near, [[mixVec(joint, end, 0.15), 2.3], [mixVec(joint, end, 0.65), 1.8]]);
    put((depth(root) + depth(joint) * 2 + depth(end) * 2) / 5 + 0.3, shapes);
  });

  body.legs.forEach((bones, index) => {
    const { root, joint, end, tip } = bones;
    const shapes: Shape[] = [];
    const face = move.face ?? 1;
    const shinFore = (way: Vec): Vec => (move.lie ? unit(add([0, 0, 1], way, -way[2])) : unit([way[1] * face, -way[0] * face, 0.001]));
    const thigh = shinFore(unit(add(joint, root, -1)));
    const shin = shinFore(unit(add(end, joint, -1)));
    const only = move.second ? index === 1 : index === 0 || !move.a.leg2;
    const shoe = solid("shoe", [[mixVec(end, tip, 0.05), 2.7], [tip, 2.1]]);
    shapes.push(shoe);
    shapes.push(solid("skin", [[joint, 3.7], [add(mixVec(joint, end, 0.3), shin, -1), 3.7], [end, 2.3]]));
    shapes.push(solid("skin", [[mixVec(root, joint, 0.45), 4.6], [joint, 3.8]]));
    shapes.push(solid("shorts", [[root, 5.3], [mixVec(root, joint, 0.55), 5]]));
    if (only && isWorked("quads")) patch(shapes, thigh, [[add(mixVec(root, joint, 0.3), thigh, 2.2), 3], [add(mixVec(root, joint, 0.85), thigh, 1.4), 2.4]]);
    if (only && isWorked("hamstrings")) patch(shapes, [-thigh[0], -thigh[1], -thigh[2]], [[add(mixVec(root, joint, 0.3), thigh, -2.2), 2.9], [add(mixVec(root, joint, 0.85), thigh, -1.4), 2.2]]);
    if (only && isWorked("glutes")) patch(shapes, [-thigh[0], -thigh[1], -thigh[2]], [[add(mixVec(root, joint, 0.04), thigh, -2.4), 3.1]]);
    if (only && move.area === "inner thigh") {
      const inside = add([0, 0, 0], out, index ? 1 : -1);
      if (dot(inside, view.near) > -0.5) patch(shapes, view.near, [[add(mixVec(root, joint, 0.25), inside, 2), 2.7], [add(mixVec(root, joint, 0.85), inside, 1.2), 2.1]]);
    }
    if (only && isWorked("calves")) patch(shapes, [-shin[0], -shin[1], -shin[2]], [[add(mixVec(joint, end, 0.18), shin, -1.6), 2.4], [add(mixVec(joint, end, 0.5), shin, -1.2), 1.8]]);
    put((depth(root) + depth(joint) * 2 + depth(end)) / 4, shapes);
  });

  // The equipment
  const place = (at: At): Vec => {
    if (typeof at === "string") return anchor(body, at);
    if (typeof at[0] === "string") return add(anchor(body, at[0]), [at[1] as number, at[2] as number, (at[3] as number | undefined) ?? 0]);
    return at as Vec;
  };
  const line = (tone: Tone, points: Vec[], w: number): Shape => ({ tone, pts: points.map(flat), w, alpha: 1, dim: 0 });
  const along = Math.abs(view.near[2]) < 0.5 && Math.abs(view.near[1]) < 0.5;
  for (const prop of move.props ?? []) {
    if (prop.k === "pad" || prop.k === "frame") {
      if (prop.side && along) continue;
      const at = prop.at ?? 0;
      const d = prop.d ?? (prop.k === "pad" ? 9 : 0);
      const shapes: Shape[] = [];
      if (prop.k === "pad") {
        for (let i = 1; i < prop.pts.length; i++) {
          const r = (prop.w ?? 6) / 2;
          shapes.push(solid("fixed", prop.pts.slice(i - 1, i + 1).flatMap(([u, v]): Ball[] => [[[u, v, at + Math.max(0, d - r)], r], [[u, v, at - Math.max(0, d - r)], r]]), prop.near && along ? 0.75 : 1));
        }
      } else for (const w of d ? [at - d, at + d] : [at]) shapes.push(line("fixed", prop.pts.map(([u, v]): Vec => [u, v, w]), prop.w ?? 2.6));
      shapes.forEach((shape) => (shape.dim = 0));
      put(prop.near && along ? 500 : -500 + (prop.k === "pad" ? 1 : 0), shapes, prop.k === "pad");
    } else if (prop.k === "barbell") {
      const at = place(prop.at);
      const half = prop.half ?? 32;
      const r = prop.r ?? 11;
      put(depth(at), [solid("gear", [[add(at, [0, 0, -half]), 1.1], [add(at, [0, 0, half]), 1.1]])]);
      for (const side of [1, -1]) {
        const end = add(at, [0, 0, side * (half - 5)]);
        // Seen end on, a plate covers the lifter, so it lets them show through.
        const clear = along ? 1 : 0.42;
        put(depth(end), [drum("plate", end, [0, 0, 1], r, 1.6, clear), drum("gear", end, [0, 0, 1], 2, 2, 1)]);
      }
    } else if (prop.k === "bell") {
      const at = place(prop.at);
      const [from, goal] = prop.dir ?? [[90, 0], [90, 0]];
      const way = heading(mix(from[0], goal[0], t), mix(from[1], goal[1], t));
      const r = prop.r ?? 3.6;
      put(depth(at) + 6, [solid("gear", [[add(at, way, -4), 1.2], [add(at, way, 4), 1.2]]), drum("plate", add(at, way, -5.4), way, r, 1.9), drum("plate", add(at, way, 5.4), way, r, 1.9)]);
    } else if (prop.k === "kettle") {
      const at = place(prop.at);
      const way = heading(mix(prop.dir?.[0] ?? 0, prop.dir?.[1] ?? 0, t));
      put(depth(at) + 6, [solid("gear", [[at, 1.5], [add(at, way, 4), 3]]), solid("plate", [[add(at, way, 8.6), 5.4]])]);
    } else if (prop.k === "ball") put(depth(place(prop.at)) + (prop.under ? -6 : 4), [{ ...solid("gear", [[place(prop.at), mix(prop.r ?? 5, prop.r2 ?? prop.r ?? 5, t)]]), dim: 0 }]);
    else if (prop.k === "stick") {
      const [from, goal] = prop.dir ?? [[180, 0], [180, 0]];
      const way = heading(mix(from[0], goal[0], t), mix(from[1], goal[1], t));
      const at = place(prop.at);
      const half = prop.half ?? 5;
      put(depth(at) + 5, [solid("gear", [[add(at, way, -half), prop.r ?? 1.5], [add(at, way, half), prop.r ?? 1.5]])]);
    } else if (prop.k === "cloth") {
      if (along) continue;
      put(400, [line("band", prop.a.map(([u, v], index): Vec => [mix(u, prop.b[index]![0], t), mix(v, prop.b[index]![1], t), 6]), 2.6)], false);
    } else if (prop.k === "handle") {
      const [one, two] = [place("hand"), place("hand2")];
      const over = prop.over ?? 4;
      const way = unit(add(one, two, -1));
      put(depth(middle(one, two)) + 7, [solid("gear", [[add(one, way, over), 1.3], [add(two, way, -over), 1.3]])]);
    } else if (prop.k === "roller") {
      if (prop.side && along) continue;
      const at = place(prop.at);
      const to = prop.at2 ? place(prop.at2) : at;
      const d = prop.d ?? 9;
      const r = prop.r ?? 3;
      put(depth(middle(at, to)) + 5, [{ ...solid("gear", [[add(at, [0, 0, d - r]), r], [add(at, [0, 0, r - d]), r], [add(to, [0, 0, d - r]), r], [add(to, [0, 0, r - d]), r]], along && prop.at2 ? 0.8 : 1), dim: 0 }]);
    } else {
      const points = prop.pts.map(place);
      put(Math.max(...points.map(depth)) + 2, [line(prop.k, points, prop.k === "band" ? 2.2 : 1.2)], false);
    }
  }
  return groups.sort((a, b) => a.at - b.at).map(({ group }) => group);
}

/** How many steps a move is drawn in, one way. */
export const STEPS = 30;
/** Slows down at each end, the way a rep does. */
export const ease = (step: number) => (1 - Math.cos((step / STEPS) * Math.PI)) / 2;

export type Box = [x: number, y: number, width: number, height: number];
/** Width over height of each picture. */
export const SHAPE = 1;

/** The part of the page each picture shows. Both are about the same scale, and neither jumps while it moves. */
export function boxesOf(move: Move, views: [View, View]): [Box, Box] {
  const sizes = views.map((view, index) => {
    let [left, top, right, bottom] = [Infinity, Infinity, -Infinity, -Infinity];
    if (move.focus) {
      const spots = [0, 0.5, 1].map((t) => add(anchor(solve(move, t), move.focus!.at), [move.focus!.shift?.[0] ?? 0, move.focus!.shift?.[1] ?? 0, 0]));
      const center = spots.reduce((sum, spot) => add(sum, spot, 1 / 3), [0, 0, 0] as Vec);
      const [x, y] = [dot(center, view.right), dot(center, view.down)];
      const r = move.focus.size;
      return [x, y, r * 2 * SHAPE, y + r, index] as const;
    }
    const still: Move = { ...move, props: move.props?.filter((prop) => !["frame", "cable", "band"].includes(prop.k)) };
    for (const t of [0, 0.25, 0.5, 0.75, 1]) {
      for (const [x, y] of drawFrame(still, view, t).flatMap((group) => group.shapes.flatMap((shape) => shape.pts))) {
        left = Math.min(left, x);
        right = Math.max(right, x);
        top = Math.min(top, y);
        bottom = Math.max(bottom, y);
      }
    }
    return [(left + right) / 2, (top + bottom) / 2, Math.max(right - left + 8, (bottom - top + 8) * SHAPE), bottom + 4, index] as const;
  });
  const most = Math.max(...sizes.map((one) => one[2]));
  return sizes.map(([x, y, own]): Box => {
    const width = Math.max(own, most / 1.35, move.focus ? 0 : 62);
    return [x - width / 2, y - width / SHAPE / 2, width, width / SHAPE];
  }) as [Box, Box];
}

/** A soft patch of floor under the figure. */
export function floorOf(move: Move, view: View): Flat[] {
  const points = [0, 1].flatMap((t) => {
    const body = solve(move, t);
    return [body.hip, body.neck, body.head, ...body.legs.map((leg) => leg.end), ...body.arms.map((arm) => arm.end)];
  });
  const [low, high] = [Math.min(...points.map(([u]) => u)), Math.max(...points.map(([u]) => u))];
  const center: Vec = [(low + high) / 2, FLOOR, 0];
  return RING.map(([cos, sin]) => {
    const spot: Vec = [center[0] + cos * ((high - low) / 2 + 12), FLOOR, sin * 24];
    return [dot(spot, view.right), dot(spot, view.down)];
  });
}
