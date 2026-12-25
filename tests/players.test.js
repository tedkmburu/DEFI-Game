const test = require("node:test");
const assert = require("node:assert/strict");
require("../spark/profanity");
const Players = require("../spark/players");
const { fieldStyle } = require("../spark/render");
test("friendly, unique usernames with consistent case checks", () => {
  const players = [Players.create("Racer01")];
  for (const name of ["TedMburu", "Racer_2", "ClassAct", "Spark", "Max", "Comet"])
    assert.equal(Players.validate(name, players), "", name);
  assert.equal(Players.validate("racer01", players, 0), "");
  for (const name of [
    "racer01",
    "abc+",
    "1234",
    "a",
    "a".repeat(17),
    "F_u_c_k",
    "shit123",
    "BadFuckGuy",
    "f4ggot",
    "n1gg3r",
    "Nazi",
    "killyourself",
    "<script>",
  ])
    assert.ok(Players.validate(name, players), name);
});
test("only compatible personal records migrate to Guest", () => {
  const saved = { scores: [3], records: [2000], index: 2, muted: true };
  for (const version of [1, 2]) {
    const data = Players.read({
      getItem: (k) => (k === "defi-spark-" + version ? JSON.stringify(saved) : null),
    });
    assert.equal(data.active, 0);
    assert.deepEqual(data.players[0], {
      name: "Guest",
      index: 2,
      records: version === 2 ? [2000] : [],
      scores: [3],
    });
    assert.ok(data.muted);
    data.players[0].name = "Ted";
    assert.deepEqual(
      Players.read({ getItem: (k) => (k === Players.key ? JSON.stringify(data) : null) }),
      data,
    );
  }
});
test("overall and per-track ranks leave profile order unchanged", () => {
  const players = [Players.create("One"), Players.create("Two"), Players.create("Three")];
  players[0].records[2] = 5000;
  players[1].records = [3100, 2500];
  players[2].records = [3100];
  players[2].scores = [3];
  const ids = (track) => Players.ranked(players, track).map((p) => p.id);
  assert.deepEqual(ids(), [1, 0, 2]);
  assert.deepEqual(ids(0), [2, 1, 0]);
  assert.deepEqual(ids(2), [0, 1, 2]);
  assert.equal(players[0].name, "One");
});
test("weak arrows are much smaller, fainter and thinner", () => {
  const weak = fieldStyle(15),
    strong = fieldStyle(200);
  for (const property of ["length", "width", "opacity"])
    assert.ok(weak[property] < strong[property] / 3);
});

test("a personal best saves an independent, replayable setup including timed flips", () => {
  const Physics = require("../spark/physics"),
    level = require("../spark/levels")[0];
  const driver = { records: [], runs: [] };
  const charges = [{ x: 500, y: 290, q: 4 }],
    switches = [15];
  assert.ok(Players.record(driver, 0, 5000, 34.5, 3, charges, switches));
  charges[0].q = 0;
  switches.length = 0;
  assert.equal(Players.record(driver, 0, 4900, 31, 3, charges, switches), false);
  const saved = JSON.parse(JSON.stringify(driver)).runs[0];
  assert.equal(saved.seconds, 34.5);
  assert.equal(Physics.simulate(level, saved.charges, saved.switches).status, "goal");
  assert.equal(Players.record(driver, 0, 5000, 36, 3, level.solution, []), false);
  assert.equal(Players.record(driver, 0, 5000, 32, 3, level.solution, []), true);
  assert.equal(Players.record(driver, 0, 5100, 37, 3, level.solution, []), true);
  assert.equal(driver.runs[0].seconds, 37);
});
test("all demo rows correspond to real playable layouts", () => {
  const physics = require("../spark/physics"),
    courses = require("../spark/levels"),
    samples = require("../spark/ranking");
  for (const [index, level] of courses.entries()) {
    for (const row of samples(level, index, physics)) {
      const run = physics.simulate(level, row.setup.charges, row.setup.switches);
      assert.ok(row.demo);
      assert.equal(run.status, "goal");
      assert.equal(run.hits.filter(Number.isFinite).length, row.setup.stars);
    }
  }
});
