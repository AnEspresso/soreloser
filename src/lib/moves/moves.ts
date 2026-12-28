import type { Limb, Move, Point, Pose, Prop } from "./rig.ts";

const to = (x: number, y: number, bend: "u" | "d" | "l" | "r"): Limb => ({ to: [x, y], bend });
const pad = (w: number, ...pts: Point[]): Prop => ({ k: "pad", w, pts });
const frame = (...pts: Point[]): Prop => ({ k: "frame", pts });
const limb = (a: Point[], b: Point[], w = 9, tone: "near" | "far" | "band" | "gear" = "near", edge = false): Prop => ({ k: "limb", a, b, w, tone, edge });

/** Standing, seen from the side, facing right. */
const STAND = { hip: [80, 59] as Point, torso: 180, leg: [0, 0] as Limb };

/** Squats: feet stay put, hips travel back and down. */
function squat(arms: [Limb, Limb], props: Prop[] = [], lean = 145, depth: Point = [58, 86]): Move {
  return {
    a: { hip: [78, 59], torso: 178, arm: arms[0], leg: to(78, 109, "r") },
    b: { hip: depth, torso: lean, arm: arms[1], leg: to(78, 109, "r") },
    props,
  };
}

/** Hip hinges: nearly straight knees, chest toward the floor. */
function hinge(props: Prop[]): Move {
  return {
    a: { hip: [78, 59], torso: 180, arm: to(83, 60, "l"), leg: to(76, 109, "r") },
    b: { hip: [61, 64], torso: 112, arm: to(83, 84, "l"), leg: to(76, 109, "r") },
    props,
  };
}

const FLAT_BENCH = [pad(6, [44, 90], [100, 90]), frame([52, 92], [52, 112]), frame([92, 92], [92, 112])];
function flatPress(low: Point, props: Prop[]): Move {
  const lying = { hip: [92, 81] as Point, torso: 270, leg: to(114, 109, "u") };
  return { a: { ...lying, arm: to(62, 47, "r") }, b: { ...lying, arm: to(low[0], low[1], "r") }, props: [...FLAT_BENCH, ...props] };
}

const INCLINE_BENCH = [pad(6, [96, 105], [54, 76]), pad(6, [88, 104], [104, 104]), frame([74, 92], [74, 112])];
function inclinePress(props: Prop[]): Move {
  const lying = { hip: [90, 93] as Point, torso: 235, leg: to(116, 109, "u") };
  return { a: { ...lying, arm: to(68, 41, "r") }, b: { ...lying, arm: to(74, 63, "d") }, props: [...INCLINE_BENCH, ...props] };
}

/** Sitting on a bench or a chair, facing right. */
const SIT = { hip: [70, 84] as Point, torso: 180, leg: to(94, 109, "r") };
const CHAIR = [pad(5, [60, 93], [84, 93]), frame([62, 95], [62, 112]), frame([82, 95], [82, 112])];
const CHAIR_BACK = pad(5, [59, 90], [57, 54]);

function curl(props: Prop[]): Move {
  return { a: { ...STAND, arm: [0, 8] }, b: { ...STAND, arm: [6, 146] }, props };
}


/** On the back, head at the left. */
const SUPINE = { hip: [86, 105] as Point, torso: 270, arm: [90, 90] as Limb };
/** Face down, head at the left. */
const PRONE = { hip: [86, 105] as Point, torso: 270 };

const BRIDGE: Move = {
  a: { ...SUPINE, leg: to(112, 109, "u") },
  b: { hip: [86, 88], torso: 298, head: 272, arm: [84, 90], leg: to(112, 109, "u") },
};

function lunge(props: Prop[]): Move {
  return {
    a: { hip: [80, 59], torso: 180, arm: [0, 0], leg: to(80, 109, "r"), leg2: to(80, 109, "r"), foot2: 90 },
    b: { hip: [78, 83], torso: 176, arm: [0, 0], leg: to(99, 109, "r"), leg2: to(52, 103, "r"), foot2: 30 },
    props,
  };
}

/** On the toes, with the ball of the foot staying down. */
function heelRaise(arm: Limb, props: Prop[], more: Partial<Pose> = {}): Move {
  return { a: { ...STAND, arm, foot: 90, ...more }, b: { ...STAND, hip: [80, 52], arm, foot: 48, ...more }, props };
}

const COUNTER = [pad(5, [100, 60], [128, 60]), frame([104, 62], [104, 112]), frame([124, 62], [124, 112])];
const TOWER = frame([140, 112], [140, -8]);

/** Lying on the side facing the viewer, head at the left. The first arm and leg are the upper ones. */
const SIDE = { hip: [86, 98] as Point, torso: 270, arm: [88, 84] as Limb, arm2: [262, 265] as Limb };

const ROLLER: Prop = { k: "ball", at: ["foot", 3, -3], r: 4 };

const FOREARM = limb([[14, 74], [92, 74]], [[14, 74], [92, 74]], 13);
const TABLE = pad(6, [6, 85], [86, 85]);
const HAND_DOWN = limb([[92, 74], [108, 85], [106, 95]], [[92, 74], [110, 66], [116, 74]], 8);
const HAND_UP = limb([[92, 74], [108, 84], [117, 79]], [[92, 74], [107, 61], [100, 54]], 8);
const THIGH = limb([[4, 90], [90, 90]], [[4, 90], [90, 90]], 14, "far");

