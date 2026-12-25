// World units are scaled for play. Sources are stationary, the probe has unit mass.
// Softening gives each source a finite core and keeps close passes well behaved.
const Physics = (() => {
  const dt = 1 / 240,
    k = 1350000,
    core = 32;
  function field(x, y, charges) {
    let ex = 0,
      ey = 0,
      potential = 0;
    for (const c of charges) {
      const dx = x - c.x,
        dy = y - c.y;
      const r2 = dx * dx + dy * dy + core * core;
      const v = (k * c.q) / Math.sqrt(r2);
      potential += v;
      ex += (v * dx) / r2;
      ey += (v * dy) / r2;
    }
    return { ex, ey, potential };
  }

  function onRoad(level, x, y, clearance = 10) {
    if (!level.segments) return true;
    return level.segments.some((s) => {
      const t = Math.max(0, Math.min(1, ((x - s.x) * s.dx + (y - s.y) * s.dy) / s.d2));
      return (
        (x - s.x - s.dx * t) ** 2 + (y - s.y - s.dy * t) ** 2 <=
        ((s.width ?? level.width) + t * (s.delta || 0) - clearance) ** 2
      );
    });
  }
  function simulate(level, sources, switches = []) {
    const charges = sources.concat(level.fixed || []);
    let { x, y, vx, vy, q } = level.start;
    let a = field(x, y, charges);
    const path = [],
      hits = [];
    let pad = 0;
    let warped = false,
      flipped = false,
      status = "timeout";
    for (let step = 0; step <= 8 / dt; step++) {
      if (switches.includes(step)) q = -q;
      const point = { x, y, q, vx, vy };
      if (level.pads) point.passed = pad;
      path.push(point);
      const near = (p, r) => Math.hypot(x - p.x, y - p.y) <= r;
      level.stars?.forEach((s, i) => {
        if (hits[i] == null && near(s, 29)) hits[i] = step;
      });
      if (!onRoad(level, x, y)) {
        status = "rail";
        break;
      }
      if (
        pad === (level.pads?.length || 0) &&
        (!level.portal || warped) &&
        (!level.flip || flipped) &&
        level.goal &&
        near(level.goal, level.width || 34) &&
        (level.angle == null ||
          (x - level.goal.x) * Math.cos(level.angle) + (y - level.goal.y) * Math.sin(level.angle) >= -8)
      ) {
        status = "goal";
        break;
      }
      if (x < 11 || x > 989 || y < 11 || y > 429) {
        status = "edge";
        break;
      }
      if (level.rocks?.some((r) => near(r, r.r + 12))) {
        status = "rock";
        break;
      }
      if (!warped && level.portal && near(level.portal[0], 26)) {
        warped = true;
        ({ x, y } = level.portal[1]);
        point.warp = true;
        a = field(x, y, charges);
        continue;
      }
      if (!flipped && level.flip && near(level.flip, 28)) {
        q *= -1;
        flipped = point.flip = true;
      }
      // One-shot pads act along velocity. A precision ring has unit gain.
      const next = level.pads?.[pad];
      if (next && near(next, next.gain === 1 ? 15 : 24)) {
        vx *= next.gain;
        vy *= next.gain;
        point.passed = point.pad = ++pad;
      }
      // Velocity Verlet, with the same samples driving preview, playback and scoring.
      vx += (q * a.ex * dt) / 2;
      vy += (q * a.ey * dt) / 2;
      x += vx * dt;
      y += vy * dt;
      a = field(x, y, charges);
      vx += (q * a.ex * dt) / 2;
      vy += (q * a.ey * dt) / 2;
    }
    return { path, hits, status };
  }
  function score({ seconds, stars, charges, attempts, usedPath }) {
    const base = 1000 + 250 * stars;
    // Whole hundredths keep the displayed multipliers identical to the ones used.
    const parts = {
      "All stars": stars === 3 ? 1.5 : 1,
      "No full path": usedPath ? 1 : 1.3,
      "First try": attempts === 1 ? 1.25 : 1,
      Time: Math.max(100, 160 - Math.floor(seconds / 2)) / 100,
      Efficiency: (160 - 10 * charges) / 100,
    };
    const total = Math.round(
      Object.values(parts).reduce((n, m) => n * Math.round(m * 100), base) / 100 ** 5,
    );
    return { base, parts, total };
  }
  return { field, simulate, dt, score, onRoad };
})();
if (typeof module !== "undefined") module.exports = Physics;
