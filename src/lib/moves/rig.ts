/**
 * Exercise pictures are drawn, not photographed: a small jointed figure, described by where it starts and
 * where it finishes. That keeps every move in one style, works offline, and weighs a few bytes each.
 *
 * Angles are directions on the page: 0 points down, 90 right, 180 up, 270 left. The page is 160 by 120,
 * with the floor at 112.
 */
export type Point = [x: number, y: number];
type Way = "u" | "d" | "l" | "r";
/** Two directions, upper part then lower part. Or a place for the hand or foot, and which way the joint bends. */
export type Limb = [number, number] | { to: Point; bend: Way };

export interface Pose {
  hip: Point;
  /** From the hips to the neck. 180 stands up straight. */
  torso: number;
  head?: number;
  /** Slides the head without tilting it. */
  headShift?: Point;
  /** Which way the nose points when seen from the front: -1 left to 1 right. */
  look?: number;
  arm: Limb;
  arm2?: Limb;
  leg: Limb;
  leg2?: Limb;
  foot?: number;
  foot2?: number;
  /** Below 1 for a limb pointing at the viewer, which looks shorter. */
  armLen?: number;
  legLen?: number;
  /** 0 leaves the near forearm off, for moves that draw it themselves. */
  fore?: number;
  /** Shoulders raised toward the ears. */
  lift?: number;
}

export type Anchor = "hand" | "hand2" | "elbow" | "neck" | "hip" | "knee" | "knee2" | "foot" | "foot2";
type At = Point | Anchor | [Anchor, number, number];

export type Prop =
  /** A barbell from the side. */
  | { k: "plate"; at: At; r?: number }
  /** Which way the handle points, at the start and at the finish. */
  | { k: "bell" | "kettle"; at: At; dir?: Point }
  | { k: "ball"; at: At; r?: number }
  /** A cable or a band. */
  | { k: "cable" | "band"; pts: At[] }
  /** Fixed equipment, drawn behind the figure. Pads are what the body rests on. */
  | { k: "pad"; pts: Point[]; w?: number }
  | { k: "frame"; pts: Point[]; w?: number }
  /** Something that moves with the figure, such as a bar held in both hands or a machine's lever. */
  | { k: "bar"; pts: At[]; w?: number }
  /** A close-up of a forearm or a lower leg, drawn from start to finish without the rest of the body. */
  | { k: "limb"; a: Point[]; b: Point[]; w?: number; tone?: "near" | "far" | "band" | "gear"; edge?: boolean }
  | { k: "head"; at: Point };

export interface Move {
  /** Seen from the front. Then the second arm and leg mirror the first unless given. */
  front?: boolean;
  /** -1 turns the face and toes the other way, for lying face down. */
  face?: 1 | -1;
  a?: Pose;
  b?: Pose;
  props?: Prop[];
}

const HEAD = 7.5;
const NECK = 11;
const TORSO = 32;
const ARM: Point = [17, 17];
const LEG: Point = [25, 25];
const FOOT = 8;
const SHOULDERS = 9;
const HIPS = 5;

export interface Shape {
  kind: "line" | "circle";
  tone: "near" | "far" | "gear" | "fixed" | "band" | "cable" | "face";
  w: number;
  /** One entry a frame. Points for a line, the center for a circle. */
  frames: Point[][];
  r?: number;
}

function toward([x, y]: Point, direction: number, length: number): Point {
  const angle = (direction * Math.PI) / 180;
  return [x + Math.sin(angle) * length, y + Math.cos(angle) * length];
}

