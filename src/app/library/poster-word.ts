const FACE = '#fffaf0';
const SIDE = '#f27a57';
const INK = '#12204f';

function drawWord(
  ctx: CanvasRenderingContext2D,
  word: string,
  width: number,
  top: number,
  maxHeight: number,
) {
  const probe = 200;
  ctx.font = `${probe}px Shrikhand`;
  const box = ctx.measureText(word);
  const left = box.actualBoundingBoxLeft;
  const inkWidth = left + box.actualBoundingBoxRight;
  const inkHeight = box.actualBoundingBoxAscent + box.actualBoundingBoxDescent;
  const scale = (width * 0.94) / inkWidth;

  const glyphs = document.createElement('canvas');
  glyphs.width = Math.ceil(inkWidth * scale + 4);
  glyphs.height = Math.ceil(inkHeight * scale + 4);
  const pen = glyphs.getContext('2d');
  if (!pen) return;
  pen.font = `${probe * scale}px Shrikhand`;
  pen.fillStyle = FACE;
  pen.fillText(word, left * scale + 2, box.actualBoundingBoxAscent * scale + 2);

  // Each column is stretched towards the edges, which arches the word over the telescope.
  const base = Math.min(maxHeight / 1.55, inkHeight * scale * 1.3);
  const start = (width - glyphs.width) / 2;
  for (let x = 0; x < glyphs.width; x += 2) {
    const u = (x / glyphs.width) * 2 - 1;
    ctx.drawImage(
      glyphs,
      x,
      0,
      2,
      glyphs.height,
      start + x,
      top + 0.1 * base * (1 - u * u),
      2,
      base * (1 + 0.55 * u * u),
    );
  }
}

function tinted(source: HTMLCanvasElement, color: string): HTMLCanvasElement {
  const copy = document.createElement('canvas');
  copy.width = source.width;
  copy.height = source.height;
  const ctx = copy.getContext('2d');
  if (!ctx) return copy;
  ctx.drawImage(source, 0, 0);
  ctx.globalCompositeOperation = 'source-in';
  ctx.fillStyle = color;
  ctx.fillRect(0, 0, copy.width, copy.height);
  return copy;
}

/**
 * Raised lettering: an ink outline, a coral side and a bright face.
 * Painted once per size; scrolling only moves the finished layer.
 */
export function paintWord(canvas: HTMLCanvasElement, width: number, height: number): void {
  const ratio = Math.min(devicePixelRatio || 1, 2);
  canvas.width = Math.round(width * ratio);
  canvas.height = Math.round(height * ratio);
  const ctx = canvas.getContext('2d');
  const face = document.createElement('canvas');
  face.width = canvas.width;
  face.height = canvas.height;
  const pen = face.getContext('2d');
  if (!ctx || !pen) return;

  const w = canvas.width;
  const depth = Math.round(Math.max(7, Math.min(width * 0.011, 18)) * ratio);
  const line = Math.max(2.5, Math.min(width * 0.0032, 5)) * ratio;
  const h = canvas.height - depth - line * 2;
  if (width < 640) {
    drawWord(pen, 'TELES', w, line, h * 0.48);
    drawWord(pen, 'COPIA', w, line + h * 0.5, h * 0.48);
  } else {
    drawWord(pen, 'TELESCOPIA', w, line, h);
  }

  const ink = tinted(face, INK);
  const side = tinted(face, SIDE);
  const outline = (y: number) => {
    for (let step = 0; step < 20; step++) {
      const angle = (step / 20) * Math.PI * 2;
      ctx.drawImage(ink, Math.cos(angle) * line, y + Math.sin(angle) * line);
    }
  };
  for (let y = 0; y <= depth; y += line) outline(y);
  outline(depth);
  for (let y = depth; y > 0; y--) ctx.drawImage(side, 0, y);
  outline(0);
  ctx.drawImage(face, 0, 0);
}
