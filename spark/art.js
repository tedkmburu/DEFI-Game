const Art = (() => {
  function star() {
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 19;
    const ctx = canvas.getContext("2d");
    function rect(x, y, w, h, c) {
      ctx.fillStyle = c;
      ctx.fillRect(x, y, w, h);
    }
    const rows = [0, 0, 1, 1, 2, 2, 8, 8, 7, 6, 5, 5, 5, 5, 6, 6, 6];
    for (let y = 0; y < 17; y++) {
      const d = rows[y];
      for (let x = -d; x <= d; x++) {
        if (y >= 13 && Math.abs(x) < (y - 12) * 1.5 - 1) continue;
        rect(
          9 + x,
          1 + y,
          1,
          1,
          Math.abs(x) == d || y == 16 ? "#ff9a0d" : y >= 11 ? "#ffb300" : "#ffe43e",
        );
      }
    }
    rect(3, 7, 5, 1, "#fff9bf");
    rect(8, 4, 2, 3, "#fffbd9");
    rect(9, 2, 1, 3, "#fffbd9");
    rect(5, 8, 2, 2, "#fffddd");
    return canvas;
  }
  return { star };
})();
