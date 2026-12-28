import type { Flat, Limb, Move, Pose, Prop, Reach, Turn, Vec } from "./rig.ts";

const WAY = { u: [0, -1], d: [0, 1], l: [-1, 0], r: [1, 0] } as const;
/** A hand or foot at a place. w is how far it is from the middle of the body, and flare how much the joint opens out. */
const to = (u: number, v: number, way: keyof typeof WAY, w: number, flare = 0): Reach => ({ to: [u, v, w], bend: [WAY[way][0], WAY[way][1], flare] });
const via = (u: number, v: number, w: number, bend: Vec): Reach => ({ to: [u, v, w], bend });
const turn = (upper: number, lower = upper, outUpper = 0, outLower = outUpper): Turn => ({ turn: [upper, lower, outUpper, outLower] });

const pad = (w: number, pts: Flat[], more: Partial<Extract<Prop, { k: "pad" }>> = {}): Prop => ({ k: "pad", w, pts, ...more });
const frame = (pts: Flat[], d = 0, more: Partial<Extract<Prop, { k: "frame" }>> = {}): Prop => ({ k: "frame", pts, d, ...more });
const cable = (from: Vec, ...hands: ("hand" | "hand2")[]): Prop[] => hands.map((hand) => ({ k: "cable", pts: [from, hand] }));
const HANDLE: Prop = { k: "handle" };

const ALONG: [Flat, Flat] = [[90, 0], [90, 0]];
const ACROSS: [Flat, Flat] = [[90, 90], [90, 90]];
const bells = (dir: [Flat, Flat]): Prop[] => [{ k: "bell", at: "hand", dir }, { k: "bell", at: "hand2", dir: dir.map(([a, o]) => [a, -o]) as [Flat, Flat] }];

const FEET = to(80, 109, "r", 7);
/** Standing, facing right. */
const STAND = { hip: [80, 59.5] as Flat, torso: 180, leg: FEET as Limb };
const SIDES = turn(2, 6, 7, 3);

/** Squats: feet stay put, hips travel back and down, knees open over the toes. */
function squat(arms: [Limb, Limb], props: Prop[] = [], lean = 145, depth: Flat = [58, 86], wide = 10): Move {
  return {
    a: { hip: [78, 60], torso: 178, arm: arms[0], leg: to(78, 109, "r", wide, 0.35) },
    b: { hip: depth, torso: lean, arm: arms[1], leg: to(78, 109, "r", wide, 0.35) },
    props,
  };
}

/** Hip hinges: nearly straight knees, chest toward the floor. */
function hinge(props: Prop[]): Move {
  return {
    a: { hip: [78, 59.5], torso: 180, arm: to(84, 60, "l", 11), leg: to(76, 109, "r", 6) },
    b: { hip: [61, 64], torso: 112, arm: to(84, 84, "l", 11), leg: to(76, 109, "r", 6) },
    props,
  };
}

const FLAT_BENCH = [pad(6, [[36, 90], [100, 90]], { d: 7 }), frame([[46, 92], [46, 113]], 6), frame([[92, 92], [92, 113]], 6)];
function flatPress(high: [number, number], low: [number, number, number], bend: Vec, props: Prop[]): Move {
  const lying = { hip: [92, 81] as Flat, torso: 270, leg: to(114, 109, "u", 12, 0.2) };
  return { a: { ...lying, arm: via(62, high[0], high[1], bend) }, b: { ...lying, arm: via(low[0], low[1], low[2], bend) }, props: [...FLAT_BENCH, ...props] };
}

const INCLINE_BENCH = [pad(6, [[97, 106], [50, 72]], { d: 7 }), pad(6, [[88, 105], [105, 105]], { d: 7 }), frame([[72, 92], [72, 113]], 6)];
function inclinePress(high: number, low: number, props: Prop[]): Move {
  const lying = { hip: [90, 93] as Flat, torso: 235, leg: to(116, 109, "u", 12, 0.2) };
  const bend: Vec = [0.3, 1, 0.9];
  return { a: { ...lying, arm: via(68, 42, high, bend) }, b: { ...lying, arm: via(75, 64, low, bend) }, props: [...INCLINE_BENCH, ...props] };
}

/** Sitting on a bench or a chair, facing right. */
const SIT = { hip: [70, 84] as Flat, torso: 180, leg: to(94, 109, "r", 7) };
const CHAIR = [pad(5, [[60, 93], [84, 93]], { d: 14 }), frame([[62, 95], [62, 113]], 12), frame([[82, 95], [82, 113]], 12)];
const CHAIR_BACK = pad(5, [[59, 90], [57, 54]], { d: 14 });
const HIGH_CHAIR = [pad(5, [[56, 91], [80, 91]], { d: 14 }), pad(5, [[55, 88], [53, 54]], { d: 14 }), frame([[58, 93], [58, 113]], 12), frame([[78, 93], [78, 113]], 12)];

function curl(props: Prop[], more: Partial<Move> = {}): Move {
  return { a: { ...STAND, arm: turn(0, 8, 5, 5) }, b: { ...STAND, arm: turn(6, 146, 5, 5) }, props, ...more };
}

/** On the back, head at the left. */
const SUPINE = { hip: [86, 106] as Flat, torso: 270, arm: turn(90, 90, 14, 6) as Limb };
/** Face down, head at the left. */
const PRONE = { hip: [86, 106] as Flat, torso: 270 };
const KNEES_UP = to(112, 109, "u", 8, 0.05);

const BRIDGE: Move = {
  a: { ...SUPINE, leg: KNEES_UP },
  b: { hip: [86, 88], torso: 298, head: 272, arm: turn(84, 90, 14, 6), leg: KNEES_UP },
};

function lunge(props: Prop[]): Move {
  return {
    a: { hip: [80, 59.5], torso: 180, arm: turn(0, 0, 6, 3), leg: to(80, 109, "r", 7), leg2: to(80, 109, "r", 7), foot: 90, foot2: 90 },
    b: { hip: [78, 83], torso: 176, arm: turn(0, 0, 6, 3), leg: to(99, 109, "r", 7), leg2: to(52, 103, "r", 7), foot: 90, foot2: 30 },
    props,
  };
}

/** On the toes, with the ball of the foot staying down. */
function heelRaise(arm: Limb, props: Prop[], more: Partial<Pose> = {}): Move {
  const stand = { torso: 180, leg: turn(0, 0, 2) };
  return { a: { ...stand, hip: [80, 59.5], arm, foot: 90, ...more }, b: { ...stand, hip: [80, 52.5], arm, foot: 48, ...more }, props };
}

