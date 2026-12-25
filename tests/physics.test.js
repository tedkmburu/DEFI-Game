const test = require("node:test");
const assert = require("node:assert/strict");
const { field, simulate } = require("../spark/physics");
const courses = require("../spark/levels");

for (const level of courses) {
  test(level.name + " has a playable three-star route", () => {
    const { solution, initial } = level;
    assert.ok(solution.length <= 6);
    for (const { x, y, q } of solution) {
      assert.ok(x >= 32 && x <= 968 && y >= 35 && y <= 405);
      assert.ok(Number.isInteger(q) && q !== 0 && Math.abs(q) <= 5);
    }
    assert.notEqual(simulate(level, initial).status, "goal");
    const run = simulate(level, solution);
    assert.equal(run.status, "goal");
    assert.equal(run.hits.filter(Number.isFinite).length, 3);
    assert.ok(run.path.every((p) => Number.isFinite(p.vx) && Number.isFinite(p.vy)));
    assert.equal(run.path.filter((p) => p.flip).length, level.flip ? 1 : 0);
    assert.equal(run.path.at(-1).q, level.start.q * (level.flip ? -1 : 1));
    assert.equal(run.path.filter((p) => p.warp).length, level.portal ? 1 : 0);
    if (level.portal) {
      const i = run.path.findIndex((p) => p.warp);
      assert.equal(run.path[i].vx, run.path[i + 1].vx);
      assert.equal(run.path[i].vy, run.path[i + 1].vy);
    }
  });
}

test("electric field superposition, symmetry and potential gradient", () => {
  const c = { x: 100, y: 100, q: 1 },
    mirror = { ...c, x: 300 };
  assert.equal(field(200, 100, [c, mirror]).ex, 0);
  const opposite = { ...mirror, q: -1 };
  const pair = [c, opposite];
  const { ex, ey, potential } = field(200, 100, pair);
  assert.equal(ex, 2 * field(200, 100, [c]).ex);
  assert.ok(ex > 0);
  assert.equal(ey, 0);
  assert.equal(potential, 0);
  const slope = (field(200.01, 100, pair).potential - field(199.99, 100, pair).potential) / 0.02;
  assert.ok(Math.abs(ex + slope) < 0.00001);
  assert.ok(Number.isFinite(field(100, 100, [c]).potential));
});

test("mechanical energy stays within 0.01% on the opening arc", () => {
  const l = courses[0];
  const energy = ({ vx, vy, x, y, q }) =>
    (vx * vx + vy * vy) / 2 + q * field(x, y, l.solution).potential;
  const initial = energy(l.start);
  for (const sample of simulate(l, l.solution).path) {
    assert.ok(Math.abs(energy(sample) - initial) < Math.abs(initial) * 0.0001);
  }
});

test("an unforced probe coasts and stops at obstacles, boundaries and time limit", () => {
  const start = { x: 100, y: 200, vx: 240, vy: 0, q: 1 };
  const run = simulate({ start }, []);
  assert.equal(run.status, "edge");
  assert.equal(run.path[240].x, 340);
  assert.equal(run.path[240].y, 200);
  assert.equal(simulate({ start, rocks: [{ x: 200, y: 200, r: 10 }] }, []).status, "rock");
  assert.equal(simulate({ start: { ...start, vx: 0 } }, []).status, "timeout");
});

test("five score multipliers stack and only the final score rounds", () => {
  const { score } = require("../spark/physics");
  const run = { seconds: 15, charges: 1, stars: 3, attempts: 1, usedPath: false };
  const best = score(run);
  assert.equal(best.base, 1750);
  assert.deepEqual(best.parts, {
    "All stars": 1.5,
    "No full path": 1.3,
    "First try": 1.25,
    Time: 1.53,
    Efficiency: 1.5,
  });
  assert.equal(best.total, 9790);
  for (const change of [
    { stars: 2 },
    { usedPath: true },
    { attempts: 2 },
    { seconds: 16 },
    { charges: 2 },
  ]) {
    assert.ok(score({ ...run, ...change }).total < best.total);
  }
  const minimum = score({ stars: 0, charges: 6, seconds: 500, attempts: 4, usedPath: true });
  assert.equal(minimum.total, 1000);
  assert.equal(score({ ...run, usedPath: true }).parts["First try"], 1.25);
  assert.equal(score({ ...run, attempts: 2 }).parts["No full path"], 1.3);
});

test("field strength increases arrow weight, opacity and force length even in strong fields", () => {
  const { fieldStyle, vectorLength } = require("../spark/render");
  assert.equal(vectorLength("F", 0), 0);
  for (const m of [1, 10, 100, 250, 900, 3000]) {
    const lo = fieldStyle(m),
      hi = fieldStyle(2 * m);
    assert.ok(hi.width > lo.width && hi.opacity > lo.opacity && hi.opacity <= 1);
    assert.ok(vectorLength("F", 2 * m) > vectorLength("F", m));
  }
});