const BAND_ROW: Move = {
  a: { ...STAND, arm: to(113, 36, "d") },
  b: { ...STAND, arm: to(92, 45, "l") },
  props: [frame([148, 112], [148, 6]), { k: "band", pts: [[148, 42], "hand"] }],
};

/** Every drawing, keyed by exercise id. A move that isn't here has no picture, on purpose: see missing.ts. */
export const MOVES: Record<string, Move> = {
  // Barbell
  "bb-squat": squat([[-30, 165], [-30, 165]], [{ k: "plate", at: ["neck", -4, 2], r: 11 }]),
  "bb-front-squat": squat([[82, 280], [86, 280]], [{ k: "plate", at: ["neck", 7, 1], r: 11 }], 160),
  "bb-deadlift": {
    a: { hip: [60, 84], torso: 128, arm: to(81, 98, "l"), leg: to(74, 109, "r") },
    b: { hip: [76, 59], torso: 180, arm: to(81, 61, "l"), leg: to(74, 109, "r") },
    props: [{ k: "plate", at: "hand", r: 13 }],
  },
  "bb-rdl": hinge([{ k: "plate", at: "hand", r: 13 }]),
  "bb-hip-thrust": {
    a: { hip: [80, 99], torso: 230, head: 250, arm: to(80, 90, "u"), leg: to(110, 109, "u") },
    b: { hip: [86, 79], torso: 270, head: 262, arm: to(84, 70, "u"), leg: to(110, 109, "u") },
    props: [pad(10, [34, 91], [56, 91]), frame([38, 96], [38, 112]), frame([52, 96], [52, 112]), { k: "plate", at: ["hip", 0, -11], r: 11 }],
  },
  "bb-bench": flatPress([64, 68], [{ k: "plate", at: "hand", r: 11 }]),
  "bb-close-grip": flatPress([70, 68], [{ k: "plate", at: "hand", r: 11 }]),
  "bb-incline": inclinePress([{ k: "plate", at: "hand", r: 11 }]),
  "bb-ohp": {
    a: { ...STAND, arm: to(89, 27, "d") },
    b: { ...STAND, arm: to(82, -6, "d") },
    props: [{ k: "plate", at: "hand", r: 11 }],
  },
  "bb-row": {
    a: { hip: [62, 63], torso: 114, arm: to(90, 84, "u"), leg: to(76, 109, "r") },
    b: { hip: [62, 63], torso: 114, arm: to(76, 65, "u"), leg: to(76, 109, "r") },
    props: [{ k: "plate", at: "hand", r: 11 }],
  },
  "bb-curl": curl([{ k: "plate", at: "hand", r: 9 }]),
  "bb-calf": heelRaise([-30, 165], [{ k: "plate", at: ["neck", -4, 2], r: 11 }]),

  // Dumbbell. End on from the side, so it shows as a small circle unless the palms face in.
  "db-bench": flatPress([64, 70], [{ k: "plate", at: "hand", r: 6 }]),
  "db-incline": inclinePress([{ k: "plate", at: "hand", r: 6 }]),
  "db-press": { a: { ...SIT, arm: to(79, 52, "d") }, b: { ...SIT, arm: to(71, 19, "d") }, props: [...CHAIR, CHAIR_BACK, { k: "plate", at: "hand", r: 6 }] },
  "db-row": {
    a: { hip: [72, 62], torso: 102, arm: to(102, 88, "u"), arm2: to(118, 76, "r"), leg: to(66, 109, "r"), leg2: [62, -90], foot2: -90 },
    b: { hip: [72, 62], torso: 102, arm: to(84, 66, "u"), arm2: to(118, 76, "r"), leg: to(66, 109, "r"), leg2: [62, -90], foot2: -90 },
    props: [pad(6, [74, 82], [132, 82]), frame([82, 84], [82, 112]), frame([126, 84], [126, 112]), { k: "bell", at: "hand" }],
  },
  "db-rdl": hinge([{ k: "bell", at: "hand" }]),
  "db-goblet": squat([to(89, 42, "d"), to(88, 71, "d")], [{ k: "bell", at: "hand", dir: [0, 0] }], 156, [60, 87]),
  "db-split": {
    a: { hip: [76, 63], torso: 172, arm: [0, 0], leg: to(94, 109, "r"), leg2: to(46, 82, "d"), foot2: 285 },
    b: { hip: [74, 84], torso: 164, arm: [0, 0], leg: to(94, 109, "r"), leg2: to(46, 82, "d"), foot2: 285 },
    props: [pad(6, [22, 90], [50, 90]), frame([26, 92], [26, 112]), frame([46, 92], [46, 112]), { k: "bell", at: "hand" }],
  },
  "db-lunge": lunge([{ k: "bell", at: "hand" }]),
  "db-lateral": {
    front: true,
    a: { ...STAND, arm: [6, 4], leg: [4, 2] },
    b: { ...STAND, arm: [88, 84], leg: [4, 2] },
    props: [{ k: "bell", at: "hand", dir: [0, 90] }, { k: "bell", at: "hand2", dir: [0, -90] }],
  },
  // From the front, bent over: the head hides the chest, and the arms open to the sides.
  "db-rear-delt": {
    props: [
      limb([[74, 52], [72, 80], [72, 108]], [[74, 52], [72, 80], [72, 108]], 7, "far"),
      limb([[86, 52], [88, 80], [88, 108]], [[86, 52], [88, 80], [88, 108]], 7, "far"),
      limb([[70, 54], [90, 54]], [[70, 54], [90, 54]], 16),
      limb([[70, 57], [68, 74], [69, 90]], [[70, 55], [54, 54], [38, 50]], 6),
      limb([[90, 57], [92, 74], [91, 90]], [[90, 55], [106, 54], [122, 50]], 6),
      { k: "head", at: [80, 64] },
      limb([[69, 86], [69, 96]], [[33, 49], [43, 51]], 7, "gear"),
      limb([[91, 86], [91, 96]], [[117, 51], [127, 49]], 7, "gear"),
    ],
  },
  "db-curl": curl([{ k: "plate", at: "hand", r: 6 }]),
  "db-hammer": curl([{ k: "bell", at: "hand", dir: [98, 236] }]),
  // From the head of the bench, looking toward the feet.
  "db-fly": {
    props: [
      pad(7, [64, 96], [96, 96]),
      frame([80, 98], [80, 112]),
      limb([[72, 84], [88, 84]], [[72, 84], [88, 84]], 16),
      { k: "head", at: [80, 82] },
      limb([[68, 82], [62, 66], [74, 53]], [[68, 82], [51, 82], [37, 70]], 6),
      limb([[92, 82], [98, 66], [86, 53]], [[92, 82], [109, 82], [123, 70]], 6),
      limb([[74, 48], [74, 58]], [[33, 67], [41, 73]], 8, "gear"),
      limb([[86, 48], [86, 58]], [[119, 73], [127, 67]], 8, "gear"),
    ],
  },
  "db-tri-ext": { a: { ...STAND, arm: [178, 338] }, b: { ...STAND, arm: [178, 184] }, props: [{ k: "bell", at: "hand", dir: [0, 0] }] },
  "db-shrug": {
    front: true,
    a: { ...STAND, arm: [6, 2], leg: [4, 2], lift: 0 },
    b: { ...STAND, arm: [6, 2], leg: [4, 2], lift: 8 },
    props: [{ k: "bell", at: "hand", dir: [0, 0] }, { k: "bell", at: "hand2", dir: [0, 0] }],
  },

  // Cable
  "cable-pulldown": {
    a: { ...SIT, arm: to(78, 20, "d") },
    b: { ...SIT, torso: 186, arm: to(78, 48, "d") },
    props: [...CHAIR, frame([78, -14], [112, -14], [112, 112]), pad(5, [92, 76], [104, 76]), { k: "cable", pts: [[78, -14], "hand"] }, { k: "ball", at: "hand", r: 3 }],
  },
  "cable-row": {
    a: { hip: [58, 96], torso: 176, arm: to(94, 68, "l"), leg: to(104, 100, "u"), foot: 180 },
    b: { hip: [58, 96], torso: 180, arm: to(71, 78, "l"), leg: to(104, 100, "u"), foot: 180 },
    props: [pad(6, [44, 106], [72, 106]), frame([112, 84], [112, 112]), TOWER, { k: "cable", pts: [[140, 78], "hand"] }, { k: "ball", at: "hand", r: 3 }],
  },
  "cable-face": { a: { ...STAND, arm: to(112, 20, "d") }, b: { ...STAND, arm: to(90, 13, "l") }, props: [TOWER, { k: "cable", pts: [[140, 14], "hand"] }, { k: "ball", at: "hand", r: 3 }] },
  "cable-fly": {
    front: true,
    a: { ...STAND, arm: to(119, 38, "d"), leg: [6, 3] },
    b: { ...STAND, arm: to(81, 60, "r"), leg: [6, 3] },
    props: [frame([152, 112], [152, 0]), frame([8, 112], [8, 0]), { k: "cable", pts: [[152, 6], "hand"] }, { k: "cable", pts: [[8, 6], "hand2"] }],
  },
  "cable-pushdown": {
    a: { ...STAND, arm: [2, 126] },
    b: { ...STAND, arm: [2, 6] },
    props: [frame([98, -10], [140, -10], [140, 112]), { k: "cable", pts: [[98, -10], "hand"] }, { k: "ball", at: "hand", r: 3 }],
  },
  "cable-curl": { a: { ...STAND, arm: [0, 14] }, b: { ...STAND, arm: [6, 144] }, props: [TOWER, { k: "cable", pts: [[140, 106], "hand"] }, { k: "ball", at: "hand", r: 3 }] },
  "cable-lateral": {
    front: true,
    a: { ...STAND, arm: [-14, -22], arm2: [-6, -2], leg: [4, 2] },
    b: { ...STAND, arm: [86, 82], arm2: [-6, -2], leg: [4, 2] },
    props: [frame([20, 112], [20, 0]), { k: "cable", pts: [[20, 106], "hand"] }, { k: "ball", at: "hand", r: 3 }],
  },
  "cable-pullover": {
    a: { hip: [74, 60], torso: 162, arm: [128, 128], leg: to(78, 109, "r") },
    b: { hip: [74, 60], torso: 162, arm: [8, 12], leg: to(78, 109, "r") },
    props: [frame([124, -10], [146, -10], [146, 112]), { k: "cable", pts: [[124, -10], "hand"] }, { k: "ball", at: "hand", r: 3 }],
  },

  // Machine
  "mach-legpress": {
    a: { hip: [62, 94], torso: 232, arm: to(66, 98, "d"), leg: to(100, 63, "l"), foot: 218 },
    b: { hip: [62, 94], torso: 232, arm: to(66, 98, "d"), leg: to(82, 77, "l"), foot: 218 },
    props: [pad(7, [66, 107], [28, 78]), frame([52, 98], [52, 112]), { k: "bar", w: 6, pts: [["foot", -5, -15], ["foot", 13, 8]] }],
  },
  "mach-hack": {
    a: { hip: [76, 65], torso: 200, arm: to(76, 44, "r"), leg: to(100, 106, "r") },
    b: { hip: [84, 87], torso: 200, arm: to(84, 66, "r"), leg: to(100, 106, "r") },
    props: [frame([48, 14], [84, 112]), pad(5, [94, 111], [116, 107]), { k: "bar", w: 6, pts: [["neck", -9, -4], ["hip", -9, 4]] }],
  },
  "mach-extension": {
    a: { hip: [66, 78], torso: 186, arm: to(72, 84, "l"), leg: [90, 4] },
    b: { hip: [66, 78], torso: 186, arm: to(72, 84, "l"), leg: [90, 86] },
    props: [pad(6, [56, 88], [86, 88]), pad(6, [54, 84], [50, 46]), frame([70, 90], [70, 112]), { k: "ball", at: ["foot", 5, -3], r: 4 }],
  },
  "mach-curl": {
    face: -1,
    a: { hip: [84, 79], torso: 270, arm: to(50, 99, "r"), leg: [90, 90] },
    b: { hip: [84, 79], torso: 270, arm: to(50, 99, "r"), leg: [90, 184] },
    props: [pad(6, [46, 89], [108, 89]), frame([56, 91], [56, 112]), frame([100, 91], [100, 112]), ROLLER],
  },
  "mach-chest": {
    a: { ...SIT, arm: to(83, 58, "l") },
    b: { ...SIT, arm: to(103, 57, "l") },
    props: [...CHAIR, CHAIR_BACK, frame([118, 112], [118, 20]), { k: "bar", pts: [["hand", 0, -7], ["hand", 0, 7]], w: 4 }],
  },
  "mach-shoulder": {
    a: { ...SIT, arm: to(81, 48, "d") },
    b: { ...SIT, arm: to(75, 19, "d") },
    props: [...CHAIR, CHAIR_BACK, { k: "bar", pts: [["hand", -7, 0], ["hand", 7, 0]], w: 4 }],
  },
  "mach-pecdeck": {
    front: true,
    a: { hip: [80, 82], torso: 180, arm: to(107, 34, "r"), leg: to(94, 109, "r"), legLen: 0.62 },
    b: { hip: [80, 82], torso: 180, arm: to(85, 44, "r"), armLen: 0.5, leg: to(94, 109, "r"), legLen: 0.62 },
    props: [pad(22, [80, 84], [80, 32]), pad(6, [64, 92], [96, 92]), { k: "bar", w: 5, pts: [["hand", 3, 0], ["hand", 3, 14]] }, { k: "bar", w: 5, pts: [["hand2", -3, 0], ["hand2", -3, 14]] }],
  },
  "mach-row": {
    a: { ...SIT, arm: to(103, 60, "l") },
    b: { ...SIT, arm: to(82, 64, "l") },
    props: [...CHAIR, pad(7, [84, 78], [84, 58]), frame([84, 80], [96, 112]), { k: "bar", pts: [["hand", 0, -6], ["hand", 0, 6]], w: 4 }],
  },
  "mach-calf": {
    a: { hip: [62, 76], torso: 180, arm: to(82, 70, "l"), leg: [84, 2], foot: 112 },
    b: { hip: [62, 76], torso: 180, arm: to(82, 64, "l"), leg: [102, 2], foot: 62 },
    props: [pad(6, [52, 86], [76, 86]), frame([64, 88], [64, 112]), pad(6, [94, 107], [106, 107]), { k: "bar", w: 7, pts: [["knee", -9, -8], ["knee", 3, -8]] }],
  },
  "mach-hip-abd": {
    front: true,
    a: { hip: [80, 82], torso: 180, arm: to(94, 76, "r"), leg: to(87, 109, "r"), legLen: 0.6 },
    b: { hip: [80, 82], torso: 180, arm: to(94, 76, "r"), leg: to(112, 106, "r"), legLen: 0.95 },
    props: [pad(6, [64, 92], [96, 92]), { k: "bar", w: 6, pts: [["knee", 5, -5], ["knee", 5, 7]] }, { k: "bar", w: 6, pts: [["knee2", -5, -5], ["knee2", -5, 7]] }],
  },

  // Bodyweight
  "bw-pushup": {
    face: -1,
    a: { hip: [76.3, 87.3], torso: 251, arm: to(46, 110, "r"), leg: [71, 71], foot: 10 },
    b: { hip: [78, 101.4], torso: 267, arm: to(46, 110, "r"), leg: [87, 87], foot: 10 },
  },
  "bw-dip": {
    a: { hip: [78, 60], torso: 172, arm: to(82, 62, "l"), leg: [8, -78] },
    b: { hip: [72, 77], torso: 158, arm: to(82, 62, "l"), leg: [8, -78] },
    props: [frame([66, 65], [102, 65]), frame([70, 65], [70, 112]), frame([98, 65], [98, 112])],
  },
  "bw-pike": {
    face: -1,
    a: { hip: [80, 57], torso: 325, arm: to(44, 109, "r"), leg: to(103, 102, "l"), foot: 20 },
    b: { hip: [77, 65], torso: 322, arm: to(44, 109, "r"), leg: to(103, 102, "l"), foot: 20 },
  },
  "bw-pullup": {
    front: true,
    a: { hip: [80, 48], torso: 180, arm: to(112, -8, "d"), leg: [6, 2] },
    b: { hip: [80, 26], torso: 180, arm: to(112, -8, "d"), leg: [6, 2] },
    props: [frame([34, -8], [126, -8]), frame([34, -8], [34, 112]), frame([126, -8], [126, 112])],
  },
  "bw-chin": {
    front: true,
    a: { hip: [80, 57], torso: 180, arm: to(94, -8, "r"), leg: [6, 2] },
    b: { hip: [80, 33], torso: 180, arm: to(94, -8, "r"), armLen: 0.7, leg: [6, 2] },
    props: [frame([34, -8], [126, -8]), frame([34, -8], [34, 112]), frame([126, -8], [126, 112])],
  },
  "bw-row": {
    a: { hip: [83.6, 99], torso: 261, arm: to(52, 60, "r"), leg: [81, 81], foot: 165 },
    b: { hip: [83.4, 84.6], torso: 246, arm: to(52, 60, "r"), leg: [66, 66], foot: 150 },
    props: [frame([52, 112], [52, 30]), { k: "ball", at: [52, 60], r: 3.5 }],
  },
  "bw-plank": { face: -1, a: { hip: [81.5, 94], torso: 260, arm: [0, 270], leg: [80, 80], foot: 10 } },
  "bw-deadbug": {
    a: { hip: [88, 105], torso: 270, arm: [180, 180], arm2: [180, 180], leg: [178, 92], leg2: [178, 92] },
    b: { hip: [88, 105], torso: 270, arm: [180, 180], arm2: [262, 262], leg: [102, 98], leg2: [178, 92] },
  },
  "bw-legraise": {
    a: { hip: [79, 58], torso: 180, arm: to(80, -8, "l"), leg: [2, -6] },
    b: { hip: [81, 57], torso: 174, arm: to(80, -8, "l"), leg: [98, 88] },
    props: [{ k: "ball", at: [80, -8], r: 3 }],
  },
  "bw-bridge": BRIDGE,
  "bw-squat": squat([[4, 12], [82, 92]], [], 145),
  "bw-lunge": lunge([]),
  "bw-nordic": {
    a: { hip: [80, 81], torso: 180, arm: [14, 120], leg: [0, -90], foot: -90 },
    b: { hip: [99.5, 90.3], torso: 129, arm: [70, 110], leg: [-51, -90], foot: -90 },
    props: [pad(7, [52, 97], [62, 97])],
  },

  // Kettlebell and band
  "kb-swing": {
    a: { hip: [60, 68], torso: 118, arm: to(70, 82, "l"), leg: to(76, 109, "r") },
    b: { hip: [78, 59], torso: 182, arm: to(111, 34, "l"), leg: to(76, 109, "r") },
    props: [{ k: "kettle", at: "hand", dir: [-60, 88] }],
  },
  "kb-goblet": squat([to(89, 42, "d"), to(88, 71, "d")], [{ k: "kettle", at: "hand" }], 156, [60, 87]),
  "kb-press": { a: { ...STAND, arm: to(88, 26, "d"), arm2: [-4, 0] }, b: { ...STAND, arm: to(82, -6, "d"), arm2: [-4, 0] }, props: [{ k: "kettle", at: "hand", dir: [60, 60] }] },
  "kb-row": {
    a: { hip: [64, 66], torso: 116, arm: to(90, 86, "u"), arm2: to(98, 82, "r"), leg: to(94, 109, "r"), leg2: to(46, 107, "r") },
    b: { hip: [64, 66], torso: 116, arm: to(76, 68, "u"), arm2: to(98, 82, "r"), leg: to(94, 109, "r"), leg2: to(46, 107, "r") },
    props: [{ k: "kettle", at: "hand" }],
  },
  "band-pullapart": {
    front: true,
    a: { ...STAND, arm: [30, 40], armLen: 0.35, leg: [4, 2] },
    b: { ...STAND, arm: [90, 90], armLen: 1, leg: [4, 2] },
    props: [{ k: "band", pts: ["hand", "hand2"] }],
  },
  "band-row": BAND_ROW,
  "band-squat": squat([to(86, 30, "d"), to(86, 62, "d")], [{ k: "band", pts: [["foot", 2, 3], "hand"] }]),

  // Rehab: thigh, knee and hip
  "rehab-quad-set": {
    a: { hip: [62, 105], torso: 198, arm: to(38, 108, "l"), leg: [100, 80], leg2: to(92, 109, "u"), foot: 180 },
    b: { hip: [62, 105], torso: 198, arm: to(38, 108, "l"), leg: [90, 90], leg2: to(92, 109, "u"), foot: 180 },
  },
  "rehab-slr": { a: { ...SUPINE, leg: [90, 90], leg2: to(112, 109, "u") }, b: { ...SUPINE, leg: [115, 115], leg2: to(112, 109, "u") } },
  "rehab-half-squat": squat([[60, 80], [82, 92]], [], 156, [66, 72]),
  "rehab-leg-extension": {
    a: { ...SIT, hip: [66, 82], arm: to(76, 78, "l"), leg: [90, 2], leg2: [90, 2] },
    b: { ...SIT, hip: [66, 82], arm: to(76, 78, "l"), leg: [92, 86], leg2: [90, 2] },
    props: [pad(5, [56, 91], [82, 91]), pad(5, [55, 88], [53, 52]), frame([58, 93], [58, 112]), frame([80, 93], [80, 112])],
  },
  "rehab-hip-abduction": { front: true, a: { ...SIDE, leg: [90, 90], leg2: [92, 91], foot: 90, foot2: 90 }, b: { ...SIDE, leg: [116, 116], leg2: [92, 91], foot: 116, foot2: 90 } },
  "rehab-hip-adduction": {
    front: true,
    a: { ...SIDE, leg: to(112, 110, "u"), leg2: [90, 90], foot: 90, foot2: 90 },
    b: { ...SIDE, leg: to(112, 110, "u"), leg2: [103, 103], foot: 90, foot2: 103 },
  },
  "rehab-clamshell": {
    front: true,
    a: { ...SIDE, leg: to(124, 102, "u"), leg2: [88, 92], legLen: 0.78, foot: 90, foot2: 90 },
    b: { ...SIDE, leg: to(124, 102, "u"), leg2: [88, 92], legLen: 1.05, foot: 90, foot2: 90 },
  },
  "rehab-prone-hip-extension": {
    face: -1,
    a: { hip: [86, 98], torso: 266, arm: [84, 84], leg: [80, 178], leg2: [82, 82], foot2: 60 },
    b: { hip: [86, 98], torso: 266, arm: [84, 84], leg: [106, 186], leg2: [82, 82], foot2: 60 },
    props: [pad(8, [78, 108], [96, 108])],
  },
  "rehab-glute-set": { face: -1, a: { ...PRONE, arm: [90, 90], leg: [90, 90], foot: 60 } },
  "rehab-hip-rotator-stretch": {
    a: { ...SIT, hip: [66, 82], arm: to(86, 74, "l"), leg: to(90, 77, "d"), leg2: [90, 2], legLen: 0.62, foot: 60 },
    b: { ...SIT, hip: [66, 82], torso: 146, arm: to(92, 80, "u"), leg: to(90, 77, "d"), leg2: [90, 2], legLen: 0.62, foot: 60 },
    props: [...CHAIR.slice(1), pad(5, [56, 91], [82, 91])],
  },
  "rehab-bridge": BRIDGE,
  "rehab-single-bridge": {
    a: { ...BRIDGE.a!, leg2: [135, 100] },
    b: { ...BRIDGE.b!, leg2: [102, 102] },
  },
  "rehab-balance": {
    a: { ...STAND, arm: to(104, 56, "d"), leg2: [0, 0] },
    b: { ...STAND, arm: to(104, 56, "d"), leg2: [18, -62] },
    props: COUNTER,
  },
  "rehab-hamstring-set": {
    a: { hip: [62, 105], torso: 198, arm: to(38, 108, "l"), leg: to(98, 107, "u"), foot: 90, leg2: [90, 90] },
    b: { hip: [62, 105], torso: 198, arm: to(38, 108, "l"), leg: to(98, 109, "u"), foot: 128, leg2: [90, 90] },
  },
  "rehab-prone-curl": { face: -1, a: { ...PRONE, arm: [90, 90], leg: [90, 90], foot: 60 }, b: { ...PRONE, arm: [90, 90], leg: [90, 176], foot: 84 } },
  "rehab-standing-hip-extension": {
    a: { ...STAND, arm: to(110, 38, "d"), leg: [0, 0], leg2: [0, 0] },
    b: { ...STAND, arm: to(110, 38, "d"), leg: [-28, -28], leg2: [0, 0] },
    props: [pad(5, [116, 112], [116, 0])],
  },
  "rehab-hamstring-slider": {
    a: { ...BRIDGE.b!, leg: to(112, 107, "u"), foot: 150 },
    b: { hip: [88, 98], torso: 281, head: 272, arm: [84, 90], leg: to(135, 107, "u"), foot: 150 },
    props: [{ k: "bar", w: 3, pts: [["foot", -6, 4], ["foot", 6, 4]] }],
  },

  // Rehab: calf and ankle
  "rehab-ankle-pump": {
    props: [limb([[20, 78], [92, 78]], [[20, 78], [92, 78]], 15), limb([[92, 78], [88, 46]], [[92, 78], [120, 62]], 11), pad(5, [14, 92], [88, 92])],
  },
  "rehab-seated-heel-raise": {
    a: { ...SIT, hip: [66, 82], arm: to(82, 78, "l"), leg: [90, 2], foot: 90 },
    b: { ...SIT, hip: [66, 82], arm: to(82, 76, "l"), leg: [104, 2], foot: 48 },
    props: [pad(5, [56, 91], [82, 91]), pad(5, [55, 88], [53, 52]), frame([58, 93], [58, 112]), frame([80, 93], [80, 112])],
  },
  "rehab-heel-raise": heelRaise(to(104, 54, "d"), COUNTER),
  "rehab-bent-heel-raise": {
    a: { hip: [74, 65], torso: 176, arm: to(104, 56, "d"), leg: to(80, 109, "r"), foot: 90 },
    b: { hip: [74, 58], torso: 176, arm: to(104, 56, "d"), leg: to(80, 102, "r"), foot: 48 },
    props: COUNTER,
  },
  "rehab-step-heel-raise": {
    a: { ...STAND, hip: [80, 53], arm: to(106, 40, "d"), foot: 124 },
    b: { ...STAND, hip: [80, 41], arm: to(106, 38, "d"), foot: 48 },
    props: [pad(12, [92, 104], [126, 104]), frame([106, 42], [120, 30]), frame([112, 98], [112, 38])],
  },
  "rehab-ankle-alphabet": {
    props: [
      limb([[52, 6], [52, 78]], [[52, 6], [52, 78]], 15),
      limb([[52, 80], [84, 88]], [[52, 80], [82, 66]], 11),
      limb([[100, 96], [112, 62], [124, 96]], [[100, 96], [112, 62], [124, 96]], 2.5, "band"),
      limb([[104.5, 84], [119.5, 84]], [[104.5, 84], [119.5, 84]], 2.5, "band"),
    ],
  },
  "rehab-towel-curl": {
    props: [
      limb([[46, 6], [46, 84]], [[46, 6], [46, 84]], 15),
      limb([[46, 92], [76, 95], [90, 95]], [[46, 92], [74, 91], [85, 97]], 10),
      limb([[52, 104], [84, 104], [94, 104], [104, 104], [114, 104], [144, 104]], [[52, 104], [82, 104], [88, 98], [93, 104], [98, 98], [122, 104]], 4, "band"),
    ],
  },
  "rehab-band-ankle": {
    props: [
      limb([[34, 84], [100, 84]], [[34, 84], [100, 84]], 15),
      limb([[100, 84], [100, 52]], [[100, 84], [126, 66]], 11),
      limb([[104, 58], [22, 46]], [[120, 64], [22, 46]], 3, "band"),
      pad(5, [28, 98], [98, 98]),
    ],
  },

  // Rehab: groin and trunk
  "rehab-adductor-squeeze": { a: { ...SUPINE, leg: to(110, 109, "u") }, props: [{ k: "ball", at: ["knee", 0, 3], r: 7 }] },
  "rehab-short-copenhagen": {
    front: true,
    a: { hip: [84, 97], torso: 239, arm: [70, 62], arm2: [4, 266], leg: [100, 90], leg2: [78, 90], foot: 90, foot2: 90 },
    b: { hip: [86, 87], torso: 259, arm: [76, 80], arm2: [2, 266], leg: [86, 90], leg2: [80, 92], foot: 90, foot2: 90 },
    props: [pad(6, [110, 88], [142, 88]), frame([114, 90], [114, 112]), frame([138, 90], [138, 112])],
  },
  "rehab-brace": { a: { ...SUPINE, arm: to(80, 98, "u"), leg: to(110, 109, "u") } },
  "rehab-pelvic-tilt": { a: { ...SUPINE, leg: to(110, 109, "u") } },
  "rehab-bird-dog": {
    face: -1,
    a: { hip: [86, 81], torso: 265, arm: [0, 0], arm2: [0, 0], leg: [0, 90], leg2: [0, 90] },
    b: { hip: [86, 81], torso: 265, arm: [0, 0], arm2: [270, 270], leg: [94, 92], leg2: [0, 90] },
  },
  "rehab-side-plank": {
    front: true,
    a: { hip: [84, 101], torso: 233, arm: [66, 60], arm2: [2, 266], leg: [80, 92], leg2: [88, 90], foot: 90, foot2: 90 },
    b: { hip: [84, 89], torso: 254, arm: [74, 78], arm2: [2, 266], leg: [58, 92], leg2: [68, 90], foot: 90, foot2: 90 },
  },
  "rehab-curl-up": { a: { ...SUPINE, arm: [90, 92], leg: to(112, 109, "u") }, b: { ...SUPINE, torso: 252, head: 240, arm: [98, 100], leg: to(112, 109, "u") } },

  // Rehab: shoulder, chest and upper back
  "rehab-pendulum": {
    a: { hip: [58, 64], torso: 116, arm: [-20, -20], arm2: to(106, 66, "r"), leg: to(66, 109, "r") },
    b: { hip: [58, 64], torso: 116, arm: [22, 22], arm2: to(106, 66, "r"), leg: to(66, 109, "r") },
    props: [pad(5, [100, 71], [130, 71]), frame([106, 73], [106, 112]), frame([126, 73], [126, 112])],
  },
  "rehab-scapula-set": { face: -1, a: { ...PRONE, arm: [90, 90], leg: [90, 90], foot: 60 }, b: { ...PRONE, arm: [97, 94], leg: [90, 90], foot: 60 } },
  "rehab-band-er": {
    front: true,
    a: { ...STAND, arm: [3, 0], arm2: [-6, -2], fore: 0, leg: [4, 2] },
    b: { ...STAND, arm: [3, 0], arm2: [-6, -2], fore: 0, leg: [4, 2] },
    props: [
      frame([12, 112], [12, 4]),
      limb([[78, 46], [12, 46]], [[106, 43], [12, 46]], 2.5, "band"),
      limb([[90, 44], [78, 46]], [[90, 44], [106, 43]], 6, "near", true),
    ],
  },
  "rehab-side-er": {
    front: true,
    a: { ...SIDE, arm: [90, 0], fore: 0, leg: to(126, 106, "u"), leg2: to(126, 109, "u"), foot: 90, foot2: 90 },
    b: { ...SIDE, arm: [90, 0], fore: 0, leg: to(126, 106, "u"), leg2: to(126, 109, "u"), foot: 90, foot2: 90 },
    props: [limb([[71, 89], [73, 105]], [[71, 89], [73, 72]], 6, "near", true)],
  },
  "rehab-band-ir": {
    front: true,
    a: { ...STAND, arm: [3, 0], arm2: [-6, -2], fore: 0, leg: [4, 2] },
    b: { ...STAND, arm: [3, 0], arm2: [-6, -2], fore: 0, leg: [4, 2] },
    props: [
      frame([148, 112], [148, 4]),
      limb([[106, 43], [148, 45]], [[78, 46], [148, 45]], 2.5, "band"),
      limb([[90, 44], [106, 43]], [[90, 44], [78, 46]], 6, "near", true),
    ],
  },
  "rehab-band-row": BAND_ROW,
  // From the foot of the bed: the arm hangs over the edge, then opens out to the side.
  "rehab-prone-raise": {
    props: [
      pad(8, [44, 84], [86, 84]),
      frame([50, 88], [50, 112]),
      frame([80, 88], [80, 112]),
      limb([[68, 70], [82, 70]], [[68, 70], [82, 70]], 17),
      { k: "head", at: [75, 66] },
      limb([[88, 71], [95, 88], [96, 104]], [[88, 69], [105, 65], [121, 60]], 6),
    ],
  },
  "rehab-wall-pushup": {
    a: { hip: [74.2, 60.5], torso: 166, arm: to(111, 45, "d"), leg: [-14, -14] },
    b: { hip: [83, 63.6], torso: 155, arm: to(111, 45, "d"), leg: [-25, -25] },
    props: [pad(5, [116, 112], [116, 0])],
  },
  "rehab-raised-pushup": {
    a: { hip: [80, 73.7], torso: 130, arm: to(110, 84, "l"), leg: [-50, -50], foot: 40 },
    b: { hip: [86, 82.5], torso: 118, arm: to(110, 84, "l"), leg: [-62, -62], foot: 40 },
    props: [pad(6, [98, 90], [132, 90]), frame([104, 92], [104, 112]), frame([126, 92], [126, 112])],
  },
  "rehab-upper-back-stretch": {
    a: { ...STAND, arm: to(105, 40, "d") },
    b: { ...STAND, torso: 174, head: 142, arm: to(117, 38, "d") },
  },

  // Rehab: neck
  "rehab-neck-turn": {
    front: true,
    a: { hip: [80, 82], torso: 180, look: -1, arm: to(92, 78, "r"), leg: to(94, 109, "r"), legLen: 0.62 },
    b: { hip: [80, 82], torso: 180, look: 1, arm: to(92, 78, "r"), leg: to(94, 109, "r"), legLen: 0.62 },
    props: [pad(6, [64, 92], [96, 92])],
  },
  "rehab-blade-squeeze": { a: { ...STAND, arm: [10, 14] }, b: { ...STAND, arm: [-20, 2] } },
  "rehab-chin-tuck": {
    a: { ...SIT, headShift: [6, 0], arm: to(84, 78, "l") },
    b: { ...SIT, headShift: [-4, 0], arm: to(84, 78, "l") },
    props: [...CHAIR, CHAIR_BACK],
  },
  "rehab-neck-isometric": { a: { ...SIT, arm: to(80, 37, "r") }, props: [...CHAIR, CHAIR_BACK] },

  // Rehab: elbow, arm and wrist
  "rehab-elbow-bend": curl([]),
  "rehab-band-curl": curl([{ k: "band", pts: [[84, 110], "hand"] }]),
  "rehab-light-curl": curl([{ k: "plate", at: "hand", r: 5 }]),
  "rehab-band-triceps": {
    a: { ...STAND, arm: [2, 126] },
    b: { ...STAND, arm: [2, 6] },
    props: [frame([104, 112], [104, -10]), { k: "band", pts: [[104, -8], "hand"] }],
  },
  "rehab-chair-pushup": {
    a: { ...SIT, arm: to(76, 74, "l"), leg: to(96, 109, "r") },
    b: { ...SIT, hip: [70, 73], arm: to(76, 74, "l"), leg: to(96, 109, "r") },
    props: [...CHAIR, CHAIR_BACK, frame([58, 77], [88, 77], [88, 93])],
  },
  "rehab-wrist-ext-stretch": {
    props: [
      limb([[12, 74], [88, 74]], [[12, 74], [88, 74]], 13),
      limb([[88, 74], [114, 74]], [[88, 74], [96, 48]], 9),
      limb([[146, 24], [122, 62]], [[132, 14], [102, 46]], 9, "far"),
    ],
  },
  "rehab-wrist-flex-stretch": {
    props: [
      limb([[12, 52], [88, 52]], [[12, 52], [88, 52]], 13),
      limb([[88, 52], [114, 54]], [[88, 52], [92, 79]], 9),
      limb([[146, 100], [122, 66]], [[130, 106], [98, 80]], 9, "far"),
    ],
  },
  "rehab-wrist-raise": { props: [TABLE, FOREARM, HAND_DOWN] },
  "rehab-wrist-curl": { props: [TABLE, FOREARM, HAND_UP] },
  "rehab-ball-squeeze": {
    props: [
      limb([[14, 74], [80, 74]], [[14, 74], [80, 74]], 13),
      { k: "ball", at: [102, 74], r: 12 },
      limb([[82, 70], [98, 52], [120, 54]], [[82, 70], [97, 60], [114, 64]], 8),
      limb([[82, 78], [98, 96], [118, 94]], [[82, 78], [97, 88], [113, 84]], 8),
    ],
  },
  "rehab-band-wrist-ext": { props: [THIGH, FOREARM, limb([[107, 88], [104, 126]], [[113, 70], [104, 126]], 3, "band"), HAND_DOWN] },
  "rehab-band-wrist-flex": { props: [THIGH, FOREARM, limb([[112, 82], [104, 126]], [[104, 58], [104, 126]], 3, "band"), HAND_UP] },
};