const COUNTER = [pad(5, [[100, 60], [128, 60]], { d: 24, near: true }), frame([[124, 62], [124, 113]], 20, { near: true })];
const TOWER = frame([[140, 113], [140, -8]]);

/** Lying on the side facing the viewer, head at the left. The first arm and leg are the upper ones. */
const SIDE = { hip: [86, 100] as Flat, torso: 270, arm: turn(88, 84, 6, 12) as Limb, arm2: turn(262, 265, 20, 0) as Limb };

const ROLLER: Prop = { k: "roller", at: ["feet", 3, -4], r: 3.4, d: 11 };
const HANG_BAR = (u = 80): Prop => ({ k: "roller", at: [u, -10, 0], r: 1.6, d: 36 });
const WALL = pad(5, [[118, 113], [118, 0]], { d: 30, side: true });

/** Sitting with a forearm on a table, the hand past the edge. */
const FOREARM = { ...SIT, arm: turn(35, 88, 0, 0) as Limb, arm2: to(86, 78, "l", 9) as Limb };
const TABLE = [pad(5, [[78, 74.5], [96, 74.5]], { d: 20, near: true, side: true }), frame([[80, 77], [80, 113]], 0, { side: true })];
/** Sitting with a forearm on the thigh, a band under the foot. */
const ON_THIGH = { ...SIT, torso: 158, arm: turn(4, 80, 0, -4) as Limb, arm2: to(88, 80, "l", 9) as Limb };
const FOOT_BAND: Prop = { k: "band", pts: [["foot", 4, 4], "hand"] };

const BAND_ROW: Move = {
  a: { ...STAND, arm: to(112, 38, "d", 7) },
  b: { ...STAND, arm: to(91, 45, "l", 10), pinch: 2 },
  props: [frame([[148, 113], [148, 6]]), { k: "band", pts: [[148, 42, 0], "hand"] }, { k: "band", pts: [[148, 42, 0], "hand2"] }],
};

