function setupLessons(start) {
  const $ = (id) => document.getElementById(id);
  const lessons = [
    [
      "Aim",
      "Take the bend",
      "Guide the car across the checkered line. Keep its center on the road and reach for the three stars.",
      "Drag the blue charge toward the middle star. White dots predict the start. Orange dots mark your last miss.",
    ],
    [
      "Place",
      "Build your field",
      "Double-tap or double-click open space for a neutral charge. Drag to move it. Tap it to set its strength or delete it.",
      "Place up to six charges. A dashed ring marks a fixed source.",
    ],
    [
      "Try",
      "Find the right pull",
      "Like signs repel. Opposites attract. Slide the charge until the red car can reach all three stars.",
      "",
    ],
    [
      "Field",
      "Read the arrows",
      "Cyan arrows show the electric field. Bigger, brighter arrows mean a stronger field. The blue car accelerates against them.",
      "Voltage runs from red (+) to blue (−). The field points toward lower potential.",
    ],
    [
      "Race",
      "Flip the force",
      "Gold v shows velocity. Green F shows force. Tap Flip while racing to reverse the force without reversing velocity.",
      "Pink gates flip the car automatically. Purple portals move the car and preserve its velocity.",
    ],
    [
      "Pads",
      "String the pads together",
      "Pass each pad in order. Green chevrons boost your speed. Amber bars slow you down.",
      "Hit the center of every cyan diamond. Slower cars turn more sharply under the same sideways force.",
    ],
    [
      "Score",
      "Chase a record",
      "Earn 1,000 points plus 250 per star. Get all three for ×1.50, skip Full path and the guide for ×1.30, and win first try for ×1.25.",
      "Finish quickly with fewer charges. Reset keeps time and attempts. Retry starts fresh.",
    ],
    [
      "Keys",
      "Keyboard controls",
      "0, P or N adds a neutral, positive or negative charge. C cycles charges. Move with arrows, hold Shift for fine steps.",
      "+ / − adjusts strength. Delete removes, Escape deselects. Space races or stops, F flips, R resets.",
    ],
  ];
  const canvas = document.createElement("canvas"),
    renderer = Renderer(canvas);
  let step = 0;
  function paint() {
    const index = step === 5 ? 45 : step === 4 ? 11 : step === 1 ? 5 : 0;
    const level = courses[index],
      q = Number($("tryCharge").value);
    const charges =
      step === 0 ? level.initial : step === 2 ? [{ ...level.solution[0], q }] : level.solution;
    const run = Physics.simulate(level, charges);
    renderer.resize(index, charges, { width: 1000, height: 510 });
    renderer.draw(
      {
        level,
        index,
        charges,
        run,
        selected: step === 1 ? 0 : -1,
        lines: step === 1,
        arrows: step === 3,
        voltage: step === 3,
        path: step !== 0,
        frame: step === 4 ? Math.floor(run.path.length * 0.38) : null,
      },
      0,
    );
    $("demo").src = canvas.toDataURL();
    if (step !== 2) return;
    $("chargeValue").textContent = q > 0 ? "+" + q : q;
    $("observation").textContent =
      run.status === "goal"
        ? "Three stars! The pull matches the bend."
        : q === 0
          ? "Zero means no pull. Try a negative value."
          : q > 0
            ? "Both are positive. They repel."
            : "Try " + (q === -5 ? "a weaker" : "a stronger") + " negative charge.";
  }
  function show(i) {
    step = i;
    const [label, title, body, note] = lessons[i];
    $("stepNumber").textContent = String(i + 1).padStart(2, "0") + " / 08 · " + label.toUpperCase();
    $("topic").textContent = title;
    $("instructions").textContent = body;
    $("demo").alt = title + " on the practice track";
    $("observation").textContent = note;
    $("exercise").hidden = i !== 2;
    $("lastPage").disabled = i === 0;
    $("nextPage").textContent = i === lessons.length - 1 ? "Start racing" : "Next ›";
    [...$("chapters").children].forEach((button, j) => button.setAttribute("aria-pressed", j === i));
    paint();
  }
  lessons.forEach(([label], i) => {
    const button = document.createElement("button");
    button.textContent = label;
    button.onclick = () => show(i);
    $("chapters").append(button);
  });
  $("tryCharge").oninput = paint;
  $("nextPage").onclick = () => (step === lessons.length - 1 ? start(0) : show(step + 1));
  $("lastPage").onclick = () => show(step - 1);
  return () => {
    $("tryCharge").value = 0;
    show(0);
  };
}
