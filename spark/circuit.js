// Both screens use the playfield grid. The title shows a dipole and the
// podium traces the centerline of the circuit that was just completed.
function circuitArt(canvas, index, home = false) {
  const w = canvas.clientWidth,
    h = canvas.clientHeight;
  if (!w || !h) return;
  const g = canvas.getContext("2d"),
    dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = w * dpr;
  canvas.height = h * dpr;
  g.scale(dpr, dpr);
  const portrait = h > w;
  const sources = [
    { x: w * (portrait ? 0.12 : 0.49), y: h * (portrait ? 0.43 : 0.36), q: 3 },
    { x: w * (portrait ? 0.89 : 0.91), y: h * (portrait ? 0.56 : 0.22), q: -3 },
  ];
  for (const source of sources) {
    const gradient = g.createRadialGradient(
      source.x,
      source.y,
      0,
      source.x,
      source.y,
      Math.max(w, h) * 0.46,
    );
    gradient.addColorStop(0, source.q > 0 ? "#ec2d69" : "#2476ff");
    gradient.addColorStop(1, "transparent");
    g.globalAlpha = home ? 0.45 : 0.14;
    g.fillStyle = gradient;
    g.fillRect(0, 0, w, h);
  }
  if (home) {
    g.globalAlpha = 0.4;
    g.strokeStyle = "#73eaff";
    g.lineWidth = 1.4;
    g.beginPath();
    for (const path of traceField(Physics, sources, { left: 0, right: w, top: 0, bottom: h })) {
      g.moveTo(...path[0]);
      path.forEach(([x, y], i) => {
        g.lineTo(x, y);
        if (i % 25 === 12) {
          const [px, py] = path[i - 1],
            dx = (x - px) * 2,
            dy = (y - py) * 2;
          g.moveTo(x - dx - dy * 0.5, y - dy + dx * 0.5);
          g.lineTo(x, y);
          g.lineTo(x - dx + dy * 0.5, y - dy - dx * 0.5);
          g.moveTo(x, y);
        }
      });
    }
    g.stroke();
    for (const { x, y, q } of sources) {
      g.globalAlpha = 1;
      g.fillStyle = q > 0 ? "#e93051" : "#2462ea";
      g.beginPath();
      g.arc(x, y, 24, 0, Math.PI * 2);
      g.fill();
      g.strokeStyle = q > 0 ? "#ffabba" : "#85eaff";
      g.lineWidth = 3;
      g.stroke();
      g.fillStyle = "white";
      g.fillRect(x - 10, y - 2, 20, 4);
      if (q > 0) g.fillRect(x - 2, y - 10, 4, 20);
    }
    const fade = portrait ? g.createLinearGradient(0, 0, 0, h) : g.createLinearGradient(0, 0, w, 0);
    fade.addColorStop(0, "#090f27f5");
    fade.addColorStop(0.33, "#0a1028cc");
    fade.addColorStop(portrait ? 0.45 : 0.49, "#090f2700");
    if (portrait) fade.addColorStop(1, "#090f27dc");
    g.fillStyle = fade;
    g.fillRect(0, 0, w, h);
  } else {
    const level = courses[index],
      points = level.roads.flat();
    const span = Math.max(...points.map((p) => Math.abs(p.x - 500))) + level.width;
    const ratio = Math.max(w, h) / (2 * span);
    g.save();
    g.translate(w / 2, h / 2);
    g.rotate(portrait ? -Math.PI / 2 : -0.12);
    g.scale(ratio, ratio);
    g.translate(-500, -220);
    g.lineCap = "round";
    g.lineJoin = "round";
    for (const road of level.roads) {
      g.beginPath();
      road.forEach((p) => g.lineTo(p.x, p.y));
      for (const [width, color, alpha] of [
        [level.width * 2, "#81ccff", 0.1],
        [level.width * 2 - 5, "#111932", 0.87],
        [2, "#7cfaff", 0.17],
      ]) {
        g.lineWidth = width;
        g.strokeStyle = color;
        g.globalAlpha = alpha;
        g.setLineDash(width === 2 ? [16, 16] : []);
        g.stroke();
      }
    }
    g.restore();
  }
}
