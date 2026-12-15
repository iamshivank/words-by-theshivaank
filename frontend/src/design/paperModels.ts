// Dimensions are in model space. X runs across the page, Y toward the reader, Z up.
// The view stays above the front edge, so we can paint the leaves back to front.
type Point = [number, number, number];
type Paint = string | CanvasGradient;
export type PaperModel = 'book' | 'stack' | 'plane';

export function drawPaper(
  ctx: CanvasRenderingContext2D,
  model: PaperModel,
  turn: number,
  tilt: number,
  accent: string,
) {
  const yaw = (model === 'plane' ? -0.53 : -0.32) + turn;
  const pitch = (model === 'plane' ? 0.82 : 0.57) + tilt;
  const project = ([x, y, z]: Point, angle = yaw): [number, number] => {
    const depth = x * Math.sin(angle) + y * Math.cos(angle);
    return [
      x * Math.cos(angle) - y * Math.sin(angle),
      depth * Math.sin(pitch) - z * Math.cos(pitch),
    ];
  };

  function path(points: Point[], fill: Paint | null, stroke?: string, width = 0.65, angle = yaw) {
    ctx.beginPath();
    points.forEach((p, i) => {
      const [x, y] = project(p, angle);
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    });
    if (fill) {
      ctx.closePath();
      ctx.fillStyle = fill;
      ctx.fill();
    }
    if (stroke) {
      ctx.strokeStyle = stroke;
      ctx.lineWidth = width;
      ctx.stroke();
    }
  }
  const wash = (a: Point, b: Point, ...colors: string[]) => {
    const g = ctx.createLinearGradient(...project(a), ...project(b));
    colors.forEach((color, i) => {
      g.addColorStop(i / (colors.length - 1), color);
    });
    return g;
  };
  const edge = '#51483e88';
  const cream = '#f7f1e4';
  const charcoal = '#302f2e';
  ctx.lineJoin = 'round';
  if (model === 'plane') {
    const tip: Point = [227, -49, 7];
    const fold: Point = [-124, 9, -65];
    const tail: Point = [-110, 10, 8];
    const far: Point = [-192, -131, 42];
    const near: Point = [-186, 158, 23];
    path([far, tip, tail], wash(far, tail, cream, '#ddd4c4', '#b4a997'), edge);
    path([far, [-155, -54, 21], tip], wash(far, tip, '#fffdf8', '#e8e1d2'), edge);
    path([tail, tip, fold], charcoal, edge);
    path([fold, tip, [-85, 42, 7]], accent, edge);
    path([near, [-85, 42, 7], tip], wash(near, tip, cream, '#fffdf8', '#cec4b2'), edge);
    path([near, [-130, 115, 20], tip], wash(near, tip, '#beb3a0', '#f0ebdf'), edge);
    return;
  }

  if (model === 'stack') {
    for (let i = 0; i < 3; i++) {
      const angle = yaw + ([0.1, -0.34, 0][i] ?? 0);
      const z = i * 59 - 86;
      const cover = i === 1 ? accent : charcoal;
      function board(h: number) {
        path(
          [
            [-124, -154, h],
            [-124, 154, h],
            [124, 154, h],
            [124, -154, h],
          ],
          cover,
          edge,
          1,
          angle,
        );
        path(
          [
            [-124, 154, h],
            [-124, 154, h - 5],
            [124, 154, h - 5],
            [124, 154, h],
          ],
          cover,
          edge,
          1,
          angle,
        );
        path(
          [
            [-124, 154, h],
            [-124, -154, h],
            [-124, -154, h - 5],
            [-124, 154, h - 5],
          ],
          cover,
          edge,
          1,
          angle,
        );
      }
      board(z);
      path(
        [
          [-124, 154, z],
          [-124, -154, z],
          [-124, -154, z + 54],
          [-124, 154, z + 54],
        ],
        cover,
        edge,
        1,
        angle,
      );
      path(
        [
          [-124, 154, z],
          [-124, -154, z],
          [-124, -154, z + 54],
          [-124, 154, z + 54],
        ],
        '#0004',
        undefined,
        1,
        angle,
      );
      for (const y of [-119, -109, 105, 115])
        path(
          [
            [-124, y, z + 4],
            [-124, y, z + 48],
          ],
          null,
          '#fae4ba',
          2,
          angle,
        );
      path(
        [
          [-119, 148, z],
          [118, 148, z],
          [118, 148, z + 53],
          [-119, 148, z + 53],
        ],
        cream,
        edge,
        1,
        angle,
      );
      for (let j = 1; j < 26; j++)
        path(
          [
            [-119, 148, z + j * 2],
            [118, 148, z + j * 2],
          ],
          null,
          edge,
          0.65,
          angle,
        );
      board(z + 54);
    }
    path(
      [
        [-102, -154, 87],
        [-102, 154, 87],
      ],
      null,
      '#151412',
      3,
    );
    path(
      [
        [63, -154, 87],
        [78, -154, 87],
        [78, 154, 87],
        [63, 154, 87],
      ],
      accent,
      edge,
    );
    path(
      [
        [63, 154, 87],
        [78, 154, 87],
        [78, 154, 26],
        [63, 154, 26],
      ],
      accent,
      edge,
    );
    path(
      [
        [-37, 0, 87],
        [23, 0, 87],
      ],
      null,
      '#ead4a7',
      2,
    );
    return;
  }

  // A cloth-bound book with curved folios. Each leaf is a ruled surface sampled
  // along the spine and fore edge, including the printed lines on the open spread.
  const half = 154;
  const cover: Point[] = [
    [-214, -161, -37],
    [214, -161, -37],
    [214, 161, -37],
    [-214, 161, -37],
  ];
  path(
    cover.map(([x, y, z]) => [x, y, z - 6]),
    charcoal,
    edge,
  );
  path(cover, charcoal, '#a39988', 1);
  for (let layer = 0; layer <= 16; layer++) {
    for (const side of [1, -1]) {
      const page = (u: number, y: number, layer: number): Point => {
        const lift = Math.max(0, layer - 12);
        const bend =
          Math.sin(u * Math.PI) * (14 + lift * 4) + Math.sin(Math.sqrt(u) * Math.PI) * 12;
        const z =
          -35 +
          Math.min(layer, 12) * 2.7 +
          bend * (0.2 + Math.min(layer, 12) / 15) +
          lift * lift * u * (2.6 - (y / half) * 0.58);
        return [side * (205 - lift * lift * 1.35) * u, y, z];
      };
      const curve = (layer: number, y: number, from = 0, to = 1) =>
        Array.from({ length: 25 }, (_, j) => page(from + ((to - from) * j) / 24, y, layer));
      const root = page(0, 0, layer);
      const outer = page(1, 0, layer);
      const paper =
        layer === 16
          ? wash(root, outer, '#a39888', '#e1dacb', '#fffdf5', cream, '#e7dfce', cream)
          : wash(root, outer, '#7e7568', '#b5a995', '#dcd2be', '#f3ecd9');
      path(
        [...curve(layer, -half), ...curve(layer, half, 1, 0)],
        paper,
        edge,
        layer < 13 ? 0.85 : 0.55,
      );
      if (layer !== 16) continue;

      // Ragged line endings and paragraph indents, with a small chapter ornament.
      for (let row = 0; row < 26; row++) {
        if (row === 6 || row === 16) continue;
        const start = row === 7 || row === 17 ? 0.24 : 0.16;
        const end =
          row === 5 || row === 15 || row === 25 ? 0.57 : 0.86 - 0.035 * (1 + Math.sin(row * 8));
        const y = -96 + row * 8.6;
        path(
          curve(16, y, side === 1 ? start : 1 - end, side === 1 ? end : 1 - start),
          null,
          '#564d3f70',
          1.3,
        );
      }
      path(curve(16, -119, 0.42, 0.58), null, accent, 2);
      path(curve(16, 132, 0.49, 0.51), null, edge, 2);
    }
  }
  // A narrow silk marker draped over the near edge, ending in a swallowtail.
  const a: Point = [8, half, -1],
    b: Point = [22, half, 8];
  path([a, b, [19, 169, -33], [6, 169, -35]], accent, edge);
  path(
    [
      [6, 169, -35],
      [19, 169, -33],
      [12, 193, -72],
      [7, 188, -61],
      [-4, 193, -70],
    ],
    accent,
    edge,
  );
}
