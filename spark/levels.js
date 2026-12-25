const courses = (() => {
  const charges = (list) => list.map(([x, y, q]) => ({ x, y, q }));
  function stage(name, tip, y, vy, end, stars, solution, options = {}) {
    const { q = 1, initial = [], fixed = [], portal, flip } = options;
    return {
      name,
      tip,
      start: { x: 110, y, vx: options.vx || 280, vy, q },
      goal: { x: 890, y: end },
      stars: stars.map(([x, y]) => ({ x, y })),
      solution: charges(solution),
      initial: charges(initial),
      fixed: charges(fixed),

      portal: portal && [
        { x: 360, y: portal[0] },
        { x: 570, y: portal[1] },
      ],
      flip: flip && { x: flip[0], y: flip[1] },
    };
  }
  const levels = [
    stage(
      "First Spark",
      "Drag the blue charge toward the middle star. Opposite signs attract.",
      290,
      -115,
      284,
      [
        [300, 197],
        [500, 152],
        [700, 195],
      ],
      [[500, 290, -4]],
      { vx: 210, initial: [[500, 350, -4]] },
    ),
    stage(
      "Push Off",
      "Double-tap below the road. Slide to +1 to repel the car.",
      165,
      45,
      189,
      [
        [300, 194],
        [490, 211],
        [710, 201],
      ],
      [[445, 345, 1]],
    ),
    stage(
      "Double Up",
      "Tap the red charge and raise its strength to push down harder.",
      300,
      -75,
      284,
      [
        [300, 253],
        [490, 236],
        [710, 259],
      ],
      [[400, 85, 2]],
      { initial: [[400, 85, 1]] },
    ),
    null, // Circular bend below
    stage(
      "Slalom",
      "Combine two pushes. The electric fields add at every point.",
      230,
      0,
      314,
      [
        [300, 225],
        [600, 178],
        [800, 260],
      ],
      [
        [330, 350, 1],
        [650, 85, 2],
      ],
      {},
    ),
    stage(
      "Twin Suns",
      "The dashed charge is fixed. Add a second pull to flatten your exit.",
      290,
      -46,
      119,
      [
        [300, 251],
        [490, 183],
        [710, 130],
      ],
      [[620, 340, -4]],
      {
        fixed: [[300, 120, -2]],
      },
    ),
    null, // Circular bend below
    stage(
      "Deep Dive",
      "Guide the negative car through the dip, then pull it back up.",
      260,
      75,
      218,
      [
        [300, 310],
        [490, 348],
        [710, 291],
      ],
      [
        [540, 280, 3],
        [720, 90, -2],
      ],
      {
        q: -1,
      },
    ),
    stage(
      "Wormhole",
      "Enter the purple ring. You keep your speed and direction on exit.",
      140,
      24,
      315,
      [
        [220, 146],
        [680, 294],
        [800, 301],
      ],
      [
        [340, 310, 3],
        [700, 100, 3],
      ],
      { portal: [130, 310] },
    ),
    stage(
      "High Jump",
      "Aim for the lower ring and watch how your entry angle affects the exit.",
      310,
      -35,
      158,
      [
        [220, 301],
        [680, 142],
        [800, 152],
      ],
      [
        [290, 120, 3],
        [700, 350, 1],
      ],
      {
        portal: [313, 125],
      },
    ),
    stage(
      "Polar Express",
      "Attract the negative car into the ring and along the exit.",
      240,
      13,
      106,
      [
        [220, 242],
        [675, 110],
        [800, 100],
      ],
      [[675, 315, 3]],
      {
        q: -1,
        fixed: [[335, 100, 3]],
        portal: [227, 125],
      },
    ),
    stage(
      "Switch Sides",
      "Cross the pink gate to reverse polarity. Push becomes pull.",
      200,
      16,
      211,
      [
        [300, 205],
        [610, 168],
        [800, 186],
      ],
      [
        [325, 345, 1],
        [670, 320, 2],
      ],
      { flip: [495, 179] },
    ),
    stage(
      "Cross Current",
      "Bend down to the gate, then repel the negative car upward.",
      265,
      -20,
      206,
      [
        [300, 257],
        [605, 274],
        [800, 238],
      ],
      [
        [310, 95, 1],
        [690, 345, -1],
      ],
      {
        flip: [495, 268],
      },
    ),
    null, // Circular bend below
    stage(
      "Supernova",
      "Thread the wormhole, flip polarity and dive for the last star.",
      290,
      -50,
      264,
      [
        [220, 274],
        [718, 154],
        [800, 190],
      ],
      [
        [300, 110, 3],
        [740, 350, 4],
      ],
      {
        portal: [282, 125],
        flip: [635, 134],
      },
    ),
  ];

  // Circular bends use the speed for centripetal acceleration v²/r = |qE|.
  function bend(index, name, q, startAngle, sweep, strength) {
    const r = 153,
      rad = Math.PI / 180;
    const theta = startAngle * rad;
    const at = (f) => ({
      x: 500 + r * Math.cos(theta + f * sweep * rad),
      y: 220 + r * Math.sin(theta + f * sweep * rad),
    });
    const speed =
      Math.sign(sweep) * Math.sqrt((1350000 * strength * r * r) / Math.pow(r * r + 32 * 32, 1.5));
    levels[index] = {
      name,
      tip:
        "Pull toward the center of the bend. Try a " +
        (q > 0 ? "negative" : "positive") +
        " charge inside the turn.",
      start: { ...at(0), q, vx: -speed * Math.sin(theta), vy: speed * Math.cos(theta) },
      goal: at(1),
      stars: [0.22, 0.49, 0.76].map(at),
      solution: [{ x: 500, y: 220, q: -strength * q }],
      initial: [{ x: 500, y: 220, q: -(strength - 1) * q }],
      fixed: [],

      roads: [Array.from({ length: 41 }, (_, i) => at(i / 40))],
    };
  }
  bend(3, "Hairpin", 1, 90, -180, 3);
  bend(6, "Reverse Arc", -1, 155, 230, 4);
  bend(13, "The Cyclotron", -1, 125, -285, 5);
  // Trace a designed bend in both directions from its apex. Electric forces
  // depend on position, so reversing the initial velocity retraces the entry.
  const engine = typeof module === "undefined" ? Physics : require("./physics");
  function circuit(name, velocity, entry, exit, sources, tip, options = {}) {
    const { negative = false, mirror = false, locked = 0, blank = false } = options;
    const q = negative ? -1 : 1;
    const solution = charges(sources).map((p) => ({ ...p, q: p.q * q, y: mirror ? 440 - p.y : p.y }));
    const [vx, vy] = velocity;
    const start = { x: 500, y: 220, vx, vy: mirror ? -vy : vy, q };
    const back = engine.simulate({ start: { ...start, vx: -start.vx, vy: -start.vy } }, solution).path;
    const forward = engine.simulate({ start }, solution).path;
    if (!back[entry] || !forward[exit]) throw Error(name + " extends outside the circuit");
    const samples = back
      .slice(1, entry + 1)
      .reverse()
      .concat(forward.slice(0, exit + 1));
    const first = samples[0];
    const at = (f) => {
      const { x, y } = samples[Math.round((entry + exit) * f)];
      return { x, y };
    };
    const fixed = solution.splice(0, locked);
    const initial = blank
      ? []
      : solution.map((c, i) => ({ ...c, q: i === 0 || options.double ? c.q - Math.sign(c.q) : c.q }));
    levels.push({
      name,
      tip,
      solution,
      initial,
      fixed,
      start: { ...first, vx: -first.vx, vy: -first.vy },
      goal: at(1),
      stars: [0.22, 0.5, 0.78].map(at),
      roads: [Array.from({ length: 65 }, (_, i) => at(i / 64))],
      width: options.width || Math.max(38, 57 - (levels.length - 15)),
      lesson:
        options.lesson ||
        "The electric field at each turn includes every source. Moving one charge can change both bends.",
    });
  }
  const pair = [
      [325, 220, -4],
      [675, 220, -4],
    ],
    wide = [
      [300, 200, -4],
      [700, 240, -4],
    ];
  const crest = [
    [300, 80, 3],
    [500, 80, -4],
    [700, 80, 3],
  ];
  circuit(
    "Banked Turn",
    [260, 0],
    355,
    355,
    [[500, 370, -4]],
    "Tighten this bend by increasing the attraction.",
    { lesson: "A stronger inward force bends the car’s path more sharply." },
  );
  circuit(
    "Blue Ridge",
    [220, 0],
    300,
    300,
    [[500, 80, -4]],
    "The blue car needs a positive source inside the turn.",
    { negative: true, blank: true },
  );
  circuit(
    "Fishtail",
    [260, -100],
    395,
    395,
    [
      [310, 120, -3],
      [690, 320, -3],
    ],
    "The first pull is fixed. Tune the exit to change direction.",
    { locked: 1 },
  );
  circuit(
    "Chicane",
    [210, -100],
    480,
    480,
    [
      [270, 100, -5],
      [730, 340, -5],
    ],
    "Match both pulls to thread the middle.",
    { double: true, mirror: true },
  );
  circuit(
    "The Crown",
    [280, 0],
    480,
    480,
    crest,
    "Balance the central attraction against the two outer pushes.",
    { locked: 1, double: true },
  );
  circuit(
    "First Apex",
    [140, -195],
    650,
    100,
    pair,
    "Start with the long bend. The exit charge is already set.",
  );
  circuit("Second Apex", [120, -208], 130, 690, pair, "Carry the entry speed into the return bend.", {
    locked: 1,
  });
  circuit(
    "Switchback",
    [175, -155],
    435,
    435,
    wide,
    "Tune the two turns together. A stronger pull tightens the curve.",
    { double: true },
  );
  circuit(
    "Snake Run",
    [165, -175],
    585,
    585,
    [
      [320, 205, -4],
      [680, 235, -4],
    ],
    "Balance the pulls before and after the midpoint.",
    { double: true },
  );
  circuit("The S", [120, -208], 745, 745, pair, "Make both lobes of the S with equal inward pulls.", {
    double: true,
    lesson:
      "At the midpoint of two equal like charges the fields cancel. Momentum carries the car through.",
  });
  circuit(
    "Blue Serpent",
    [140, -195],
    690,
    690,
    pair,
    "A negative car needs two positive sources for the mirrored S.",
    { negative: true, mirror: true, double: true },
  );
  circuit(
    "Long Exit",
    [180, -140],
    545,
    840,
    [
      [300, 180, -4],
      [700, 260, -3],
    ],
    "Try a weaker pull through the longer exit.",
    { double: true },
  );
  circuit(
    "Offset Eight",
    [160, -170],
    555,
    780,
    [
      [300, 200, -5],
      [700, 240, -4],
    ],
    "Use a stronger attraction on the entry side.",
    { negative: true, double: true },
  );
  circuit(
    "Slingshot",
    [165, -165],
    765,
    500,
    [
      [300, 200, -4],
      [700, 240, -5],
    ],
    "A stronger exit pull can rescue the short final turn.",
    { mirror: true, double: true },
  );
  circuit(
    "High Voltage",
    [140, -190],
    890,
    470,
    [[500, 55, 1], ...pair],
    "Account for the fixed repeller as you enter the second turn.",
    { locked: 1, double: true },
  );
  circuit(
    "Pinball",
    [220, 0],
    670,
    670,
    [
      [285, 340, -4],
      [500, 100, -4],
      [715, 340, -4],
    ],
    "Balance the two shoulders against the center charge.",
    { double: true },
  );
  circuit(
    "Inversion",
    [125, -195],
    620,
    620,
    [
      [500, 55, 1],
      [500, 385, 1],
      [315, 220, -4],
      [685, 220, -4],
    ],
    "Two fixed pushes squeeze the middle. Tune both pulls.",
    { negative: true, locked: 2, double: true },
  );
  circuit(
    "The Knot",
    [120, -205],
    600,
    595,
    [
      [325, 220, -5],
      [675, 220, -5],
    ],
    "Pull hard on both sides to make two tight curls.",
    { double: true },
  );
  circuit(
    "Night Shift",
    [140, -195],
    760,
    785,
    pair,
    "Build a mirrored S from scratch. Try two equal charges.",
    { blank: true, mirror: true },
  );
  circuit(
    "Split Decision",
    [165, -175],
    800,
    815,
    [
      [320, 205, -4],
      [680, 235, -4],
    ],
    "A negative car, two tight turns and a narrow finish. Match the inner pulls.",
    { negative: true, blank: true, width: 37 },
  );

  // Trace each course through its pads with the same integrator used for racing.
  // A negative car needs inverted sources to follow the same design trajectory.
  function relay(name, motion, layout, tiles, duration, negative, locked, width, tip) {
    const [y, vx, vy] = motion;
    const start = { x: 90, y, vx, vy, q: negative ? -1 : 1 };
    const pads = tiles.map(([x, y, gain, angle]) => ({ x, y, gain, angle }));
    const solution = charges(layout).map((p) => ({ ...p, q: p.q * start.q }));
    const path = engine.simulate({ start, pads }, solution).path;
    const at = (f) => {
      const { x, y } = path[Math.round(duration * f)];
      return { x, y };
    };
    const fixed = solution.splice(0, locked);
    levels.push({
      name,
      tip,
      start,
      pads,
      solution,
      fixed,
      width,
      initial: levels.length >= 45 ? [] : solution.map((c) => ({ ...c, q: 0 })),
      goal: at(1),
      stars: [0.2, 0.5, 0.8].map(at),
      roads: [Array.from({ length: 81 }, (_, i) => at(i / 80))],
      lesson: pads.some((p) => p.gain < 1)
        ? "Braking reduces speed, so the same sideways force can turn the car more sharply."
        : pads.some((p) => p.gain > 1)
          ? "A boost adds kinetic energy. Faster cars spend less time in each part of the field."
          : "A small change in the entry angle can make a large difference at the next ring.",
    });
  }
  relay(
    "Overdrive",
    [261, 141, -128],
    [
      [239, 368, -3],
      [409, 264, -2],
      [660, 125, -5],
    ],
    [[227, 193, 1.5, -0.206]],
    591,
    false,
    1,
    52,
    "Green chevrons boost speed. Bend toward the exit before the boost.",
  );
  relay(
    "Brake Point",
    [119, 171, 43],
    [
      [243, 305, 2],
      [470, 216, -4],
    ],
    [[209, 139, 0.65, 0.061]],
    778,
    false,
    0,
    49,
    "Amber brakes slow the car. Leave room for a tighter turn.",
  );
  relay(
    "Launch Ramp",
    [366, 167, 82],
    [
      [232, 247, -3],
      [371, 256, -5],
      [572, 303, -5],
    ],
    [[277, 376, 1.5, -0.299]],
    596,
    false,
    1,
    50,
    "Use the green boost to fly between the two pulls.",
  );
  relay(
    "Deep Pocket",
    [299, 250, 112],
    [
      [272, 210, -2],
      [430, 84, -4],
    ],
    [[292, 355, 0.65, 0.092]],
    699,
    true,
    0,
    46,
    "Slow down on the amber pad and curl up around the inside.",
  );
  relay(
    "The Hook",
    [363, 243, -127],
    [
      [292, 376, 2],
      [414, 304, -4],
      [548, 245, 2],
      [849, 362, -3],
    ],
    [[374, 184, 0.65, -0.452]],
    794,
    false,
    2,
    44,
    "Brake early. Use repulsion to flick the car up at the exit.",
  );
  relay(
    "Needle Eye",
    [232, 203, -11],
    [
      [242, 69, -4],
      [499, 209, -5],
      [590, 261, -5],
    ],
    [[373, 141, 1, -0.472]],
    681,
    false,
    0,
    48,
    "Pass through the cyan diamond. It checks your aim without changing speed.",
  );
  relay(
    "Backspin",
    [201, 178, 44],
    [
      [182, 358, -3],
      [371, 101, -5],
      [602, 237, -3],
    ],
    [
      [356, 314, 1, 0.431],
      [630, 319, 1, -0.642],
    ],
    885,
    true,
    0,
    44,
    "Clip both diamonds in order, then curl back toward the finish.",
  );
  relay(
    "Twin Keys",
    [149, 214, -40],
    [
      [222, 248, -4],
      [468, 148, -4],
      [629, 124, -5],
    ],
    [
      [376, 244, 1, 0.578],
      [669, 276, 1, -0.442],
    ],
    732,
    false,
    0,
    42,
    "Thread the first diamond on the way down and the second on the way up.",
  );
  relay(
    "Sky Ladder",
    [361, 233, 39],
    [
      [301, 266, -3],
      [384, 52, 2],
    ],
    [
      [324, 364, 1, -0.268],
      [503, 255, 1, -0.694],
    ],
    849,
    false,
    0,
    40,
    "Aim through both diamonds before climbing out.",
  );
  relay(
    "The Lock",
    [254, 235, -16],
    [
      [323, 377, -4],
      [491, 101, -3],
      [571, 135, -5],
    ],
    [
      [402, 281, 1, 0.292],
      [640, 326, 0.68, -0.014],
      [769, 246, 1.5, -1.167],
    ],
    874,
    true,
    0,
    39,
    "Slow down after the diamond. Boost out of the hook.",
  );
  relay(
    "Slipstream",
    [293, 155, 109],
    [
      [220, 142, -4],
      [361, 85, -4],
      [678, 391, -4],
      [746, 104, -2],
    ],
    [
      [229, 331, 1.5, -0.043],
      [529, 267, 1, -0.342],
      [768, 192, 0.65, -0.337],
    ],
    820,
    false,
    2,
    43,
    "Green boosts, cyan checks your aim, amber brakes. Hit all three in order.",
  );
  relay(
    "Half Pipe",
    [128, 185, -52],
    [
      [180, 49, 2],
      [486, 235, -5],
    ],
    [
      [277, 226, 1, 0.74],
      [580, 350, 0.68, -0.052],
      [704, 301, 1.5, -0.627],
    ],
    1047,
    true,
    0,
    41,
    "Dive through the diamond, brake in the bowl and accelerate out.",
  );
  relay(
    "Fault Line",
    [135, 171, -33],
    [
      [232, 305, -4],
      [425, 393, 4],
    ],
    [
      [294, 162, 1.5, 0.535],
      [429, 255, 1, 0.626],
      [573, 230, 0.65, -0.593],
    ],
    1108,
    false,
    0,
    38,
    "Start bending before the boost so you can hit the diamond.",
  );
  relay(
    "Return Ticket",
    [277, 166, 150],
    [
      [292, 62, -5],
      [364, 124, -3],
      [674, 229, -5],
    ],
    [
      [350, 381, 1.45, 0.042],
      [604, 364, 0.62, -0.219],
    ],
    762,
    true,
    1,
    36,
    "The boost comes before the brake. Aim for a tight return.",
  );
  relay(
    "Thunder Road",
    [305, 190, 123],
    [
      [290, 214, -5],
      [503, 368, 3],
      [653, 224, -3],
      [724, 336, -4],
    ],
    [
      [367, 340, 1.45, -0.462],
      [547, 177, 0.62, -0.845],
    ],
    1123,
    false,
    2,
    34,
    "Boost up the slope. Brake before the crest to wrap around the last turn.",
  );
  // Subdivide the same centerline for track art and collision tests.
  function smooth(points) {
    if (points.length > 10) return points;
    const result = [points[0]];
    for (let i = 1; i < points.length; i++) {
      const a = points[i - 1],
        b = points[i],
        prev = points[i - 2] || a,
        next = points[i + 1] || b;
      for (let j = 1; j <= 10; j++) {
        const t = j / 10;
        const coord = (k) =>
          a[k] +
          (b[k] - a[k]) * t * t * (3 - 2 * t) +
          ((b[k] - prev[k]) * t * (1 - t) ** 2) / 2 -
          ((next[k] - a[k]) * t * t * (1 - t)) / 2;
        result.push({ x: coord("x"), y: coord("y") });
      }
    }
    return result;
  }
  // Only selected relays taper. Keep the original centerlines and finish
  // widths, and ease from the entry width by distance, independent of speed.
  const entryWidths = new Map([
    ["Overdrive", 42],
    ["Brake Point", 59],
    ["Needle Eye", 58],
    ["Sky Ladder", 33],
    ["Slipstream", 52],
    ["Fault Line", 46],
    ["Thunder Road", 45],
  ]);
  function sizeRoad(points, entry, finish) {
    const distance = [0];
    for (let j = 1; j < points.length; j++) {
      const a = points[j - 1],
        b = points[j];
      distance.push(distance[j - 1] + Math.hypot(b.x - a.x, b.y - a.y));
    }
    return points.map(({ x, y }, j) => {
      const t = distance[j] / distance.at(-1);
      const ease = t * t * (3 - 2 * t);
      return { x, y, radius: entry + (finish - entry) * ease };
    });
  }
  for (const [i, l] of levels.entries()) {
    l.width ??= i < 4 ? 66 : i < 10 ? 58 : 51;
    l.roads ??= l.portal
      ? [
          [l.start, l.stars[0], l.portal[0]],
          [l.portal[1], ...l.stars.slice(1), l.goal],
        ]
      : [[l.start, ...l.stars, l.goal]];
    const entry = entryWidths.get(l.name) ?? l.width;
    l.roads = l.roads.map((points) => sizeRoad(smooth(points), entry, l.width));
    const road = l.roads.at(-1),
      before = road.at(-2);
    l.angle = Math.atan2(l.goal.y - before.y, l.goal.x - before.x);
    l.segments = l.roads.flatMap((points) =>
      points.slice(1).map((p, j) => {
        const a = points[j],
          dx = p.x - a.x,
          dy = p.y - a.y;
        return {
          x: a.x,
          y: a.y,
          width: a.radius,
          delta: p.radius - a.radius,
          dx,
          dy,
          d2: dx * dx + dy * dy,
        };
      }),
    );
    // Place stars beside a verified racing line. Favor alternating edges and
    // keep the pickups clear of charges, portals and other course furniture.
    if (i > 0) {
      const { path } = engine.simulate(l, l.solution);
      const occupied = [
        l.start,
        l.goal,
        ...l.solution,
        ...l.fixed,
        ...(l.portal || []),
        ...(l.pads || []),
      ];
      if (l.flip) occupied.push(l.flip);
      const targets = [
        [0.15, 0.43, 0.8],
        [0.24, 0.57, 0.76],
        [0.17, 0.36, 0.7],
        [0.26, 0.51, 0.85],
      ][i % 4];
      l.stars = targets.map((target, n) => {
        let best = -Infinity,
          chosen;
        for (let j = 5; j < path.length - 5; j += 3) {
          const p = path[j],
            f = j / path.length;
          if (Math.abs(f - target) > 0.17) continue;
          const speed = Math.hypot(p.vx, p.vy);
          for (const side of [-1, 1])
            for (const inset of [0, 8, 16, 22, 26]) {
              const offset = side * Math.max(0, (i < 5 ? 17 : 21 + ((i + n) % 6)) - inset);
              const x = Math.round(p.x - (offset * p.vy) / speed),
                y = Math.round(p.y + (offset * p.vx) / speed);
              if (!engine.onRoad(l, x, y, Math.min(29, l.width - 6))) continue;
              const gap = Math.min(...occupied.map((a) => Math.hypot(x - a.x, y - a.y)));
              const rank =
                Math.min(103, gap) -
                inset * 1.1 -
                Math.abs(f - target) * 165 +
                (side === ((i + n) % 2 ? 1 : -1) ? 11 : 0);
              if (rank > best) {
                best = rank;
                chosen = { x, y };
              }
            }
        }
        if (!chosen) throw Error(l.name + " cannot fit star " + (n + 1));
        occupied.push(chosen);
        return chosen;
      });
    }
  }
  return levels;
})();
if (typeof module !== "undefined") module.exports = courses;