function mix(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function mixPoint(a: Point, b: Point, t: number): Point {
  return [mix(a[0], b[0], t), mix(a[1], b[1], t)];
}

function mixLimb(a: Limb, b: Limb, t: number): Limb {
  if (Array.isArray(a) && Array.isArray(b)) return mixPoint(a, b, t);
  if (!Array.isArray(a) && !Array.isArray(b)) return { to: mixPoint(a.to, b.to, t), bend: a.bend };
  throw new Error("Both ends of a move have to describe a limb the same way");
}

/** Where the elbow or knee goes, and where the hand or foot really ends up. */
function bendLimb(root: Point, limb: Limb, [upper, lower]: Point): [Point, Point] {
  if (Array.isArray(limb)) {
    const joint = toward(root, limb[0], upper);
    return [joint, toward(joint, limb[1], lower)];
  }
  const dx = limb.to[0] - root[0];
  const dy = limb.to[1] - root[1];
  const span = Math.hypot(dx, dy) || 0.01;
  const reach = Math.min(span, upper + lower - 0.05);
  const end: Point = [root[0] + (dx / span) * reach, root[1] + (dy / span) * reach];
  const along = (upper ** 2 - lower ** 2 + reach ** 2) / (2 * reach);
  const out = Math.sqrt(Math.max(0, upper ** 2 - along ** 2));
  const middle: Point = [root[0] + (dx / span) * along, root[1] + (dy / span) * along];
  const one: Point = [middle[0] - (dy / span) * out, middle[1] + (dx / span) * out];
  const two: Point = [middle[0] + (dy / span) * out, middle[1] - (dx / span) * out];
  const pick = { u: one[1] < two[1], d: one[1] > two[1], l: one[0] < two[0], r: one[0] > two[0] }[limb.bend];
  return [pick ? one : two, end];
}

function mirror(limb: Limb, x: number): Limb {
  if (Array.isArray(limb)) return [-limb[0], -limb[1]];
  const bend = limb.bend === "l" ? "r" : limb.bend === "r" ? "l" : limb.bend;
  return { to: [2 * x - limb.to[0], limb.to[1]], bend };
}

interface Joints extends Record<Anchor, Point> {
  arms: Point[][];
  legs: Point[][];
  headAt: Point;
  /** The nose from the side, or two eyes from the front. */
  features: Point[];
}

function solve(move: Move, a: Pose, b: Pose, t: number): Joints {
  const face = move.face ?? 1;
  const hip = mixPoint(a.hip, b.hip, t);
  const torso = mix(a.torso, b.torso, t);
  const neck = toward(hip, torso, TORSO);
  const headDirection = mix(a.head ?? a.torso, b.head ?? b.torso, t);
  const headAt = toward(neck, headDirection, NECK);
  const shift = mixPoint(a.headShift ?? [0, 0], b.headShift ?? [0, 0], t);
  headAt[0] += shift[0];
  headAt[1] += shift[1];
  const look = mix(a.look ?? 0, b.look ?? 0, t);
  const eye = (side: number) => toward(headAt, headDirection - 90, side * 2.6 + look * 4);
  const features = move.front ? [eye(-1), eye(1)] : [toward(headAt, headDirection - 90 * face, HEAD)];

  const across: Point = move.front ? toward([0, 0], torso + 90, 1) : [0, 0];
  const side = (from: Point, width: number): Point => [from[0] - across[0] * width, from[1] - across[1] * width];
  const limbs = (key: "arm" | "leg", second: "arm2" | "leg2", root: Point, width: number, lengths: Point) => {
    const near = mixLimb(a[key], b[key], t);
    const from = side(root, width);
    const scale = mix(a[key === "arm" ? "armLen" : "legLen"] ?? 1, b[key === "arm" ? "armLen" : "legLen"] ?? 1, t);
    const own: Point = [lengths[0] * scale, lengths[1] * scale * (key === "arm" ? (a.fore ?? 1) : 1)];
    const first = [from, ...bendLimb(from, near, own)];
    const far = a[second] && b[second] ? mixLimb(a[second], b[second], t) : move.front ? mirror(near, root[0]) : null;
    if (!far) return [first];
    const other = side(root, -width);
    return [first, [other, ...bendLimb(other, far, move.front && !a[second] ? own : lengths)]];
  };
  const arms = limbs("arm", "arm2", toward(neck, torso, mix(a.lift ?? 0, b.lift ?? 0, t)), SHOULDERS, ARM);
  const legs = limbs("leg", "leg2", hip, HIPS, LEG);
  legs.forEach((leg, index) => {
    const [, knee, ankle] = leg as [Point, Point, Point];
    const key = index ? "foot2" : "foot";
    const given = a[key] ?? (index ? undefined : a.foot);
    const shin = (Math.atan2(ankle[0] - knee[0], ankle[1] - knee[1]) * 180) / Math.PI;
    const flat = move.front ? (index ? -90 : 90) : 90;
    const direction = given !== undefined ? mix(given, b[key] ?? given, t) : ankle[1] >= 106 ? flat : shin + 90 * face;
    leg.push(toward(ankle, direction, move.front ? FOOT * 0.6 : FOOT));
  });
  return {
    arms,
    legs,
    headAt,
    features,
    neck,
    hip,
    elbow: arms[0]![1]!,
    hand: arms[0]![2]!,
    hand2: (arms[1] ?? arms[0])![2]!,
    knee: legs[0]![1]!,
    knee2: (legs[1] ?? legs[0])![1]!,
    foot: legs[0]![2]!,
    foot2: (legs[1] ?? legs[0])![2]!,
  };
}

/** Start to finish in even steps of time, eased so the figure slows down at each end. */
export const FRAMES = 9;
const STEPS = Array.from({ length: FRAMES }, (_, index) => (1 - Math.cos((index / (FRAMES - 1)) * Math.PI)) / 2);

/** Every line and circle in the picture, back to front, with its place in each frame. */
export function drawMove(move: Move): Shape[] {
  const joints = move.a ? STEPS.map((t) => solve(move, move.a!, move.b ?? move.a!, t)) : [];
  const place = (at: At, frame: number): Point => {
    if (typeof at === "string") return joints[frame]![at];
    if (typeof at[0] === "string") {
      const [x, y] = joints[frame]![at[0]];
      return [x + at[1], y + (at[2] ?? 0)];
    }
    return at as Point;
  };
  const each = (points: (frame: number) => Point[]) => STEPS.map((_, frame) => points(frame));
  const line = (tone: Shape["tone"], w: number, frames: Point[][]): Shape => ({ kind: "line", tone, w, frames });
  const dot = (tone: Shape["tone"], r: number, frames: Point[][]): Shape => ({ kind: "circle", tone, w: 0, r, frames });

  const back: Shape[] = [];
  const front: Shape[] = [];
  for (const prop of move.props ?? []) {
    if (prop.k === "pad") back.push(line("fixed", prop.w ?? 6, each(() => prop.pts)));
    else if (prop.k === "frame") back.push(line("fixed", prop.w ?? 2.5, each(() => prop.pts)));
    else if (prop.k === "limb") {
      const frames = STEPS.map((t) => prop.a.map((point, index) => mixPoint(point, prop.b[index]!, t)));
      const w = prop.w ?? 9;
      if (prop.edge) front.push(line("face", w + 2.5, frames));
      (prop.tone === "far" ? back : front).push(line(prop.tone ?? "near", w, frames));
    } else if (prop.k === "cable" || prop.k === "band") front.push(line(prop.k, prop.k === "band" ? 2.5 : 1.5, each((frame) => prop.pts.map((at) => place(at, frame)))));
    else if (prop.k === "bar") front.push(line("gear", prop.w ?? 3, each((frame) => prop.pts.map((at) => place(at, frame)))));
    else if (prop.k === "plate") {
      front.push(dot("gear", prop.r ?? 9, each((frame) => [place(prop.at, frame)])));
      front.push(dot("face", 2, each((frame) => [place(prop.at, frame)])));
    } else if (prop.k === "ball") front.push(dot("gear", prop.r ?? 5, each((frame) => [place(prop.at, frame)])));
    else if (prop.k === "head") front.push(dot("face", HEAD + 1.3, each(() => [prop.at])), dot("near", HEAD, each(() => [prop.at])));
    else if (prop.k === "bell") {
      const dir = prop.dir ?? [90, 90];
      const ends = (frame: number, reach: number): Point[] => {
        const middle = place(prop.at, frame);
        const way = mix(dir[0], dir[1], STEPS[frame]!);
        return [toward(middle, way + 180, reach), toward(middle, way, reach)];
      };
      front.push(line("gear", 3, each((frame) => ends(frame, 6))));
      const heads = (end: 0 | 1) => each((frame) => [ends(frame, 5)[end]!, ends(frame, 8)[end]!]);
      front.push(line("gear", 7, heads(0)), line("gear", 7, heads(1)));
    } else if (prop.k === "kettle") {
      const dir = prop.dir ?? [0, 0];
      const out = (frame: number, reach: number) => toward(place(prop.at, frame), mix(dir[0], dir[1], STEPS[frame]!), reach);
      front.push(line("gear", 3, each((frame) => [out(frame, 0), out(frame, 6)])));
      front.push(dot("gear", 6, each((frame) => [out(frame, 9)])));
    }
  }
  if (!joints.length) return [...back, ...front];
  const body: Shape[] = [];
  const two = joints[0]!.arms.length > 1;
  const twoLegs = joints[0]!.legs.length > 1;
  const far = move.front ? "near" : "far";
  if (twoLegs) body.push(line(far, 7, joints.map((frame) => frame.legs[1]!)));
  if (two) body.push(line(far, 6, joints.map((frame) => frame.arms[1]!)));
  body.push(line("near", 7, joints.map((frame) => frame.legs[0]!)));
  body.push(line("near", move.front ? 15 : 12, joints.map((frame) => [frame.neck, frame.hip])));
  if (move.front) body.push(line("near", 7, joints.map((frame) => [frame.arms[0]![0]!, frame.arms[1]![0]!])));
  body.push(line("near", 5, joints.map((frame) => [frame.neck, frame.headAt])));
  body.push(dot("near", HEAD, joints.map((frame) => [frame.headAt])));
  joints[0]!.features.forEach((_, index) => body.push(dot(move.front ? "face" : "near", move.front ? 1.2 : 1.8, joints.map((frame) => [frame.features[index]!]))));
  const arm = line("near", 6, joints.map((frame) => frame.arms[0]!));
  // A thin edge keeps an arm readable where it crosses the body.
  if (!move.front) body.push(line("face", 8.5, joints.map((frame) => frame.arms[0]!)));
  else for (const side of [0, 1]) if ((move.a?.fore ?? 1) > 0 || side) body.push(line("face", 8.5, joints.map((frame) => frame.arms[side]!.slice(1))));
  if (move.front) body.push(line("near", 6, joints.map((frame) => frame.arms[1]!)));
  body.push(arm);
  return [...back, ...body, ...front];
}

/** The part of the page a move uses, in a 6 by 5 shape so every picture is the same size on screen. */
export function viewBox(shapes: Shape[], floor: boolean): [number, number, number, number] {
  let [left, top, right, bottom] = [Infinity, Infinity, -Infinity, -Infinity];
  for (const shape of shapes) {
    const reach = (shape.r ?? shape.w / 2) + 4;
    for (const [x, y] of shape.frames.flat()) {
      left = Math.min(left, x - reach);
      right = Math.max(right, x + reach);
      top = Math.min(top, y - reach);
      bottom = Math.max(bottom, y + reach);
    }
  }
  if (floor) bottom = 116;
  const width = Math.max(right - left, (bottom - top) * 1.2, 118);
  const height = width / 1.2;
  return [(left + right - width) / 2, floor ? bottom - height : (top + bottom - height) / 2, width, height].map((value) => Math.round(value * 10) / 10) as [number, number, number, number];
}