/** Every drawing, keyed by exercise id. */
export const MOVES: Record<string, Move> = {
  // Barbell
  "bb-squat": squat([turn(-30, 165, 32, 8), turn(-55, 140, 32, 8)], [{ k: "barbell", at: ["neck", -4, 2] }]),
  "bb-front-squat": squat([turn(82, 280, 0, -8), turn(86, 280, 0, -8)], [{ k: "barbell", at: ["neck", 7, 1] }], 160),
  "bb-deadlift": {
    a: { hip: [60, 84], torso: 128, arm: to(82, 97, "l", 13), leg: to(74, 109, "r", 7) },
    b: { hip: [76, 59.5], torso: 180, arm: to(82, 61, "l", 13), leg: to(74, 109, "r", 7) },
    props: [{ k: "barbell", at: "hands", r: 13 }],
  },
  "bb-rdl": hinge([{ k: "barbell", at: "hands", r: 13 }]),
  "bb-hip-thrust": {
    a: { hip: [80, 100], torso: 230, head: 250, arm: via(82, 90, 15, [0, -1, 1]), leg: to(110, 109, "u", 9, 0.1) },
    b: { hip: [86, 79], torso: 270, head: 262, arm: via(86, 69, 15, [0, -1, 1]), leg: to(110, 109, "u", 9, 0.1) },
    props: [pad(10, [[34, 91], [56, 91]], { d: 24 }), frame([[38, 96], [38, 113]], 18), frame([[52, 96], [52, 113]], 18), { k: "barbell", at: ["hip", 0, -10] }],
  },
  "bb-bench": flatPress([48, 17], [66, 71, 17], [0.4, 0.5, 1], [{ k: "barbell", at: "hands" }]),
  "bb-close-grip": flatPress([47, 8], [71, 71, 8], [1, 0.4, 0.3], [{ k: "barbell", at: "hands" }]),
  "bb-incline": inclinePress(16, 16, [{ k: "barbell", at: "hands" }]),
  "bb-ohp": {
    a: { ...STAND, arm: via(89, 30, 13, [0.2, 1, 0.3]) },
    b: { ...STAND, arm: via(81, -4, 13, [0.2, 1, 0.3]) },
    props: [{ k: "barbell", at: "hands" }],
  },
  "bb-row": {
    a: { hip: [62, 63], torso: 114, arm: via(90, 84, 12, [-0.4, -1, 0.5]), leg: to(76, 109, "r", 7) },
    b: { hip: [62, 63], torso: 114, arm: via(77, 66, 12, [-0.4, -1, 0.5]), leg: to(76, 109, "r", 7), pinch: 2 },
    props: [{ k: "barbell", at: "hands" }],
  },
  "bb-curl": curl([{ k: "barbell", at: "hands", r: 9 }]),
  "bb-calf": heelRaise(turn(-30, 165, 32, 8), [{ k: "barbell", at: ["neck", -4, 2] }]),

  // Dumbbell
  "db-bench": flatPress([48, 10], [66, 74, 22], [0.4, 0.6, 1], bells(ACROSS)),
  "db-incline": inclinePress(10, 22, bells(ACROSS)),
  "db-press": { a: { ...SIT, arm: via(75, 48, 23, [0.1, 1, 0.5]) }, b: { ...SIT, arm: via(71, 20, 12, [0.1, 1, 0.5]) }, props: [...CHAIR, CHAIR_BACK, ...bells(ACROSS)] },
  "db-row": {
    a: { hip: [72, 62], torso: 102, arm: via(102, 88, 10, [-0.4, -1, 0.1]), arm2: to(118, 77, "l", 8), leg: to(66, 109, "r", 9), leg2: turn(62, -90), foot2: 270 },
    b: { hip: [72, 62], torso: 102, arm: via(85, 66, 11, [-0.4, -1, 0.1]), arm2: to(118, 77, "l", 8), leg: to(66, 109, "r", 9), leg2: turn(62, -90), foot2: 270 },
    props: [pad(6, [[74, 82], [132, 82]], { d: 7, at: -6 }), frame([[82, 84], [82, 113]], 6, { at: -6 }), frame([[126, 84], [126, 113]], 6, { at: -6 }), { k: "bell", at: "hand" }],
  },
  "db-rdl": hinge(bells(ACROSS)),
  "db-goblet": squat([via(89, 42, 3, [0.2, 1, 0.5]), via(88, 70, 3, [0.2, 1, 0.5])], [{ k: "bell", at: ["hands", 0, 2], dir: [[0, 0], [0, 0]] }], 156, [60, 87], 12),
  "db-split": {
    a: { hip: [76, 63], torso: 172, arm: turn(0, 0, 6, 3), leg: to(94, 109, "r", 6), leg2: to(46, 83, "d", 6), foot2: 285 },
    b: { hip: [74, 84], torso: 164, arm: turn(0, 0, 6, 3), leg: to(94, 109, "r", 6), leg2: to(46, 83, "d", 6), foot2: 285 },
    props: [pad(6, [[22, 90], [50, 90]], { d: 20 }), frame([[26, 92], [26, 113]], 15), frame([[46, 92], [46, 113]], 15), ...bells(ALONG)],
  },
  "db-lunge": lunge(bells(ALONG)),
  "db-lateral": { a: { ...STAND, arm: turn(8, 12, 8, 3) }, b: { ...STAND, arm: turn(8, 60, 86, 74) }, props: bells(ALONG) },
  "db-rear-delt": {
    a: { hip: [62, 63], torso: 112, arm: turn(2, 6, 4, -4), leg: to(76, 109, "r", 7) },
    b: { hip: [62, 63], torso: 112, arm: turn(2, 4, 84, 70), leg: to(76, 109, "r", 7), pinch: 2 },
    props: bells(ALONG),
  },
  "db-curl": curl(bells(ACROSS)),
  "db-hammer": curl(bells([[98, 0], [236, 0]])),
  "db-fly": {
    a: { hip: [92, 81], torso: 270, arm: turn(180, 178, 22, -20), leg: to(114, 109, "u", 12, 0.2) },
    b: { hip: [92, 81], torso: 270, arm: turn(120, 178, 82, 62), leg: to(114, 109, "u", 12, 0.2) },
    props: [...FLAT_BENCH, ...bells(ALONG)],
  },
  "db-tri-ext": {
    a: { ...STAND, arm: turn(178, 330, 0, -14) },
    b: { ...STAND, arm: turn(178, 184, 0, -14) },
    props: [{ k: "bell", at: "hands", dir: [[330, 0], [184, 0]] }],
  },
  "db-shrug": { a: { ...STAND, arm: SIDES, lift: 0 }, b: { ...STAND, arm: SIDES, lift: 6 }, props: bells(ALONG), other: "back" },

  // Cable
  "cable-pulldown": {
    a: { ...SIT, arm: via(77, 23, 21, [0, 1, 0.5]) },
    b: { ...SIT, torso: 186, arm: via(79, 50, 21, [-0.3, 1, 0.5]), pinch: 1 },
    props: [...CHAIR, frame([[80, -14], [118, -14], [118, 113]]), { k: "roller", at: ["knees", -4, -8], r: 3.2, d: 14 }, { k: "handle", over: 8 }, ...cable([80, -14, 0], "hand", "hand2")],
  },
  "cable-row": {
    a: { hip: [58, 96], torso: 172, arm: to(93, 70, "l", 5), leg: to(104, 100, "u", 7), foot: 170 },
    b: { hip: [58, 96], torso: 180, arm: to(72, 78, "l", 6, 0.3), leg: to(104, 100, "u", 7), foot: 170, pinch: 2 },
    props: [pad(6, [[44, 106], [72, 106]], { d: 10 }), pad(4, [[112, 84], [112, 111]], { d: 14, side: true }), TOWER, HANDLE, ...cable([140, 78, 0], "hand", "hand2")],
  },
  "cable-face": {
    a: { ...STAND, arm: via(111, 22, 4, [0, 0.4, 1]) },
    b: { ...STAND, arm: via(91, 14, 17, [-0.5, 0.2, 1]), pinch: 2 },
    props: [TOWER, ...cable([140, 14, 0], "hand", "hand2")],
  },
  "cable-fly": {
    a: { ...STAND, torso: 174, arm: via(86, 33, 40, [-0.5, 0.5, 0.6]) },
    b: { ...STAND, torso: 174, arm: via(108, 50, 3, [-0.2, 0.5, 1]) },
    props: [frame([[70, 113], [70, -4]], 54), { k: "cable", pts: [[70, 0, 54], "hand"] }, { k: "cable", pts: [[70, 0, -54], "hand2"] }],
  },
  "cable-pushdown": {
    a: { ...STAND, torso: 176, arm: turn(4, 126, 2, -4) },
    b: { ...STAND, torso: 176, arm: turn(4, 12, 2, -2) },
    props: [frame([[104, -10], [140, -10], [140, 113]]), HANDLE, ...cable([104, -10, 0], "hand", "hand2")],
  },
  "cable-curl": { ...curl([TOWER, HANDLE, ...cable([140, 106, 0], "hand", "hand2")]) },
  "cable-lateral": {
    a: { ...STAND, arm: via(91, 59, 0, [0.3, 0, 1]), arm2: turn(-12, 30, 20, -10) },
    b: { ...STAND, arm: via(88, 30, 41, [0, 1, 0.2]), arm2: turn(-12, 30, 20, -10) },
    props: [frame([[88, 113], [88, 0]], 0, { at: -44 }), ...cable([88, 106, -44], "hand"), { k: "stick", at: "hand", dir: ALONG, half: 4 }],
  },
  "cable-pullover": {
    a: { hip: [74, 60], torso: 162, arm: turn(128, 128, 2), leg: to(78, 109, "r", 7) },
    b: { hip: [74, 60], torso: 162, arm: turn(8, 12, 2), leg: to(78, 109, "r", 7) },
    props: [frame([[124, -10], [146, -10], [146, 113]]), { k: "handle", over: 7 }, ...cable([124, -10, 0], "hand", "hand2")],
  },

  // Machine
  "mach-legpress": {
    a: { hip: [62, 94], torso: 232, arm: to(68, 99, "d", 14), leg: to(100, 63, "l", 9, 0.2), foot: 218 },
    b: { hip: [62, 94], torso: 232, arm: to(68, 99, "d", 14), leg: to(83, 77, "l", 9, 0.4), foot: 218 },
    props: [pad(7, [[66, 107], [28, 78]], { d: 12 }), frame([[52, 98], [52, 113]], 10), { k: "roller", at: ["feet", -5, -16], at2: ["feet", 13, 8], r: 2.6, d: 18, side: true }],
  },
  "mach-hack": {
    a: { hip: [76, 65], torso: 200, arm: to(82, 40, "r", 13), leg: to(100, 106, "r", 9, 0.2) },
    b: { hip: [84, 88], torso: 200, arm: to(90, 63, "r", 13), leg: to(100, 106, "r", 9, 0.3) },
    props: [frame([[48, 14], [84, 113]], 14), pad(5, [[94, 111], [116, 107]], { d: 18 }), { k: "roller", at: ["neck", -9, -4], at2: ["hip", -9, 4], r: 2.6, d: 12 }],
    other: "front",
  },
  "mach-extension": {
    a: { hip: [66, 78], torso: 188, arm: to(68, 84, "l", 13), leg: turn(90, 4) },
    b: { hip: [66, 78], torso: 188, arm: to(68, 84, "l", 13), leg: turn(90, 86) },
    props: [pad(6, [[56, 87], [84, 87]], { d: 13 }), pad(6, [[54, 84], [49, 46]], { d: 12 }), frame([[70, 90], [70, 113]], 10), { k: "roller", at: ["feet", 5, -4], r: 3.2, d: 12 }],
  },
  "mach-curl": {
    face: -1,
    a: { hip: [84, 79], torso: 270, arm: to(50, 99, "r", 10), leg: turn(90, 90) },
    b: { hip: [84, 79], torso: 270, arm: to(50, 99, "r", 10), leg: turn(90, 184) },
    props: [pad(6, [[46, 88.5], [108, 88.5]], { d: 11 }), frame([[56, 91], [56, 113]], 9), frame([[100, 91], [100, 113]], 9), ROLLER],
    other: "top",
  },
  "mach-chest": {
    a: { ...SIT, arm: via(84, 58, 18, [-0.6, 0.4, 1]) },
    b: { ...SIT, arm: via(102, 57, 13, [-0.6, 0.4, 1]) },
    props: [...CHAIR, CHAIR_BACK, { k: "stick", at: "hand", half: 6 }, { k: "stick", at: "hand2", half: 6 }],
  },
  "mach-shoulder": {
    a: { ...SIT, arm: via(80, 48, 19, [0.2, 1, 0.5]) },
    b: { ...SIT, arm: via(74, 20, 15, [0.2, 1, 0.5]) },
    props: [...CHAIR, CHAIR_BACK, { k: "stick", at: "hand", dir: ALONG, half: 6 }, { k: "stick", at: "hand2", dir: ALONG, half: 6 }],
  },
  "mach-pecdeck": {
    a: { ...SIT, arm: via(76, 42, 34, [0, 1, 0.8]) },
    b: { ...SIT, arm: via(97, 42, 4, [0.2, 0.8, 0.6]) },
    props: [...CHAIR, CHAIR_BACK, { k: "stick", at: "hand", half: 8 }, { k: "stick", at: "hand2", half: 8 }],
  },
  "mach-row": {
    a: { ...SIT, arm: to(103, 60, "l", 9) },
    b: { ...SIT, arm: to(83, 63, "l", 12, 0.3), pinch: 2 },
    props: [...CHAIR, pad(7, [[84, 78], [84, 60]], { d: 7, side: true }), frame([[84, 80], [96, 113]], 0, { side: true }), { k: "stick", at: "hand", half: 5 }, { k: "stick", at: "hand2", half: 5 }],
  },
  "mach-calf": {
    a: { hip: [62, 76], torso: 180, arm: to(83, 70, "l", 8), leg: turn(84, 2), foot: 112 },
    b: { hip: [62, 76], torso: 180, arm: to(83, 64, "l", 8), leg: turn(102, 2), foot: 62 },
    props: [pad(6, [[52, 86], [76, 86]], { d: 12 }), frame([[64, 88], [64, 113]], 9), pad(6, [[95, 108], [107, 108]], { d: 14 }), { k: "roller", at: ["knees", -9, -8], at2: ["knees", 3, -8], r: 3.2, d: 13 }],
  },
  "mach-hip-abd": {
    a: { ...SIT, arm: to(72, 88, "l", 14), leg: via(94, 109, 5, [1, -0.3, 0]) },
    b: { ...SIT, arm: to(72, 88, "l", 14), leg: via(88, 108, 27, [1, -0.3, 0.5]) },
    props: [...CHAIR, CHAIR_BACK, { k: "ball", at: ["knee", 0, 0, 7], r: 4.2 }, { k: "ball", at: ["knee2", 0, 0, -7], r: 4.2 }],
  },

  // Bodyweight
  "bw-pushup": {
    face: -1,
    a: { hip: [76.3, 86.5], torso: 251, arm: via(46, 110, 13, [0.8, 0, 0.8]), hand: [270, 0], leg: turn(71), foot: 10 },
    b: { hip: [78, 100.4], torso: 267, arm: via(46, 110, 13, [0.8, -0.2, 0.8]), hand: [270, 0], leg: turn(87), foot: 10 },
    names: ["Side", "From the head"],
    other: "back",
  },
  "bw-dip": {
    a: { hip: [78, 60], torso: 172, arm: to(82, 62, "l", 13, 0.1), leg: turn(8, -78) },
    b: { hip: [72, 77], torso: 158, arm: to(82, 62, "l", 13, 0.3), leg: turn(8, -78) },
    props: [frame([[66, 66], [102, 66]], 13, { w: 3.2 }), frame([[70, 66], [70, 113]], 13), frame([[98, 66], [98, 113]], 13)],
  },
  "bw-pike": {
    face: -1,
    a: { hip: [80, 57], torso: 325, arm: via(44, 109, 12, [0.6, 0, 1]), hand: [270, 0], leg: to(103, 104, "l", 7), foot: 20 },
    b: { hip: [77, 65], torso: 322, arm: via(44, 109, 12, [0.6, 0, 1]), hand: [270, 0], leg: to(103, 104, "l", 7), foot: 20 },
    names: ["Side", "From the head"],
    other: "back",
  },
  "bw-pullup": {
    a: { hip: [80, 50], torso: 180, arm: via(80, -8, 19, [0, 1, 0.6]), leg: turn(6, -30, 1, 0) },
    b: { hip: [80, 27], torso: 184, arm: via(80, -8, 19, [-0.3, 1, 0.5]), leg: turn(6, -30, 1, 0) },
    props: [HANG_BAR(), frame([[80, -10], [80, 113]], 36)],
    other: "back",
  },
  "bw-chin": {
    a: { hip: [79, 55], torso: 180, arm: via(82, -8, 9, [1, 0.6, 0]), leg: turn(6, -30, 1, 0) },
    b: { hip: [78, 30], torso: 186, arm: via(82, -8, 9, [1, 0.8, 0]), leg: turn(6, -30, 1, 0) },
    props: [HANG_BAR(82), frame([[82, -10], [82, 113]], 36)],
  },
  "bw-row": {
    a: { hip: [83.6, 99], torso: 261, arm: via(52, 60, 15, [0.3, 0.6, 1]), leg: turn(81), foot: 165 },
    b: { hip: [83.4, 84.6], torso: 246, arm: via(52, 60, 15, [0.3, 0.8, 1]), leg: turn(66), foot: 150, pinch: 2 },
    props: [frame([[52, 113], [52, 34]], 30), { k: "roller", at: [52, 59, 0], r: 1.6, d: 32 }],
  },
  "bw-plank": { face: -1, a: { hip: [81.5, 94], torso: 260, arm: turn(0, 270), leg: turn(80), foot: 10 }, names: ["Side", "From the head"], other: "back" },
  "bw-deadbug": {
    a: { hip: [88, 106], torso: 270, arm: turn(180), arm2: turn(180), leg: turn(178, 92), leg2: turn(178, 92) },
    b: { hip: [88, 106], torso: 270, arm: turn(180), arm2: turn(262), leg: turn(102, 98), leg2: turn(178, 92) },
    other: "top",
  },
  "bw-legraise": {
    a: { hip: [79, 57], torso: 180, arm: to(80, -8, "l", 11), leg: turn(2, -6) },
    b: { hip: [81, 57], torso: 174, arm: to(80, -8, "l", 11), leg: turn(98, 88) },
    props: [HANG_BAR()],
  },
  "bw-bridge": BRIDGE,
  "bw-squat": squat([turn(4, 12, 4), turn(82, 92, 2)], [], 145),
  "bw-lunge": lunge([]),
  "bw-nordic": {
    a: { hip: [80, 81], torso: 180, arm: turn(14, 120, 0, -6), leg: turn(0, -90), foot: 270 },
    b: { hip: [99.5, 90.3], torso: 129, arm: turn(70, 110, 0, -6), leg: turn(-51, -90), foot: 270 },
    props: [{ k: "roller", at: ["feet", 3, -5], r: 3, d: 14 }],
  },

  // Kettlebell and band
  "kb-swing": {
    a: { hip: [60, 68], torso: 118, arm: to(70, 82, "l", 2), leg: to(76, 109, "r", 12, 0.1) },
    b: { hip: [78, 60], torso: 182, arm: to(110, 34, "l", 2), leg: to(76, 109, "r", 12, 0.1) },
    props: [{ k: "kettle", at: "hands", dir: [-60, 88] }],
  },
  "kb-goblet": squat([via(89, 42, 4, [0.2, 1, 0.5]), via(88, 70, 4, [0.2, 1, 0.5])], [{ k: "kettle", at: "hands" }], 156, [60, 87], 12),
  "kb-press": {
    a: { ...STAND, arm: via(87, 28, 13, [0.3, 1, 0.3]), arm2: turn(-4, 4, 12, 4) },
    b: { ...STAND, arm: via(81, -5, 10, [0.3, 1, 0.3]), arm2: turn(-4, 4, 12, 4) },
    props: [{ k: "kettle", at: "hand", dir: [60, 40] }],
  },
  "kb-row": {
    a: { hip: [64, 66], torso: 116, arm: via(90, 86, 9, [-0.4, -1, 0.1]), arm2: via(97, 82, 8, [-1, 0, 0]), leg: to(46, 107, "r", 7), leg2: to(94, 109, "r", 7), foot: 60, foot2: 90 },
    b: { hip: [64, 66], torso: 116, arm: via(77, 68, 10, [-0.4, -1, 0.1]), arm2: via(97, 82, 8, [-1, 0, 0]), leg: to(46, 107, "r", 7), leg2: to(94, 109, "r", 7), foot: 60, foot2: 90 },
    props: [{ k: "kettle", at: "hand" }],
  },
  "band-pullapart": {
    a: { ...STAND, arm: turn(90, 90, 2) },
    b: { ...STAND, arm: turn(90, 90, 82, 82), pinch: 2 },
    props: [{ k: "band", pts: ["hand", "hand2"] }],
  },
  "band-row": BAND_ROW,
  "band-squat": squat([via(87, 31, 11, [0.3, 1, 0.3]), via(86, 61, 11, [0.3, 1, 0.3])], [{ k: "band", pts: [["foot", 3, 3], "hand"] }, { k: "band", pts: [["foot2", 3, 3], "hand2"] }]),

  // Rehab: thigh, knee and hip
  "rehab-quad-set": {
    a: { hip: [62, 106], torso: 198, arm: to(38, 109, "l", 11), leg: turn(97, 82), leg2: to(92, 109, "u", 6), foot: 180 },
    b: { hip: [62, 106], torso: 198, arm: to(38, 109, "l", 11), leg: turn(90, 90), leg2: to(92, 109, "u", 6), foot: 180 },
  },
  "rehab-slr": { a: { ...SUPINE, leg: turn(90), leg2: KNEES_UP }, b: { ...SUPINE, leg: turn(115), leg2: KNEES_UP } },
  "rehab-half-squat": squat([turn(60, 80), turn(82, 92)], [], 156, [66, 72]),
  "rehab-leg-extension": {
    a: { ...SIT, hip: [66, 82], arm: to(70, 88, "l", 13), leg: turn(90, 2), leg2: turn(90, 2) },
    b: { ...SIT, hip: [66, 82], arm: to(70, 88, "l", 13), leg: turn(92, 86), leg2: turn(90, 2) },
    props: HIGH_CHAIR,
  },
  "rehab-hip-abduction": { lie: true, a: { ...SIDE, leg: turn(90), leg2: turn(92, 91) }, b: { ...SIDE, leg: turn(116), leg2: turn(92, 91) } },
  "rehab-hip-adduction": {
    area: "inner thigh",
    second: true,
    lie: true,
    a: { ...SIDE, leg: via(108, 108, 16, [0, -1, 0.6]), leg2: turn(90) },
    b: { ...SIDE, leg: via(108, 108, 16, [0, -1, 0.6]), leg2: turn(104) },
  },
  "rehab-clamshell": {
    lie: true,
    a: { ...SIDE, leg: via(112, 104, 0, [0.4, 0, 1]), leg2: via(112, 110, 0, [0.4, 0, 1]) },
    b: { ...SIDE, leg: via(112, 104, 0, [0.4, -1.3, 0.8]), leg2: via(112, 110, 0, [0.4, 0, 1]) },
  },
  "rehab-prone-hip-extension": {
    face: -1,
    a: { hip: [86, 98], torso: 266, arm: turn(84, 84, 12, 4), leg: turn(80, 178), leg2: turn(82, 82), foot2: 60 },
    b: { hip: [86, 98], torso: 266, arm: turn(84, 84, 12, 4), leg: turn(106, 186), leg2: turn(82, 82), foot2: 60 },
    props: [pad(8, [[78, 109], [96, 109]], { d: 14 })],
    other: "top",
  },
  "rehab-glute-set": { face: -1, a: { ...PRONE, arm: turn(90, 90, 12, 4), leg: turn(90), foot: 60 }, other: "top" },
  "rehab-hip-rotator-stretch": {
    a: { ...SIT, hip: [66, 82], arm: to(88, 74, "l", 4), leg: via(90, 78, -7, [0.5, 0, 1]), leg2: turn(90, 2) },
    b: { ...SIT, hip: [66, 82], torso: 148, arm: to(94, 78, "l", 4, 0.6), leg: via(90, 78, -7, [0.5, 0, 1]), leg2: turn(90, 2) },
    props: HIGH_CHAIR.filter((_, index) => index !== 1),
  },
  "rehab-bridge": BRIDGE,
  "rehab-single-bridge": {
    a: { ...BRIDGE.a, leg2: turn(135, 100) },
    b: { ...BRIDGE.b!, leg2: turn(102) },
  },
  "rehab-balance": {
    a: { ...STAND, leg: turn(0, 0, -2), arm: via(102, 55, 12, [0, 1, 0.2]), arm2: SIDES, leg2: turn(0, 0, 3) },
    b: { ...STAND, leg: turn(0, 0, -5), arm: via(102, 55, 12, [0, 1, 0.2]), arm2: SIDES, leg2: turn(18, -62, 3) },
    props: COUNTER,
  },
  "rehab-hamstring-set": {
    a: { hip: [62, 106], torso: 198, arm: to(38, 109, "l", 11), leg: to(98, 107, "u", 6), foot: 95, leg2: turn(90), foot2: 180 },
    b: { hip: [62, 106], torso: 198, arm: to(38, 109, "l", 11), leg: to(98, 109, "u", 6), foot: 128, leg2: turn(90), foot2: 180 },
  },
  "rehab-prone-curl": {
    face: -1,
    a: { ...PRONE, arm: turn(90, 90, 12, 4), leg: turn(90), leg2: turn(90), foot: 60, foot2: 60 },
    b: { ...PRONE, arm: turn(90, 90, 12, 4), leg: turn(90, 176), leg2: turn(90), foot: 84, foot2: 60 },
    other: "top",
  },
  "rehab-standing-hip-extension": {
    a: { ...STAND, arm: to(112, 38, "d", 10), leg: turn(0, 0, 1), leg2: turn(0, 0, 1) },
    b: { ...STAND, torso: 177, arm: to(112, 38, "d", 10), leg: turn(-28, -28, 1), leg2: turn(0, 0, 1) },
    props: [WALL],
    other: "back",
  },
  "rehab-hamstring-slider": {
    a: { ...BRIDGE.b!, leg: to(112, 107, "u", 8), foot: 150 },
    b: { hip: [88, 99], torso: 281, head: 272, arm: turn(84, 90, 14, 6), leg: to(135, 107, "u", 8), foot: 150 },
    props: [{ k: "roller", at: ["feet", 0, 4], r: 1.4, d: 12 }],
  },

  // Rehab: calf and ankle
  "rehab-ankle-pump": {
    a: { hip: [62, 106], torso: 198, arm: to(38, 109, "l", 11), leg: turn(90), leg2: turn(90), foot: 200, foot2: 175 },
    b: { hip: [62, 106], torso: 198, arm: to(38, 109, "l", 11), leg: turn(90), leg2: turn(90), foot: 118, foot2: 175 },
    focus: { at: "foot", size: 25, shift: [-8, -4] },
    other: "top",
  },
  "rehab-seated-heel-raise": {
    a: { ...SIT, hip: [66, 82], arm: to(84, 78, "l", 8), leg: turn(90, 2), foot: 90 },
    b: { ...SIT, hip: [66, 82], arm: to(84, 74, "l", 8), leg: turn(104, 2), foot: 48 },
    props: HIGH_CHAIR,
  },
  "rehab-heel-raise": heelRaise(via(102, 55, 12, [0, 1, 0.2]), COUNTER),
  "rehab-bent-heel-raise": {
    a: { hip: [74, 65], torso: 176, arm: via(102, 55, 12, [0, 1, 0.2]), leg: to(80, 109, "r", 7), foot: 90 },
    b: { hip: [74, 58], torso: 176, arm: via(102, 55, 12, [0, 1, 0.2]), leg: to(80, 102, "r", 7), foot: 48 },
    props: COUNTER,
  },
  "rehab-step-heel-raise": {
    a: { ...heelRaise(SIDES, []).a, hip: [80, 53], arm: to(106, 40, "d", 14), foot: 124 },
    b: { ...heelRaise(SIDES, []).a, hip: [80, 41], arm: to(106, 38, "d", 14), foot: 48 },
    props: [pad(12, [[93, 105.5], [126, 105.5]], { d: 26 }), frame([[104, 43], [122, 30]], 14), frame([[112, 100], [112, 38]], 14)],
    other: "back",
  },
  "rehab-ankle-alphabet": {
    a: { ...SIT, hip: [66, 78], arm: to(82, 76, "l", 8), leg: turn(90, 14), leg2: turn(90, 2), foot: 55 },
    b: { ...SIT, hip: [66, 78], arm: to(82, 76, "l", 8), leg: turn(90, 14), leg2: turn(90, 2), foot: 125 },
    focus: { at: "foot", size: 25, shift: [2, -8] },
  },
  "rehab-towel-curl": {
    a: { ...SIT, hip: [66, 82], arm: to(82, 78, "l", 8), leg: turn(90, 0), leg2: turn(90, -14), foot: 90 },
    b: { ...SIT, hip: [66, 82], arm: to(82, 78, "l", 8), leg: turn(90, 0), leg2: turn(90, -14), foot: 76 },
    props: [{ k: "cloth", a: [[86, 113], [104, 113], [110, 113], [116, 113], [122, 113], [128, 113]], b: [[86, 113], [97, 113], [100, 109], [103, 113], [106, 109], [110, 113]] }],
    focus: { at: "foot", size: 23, shift: [7, -8] },
  },
  "rehab-band-ankle": {
    a: { hip: [62, 106], torso: 194, arm: to(76, 90, "l", 4), leg: turn(90), leg2: turn(90), foot: 185, foot2: 175 },
    b: { hip: [62, 106], torso: 194, arm: to(76, 90, "l", 4), leg: turn(90), leg2: turn(90), foot: 122, foot2: 175 },
    props: [{ k: "band", pts: ["toe", "hands"] }],
  },

  // Rehab: groin and trunk
  "rehab-adductor-squeeze": {
    area: "inner thigh",
    a: { ...SUPINE, leg: to(110, 109, "u", 9, 0.05) },
    b: { ...SUPINE, leg: to(110, 109, "u", 9, -0.05) },
    props: [{ k: "ball", at: ["knees", 0, 0], r: 5.6, r2: 4.8 }],
  },
  "rehab-short-copenhagen": {
    area: "inner thigh",
    lie: true,
    a: { hip: [84, 99], torso: 239, arm: turn(70, 62, 10), arm2: turn(4, 270, 0, 60), leg: turn(100, 90, 0, 20), leg2: turn(78, 90, 0, 30) },
    b: { hip: [86, 88], torso: 259, arm: turn(76, 80, 10), arm2: turn(2, 270, 0, 60), leg: turn(86, 90, 0, 20), leg2: turn(80, 92, 0, 30) },
    props: [pad(6, [[108, 89], [144, 89]], { d: 16, at: 6 }), frame([[114, 92], [114, 113]], 12, { at: 6 }), frame([[138, 92], [138, 113]], 12, { at: 6 })],
  },
  "rehab-brace": { a: { ...SUPINE, arm: via(82, 99, 4, [0, -0.4, 1]), leg: KNEES_UP } },
  "rehab-pelvic-tilt": {
    a: { ...SUPINE, leg: KNEES_UP },
    b: { ...SUPINE, hip: [86, 102.5], torso: 276, head: 270, leg: KNEES_UP },
  },
  "rehab-bird-dog": {
    face: -1,
    a: { hip: [86, 81], torso: 265, arm: turn(0), arm2: turn(0), leg: turn(0, 90), leg2: turn(0, 90), foot: 60, foot2: 60, hand: [270, 0], hand2: [270, 0] },
    b: { hip: [86, 81], torso: 265, arm: turn(0), arm2: turn(270), leg: turn(94, 92), leg2: turn(0, 90), foot: 30, foot2: 60, hand: [270, 0], hand2: [270, 0] },
    names: ["Side", "From the head"],
    other: "back",
  },
  "rehab-side-plank": {
    lie: true,
    a: { hip: [84, 103], torso: 233, arm: turn(66, 60, 6), arm2: turn(2, 270, 0, 60), leg: turn(80, 92, 0, -50), leg2: turn(88, 90, 0, -50) },
    b: { hip: [84, 91], torso: 254, arm: turn(74, 78, 6), arm2: turn(2, 270, 0, 60), leg: turn(58, 92, 0, -50), leg2: turn(68, 90, 0, -50) },
  },
  "rehab-curl-up": {
    a: { ...SUPINE, arm: turn(90, 92, 4, -6), leg: KNEES_UP },
    b: { ...SUPINE, torso: 252, head: 240, arm: turn(98, 100, 4, -6), leg: KNEES_UP },
  },

  // Rehab: shoulder, chest and upper back
  "rehab-pendulum": {
    a: { hip: [58, 64], torso: 116, arm: turn(-20), arm2: to(106, 66, "l", 9), leg: to(66, 109, "r", 7) },
    b: { hip: [58, 64], torso: 116, arm: turn(22), arm2: to(106, 66, "l", 9), leg: to(66, 109, "r", 7) },
    props: [pad(5, [[100, 73], [130, 73]], { d: 12, at: -14, near: true }), frame([[106, 75], [106, 113]], 8, { at: -14, near: true }), frame([[126, 75], [126, 113]], 8, { at: -14, near: true })],
  },
  "rehab-scapula-set": {
    face: -1,
    a: { ...PRONE, arm: turn(90, 90, 12, 4), leg: turn(90), foot: 60 },
    b: { ...PRONE, arm: turn(96, 94, 8, 0), leg: turn(90), foot: 60, pinch: 4 },
    other: "top",
  },
  "rehab-band-er": {
    a: { ...STAND, arm: turn(0, 90, 1, -28), arm2: SIDES },
    b: { ...STAND, arm: turn(0, 90, 1, 58), arm2: SIDES },
    props: [frame([[92, 113], [92, 4]], 0, { at: -48 }), { k: "band", pts: [[92, 45, -48], "hand"] }],
  },
  "rehab-side-er": {
    lie: true,
    a: { ...SIDE, arm: turn(88, 0, 0, 38), leg: via(120, 104, -6, [0, 0, 1]), leg2: via(120, 110, -6, [0, 0, 1]) },
    b: { ...SIDE, arm: turn(88, 0, 0, 140), leg: via(120, 104, -6, [0, 0, 1]), leg2: via(120, 110, -6, [0, 0, 1]) },
  },
  "rehab-band-ir": {
    a: { ...STAND, arm: turn(0, 90, 1, 50), arm2: SIDES },
    b: { ...STAND, arm: turn(0, 90, 1, -40), arm2: SIDES },
    props: [frame([[92, 113], [92, 4]], 0, { at: 52 }), { k: "band", pts: [[92, 45, 52], "hand"] }],
  },
  "rehab-band-row": BAND_ROW,
  "rehab-prone-raise": {
    face: -1,
    a: { hip: [92, 76], torso: 270, arm: turn(0, 0, 6, 0), arm2: turn(90, 90, 6), leg: turn(90), foot: 60 },
    b: { hip: [92, 76], torso: 270, arm: turn(300, 300, 84, 84), arm2: turn(90, 90, 6), leg: turn(90), foot: 60 },
    props: [pad(8, [[40, 87], [146, 87]], { d: 11, at: -5 }), frame([[48, 94], [48, 113]], 9, { at: -5 }), frame([[138, 94], [138, 113]], 9, { at: -5 })],
    names: ["Side", "From the head"],
    other: "back",
  },
  "rehab-wall-pushup": {
    a: { hip: [74.2, 60.5], torso: 166, arm: via(112, 42, 12, [0, 1, 0.6]), leg: turn(-14, -14, 2) },
    b: { hip: [83, 63.6], torso: 155, arm: via(112, 42, 12, [0, 1, 0.6]), leg: turn(-25, -25, 2) },
    props: [WALL],
    other: "back",
  },
  "rehab-raised-pushup": {
    a: { hip: [80, 73.7], torso: 130, arm: via(110, 84, 12, [-1, 0.2, 0.6]), leg: turn(-50), foot: 40 },
    b: { hip: [86, 82.5], torso: 118, arm: via(110, 84, 12, [-1, 0.2, 0.6]), leg: turn(-62), foot: 40 },
    props: [pad(6, [[100, 91], [132, 91]], { d: 24, near: true }), frame([[104, 93], [104, 113]], 18, { near: true }), frame([[126, 93], [126, 113]], 18, { near: true })],
  },
  "rehab-upper-back-stretch": {
    a: { ...STAND, arm: via(106, 40, 1, [0, 0.6, 1]) },
    b: { ...STAND, torso: 174, head: 146, arm: via(115, 38, 1, [0, 0.6, 1]) },
  },

  // Rehab: neck
  "rehab-neck-turn": {
    area: "neck",
    a: { ...SIT, look: -65, arm: to(84, 78, "l", 8) },
    b: { ...SIT, look: 65, arm: to(84, 78, "l", 8) },
    props: [...CHAIR, CHAIR_BACK],
  },
  "rehab-blade-squeeze": { a: { ...STAND, arm: turn(12, 16, 6) }, b: { ...STAND, arm: turn(-16, 6, 6), pinch: 5 }, other: "back" },
  "rehab-chin-tuck": {
    area: "neck",
    a: { ...SIT, headShift: [6, 0], arm: to(84, 78, "l", 8) },
    b: { ...SIT, headShift: [-3, 0], arm: to(84, 78, "l", 8) },
    props: [...CHAIR, CHAIR_BACK],
  },
  "rehab-neck-isometric": { area: "neck", a: { ...SIT, arm: via(82, 42, -1, [0.6, 1, 0.5]), hand: [200, 0], arm2: to(84, 78, "l", 8) }, props: [...CHAIR, CHAIR_BACK] },

  // Rehab: elbow, arm and wrist
  "rehab-elbow-bend": curl([]),
  "rehab-band-curl": curl([{ k: "band", pts: [["foot", 4, 3], "hand"] }], { a: { ...STAND, arm: turn(0, 8, 5, 5), arm2: SIDES }, b: { ...STAND, arm: turn(6, 146, 5, 5), arm2: SIDES } }),
  "rehab-light-curl": curl([{ k: "bell", at: "hand", dir: ACROSS, r: 2.6 }], { a: { ...STAND, arm: turn(0, 8, 5, 5), arm2: SIDES }, b: { ...STAND, arm: turn(6, 146, 5, 5), arm2: SIDES } }),
  "rehab-band-triceps": {
    a: { ...STAND, torso: 176, arm: turn(4, 126, 2, -4) },
    b: { ...STAND, torso: 176, arm: turn(4, 12, 2, -2) },
    props: [frame([[108, 113], [108, -10]], 0, { side: true }), { k: "band", pts: [[107, -6, 0], "hand"] }, { k: "band", pts: [[107, -6, 0], "hand2"] }],
  },
  "rehab-chair-pushup": {
    a: { ...SIT, arm: to(76, 74, "l", 14), leg: to(96, 109, "r", 7) },
    b: { ...SIT, hip: [70, 73], arm: to(76, 74, "l", 14), leg: to(96, 109, "r", 7) },
    props: [...CHAIR, CHAIR_BACK, frame([[58, 78], [88, 78], [88, 93]], 14, { w: 3.4 })],
  },
  "rehab-wrist-ext-stretch": {
    area: "forearm",
    open: true,
    a: { ...STAND, arm: turn(88, 88), arm2: via(116, 24, -3, [0.2, 1, 0.8]), hand: [92, 0] },
    b: { ...STAND, arm: turn(88, 88), arm2: via(110, 21, -5, [0.2, 1, 0.8]), hand: [168, 0] },
    focus: { at: "hand", size: 25, shift: [-9, 4] },
    other: "top",
  },
  "rehab-wrist-flex-stretch": {
    area: "forearm",
    open: true,
    a: { ...STAND, arm: turn(88, 88), arm2: via(116, 34, -3, [0.2, 1, 0.8]), hand: [86, 0] },
    b: { ...STAND, arm: turn(88, 88), arm2: via(110, 37, -5, [0.2, 1, 0.8]), hand: [8, 0] },
    focus: { at: "hand", size: 25, shift: [-9, 2] },
    other: "top",
  },
  "rehab-wrist-raise": { area: "forearm", open: true, a: { ...FOREARM, hand: [40, 0], thumb: [60, -80] }, b: { ...FOREARM, hand: [128, 0], thumb: [60, -80] }, props: TABLE, focus: { at: "hand", size: 25, shift: [-8, 0] } },
  "rehab-wrist-curl": { area: "forearm", open: true, a: { ...FOREARM, hand: [40, 0], thumb: [60, 80] }, b: { ...FOREARM, hand: [136, 0], thumb: [60, 80] }, props: TABLE, focus: { at: "hand", size: 25, shift: [-8, 0] } },
  "rehab-forearm-turn": {
    area: "forearm",
    open: true,
    a: { ...STAND, arm: turn(2, 90, 3, 0), arm2: SIDES, thumb: [180, 85] },
    b: { ...STAND, arm: turn(2, 90, 3, 0), arm2: SIDES, thumb: [180, -85] },
    focus: { at: "hand", size: 23, shift: [-8, 0] },
  },
  "rehab-band-supination": {
    area: "forearm",
    a: { ...ON_THIGH, hand: [82, 0], thumb: [180, -85] },
    b: { ...ON_THIGH, hand: [82, 0], thumb: [180, 85] },
    props: [...CHAIR, FOOT_BAND],
    focus: { at: "hand", size: 27, shift: [-6, 10] },
  },
  "rehab-ball-squeeze": {
    area: "forearm",
    a: { ...STAND, arm: turn(8, 90, 4, 0), arm2: SIDES },
    props: [{ k: "ball", at: "palm", r: 5, r2: 3.8, under: true }],
    focus: { at: "hand", size: 21, shift: [-7, 0] },
  },
  "rehab-band-wrist-ext": { area: "forearm", a: { ...ON_THIGH, hand: [48, 0], thumb: [60, -80] }, b: { ...ON_THIGH, hand: [128, 0], thumb: [60, -80] }, props: [...CHAIR, FOOT_BAND], focus: { at: "hand", size: 27, shift: [-6, 10] } },
  "rehab-band-wrist-flex": { area: "forearm", a: { ...ON_THIGH, hand: [48, 0], thumb: [60, 80] }, b: { ...ON_THIGH, hand: [128, 0], thumb: [60, 80] }, props: [...CHAIR, FOOT_BAND], focus: { at: "hand", size: 27, shift: [-6, 10] } },
};
