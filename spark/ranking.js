// Demonstration times are fictional. Each layout must actually cross the line.
function sampleRivals(level, index, physics = Physics) {
  return ["Ion", "Volt", "Nova"].map((name, i) => {
    const seconds = [18, 44, 84][i] + ((index * 7 + i * 3) % 13) + 0.4;
    const charges = level.solution.map((p) => ({ ...p }));
    let run;
    for (const shift of [12, 6, 3, 1, 0]) {
      charges[0].x = level.solution[0].x + shift * (i - 1);
      run = physics.simulate(level, charges);
      if (run.status === "goal") break;
    }
    const stars = run.hits.filter(Number.isFinite).length;
    const points = physics.score({
      seconds,
      stars,
      charges: charges.length,
      attempts: i + 1,
      usedPath: i > 0,
    }).total;
    return { name, points, demo: true, setup: { seconds, stars, charges, switches: [] } };
  });
}
function setupRankings(driver, showPage, save, race) {
  const $ = (id) => document.getElementById(id);
  const identity = $("identity"),
    selector = $("rankTrack"),
    canvas = $("runMap");
  let index,
    preview,
    started = null,
    renderer;
  function edit(first = false) {
    $("cancelName").hidden = first;
    $("promptName").textContent = first ? "Choose a driver name" : "Edit driver name";
    $("saveName").textContent = first ? "Let’s race" : "Save";
    $("username").value = first ? "" : driver.name;
    $("nameError").textContent = "";
    identity.oncancel = (e) => {
      if (first) e.preventDefault();
    };
    identity.showModal();
    $("username").select();
  }
  $("playerForm").onsubmit = (e) => {
    e.preventDefault();
    const name = $("username").value.trim().normalize("NFKC");
    const error = Players.validate(name);
    $("nameError").textContent = error;
    if (error) return;
    driver.name = name;
    driver.named = true;
    save();
    identity.close();
    if (!$("leaderboard").hidden) open(index);
  };
  $("cancelName").onclick = () => identity.close();
  $("rename").onclick = () => edit();
  courses.forEach((level, i) =>
    selector.add(new Option(String(i + 1).padStart(2, "0") + " · " + level.name, i)),
  );
  selector.onchange = () => open(Number(selector.value));
  $("prevRank").onclick = () => open((index + courses.length - 1) % courses.length);
  $("nextRank").onclick = () => open((index + 1) % courses.length);
  $("playerRace").onclick = () => race(index);
  function draw(now) {
    if (!preview || $("leaderboard").hidden) return;
    const frame = started === null ? null : Math.floor((now - started) / 1000 / Physics.dt);
    const flying = frame !== null && frame < preview.run.path.length;
    if (!flying) started = null;
    preview.frame = flying ? frame : null;
    const action = flying ? "Stop" : "Replay";
    if ($("replay").lastChild.textContent !== action) $("replay").lastChild.textContent = action;
    renderer.draw(preview, now / 1000);
  }
  function resize() {
    if (!preview || $("leaderboard").hidden) return;
    renderer ??= Renderer(canvas);
    renderer.resize(index, preview.charges);
    draw(performance.now());
  }
  new ResizeObserver(resize).observe(canvas);
  $("showLayout").onclick = () => {
    $("layoutData").hidden = !$("layoutData").hidden;
    $("showLayout").setAttribute("aria-pressed", String(!$("layoutData").hidden));
  };
  $("replay").onclick = () => {
    $("layoutData").hidden = true;
    $("showLayout").setAttribute("aria-pressed", "false");
    started = started === null ? performance.now() : null;
    draw(performance.now());
  };
  function select(row, entry) {
    started = null;
    for (const button of $("standings").children) button.setAttribute("aria-pressed", button === row);
    const { name, points, setup } = entry;
    const level = courses[index],
      charges = setup?.charges || level.initial;
    const run = Physics.simulate(level, charges, setup?.switches);
    preview = { level, index, charges, run, frame: null, path: !!setup, lines: true, selected: -1 };
    $("driverName").textContent = name + (entry.demo ? " · Demo" : " · You");
    $("driverStars").replaceChildren();
    for (let i = 0; i < 3; i++) {
      const star = document.createElement("i");
      star.className = i < (setup?.stars || 0) ? "star" : "star empty";
      $("driverStars").append(star);
    }
    $("replay").disabled = !setup;
    $("layoutData").hidden = true;
    $("showLayout").hidden = !setup;
    $("showLayout").setAttribute("aria-pressed", "false");
    $("layoutData").replaceChildren();
    if (setup) {
      for (const [i, { x, y, q }] of charges.concat(level.fixed).entries()) {
        const line = document.createElement("span");
        line.textContent = (q > 0 ? "+" : "") + q + "  (" + x + ", " + y + ")";
        if (i >= charges.length) {
          line.className = "fixed";
          line.title = "Fixed charge";
        }
        $("layoutData").append(line);
      }
    }
    $("runInfo").textContent = setup
      ? charges.length +
        " movable · " +
        level.fixed.length +
        " fixed · " +
        setup.switches.length +
        " flips"
      : points
        ? "Older record · no saved setup"
        : "Finish this track to save your setup";
    resize();
  }
  function open(i) {
    showPage("leaderboard");
    index = i;
    selector.value = String(i);
    $("player").textContent = driver.name;
    const personal = { name: driver.name, points: driver.records[i] || 0, setup: driver.runs[i] };
    const entries = [personal, ...sampleRivals(courses[i], i)].sort(
      (a, b) => b.points - a.points || (a.setup?.seconds ?? Infinity) - (b.setup?.seconds ?? Infinity),
    );
    $("standings").replaceChildren();
    entries.forEach((entry, rank) => {
      const row = document.createElement("button");
      row.innerHTML = "<b></b><span><strong></strong><small></small></span><time></time><em></em>";
      row.firstChild.textContent = entry.points ? String(rank + 1).padStart(2, "0") : "–";
      row.querySelector("strong").textContent = entry.name;
      row.querySelector("small").textContent = entry.demo ? "DEMO" : "YOU";
      row.querySelector("time").textContent = entry.setup ? entry.setup.seconds.toFixed(1) + "s" : "—";
      row.querySelector("em").textContent = entry.points ? entry.points.toLocaleString() : "—";
      row.onclick = () => select(row, entry);
      $("standings").append(row);
    });
    select($("standings").children[entries.indexOf(personal)], personal);
  }
  return {
    open,
    edit,
    tick(now) {
      if (started !== null) draw(now);
    },
  };
}
if (typeof module !== "undefined") module.exports = sampleRivals;
