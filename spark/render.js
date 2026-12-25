// Keep weak fields visible and compress close passes without a hard cap.
// These are display scales only. The integrator uses the raw field.
function fieldStyle(magnitude) {
  const power = (magnitude / 90) ** 1.4;
  const strength = power / (1 + power);
  return { width: 0.45 + 3.6 * strength, opacity: 0.08 + 0.92 * strength, length: 2 + 16 * strength };
}
function vectorLength(name, magnitude) {
  if (magnitude < 1e-5) return 0;
  return name === "F"
    ? 12 + (96 * magnitude) / (magnitude + 150)
    : 15 + (80 * magnitude) / (magnitude + 260);
}
function Renderer(board) {
  const g = board.getContext("2d"),
    tau = Math.PI * 2;
  const star = Art.star();
  let scale, ox, oy, vertical, w, h;
  const screen = (x, y) =>
    vertical ? [ox + y * scale, oy - x * scale] : [ox + x * scale, oy + y * scale];
  const world = (x, y) =>
    vertical ? [(oy - y) / scale, (x - ox) / scale] : [(x - ox) / scale, (y - oy) / scale];
  const asphalt = document.createElement("canvas");
  function resize(index, charges = [], snapshot) {
    w = snapshot?.width ?? board.clientWidth;
    h = snapshot?.height ?? board.clientHeight;
    const dpr = snapshot ? 1 : Math.min(window.devicePixelRatio || 1, 2);
    board.width = Math.round(w * dpr);
    board.height = Math.round(h * dpr);
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    vertical = h > w;
    const level = courses[index];
    // Fit tight curves without losing any editable sources on rotation.
    const points = level.roads.flat();

    const size = (key, center) =>
      Math.max(
        ...points.map((p) => Math.abs(p[key] - center) + p.radius + 12),
        ...charges.concat(level.fixed, level.solution).map((p) => Math.abs(p[key] - center) + 40),
      );
    const width = 2 * Math.max(260, size("x", 500)),
      height = 2 * Math.max(220, size("y", 220));
    scale = vertical ? Math.min(h / width, w / height) : Math.min(w / width, h / height);
    ox = (w - (vertical ? 440 : 1000) * scale) / 2;
    oy = vertical ? (h + 1000 * scale) / 2 : (h - 440 * scale) / 2;
    asphalt.width = board.width;
    asphalt.height = board.height;
    const surface = asphalt.getContext("2d");
    surface.scale(dpr, dpr);
    track(level, surface);
  }
  function bounds() {
    const [x, y] = world(0, 0),
      [u, v] = world(w, h);
    return { left: Math.min(x, u), right: Math.max(x, u), top: Math.min(y, v), bottom: Math.max(y, v) };
  }
  function circle(x, y, r, color, line = 0) {
    g.beginPath();
    g.arc(x, y, r, 0, tau);
    if (line) {
      g.strokeStyle = color;
      g.lineWidth = line;
      g.stroke();
    } else {
      g.fillStyle = color;
      g.fill();
    }
  }
  function glow(x, y, r, color) {
    const grad = g.createRadialGradient(x, y, 0, x, y, r);
    grad.addColorStop(0, color);
    grad.addColorStop(1, color.slice(0, 7) + "00");
    circle(x, y, r, grad);
  }
  function label(x, y, text, color = "white", size = 14) {
    g.fillStyle = color;
    g.font = "800 " + size + "px Inter, sans-serif";
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.shadowColor = "#12102d";
    g.shadowBlur = 4;
    g.fillText(text, x, y);
    g.shadowBlur = 0;
  }
  function here(p, draw) {
    g.save();
    g.translate(...screen(p.x, p.y));
    g.scale(scale, scale);
    draw();
    g.restore();
  }
  function ball(q) {
    const r = 24;
    const [light, dark] =
      q === 0 ? ["#c6d2df", "#576279"] : q > 0 ? ["#ff858d", "#df174e"] : ["#63cfff", "#2443e3"];
    glow(0, 0, r * 2.6, light + "b0");
    const paint = g.createRadialGradient(-6, -9, 1, 0, 0, r);
    paint.addColorStop(0, light);
    paint.addColorStop(1, dark);
    circle(0, 0, r + 3, "#14172e");
    circle(0, 0, r + 2, light);
    circle(0, 0, r, paint);
    circle(0, 0, r - 3, "#ffffff60", 1.5);
    label(0, 1, q > 0 ? "+" + q : String(q), "white", 20);
  }
  function ring(color, t, goal = false) {
    glow(0, 0, 69, color + "aa");
    g.save();
    g.scale(goal ? 0.72 : 1, 1);
    circle(0, 0, 39, "#111534");
    circle(0, 0, 34, color + "66");
    g.shadowBlur = 12;
    g.shadowColor = color;
    circle(0, 0, 36, color, 6);
    circle(0, 0, 35, "#ecffff", 2);
    g.shadowBlur = 0;
    for (let i = 0; i < 3; i++) {
      g.rotate((i === 0 ? t * 0.45 : 0) + tau / 3);
      g.beginPath();
      g.arc(0, 0, 27 - i * 5, 0, 4);
      g.strokeStyle = color;
      g.lineWidth = 2;
      g.stroke();
    }
    g.restore();
    for (let i = 0; i < 16; i++) {
      const a = i * 2.4 + t * 0.5,
        r = 41 + ((i * 5) % 17);
      g.fillStyle = color;
      g.fillRect(Math.cos(a) * r * (goal ? 0.75 : 1), Math.sin(a) * r, 2 + (i % 3), 2 + (i % 3));
    }
  }
  let cache = {};
  function voltage(charges, b) {
    const layer = document.createElement("canvas");
    const wide = b.right - b.left,
      high = b.bottom - b.top;
    const k = 320 / Math.max(wide, high);
    layer.width = Math.ceil(wide * k);
    layer.height = Math.ceil(high * k);
    const ctx = layer.getContext("2d"),
      img = ctx.createImageData(layer.width, layer.height);
    for (let y = 0; y < layer.height; y++)
      for (let x = 0; x < layer.width; x++) {
        const { potential } = Physics.field(
          b.left + ((x + 0.5) * wide) / layer.width,
          b.top + ((y + 0.5) * high) / layer.height,
          charges,
        );
        const f = Math.tanh(Math.asinh(potential / 9000) * 0.54);
        const i = (y * layer.width + x) * 4;
        img.data[i] = f > 0 ? 255 : 40;
        img.data[i + 1] = f > 0 ? 65 : 130;
        img.data[i + 2] = f > 0 ? 75 : 255;
        img.data[i + 3] = Math.abs(f) * 180;
      }
    ctx.putImageData(img, 0, 0);
    return layer;
  }
  function vectors(sources, s, t) {
    const charges = sources.filter((p) => p.q);
    if (!charges.length) return;
    const b = bounds();
    const key = JSON.stringify([charges, b]);
    if (key !== cache.key) cache = { key };
    g.save();
    g.translate(ox, oy);
    g.scale(scale, scale);
    if (vertical) g.rotate(-Math.PI / 2);
    if (s.voltage) {
      cache.map ??= voltage(charges, b);
      g.imageSmoothingEnabled = true;
      g.globalAlpha = 0.89 + 0.07 * Math.sin(t * 2);
      g.drawImage(cache.map, b.left, b.top, b.right - b.left, b.bottom - b.top);
    }
    g.strokeStyle = "#66eaff";
    g.lineWidth = Math.max(1.6, 1 / scale);
    function arrow(x, y, dx, dy, size) {
      const u = dx * size,
        v = dy * size;
      g.moveTo(x - u - v * 0.5, y - v + u * 0.5);
      g.lineTo(x, y);
      g.lineTo(x - u + v * 0.5, y - v - u * 0.5);
    }
    if (s.lines) {
      cache.paths ??= traceField(Physics, charges, b);
      g.globalAlpha = 0.52;
      g.beginPath();
      for (const path of cache.paths) {
        g.moveTo(...path[0]);
        for (let i = 1; i < path.length; i++) g.lineTo(...path[i]);
      }
      g.stroke();
      g.globalAlpha = 0.87;
      g.beginPath();
      for (const path of cache.paths) {
        for (let j = (t * 5 + 10) % 30; j < path.length - 1; j += 30) {
          const i = Math.floor(j),
            [x, y] = path[i],
            [a, d] = path[i + 1];
          arrow(x + (j - i) * (a - x), y + (j - i) * (d - y), (a - x) / 4, (d - y) / 4, 10);
        }
      }
      g.stroke();
    }
    if (s.arrows) {
      const gap = Math.max(48, 29 / scale);
      for (let x = b.left + gap / 2; x < b.right; x += gap)
        for (let y = b.top + gap / 2; y < b.bottom; y += gap) {
          const { ex, ey } = Physics.field(x, y, charges),
            m = Math.hypot(ex, ey);
          if (m < 0.001) continue;
          const u = ex / m,
            v = ey / m,
            wave = Math.sin(2 * t - 0.009 * (x + y));
          const style = fieldStyle(m);
          const length = style.length * (1 + wave * 0.06);
          g.lineWidth = style.width * Math.max(1, 0.8 / scale);
          g.globalAlpha = style.opacity;
          g.beginPath();
          g.moveTo(x - u * length, y - v * length);
          g.lineTo(x + u * length, y + v * length);
          arrow(x + u * length, y + v * length, u, v, Math.min(7, length * 0.78));
          g.stroke();
        }
    }
    g.restore();
  }
  // Cache the variable-width ribbon once per viewport. Each sample uses
  // the same radius interpolation as the road collision test.
  function track(l, g) {
    g.save();
    g.translate(ox, oy);
    g.scale(scale, scale);
    if (vertical) g.rotate(-Math.PI / 2);
    const samples = [];
    for (const segment of l.segments) {
      const steps = Math.ceil(Math.sqrt(segment.d2) / 3);
      for (let i = 0; i <= steps; i++) {
        const f = i / steps;
        samples.push({
          x: segment.x + f * segment.dx,
          y: segment.y + f * segment.dy,
          r: segment.width + f * segment.delta,
        });
      }
    }
    for (const [offset, color] of [
      [6, "#080921"],
      [0, "#f6f7ff"],
      [-7, "#121530"],
      [-10, "#343650"],
    ]) {
      g.fillStyle = color;
      for (const p of samples) {
        g.beginPath();
        g.arc(p.x, p.y, p.r + offset, 0, tau);
        g.fill();
      }
      if (offset === 0) {
        g.strokeStyle = "#f33654";
        g.lineWidth = 7;
        g.setLineDash([17, 17]);
        for (const points of l.roads) {
          g.beginPath();
          for (const side of [-1, 1]) {
            const line = points.map((p, j) => {
              const a = points[j - 1] || p,
                b = points[j + 1] || p,
                theta = Math.atan2(b.y - a.y, b.x - a.x);
              return {
                x: p.x - side * (p.radius - 3.5) * Math.sin(theta),
                y: p.y + side * (p.radius - 3.5) * Math.cos(theta),
                theta,
              };
            });
            if (side === 1) line.reverse();
            for (const p of line) g.lineTo(p.x, p.y);
            const end = side === 1 ? points[0] : points.at(-1);
            const from = line.at(-1).theta - (side * Math.PI) / 2;
            g.arc(end.x, end.y, end.radius - 3.5, from, from + Math.PI);
          }
          g.stroke();
        }
      }
    }
    g.setLineDash([15, 20]);
    g.strokeStyle = "#ffffff44";
    g.lineWidth = 2.8;
    for (const points of l.roads) {
      g.beginPath();
      for (const p of points) g.lineTo(p.x, p.y);
      g.stroke();
    }
    g.setLineDash([]);
    g.translate(l.goal.x, l.goal.y);
    g.rotate(l.angle);
    let d = (l.width - 8) / 5;
    for (let j = -5; j < 5; j++)
      for (let i = 0; i < 3; i++) {
        g.fillStyle = (j + i) % 2 ? "#111325" : "#fff";
        g.fillRect((i - 1) * d, j * d, d + 0.4, d + 0.4);
      }
    g.restore();
  }
  function racer(p, driving, t) {
    here(p, () => {
      const zoom = Math.max(1, 0.66 / scale);
      g.scale(zoom, zoom);
      g.save();
      g.rotate(Math.atan2(p.vy, p.vx) - (vertical ? Math.PI / 2 : 0));
      const blue = p.q < 0;
      const block = (x, y, w, h, c) => {
        g.fillStyle = c;
        g.fillRect(x, y, w, h);
      };
      if (driving) {
        for (let y of [-8, 4]) {
          const length = 19 + 7 * Math.sin(t * 60);
          block(-30 - length, y, length, 5, "#ff6336");
          block(-42, y + 1, 15, 3, "#fff690");
        }
      }
      g.shadowColor = "#050721";
      g.shadowBlur = 5;
      block(-31, -17, 7, 34, "#121427");
      block(-30, -16, 3, 32, blue ? "#298cff" : "#ff4638");
      for (const x of [-23, 12]) for (const y of [-17, 9]) block(x, y, 12, 8, "#070822");
      g.shadowBlur = 0;
      block(-24, -11, 47, 22, blue ? "#102c9c" : "#af1039");
      block(-22, -10, 47, 19, blue ? "#1666ff" : "#ff4021");
      block(-21, -8, 41, 3, blue ? "#6de1ff" : "#ffb35a");
      block(-23, -2, 49, 4, blue ? "#cefaff" : "#ffedaf");
      block(20, -9, 5, 5, "white");
      block(20, 4, 5, 5, "white");
      block(25, -13, 4, 26, "#211932");
      block(26, -12, 3, 24, blue ? "#319eff" : "#ff6132");
      g.restore();
      // Draw the upright sign and its badge in the same scaled coordinates.
      circle(0, 0, 12, "#111327");
      circle(0, 0, 11, blue ? "#254bdf" : "#e62943");
      g.fillStyle = "#fff";
      g.fillRect(-7, -1.7, 14, 3.4);
      if (p.q > 0) g.fillRect(-1.7, -7, 3.4, 14);
    });
  }

  function direction(p, x, y, name, color, side, aligned) {
    const length = vectorLength(name, Math.hypot(x, y));
    const angle = Math.atan2(y, x) - (vertical ? Math.PI / 2 : 0);
    const [cx, cy] = screen(p.x, p.y);
    const zoom = Math.max(0.72, scale);
    const start = 30,
      end = start + length;
    const offset = aligned ? side * 7 : 0;
    g.save();
    g.translate(cx, cy);
    g.scale(zoom, zoom);
    if (length) {
      g.save();
      g.rotate(angle);
      g.translate(0, offset);
      g.shadowColor = "#02051f";
      g.shadowBlur = 4;
      g.strokeStyle = color;
      g.lineWidth = 4;
      g.lineJoin = "round";
      g.beginPath();
      g.moveTo(start, 0);
      g.lineTo(end, 0);
      g.lineTo(end - 9, -6);
      g.moveTo(end, 0);
      g.lineTo(end - 9, 6);
      g.stroke();
      g.restore();
    }
    // At a field null the force has no direction, so don't invent an arrow.
    // Place the symbol beside the shaft instead of over a nearby source.
    const along = start + length * 0.38,
      across = offset + side * 16;
    const dx = length ? along * Math.cos(angle) - across * Math.sin(angle) : 0;
    const dy = length ? along * Math.sin(angle) + across * Math.cos(angle) : name === "F" ? -45 : 45;
    const margin = length ? 11 : 28;
    const lx = Math.max((margin - cx) / zoom, Math.min(dx, (w - cx - margin) / zoom));
    const ly = Math.max((11 - cy) / zoom, Math.min(dy, (h - cy - 11) / zoom));
    if (length) circle(lx, ly, 11, "#090e26d9");
    else {
      g.fillStyle = "#090e26d9";
      g.fillRect(lx - 26, ly - 12, 52, 24);
    }
    label(lx, ly, length ? name : name + " = 0", color, 17);
    g.restore();
  }
  function draw(s, t) {
    const { level: l, charges, run, frame, selected } = s;
    g.clearRect(0, 0, w, h);
    g.imageSmoothingEnabled = false;
    g.drawImage(asphalt, 0, 0, w, h);
    vectors(charges.concat(l.fixed), s, t);
    l.portal?.forEach((p, i) =>
      here(p, () => {
        ring("#cd88ff", t);
        label(0, 0, i ? "OUT" : "IN");
      }),
    );
    if (l.flip)
      here(l.flip, () => {
        ring("#ff65bc", t);
        label(0, 0, "±", "white", 26);
      });
    l.pads?.forEach((pad, i) =>
      here(pad, () => {
        const done = frame !== null && run.path[frame].passed > i;
        const color = pad.gain === 1 ? "#59efff" : pad.gain > 1 ? "#59ffa0" : "#ffab46";
        glow(0, 0, 42, color + "80");
        g.save();
        g.rotate(pad.gain === 1 ? Math.PI / 4 : pad.angle - (vertical ? Math.PI / 2 : 0));
        g.fillStyle = "#101831";
        g.strokeStyle = color;
        g.lineWidth = 3;
        g.fillRect(-20, -20, 40, 40);
        g.strokeRect(-20, -20, 40, 40);
        if (pad.gain !== 1 && !done) {
          g.lineWidth = 6;
          for (const x of [-10, 2]) {
            g.beginPath();
            g.moveTo(x, -12);
            g.lineTo(x + (pad.gain > 1 ? 9 : 0), 0);
            g.lineTo(x, 12);
            g.stroke();
          }
        }
        g.restore();
        if (done || pad.gain === 1) label(0, 1, done ? "✓" : String(i + 1), color, 21);
      }),
    );
    let prev = null;
    const flying = frame !== null;
    if (!s.preview)
      for (
        let i = flying ? Math.max(0, frame - 100) : 0;
        i <=
        (flying ? frame : s.path || s.hint ? run.path.length - 1 : Math.min(175, run.path.length - 1));
        i++
      ) {
        const p = run.path[i],
          [x, y] = screen(p.x, p.y);
        if (flying) {
          g.globalAlpha = 1 - (frame - i) / 101;
          circle(x, y, 7 * scale * g.globalAlpha, "#ffde76");
          g.globalAlpha = 1;
        } else if (!prev || Math.hypot(x - prev[0], y - prev[1]) >= 14 * scale) {
          circle(x, y, 2.65 * scale, "#fff7e4e0");
          prev = [x, y];
        }
      }
    l.stars.forEach((p, i) =>
      here(p, () => {
        if (flying && run.hits[i] <= frame) {
          const age = (frame - run.hits[i]) / 120;
          if (age < 1) {
            g.globalAlpha = 1 - age;
            for (let j = 0; j < 10; j++)
              circle(Math.cos(j * 3.77) * age * 64, Math.sin(j * 3.77) * age * 64, 4, "#ffeb76");
          }
          return;
        }
        g.translate(0, Math.sin(t * 2.5 + i) * 2.5);
        glow(0, 0, 39, "#ffaf28ca");
        g.shadowColor = "#ff8e00";
        g.shadowBlur = 8;
        g.drawImage(star, -22, -22, 44, 44);
      }),
    );
    charges.concat(l.fixed).forEach((p, i) =>
      here(p, () => {
        const size = Math.max(1, 16 / (24 * scale));
        g.scale(size, size);
        if (selected === i || i >= charges.length || (!s.index && !flying && !s.preview)) {
          g.setLineDash(i >= charges.length ? [3, 3] : [6, 5]);
          g.lineDashOffset = -t * 6;
          circle(0, 0, 33, selected === i ? "white" : "#dddfffbe", 2);
          g.setLineDash([]);
        }
        ball(p.q);
      }),
    );
    if (s.hint)
      l.solution.forEach((p) =>
        here(p, () => {
          g.setLineDash([4, 4]);
          circle(0, 0, 29, "#ffed74", 3);
          g.setLineDash([]);
          label(0, -43, (p.q > 0 ? "+" : "") + p.q, "#ffe770", 19);
        }),
      );
    const car = run.path[frame ?? 0];
    if (s.last && !flying) {
      for (let i = 0; i < s.last.length; i += 12)
        circle(...screen(s.last[i].x, s.last[i].y), 2 * scale, "#ff9269aa");
      here(s.last.at(-1), () => label(0, 0, "×", "#ff7458", 31));
    }
    racer(car, flying, t);
    if (flying && frame === run.path.length - 1 && run.status !== "goal")
      here(car, () => {
        for (let j = 0; j < 20; j++) {
          const a = (j * tau) / 20,
            d = 30 + 13 * Math.sin(22 * t + j * 5);
          circle(d * Math.cos(a), d * Math.sin(a), 2 + (j % 3), j % 2 ? "#ff6948" : "#ffda41");
        }
      });
    if (flying || s.arrows) {
      const { ex, ey } = Physics.field(car.x, car.y, charges.concat(l.fixed));
      const fx = car.q * ex,
        fy = car.q * ey;
      // Separate nearly parallel arrows without rotating either vector.
      const aligned = car.vx * fx + car.vy * fy > 0.97 * Math.hypot(fx, fy) * Math.hypot(car.vx, car.vy);
      const side = car.vx * fy - car.vy * fx >= 0 ? 1 : -1;
      direction(car, car.vx, car.vy, "v", "#ffde50", -side, aligned);
      direction(car, fx, fy, "F", "#63ffbd", side, aligned);
    }
    if (!flying && (s.path || s.hint) && run.status !== "goal") {
      here(run.path.at(-1), () => label(0, 0, "×", "#ffb3ba", 25));
    }
  }
  return {
    resize,
    draw,
    world,
    screen,
    bounds,
    get scale() {
      return scale;
    },
    get vertical() {
      return vertical;
    },
  };
}

if (typeof module !== "undefined") module.exports = { fieldStyle, vectorLength };
