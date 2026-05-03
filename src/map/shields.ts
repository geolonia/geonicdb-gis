import type { GeoloniaMap } from '@/types/geolonia';

const PIXEL_RATIO = 2;
const HEIGHT = 18;
const PADDING_X = 6;
const CHAR_WIDTH = 8;
const FILL = '#ffffff';
const STROKE = '#999999';

interface Shield {
  width: number;
  height: number;
  data: Uint8ClampedArray;
}

const drawShield = (digits: number, kind: 'national' | 'highway' | 'prefectural'): Shield => {
  const innerWidth = Math.max(digits, 1) * CHAR_WIDTH;
  const w = innerWidth + PADDING_X * 2;
  const h = HEIGHT;

  const canvas = document.createElement('canvas');
  canvas.width = w * PIXEL_RATIO;
  canvas.height = h * PIXEL_RATIO;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('canvas 2d context unavailable');
  ctx.scale(PIXEL_RATIO, PIXEL_RATIO);
  ctx.fillStyle = FILL;
  ctx.strokeStyle = STROKE;
  ctx.lineWidth = 1;

  if (kind === 'highway') {
    ctx.beginPath();
    ctx.ellipse(w / 2, h / 2, w / 2 - 0.5, h / 2 - 0.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  } else {
    const r = 4;
    const x0 = 0.5;
    const y0 = 0.5;
    const x1 = w - 0.5;
    const y1 = h - 0.5;
    ctx.beginPath();
    ctx.moveTo(x0 + r, y0);
    ctx.arcTo(x1, y0, x1, y0 + r, r);
    ctx.arcTo(x1, y1, x1 - r, y1, r);
    ctx.arcTo(x0, y1, x0, y1 - r, r);
    ctx.arcTo(x0, y0, x0 + r, y0, r);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
  return { width: imageData.width, height: imageData.height, data: imageData.data };
};

const KINDS: Array<readonly ['national' | 'highway' | 'prefectural', number]> = [
  ['national', 1], ['national', 2], ['national', 3],
  ['highway', 1], ['highway', 2], ['highway', 3], ['highway', 4], ['highway', 5], ['highway', 6],
  ['prefectural', 1], ['prefectural', 2], ['prefectural', 3], ['prefectural', 4], ['prefectural', 5], ['prefectural', 6],
];

export const installRoadShields = (map: GeoloniaMap): void => {
  for (const [kind, digits] of KINDS) {
    const id = `${kind}-JP_${digits}`;
    const img = drawShield(digits, kind);
    if (map.hasImage(id)) map.removeImage(id);
    map.addImage(id, img, { pixelRatio: PIXEL_RATIO });
  }
};
