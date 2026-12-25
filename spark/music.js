// Small original synth score. Schedule chords against the audio clock so
// painting the track selector never changes the tempo.
function soundtrack() {
  let timer, bus;
  function note(ctx, out, midi, start, length, volume, voice = "sine") {
    const osc = ctx.createOscillator(),
      gain = ctx.createGain();
    osc.type = voice;
    osc.frequency.value = 440 * 2 ** ((midi - 69) / 12);
    gain.gain.setValueAtTime(0, start);
    gain.gain.linearRampToValueAtTime(volume, start + Math.min(0.18, length * 0.1));
    gain.gain.exponentialRampToValueAtTime(0.0001, start + length);
    osc.connect(gain).connect(out);
    osc.start(start);
    osc.stop(start + length + 0.01);
  }
  function stop() {
    clearInterval(timer);
    timer = null;
    if (bus) {
      const old = bus;
      old.gain.setTargetAtTime(0, old.context.currentTime, 0.035);
      setTimeout(() => old.disconnect(), 250);
      bus = null;
    }
  }
  function menu(ctx) {
    if (timer) return;
    if (bus) stop();
    bus = ctx.createGain();
    bus.connect(ctx.destination);
    const chords = [
      [45, 52, 60, 64, 71],
      [41, 48, 57, 60, 67],
      [36, 43, 52, 59, 64],
      [43, 50, 57, 62, 67],
    ];
    let bar = 0,
      next = ctx.currentTime + 0.03;
    const beat = 60 / 82;
    function play() {
      if (next > ctx.currentTime + 0.25) return;
      next = Math.max(next, ctx.currentTime);
      const chord = chords[bar % 4];
      chord.forEach((pitch, i) => note(ctx, bus, pitch, next, beat * 4.7, i ? 0.024 : 0.046));
      [2, 4, 3, bar % 2 ? 2 : 4].forEach((i, j) =>
        note(ctx, bus, chord[i] + 12, next + (j + 0.5) * beat, 0.88, 0.013, "triangle"),
      );
      next += 4 * beat;
      bar++;
    }
    play();
    timer = setInterval(play, 120);
  }
  function victory(ctx, stars) {
    stop();
    bus = ctx.createGain();
    bus.connect(ctx.destination);
    const start = ctx.currentTime + 0.01;
    [60, 64, 67, 72, 76, 79].forEach((pitch, i) =>
      note(ctx, bus, pitch, start + i * 0.087, 0.39, 0.076, "triangle"),
    );
    [48, 60, 67, 72, 76].forEach((pitch) => note(ctx, bus, pitch, start + 0.56, 1.52, 0.054));
    for (let i = 0; i < stars; i++)
      note(ctx, bus, [84, 88, 91][i], start + 0.68 + i * 0.12, 0.68, 0.045);
    const fanfare = bus;
    setTimeout(() => {
      if (fanfare === bus) stop();
    }, 2300);
  }
  return { menu, stop, victory };
}
