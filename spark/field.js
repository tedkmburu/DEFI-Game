// Integrate unit tangent vectors with the midpoint method. All returned
// polylines run along E, even when seeded at a negative source.
function traceField(physics, sources, bounds) {
  const charges = sources.filter((c) => c.q);
  const paths = [];
  const tangent = (x, y) => {
    const { ex, ey } = physics.field(x, y, charges);
    const m = Math.hypot(ex, ey);
    return m < 1e-7 ? null : [ex / m, ey / m];
  };
  const step = 4;
  // Seed the stronger polarity first. Opposite-sign seeds only supply
  // open curves from the boundary, never a second copy of a connection.
  const primary = charges.reduce((sum, c) => sum + c.q, 0) < 0 ? -1 : 1;
  for (const c of charges) {
    const dir = Math.sign(c.q);
    const count = 8 + 2 * Math.abs(c.q);
    for (let i = 0; i < count; i++) {
      const angle = (i * Math.PI * 2) / count;
      let x = c.x + 24 * Math.cos(angle),
        y = c.y + 24 * Math.sin(angle);
      const path = [];
      let open = false;
      for (let j = 0; j < 1000; j++) {
        if (x < bounds.left || x > bounds.right || y < bounds.top || y > bounds.bottom) {
          open = true;
          break;
        }
        if (charges.some((p) => (p.x - x) ** 2 + (p.y - y) ** 2 < 22 * 22)) break;
        path.push([x, y]);
        const a = tangent(x, y);
        if (!a) break;
        const b = tangent(x + (a[0] * dir * step) / 2, y + (a[1] * dir * step) / 2);
        if (!b || a[0] * b[0] + a[1] * b[1] < 0) break;
        x += b[0] * dir * step;
        y += b[1] * dir * step;
      }
      if (path.length > 1 && (dir === primary || open)) paths.push(dir > 0 ? path : path.reverse());
    }
  }
  return paths;
}
if (typeof module !== "undefined") module.exports = traceField;
