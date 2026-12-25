(() => {
  const inspect = new URLSearchParams(location.search).get("inspect");
  document.addEventListener("contextmenu", (e) => e.preventDefault());
  document.documentElement.style.setProperty("--star", "url(" + Art.star().toDataURL() + ")");
  const $ = (id) => document.getElementById(id);
  const board = $("board"),
    view = Renderer(board);
  const dialog = $("title").closest("dialog");
  const icons = {
    cup: "M6 3h12v5a6 6 0 0 1-12 0z M6 5H2v2q0 5 6 5 M18 5h4v2q0 5-6 5 M12 14v6 M7 21h10",
    grid: "M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z",
    sound: "M3 9v6h4l5 4V5L7 9H3 M16 8q4 4 0 8 M19 5q7 7 0 14",
    quiet: "M3 9v6h4l5 4V5L7 9H3 M16 9l6 6 M22 9l-6 6",
    help: "M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0 M9 9a3 3 0 1 1 5 2.25Q12 12 12 14 M12 17h.01",
    left: "M15 6l-6 6 6 6",
    right: "M9 6l6 6-6 6",
    close: "M6 6l12 12M18 6L6 18",
    home: "M3 10L12 3L21 10V21H15V14H9V21H3Z",
    lines: "M2 7Q12 0 22 7M2 12H22M2 17Q12 24 22 17",
    arrows: "M3 7H18M14 3L18 7L14 11M6 17H21M17 13L21 17L17 21",
    bolt: "M14 2L4 14H11L10 22L20 10H13Z",
    path: "M3 19H3.1M5 14H5.1M8 10H8.1M12 7H12.1M16 5H21V10M21 5L16 10",
    reset: "M4 10a8.5 8.5 0 1 1 1 7 M4 4v6h6",

    bulb: "M9 18h6M10 21h4 M9 15C9 13 5.5 12 5.5 8.5a6.5 6.5 0 1 1 13 0C18.5 12 15 13 15 15",
    trash: "M3 6h18 M6 6l1 15h10l1-15 M9 6V3h6v3 M10 10v7 M14 10v7",
    play: "M6 4L20 12 6 20Z",
    stop: "M5 5h14v14H5z",
  };
  function icon(button, key) {
    button.querySelector("svg")?.remove();
    button.insertAdjacentHTML(
      "afterbegin",
      '<svg aria-hidden="true" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" fill="' +
        (["play", "stop"].includes(key) ? "currentColor" : "none") +
        '"><path d="' +
        icons[key] +
        '"/></svg>',
    );
    button.title = button.getAttribute("aria-label") || button.textContent;
  }
  document.querySelectorAll("[data-icon]").forEach((b) => icon(b, b.dataset.icon));
  const clone = (list) => list.map((p) => ({ ...p }));
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  let frozen = false;
  let audio,
    drag,
    lastTime,
    elapsed,
    scores = [],
    records = [],
    attempts = 0,
    seconds = 0,
    usedPath = false,
    clockRunning = false,
    muted = false;
  const s = {
    index: 0,
    lines: true,
    arrows: false,
    voltage: false,
    path: false,
    switches: [],
    frame: null,
    selected: -1,

    hint: false,
  };
  const idle = () => s.frame === null;
  const say = (text) => ($("message").textContent = text);
  let profiles = { active: 0, players: [Players.create("Guest")], muted: false };
  if (!inspect) {
    try {
      profiles = Players.read(localStorage);
    } catch {
      $("storageNotice").textContent =
        "Could not load device scores. Changes will last this session only.";
    }
  }
  muted = profiles.muted;
  // Only the previously active driver is used. Leave inactive legacy saves intact.
  const driver = profiles.players[profiles.active];
  driver.runs ??= [];
  driver.named ??= driver.name !== "Guest";
  scores = driver.scores;
  records = driver.records;
  s.index = courses[driver.index] ? driver.index : 0;
  function save() {
    Object.assign(profiles.players[profiles.active], { index: s.index, scores, records });
    profiles.muted = muted;
    if (!inspect && !$("storageNotice").textContent) {
      try {
        localStorage.setItem(Players.key, JSON.stringify(profiles));
      } catch {
        $("storageNotice").textContent =
          "Device storage unavailable. Scores will last this session only.";
      }
    }
    $("points").textContent = records.reduce((sum, n) => sum + (n || 0), 0).toLocaleString() + " PTS";
    $("maxStars").textContent = courses.length * 3;
    $("count").textContent = scores.reduce((sum, n) => sum + (n || 0), 0);
  }
  const music = soundtrack();
  function syncMusic() {
    if (!audio || document.hidden || muted || ["race", "finish"].includes(document.body.dataset.page)) {
      music.stop();
      return;
    }
    music.menu(audio);
  }
  function unlock() {
    if (!window.AudioContext || muted) return;
    audio ??= new AudioContext();
    if (audio.state === "suspended") audio.resume();
    if (document.body.dataset.page !== "race") syncMusic();
  }
  document.addEventListener("pointerdown", unlock, { capture: true });
  document.addEventListener("keydown", unlock, { capture: true });
  document.addEventListener("visibilitychange", syncMusic);
  function tone(hz, duration = 0.14, delay = 0) {
    if (muted || !window.AudioContext) return;
    audio ??= new AudioContext();
    const o = audio.createOscillator(),
      volume = audio.createGain(),
      t = audio.currentTime + delay;
    o.frequency.value = hz;
    o.type = "triangle";
    volume.gain.setValueAtTime(0.13, t);
    volume.gain.exponentialRampToValueAtTime(0.001, t + duration);
    o.connect(volume).connect(audio.destination);
    o.start(t);
    o.stop(t + duration);
  }
  let engine;
  function motor(speed) {
    if (!speed || muted || !audio) {
      if (engine) {
        engine.stop();
        engine = null;
      }
      return;
    }
    if (!engine) {
      engine = audio.createOscillator();
      const gain = audio.createGain();
      gain.gain.value = 0.044;
      engine.type = "triangle";
      engine.connect(gain).connect(audio.destination);
      engine.start();
    }
    engine.frequency.setTargetAtTime(50 + speed * 0.34, audio.currentTime, 0.045);
  }
  function sound() {
    $("sound").setAttribute("aria-label", muted ? "Enable sound" : "Mute sound");
    icon($("sound"), muted ? "quiet" : "sound");
  }
  $("sound").onclick = () => {
    muted = !muted;
    sound();
    save();
    if (!muted) unlock();
    else {
      motor(0);
      music.stop();
    }
  };
  const strength = $("strength");
  let lastTap;
  function tip() {
    const text = s.level.tip;
    if (!view.vertical) return text;
    return text
      .replace("below the road", "right of the road")
      .replace("down harder", "right harder")
      .replace("back up", "back left")
      .replace("Bend down", "Bend right")
      .replace("car upward", "car left")
      .replace("lower ring", "right ring");
  }
  function positionEditor() {
    const p = s.charges[s.selected];
    $("editor").hidden = !p || !!drag;
    if (!p) return;
    const [x, y] = view.screen(p.x, p.y);
    const half = $("editor").offsetWidth / 2 + 3;
    $("editor").style.left = clamp(x, half, board.clientWidth - half) + "px";
    const top = y + Math.max(22, 32 * view.scale);
    $("editor").style.top =
      (top + 54 > window.innerHeight - board.getBoundingClientRect().top ? y - 86 : top) + "px";
    strength.value = p.q;
    strength.setAttribute("aria-valuetext", p.q === 0 ? "Neutral" : String(p.q));
  }
  function update() {
    s.run = Physics.simulate(s.level, s.charges, s.switches);
    positionEditor();
    $("place").hidden = !idle();
    $("place").textContent =
      s.charges.length === 6
        ? "Six charges placed"
        : matchMedia("(pointer: fine)").matches
          ? "Double-click to add a charge"
          : "Double-tap to add a charge";
    $("launch").querySelector("span").textContent = idle() ? "Race" : "Stop";
    icon($("launch"), idle() ? "play" : "stop");
    $("tip").disabled = !idle();
    $("flip").hidden = idle();
    $("path").disabled = !idle();
    $("usage").textContent = s.charges.length + " / 6 charges";
    $("best").textContent = "Best " + (records[s.index] || 0);
    for (const id of ["lines", "arrows", "voltage", "path"]) {
      $(id).classList.toggle("active", s[id]);
      $(id).setAttribute("aria-pressed", s[id]);
    }
  }
  function page(name) {
    motor(0);
    document.body.dataset.page = name;
    syncMusic();
    $("leaderboard").hidden = name !== "leaderboard";
    $("guidebook").hidden = name !== "guidebook";
    $("home").hidden = name !== "home";
    $("circuits").hidden = name !== "circuits";
    $("finish").hidden = name !== "finish";
    document.querySelector("header").hidden = !["home", "circuits"].includes(name);
    if (name === "finish") circuitArt($("finishArt"), s.index);
    document.querySelector("main").hidden = name !== "race";
    if (name === "home") circuitArt($("homeArt"), 0, true);
  }
  $("raceHome").onclick = document.querySelector(".logo").onclick = () => page("home");
  let lastHits = -1;
  function stats() {
    $("timer").textContent =
      Math.floor(seconds / 60) + ":" + String(Math.floor(seconds % 60)).padStart(2, "0");
    const hits = s.run.hits.filter((n) => n <= s.frame && s.frame !== null).length;
    if (hits !== lastHits) {
      lastHits = hits;
      $("collected").innerHTML = rating(hits);
    }
  }
  function cancel() {
    frozen = false;
    motor(0);
    lastTap = null;
    drag = null;
    s.switches = [];
    s.frame = null;
    s.selected = -1;

    say(tip());
    update();
  }
  function load(index, reset = false) {
    page("race");
    s.last = null;
    if (!reset) {
      attempts = 0;
      seconds = 0;
      usedPath = false;
      s.path = false;
    }
    clockRunning = true;
    lastTime = performance.now();
    dialog.close();
    s.index = index;
    s.level = courses[index];
    s.hint = false;
    s.charges = clone(s.level.initial);
    $("number").textContent = "TRACK " + String(index + 1).padStart(2, "0");
    $("name").textContent = s.level.name;
    view.resize(index);
    cancel();
    stats();
    save();
  }
  function move(p, x, y) {
    const b = view.bounds(),
      r = Math.max(26, 17 / view.scale);
    p.x = Math.round(clamp(x, b.left + r, b.right - r));
    p.y = Math.round(clamp(y, b.top + r, b.bottom - r));
    if (s.hint) {
      const match = s.level.solution.find((c) => Math.hypot(c.x - p.x, c.y - p.y) * view.scale < 13);
      if (match) {
        p.x = match.x;
        p.y = match.y;
      }
    }
    s.run = Physics.simulate(s.level, s.charges, s.switches);
  }
  function add(x, y, q = 0) {
    if (s.charges.length >= 6) {
      say("Six charges placed. Remove one before adding another.");
      return;
    }
    const p = { q };
    s.selected = s.charges.push(p) - 1;
    move(p, x, y);
    update();
    tone(440);
    say("Slide left for negative or right for positive. Zero is neutral.");
  }
  function setCharge(value) {
    const p = s.charges[s.selected];
    if (!p || p.q === value) return;
    p.q = value;
    update();
    tone(420 + value * 36, 0.08);
  }
  strength.oninput = () => setCharge(+strength.value);
  function adjust(d) {
    const p = s.charges[s.selected];
    if (p) setCharge(clamp(p.q + d, -5, 5));
  }
  function remove() {
    if (s.selected < 0) return;
    s.charges.splice(s.selected, 1);
    cancel();
  }
  function pointer(e) {
    const box = board.getBoundingClientRect();
    return view.world(e.clientX - box.left, e.clientY - box.top);
  }
  function nearest(x, y) {
    let best = Math.max(33, 23 / view.scale),
      index = -1;
    s.charges.forEach((p, i) => {
      const d = Math.hypot(x - p.x, y - p.y);
      if (d <= best) {
        index = i;
        best = d;
      }
    });
    return index;
  }
  board.onpointerdown = (e) => {
    if (!idle() || drag || e.button !== 0 || e.ctrlKey) return;
    const [x, y] = pointer(e);
    if (e.isPrimary === false) return;
    s.selected = nearest(x, y);
    board.setPointerCapture(e.pointerId);
    if (s.selected < 0) {
      drag = { id: e.pointerId, x, y, empty: true, moved: false };
    } else {
      lastTap = null;
      drag = { id: e.pointerId, x, y, p: { ...s.charges[s.selected] }, moved: false };
    }
    update();
  };
  board.onpointermove = (e) => {
    const [x, y] = pointer(e);
    board.style.cursor = drag && !drag.empty ? "grabbing" : nearest(x, y) >= 0 ? "grab" : "crosshair";
    if (!drag || drag.id !== e.pointerId) return;
    const dx = x - drag.x,
      dy = y - drag.y;
    if (drag.empty) {
      drag.moved ||= Math.hypot(dx, dy) * view.scale > 10;
      return;
    }
    if (!drag.moved) {
      if (Math.hypot(dx, dy) * view.scale < 3) return;
      drag.moved = true;
    }
    move(s.charges[s.selected], drag.p.x + dx, drag.p.y + dy);
  };
  board.onpointerup = board.onpointercancel = (e) => {
    if (drag?.id !== e.pointerId) return;
    const tap = drag;
    drag = null;
    if (tap.empty && !tap.moved && e.type !== "pointercancel") {
      const time = performance.now();
      if (
        lastTap &&
        time - lastTap.time < 380 &&
        Math.hypot(tap.x - lastTap.x, tap.y - lastTap.y) * view.scale < 24
      ) {
        lastTap = null;
        add(tap.x, tap.y);
        return;
      }
      lastTap = { ...tap, time };
    } else lastTap = null;
    update();
    say(tip());
  };
  $("remove").onclick = remove;
  $("close").onclick = cancel;
  $("reset").onclick = () => load(s.index, true);
  const descriptions = {
    lines: "Field lines point away from + and toward −. They show force direction for a positive car.",
    arrows:
      "Thicker, brighter cyan arrows mean a stronger field. Green F shows force and gold v shows velocity.",
    voltage: "Red shows positive potential, blue negative. Stronger color means greater magnitude.",
    path: "Full path shows the predicted run. The no-preview bonus is off for this attempt.",
  };
  for (const id in descriptions)
    $(id).onclick = () => {
      s[id] = !s[id];
      if (id === "path" && s.path && idle()) usedPath = true;
      update();
      say(
        id !== "path" && !s.charges.some((c) => c.q) && !s.level.fixed.length
          ? "Place a point charge to see its electric field."
          : s[id]
            ? descriptions[id]
            : tip(),
      );
    };
  function modal(title, body, actions = []) {
    $("title").textContent = title;
    $("content").innerHTML = body;
    const row = document.createElement("div");
    row.className = "options";
    for (const [name, fn, primary] of actions) {
      const b = document.createElement("button");
      b.textContent = name;
      b.onclick = () => {
        dialog.close();
        fn();
      };
      if (primary) b.className = "primary";
      row.append(b);
    }
    $("content").append(row);
    if (!dialog.open) dialog.showModal();
  }
  $("dismiss").onclick = () => dialog.close();
  const rating = (n) =>
    '<span class="rating" role="img" aria-label="' +
    n +
    ' of 3 stars">' +
    [0, 1, 2].map((i) => '<i class="star' + (i < n ? "" : " empty") + '"></i>').join("") +
    "</span>";
  const championships = [
    ["Charge basics", "Learn attraction and repulsion", "#57e4db"],
    ["Bends & jumps", "Control curves and wormholes", "#52caff"],
    ["Polarity gates", "Switch signs at speed", "#aa9aff"],
    ["Curve school", "Connect gentle bends", "#f3ab60"],
    ["Road to the S", "Master both apexes", "#ff707f"],
    ["Serpent series", "Balance uneven turns", "#f886df"],
    ["Grand finals", "Take on the narrowest lines", "#ffda53"],
    ["Velocity lab", "Boost on green, brake on amber", "#59ffa0"],
    ["Precision series", "Pass the cyan diamonds in order", "#59efff"],
    ["Overload", "Chain pads through the final bends", "#ffab46"],
  ];
  const tracks = $("tracks");
  let centered = -1;
  function indicate(index) {
    if (centered === index) return;
    tracks.children[centered]?.classList.remove("current");
    centered = index;
    const group = Math.floor(index / 5);
    const [name, info, color] = championships[group];
    tracks.children[index]?.classList.add("current");
    $("circuits").style.setProperty("--accent", color);
    $("seriesName").textContent = name;
    $("seriesInfo").textContent = info;
    for (const [j, b] of Array.from($("series").children).entries())
      b.setAttribute("aria-pressed", group === j);
    $("backTrack").disabled = index === 0;
    $("forwardTrack").disabled = index === courses.length - 1;
  }
  function focusTrack(index, instant = false) {
    index = clamp(index, 0, courses.length - 1);
    const card = tracks.children[index];
    if (!card) return;
    const left = card.offsetLeft - (tracks.clientWidth - card.offsetWidth) / 2;
    tracks.scrollTo({ left, behavior: instant || still ? "instant" : "smooth" });
    indicate(index);
  }
  tracks.onscroll = () => {
    const first = tracks.children[0],
      second = tracks.children[1];
    if (!second || second.offsetLeft === first.offsetLeft) return;
    const center = tracks.scrollLeft + tracks.clientWidth / 2;
    indicate(
      clamp(
        Math.round(
          (center - first.offsetLeft - first.offsetWidth / 2) / (second.offsetLeft - first.offsetLeft),
        ),
        0,
        courses.length - 1,
      ),
    );
  };
  let wheelDelta = 0,
    lastScroll = -Infinity;
  tracks.addEventListener(
    "wheel",
    (e) => {
      if (e.ctrlKey || !e.deltaY || Math.abs(e.deltaX) >= Math.abs(e.deltaY)) return;
      e.preventDefault();
      if (e.timeStamp - lastScroll < 230) return;
      wheelDelta += e.deltaY * (e.deltaMode === 1 ? 18 : 1);
      if (Math.abs(wheelDelta) >= 30) {
        focusTrack(centered + Math.sign(wheelDelta));
        lastScroll = e.timeStamp;
        wheelDelta = 0;
      }
    },
    { passive: false },
  );
  $("backTrack").onclick = () => focusTrack(centered - 1);
  $("forwardTrack").onclick = () => focusTrack(centered + 1);
  window.addEventListener("resize", () => {
    if (!$("circuits").hidden) focusTrack(centered, true);
  });
  document.addEventListener("keydown", (event) => {
    if (dialog.open || $("circuits").hidden || !["ArrowRight", "ArrowLeft"].includes(event.key)) return;
    event.preventDefault();
    focusTrack(centered + (event.key === "ArrowLeft" ? -1 : 1));
    tracks.children[centered].focus({ preventScroll: true });
  });
  // Reuse the real renderer at a fixed resolution so previews have identical
  // geometry across screen sizes. Only render cards as they approach view.
  const snapshots = new Map();
  function paintPreview(img) {
    const index = Number(img.dataset.preview);
    if (!snapshots.has(index)) {
      const level = courses[index],
        charges = level.initial;
      const canvas = document.createElement("canvas");
      const renderer = Renderer(canvas);
      renderer.resize(index, charges, { width: 900, height: 440 });
      renderer.draw(
        {
          index,
          level,
          charges,
          run: Physics.simulate(level, charges),
          frame: null,
          selected: -1,
          preview: true,
        },
        0,
      );
      snapshots.set(index, canvas.toDataURL());
    }
    img.src = snapshots.get(index);
  }
  const observer =
    typeof IntersectionObserver === "undefined"
      ? null
      : new IntersectionObserver(
          (entries) => {
            for (const entry of entries)
              if (entry.isIntersecting) {
                paintPreview(entry.target);
                observer.unobserve(entry.target);
              }
          },
          { root: tracks, rootMargin: "0px 40%" },
        );
  $("series").innerHTML = championships
    .map(
      ([name], j) =>
        '<button aria-label="' +
        name +
        '" title="' +
        name +
        '">' +
        String(j + 1).padStart(2, "0") +
        "</button>",
    )
    .join("");
  $("series")
    .querySelectorAll("button")
    .forEach((button, j) => (button.onclick = () => focusTrack(j * 5)));
  function levels() {
    page("circuits");
    $("progress").textContent = records.filter(Boolean).length + " / " + courses.length + " finished";
    observer?.disconnect();
    tracks.innerHTML = courses
      .map(
        (l, i) =>
          '<button data-level="' +
          i +
          '"><div class="cardTitle"><small>TRACK ' +
          String(i + 1).padStart(2, "0") +
          "</small><strong>" +
          l.name +
          "</strong></div>" +
          '<img data-preview="' +
          i +
          '" alt=""><div class="cardFoot">' +
          rating(scores[i] || 0) +
          "<span>" +
          (records[i] ? records[i].toLocaleString() + " pts" : "Unplayed") +
          "</span></div></button>",
      )
      .join("");
    centered = -1;
    focusTrack(s.index, true);
    tracks.querySelectorAll("button").forEach((b, i) => {
      b.onclick = () => load(i);
      const img = b.querySelector("img");
      if (observer) observer.observe(img);
      else paintPreview(img);
    });
  }
  $("resultsTracks").onclick = $("select").onclick = levels;
  $("retry").onclick = () => load(s.index);
  $("advance").onclick = () => (s.index === courses.length - 1 ? page("home") : load(s.index + 1));
  $("start").onclick = () => load(s.index);
  $("tip").title = "Get a hint";
  $("tip").onclick = () =>
    modal(
      "Need a hint?",
      "<p>" +
        tip() +
        "</p><p>Watch the dotted path as you move a charge. A closer charge has a stronger effect.</p>",
      [
        [
          s.hint ? "Hide guide" : "Show guide (uses Full path)",
          () => {
            s.hint = !s.hint;
            usedPath ||= s.hint;
            s.selected = -1;
            update();
            say(
              s.hint
                ? "Match the gold outlines and signed strengths. Tap here to hide the guide."
                : tip(),
            );
          },
          true,
        ],
      ],
    );
  const beginLessons = setupLessons(load);
  $("help").onclick = () => {
    page("guidebook");
    beginLessons();
  };
  document.querySelectorAll(".exit").forEach((b) => (b.onclick = () => page("home")));
  const ranking = setupRankings(driver, page, save, load);
  $("resultRank").onclick = $("ranks").onclick = () => ranking.open(s.index);
  function finish() {
    const { status, hits } = s.run;
    const stars = hits.filter(Number.isFinite).length;
    const flight = s.run.path;
    const switches = s.switches;
    const missedPad = s.level.pads?.[flight.filter((p) => p.pad).length];
    const needPortal = s.level.portal && !flight.some((p) => p.warp);
    const needFlip = s.level.flip && !flight.some((p) => p.flip);
    cancel();
    if (status !== "goal") s.last = flight;
    if (status !== "goal") {
      tone(140, 0.35);
      if (missedPad)
        say(
          "Aim through the " +
            (missedPad.gain === 1
              ? "cyan diamond"
              : missedPad.gain > 1
                ? "green boost"
                : "amber brake") +
            " before finishing.",
        );
      else if (needPortal) say("Missed the wormhole. Aim at the purple IN ring first.");
      else if (needFlip) say("Missed the switch. Cross the pink ± gate before finishing.");
      else
        say(
          { edge: "Out of bounds.", rock: "Barrier hit!", rail: "Off track!", timeout: "Time ran out." }[
            status
          ] + " Adjust your charges or tap here for a hint.",
        );
      return;
    }
    clockRunning = false;
    const result = Physics.score({ seconds, stars, attempts, charges: s.charges.length, usedPath });
    const best = Players.record(driver, s.index, result.total, seconds, stars, s.charges, switches);
    update();
    scores[s.index] = Math.max(scores[s.index] || 0, stars);
    save();
    showResults(result, stars, best);
    if (audio && !muted) music.victory(audio, stars);
  }
  function showResults(result, stars, best) {
    const last = s.index === courses.length - 1;
    const lesson =
      [
        "Opposite signs attract. Moving the negative charge closer bends the positive car’s path more.",
        "A positive source pushes a positive car away. The car keeps moving forward even as it turns.",
        "Doubling the source charge doubles the electric field at any given point.",
        "An inward electric force can turn the car through a hairpin without changing its speed.",
        "The net electric field is the vector sum of all the individual fields.",
        "A fixed source contributes to the field just like a movable one.",
        "Negative cars accelerate opposite to the electric field arrows.",
        "Force changes the direction of motion over time. The velocity need not point along the force.",
        "The wormhole preserves velocity. The electric field at the exit sets the new acceleration.",
        "Changing your approach angle also changes your direction at the exit.",
        "A wormhole preserves charge. A negative car accelerates against the electric field.",
        "Switching the sign reverses the electric force without reversing the velocity.",
        "When the car changes sign, attraction and repulsion trade places.",
        "The same electric field produces opposite accelerations on opposite charges of equal mass and magnitude.",
        "The wormhole changes position. The switch changes charge. Neither changes velocity instantly.",
      ][s.index] ?? s.level.lesson;
    page("finish");
    $("finishTrack").textContent =
      "Track " + String(s.index + 1).padStart(2, "0") + " · " + s.level.name;
    $("record").textContent = best
      ? "New personal best!"
      : "Best · " + records[s.index].toLocaleString() + " pts";
    $("award").innerHTML = rating(stars);
    $("earned").textContent = result.total.toLocaleString();
    $("base").textContent =
      "1,000 + " + stars + " × 250 = " + result.base.toLocaleString() + " base pts";
    const meta = {
      "All stars": stars + " / 3",
      "No full path": usedPath ? "Previewed" : "Earned",
      "First try": attempts + (attempts === 1 ? " launch" : " launches"),
      Time: seconds.toFixed(1) + " s",
      Efficiency: s.charges.length + (s.charges.length === 1 ? " charge" : " charges"),
    };
    $("breakdown").innerHTML = Object.entries(result.parts)
      .map(
        ([key, n]) =>
          "<div><span>" +
          key +
          "</span><span>" +
          meta[key] +
          '</span><b class="' +
          (n === 1 ? "inactive" : "") +
          '">×' +
          n.toFixed(2) +
          "</b></div>",
      )
      .join("");
    $("lesson").textContent = lesson;
    $("advance").querySelector("span").textContent = last ? "Home" : "Next track";
    $("advance").focus({ preventScroll: true });
  }
  function launch() {
    if (!idle()) {
      cancel();
      return;
    }
    cancel();
    s.hint = false;

    attempts++;
    s.last = null;
    s.frame = 0;
    elapsed = 0;
    lastTime = performance.now();
    tone(320, 0.25);
    say("Gold v is velocity. Green F is force. Flip to reverse the force.");
    update();
  }
  $("launch").onclick = launch;
  $("flip").onclick = () => {
    if (idle() || s.frame >= s.run.path.length - 1) return;
    if (s.switches.at(-1) === s.frame) s.switches.pop();
    else s.switches.push(s.frame);
    update();
    tone(820);
    say(
      s.run.path[s.frame].q > 0
        ? "Positive car · force follows the field."
        : "Negative car · force opposes the field.",
    );
  };
  document.addEventListener("keydown", (e) => {
    if (
      document.body.dataset.page !== "race" ||
      dialog.open ||
      drag ||
      e.metaKey ||
      e.ctrlKey ||
      e.altKey
    )
      return;
    const key = e.key.toLowerCase();
    if (e.target === strength && key !== "escape") return;
    if (key === " " && e.target.tagName === "BUTTON" && e.target.matches(":focus-visible")) return;
    if (key === " ") {
      e.preventDefault();
      if (!e.repeat) launch();
      return;
    }
    if (key === "f" && !e.repeat) $("flip").click();
    if (key === "escape") {
      cancel();
      return;
    }
    if (key === "r") {
      load(s.index, true);
      return;
    }
    if (!idle()) return;
    if (key === "0" || key === "p" || key === "n") {
      if (s.charges.length < 6) {
        add(500, 220, key === "0" ? 0 : key === "p" ? 1 : -1);
      }
    } else if (key === "c" && s.charges.length) {
      s.selected = (s.selected + 1) % s.charges.length;

      update();
    } else if (key === "delete" || key === "backspace") remove();
    else if (key === "+" || key === "=") adjust(1);
    else if (key === "-") adjust(-1);
    else if (key.startsWith("arrow") && s.selected >= 0) {
      e.preventDefault();
      const step = e.shiftKey ? 1 : 10,
        p = s.charges[s.selected];
      const dx = step * ((key === "arrowright") - (key === "arrowleft"));
      const dy = step * ((key === "arrowdown") - (key === "arrowup"));
      move(p, p.x + (view.vertical ? -dy : dx), p.y + (view.vertical ? dx : dy));
      update();
    }
  });
  document.addEventListener("visibilitychange", () => {
    motor(0);
    lastTime = performance.now();
  });
  const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
  function tick(now) {
    if (document.body.dataset.page === "leaderboard" && !document.hidden) ranking.tick(now);
    if (document.body.dataset.page !== "race" || dialog.open || document.hidden) {
      motor(0);
      lastTime = now;
      requestAnimationFrame(tick);
      return;
    }
    if (clockRunning && (idle() || s.frame < s.run.path.length - 1))
      seconds += Math.max(0, now - lastTime) / 1000;
    if (!idle() && !frozen) {
      elapsed += Math.max(0, Math.min(0.07, (now - lastTime) / 1000));
      const next = Math.min(s.run.path.length - 1, Math.floor(elapsed / Physics.dt));
      s.run.hits.forEach((hit) => {
        if (hit > s.frame && hit <= next) tone(660 + hit * 0.55, 0.24);
      });
      for (let i = s.frame + 1; i <= next; i++)
        if (s.run.path[i].warp || s.run.path[i].flip || s.run.path[i].pad) tone(1046, 0.24);
      s.frame = next;
      const car = s.run.path[next];
      motor(next === s.run.path.length - 1 ? 0 : Math.hypot(car.vx, car.vy));
    }
    lastTime = now;
    stats();
    view.draw(s, still ? 0 : now / 1000);
    if (!idle() && elapsed > (s.run.path.length - 1) * Physics.dt + 0.35) finish();
    requestAnimationFrame(tick);
  }
  new ResizeObserver(() => {
    if (document.body.dataset.page !== "race") return;
    view.resize(s.index, s.charges);
    positionEditor();
  }).observe(board);
  new ResizeObserver(() => {
    if (!$("finish").hidden) circuitArt($("finishArt"), s.index);
  }).observe($("finishArt"));
  // Screen review uses the game's real states, isolated from saved progress.
  function review(state) {
    muted = true;
    sound();
    records = [3640, 2960, 3150];
    scores = [3, 1, 2];
    const requested = Number(new URLSearchParams(location.search).get("track"));
    s.index = state === "final" ? courses.length - 1 : courses[requested] ? requested : 0;
    save();
    if (state === "loading") {
      $("boot").hidden = false;
      return;
    }
    if (state === "home") return;
    if (state === "help") return $("help").click();
    if (state === "username") return ranking.edit(true);
    if (state === "leaderboard") {
      driver.name = "Spark";
      const charges = courses[s.index].solution;
      const points = Physics.score({
        seconds: 26.7,
        stars: 3,
        charges: charges.length,
        attempts: 1,
        usedPath: false,
      }).total;
      Players.record(driver, s.index, points, 26.7, 3, charges, []);
      return ranking.open(s.index);
    }
    if (state === "tracks") return levels();
    load(s.index);
    clockRunning = false;
    if (state === "solution" || state === "solve") {
      s.charges = clone(s.level.solution);
      s.path = usedPath = true;
      view.resize(s.index, s.charges);
      update();
      if (state === "solve") launch();
      return;
    }
    if (state === "build") return;
    seconds = 24.8;
    if (state === "editor") {
      if (!s.charges.length) add(500, 220);
      s.selected = 0;
    }
    if (state === "fields") {
      s.charges = [
        { x: 245, y: 310, q: -4 },
        { x: 755, y: 130, q: 4 },
      ];
      s.voltage = s.arrows = s.path = true;
    }
    if (state === "hint") $("tip").click();
    if (state === "guide") s.hint = true;
    if (state === "miss") {
      s.last = s.run.path;
      say("Off track! Adjust your charges or tap here for a hint.");
    }
    if (state === "race") {
      s.charges = clone(s.level.solution);
      update();
      s.frame = Math.floor(s.run.path.length * 0.56);
      elapsed = s.frame * Physics.dt;
      say("Gold v is velocity. Green F is force. Flip to reverse the force.");
      frozen = true;
    }
    const stars = { zero: 0, one: 1, two: 2, perfect: 3, final: 3 }[state];
    if (stars !== undefined) {
      s.charges = clone(s.level.solution);
      attempts = stars === 3 ? 1 : 2;
      usedPath = stars < 2;
      const result = Physics.score({
        seconds,
        stars,
        charges: s.charges.length,
        attempts,
        usedPath,
      });
      records[s.index] = result.total + (stars === 3 ? 0 : 250);
      return showResults(result, stars, stars === 3);
    }
    update();
    stats();
    view.draw(s, 0);
  }
  sound();
  save();
  new ResizeObserver(() => circuitArt($("homeArt"), 0, true)).observe($("homeArt"));
  page("home");
  Promise.allSettled([document.fonts?.ready, $("racer").decode?.()]).then(() => {
    $("boot").hidden = true;
    $("start").disabled = false;
    $("start").querySelector("span").textContent = records.length ? "Race again" : "Start racing";
    if (inspect) review(inspect);
    else if (!driver.named) ranking.edit(true);
  });
  requestAnimationFrame(tick);
})();