test("flipping polarity mid-turn preserves velocity and reverses subsequent acceleration", () => {
  const level = courses[0],
    normal = simulate(level, level.solution),
    step = 190;
  const switched = simulate(level, level.solution, [step]);
  const p = normal.path[step];
  assert.deepEqual(switched.path[step], { ...p, q: -p.q });
  assert.ok(normal.path[step + 1].vy > p.vy);
  assert.ok(switched.path[step + 1].vy < p.vy);
  assert.equal(switched.status, "rail");
});

test("a timed flip can rescue a failed setup", () => {
  const level = courses[0],
    charges = level.solution.map((p) => ({ ...p, q: -p.q }));
  assert.notEqual(simulate(level, charges).status, "goal");
  assert.equal(simulate(level, charges, [15]).status, "goal");
});

const traceField = require("../spark/field");
const bounds = { left: 0, right: 1000, top: 0, bottom: 440 };

test("neutral points have no force, potential, field lines or effect on a race", () => {
  const neutral = { x: 500, y: 220, q: 0 };
  assert.deepEqual(traceField({ field }, [neutral], bounds), []);
  assert.deepEqual(field(500, 220, [neutral]), { ex: 0, ey: 0, potential: 0 });
  const l = courses[0];
  assert.deepEqual(simulate(l, [neutral]), simulate(l, []));
});

test("dipoles have a single axial line and arrows follow the local field", () => {
  for (const q of [-5, -3]) {
    const pair = [
      { x: 300, y: 220, q: 5 },
      { x: 700, y: 220, q },
    ];
    const lines = traceField({ field }, pair, bounds);
    const axial = lines.filter((path) =>
      path.some(([x, y]) => Math.abs(x - 500) < 3 && Math.abs(y - 220) < 0.01),
    );
    assert.equal(axial.length, 1);
    for (const path of lines) {
      for (let i = 1; i < path.length; i++) {
        const [x, y] = path[i - 1],
          [u, v] = path[i];
        const { ex, ey } = field(x, y, pair);
        assert.ok((u - x) * ex + (v - y) * ey > 0);
      }
    }
  }
});

test("the S builds up across both turns and track widths narrow for the finals", () => {
  const s = courses[24];
  assert.equal(s.name, "The S");
  const road = s.roads[0];
  assert.ok(road[0].x > Math.min(...road.map((p) => p.x)) + 70);
  assert.ok(road.at(-1).x < Math.max(...road.map((p) => p.x)) - 70);
  assert.ok(courses.at(-1).width < s.width);
  assert.equal(courses.length, 50);
});

test("classic tracks stay uniform and selected relays taper smoothly by distance", () => {
  assert.equal(new Set(courses.map((l) => l.name)).size, courses.length);
  let tapered = 0;
  for (const [i, level] of courses.entries()) {
    for (const road of level.roads) {
      const change = level.width - road[0].radius;
      assert.equal(road.at(-1).radius, level.width);
      if (i < 35) assert.equal(change, 0, level.name);
      if (change) tapered++;
      for (let j = 1; j < road.length; j++) {
        const a = road[j - 1],
          b = road[j];
        const delta = b.radius - a.radius;
        if (change === 0) assert.equal(delta, 0, level.name);
        else assert.ok(delta * change >= 0, level.name);
        assert.ok(Math.abs(delta) <= 0.04 * Math.hypot(b.x - a.x, b.y - a.y), level.name);
      }
    }
  }
  assert.ok(tapered > 0 && tapered < 15);
  const straight = { segments: [{ x: 0, y: 0, dx: 100, dy: 0, d2: 10000, width: 50, delta: -25 }] };
  const { onRoad } = require("../spark/physics");
  assert.ok(onRoad(straight, 5, 25));
  assert.ok(!onRoad(straight, 95, 25));
});
test("late series require all pads, in order, with the intended speed changes", () => {
  for (const level of courses.slice(35)) {
    const { path } = simulate(level, level.solution);
    const triggers = path.filter((p) => p.pad);
    assert.deepEqual(
      triggers.map((p) => p.pad),
      level.pads.map((p, i) => i + 1),
    );
    for (const p of triggers) {
      const after = path[path.indexOf(p) + 1];
      const gain = Math.hypot(after.vx, after.vy) / Math.hypot(p.vx, p.vy);
      assert.ok(Math.abs(gain - level.pads[p.pad - 1].gain) < 0.04, level.name);
    }
    assert.notEqual(
      simulate({ ...level, pads: [{ x: -500, y: -500, gain: 1 }] }, level.solution).status,
      "goal",
    );
  }
});
