// Same piecewise-linear colour transfer for legend and all field textures.
export const thermal = [
  "#182f70",
  "#215bb4",
  "#148fc6",
  "#20beb8",
  "#8bda91",
  "#f6df60",
  "#ff8a34",
  "#cf2724",
];
export const errors = ["#f3f2fa", "#c6c4ea", "#9b87ce", "#8249a6", "#49166f"];
function colorMap(colors: string[]) {
  const rgb = colors.map((s) =>
    s
      .slice(1)
      .match(/../g)!
      .map((h) => parseInt(h, 16)),
  );
  return Array.from({ length: 1025 }, (_, j) => {
    const u = (j * (rgb.length - 1)) / 1024,
      k = Math.min(rgb.length - 2, Math.floor(u));
    return rgb[k].map((v, i) => v + (rgb[k + 1][i] - v) * (u - k));
  });
}
const palettes = [colorMap(thermal), colorMap(errors)];
export function texture(
  values: Float64Array,
  max: number,
  err = false,
  lines = true,
) {
  const c = document.createElement("canvas"),
    g = c.getContext("2d")!,
    size = 600;
  c.width = c.height = size;
  const img = g.createImageData(size, size),
    lut = palettes[+err];
  for (let y = 0; y < size; y++) {
    let v = 40 - (y + 0.5) / 15,
      j = Math.floor(v),
      fy = v - j;
    for (let x = 0; x < size; x++) {
      let u = (x + 0.5) / 15,
        i = Math.floor(u),
        p = j * 41 + i,
        fx = u - i;
      let z =
        ((1 - fx) * values[p] + fx * values[p + 1]) * (1 - fy) +
        ((1 - fx) * values[p + 41] + fx * values[p + 42]) * fy;
      let col = lut[Math.max(0, Math.min(1024, Math.round((1024 * z) / max)))],
        k = 4 * (size * y + x);
      img.data[k] = col[0];
      img.data[k + 1] = col[1];
      img.data[k + 2] = col[2];
      img.data[k + 3] = 255;
    }
  }
  g.putImageData(img, 0, 0);
  if (lines && !err) {
    g.strokeStyle = "rgba(255,255,255,.47)";
    g.lineWidth = 0.95;
    g.beginPath();
    for (let y = 0; y < 40; y++)
      for (let x = 0; x < 40; x++) {
        const i = y * 41 + x,
          a = [values[i], values[i + 1], values[i + 42], values[i + 41]],
          xs = [0, 1, 1, 0],
          ys = [0, 0, 1, 1];
        for (let l = max / 14; l < max; l += max / 14) {
          let n = 0;
          for (let k = 0; k < 4; k++) {
            let j = (k + 1) % 4;
            if (a[k] < l === a[j] < l) continue;
            let f = (l - a[k]) / (a[j] - a[k]);
            g[n++ % 2 ? "lineTo" : "moveTo"](
              15 * (x + xs[k] + f * (xs[j] - xs[k])),
              15 * (40 - y - ys[k] - f * (ys[j] - ys[k])),
            );
          }
        }
      }
    g.stroke();
  }
  return c;
}
