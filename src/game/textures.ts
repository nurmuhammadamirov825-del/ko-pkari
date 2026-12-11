import * as THREE from 'three';

function createCanvas(size: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  return [canvas, ctx];
}

function finalizeColorTexture(
  canvas: HTMLCanvasElement,
  anisotropy: number,
  repeatX = 1,
  repeatY = 1,
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = anisotropy;
  if (repeatX !== 1 || repeatY !== 1) {
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repeatX, repeatY);
  }
  tex.needsUpdate = true;
  return tex;
}

export function createSteppeGroundTexture(anisotropy: number): THREE.CanvasTexture {
  const size = 512;
  const [canvas, ctx] = createCanvas(size);

  // Warm sun-baked Central Asian steppe earth base
  ctx.fillStyle = '#9c7c4f';
  ctx.fillRect(0, 0, size, size);

  // Subtle organic soil & dry grass mottling
  for (let i = 0; i < 4200; i++) {
    const x = Math.random() * size;
    const y = Math.random() * size;
    const r = 1.5 + Math.random() * 7;
    const pick = Math.random();
    if (pick < 0.36) {
      ctx.fillStyle = 'rgba(122, 95, 56, 0.28)';
    } else if (pick < 0.68) {
      ctx.fillStyle = 'rgba(176, 148, 92, 0.24)';
    } else if (pick < 0.88) {
      ctx.fillStyle = 'rgba(104, 110, 62, 0.22)'; // dry sage grass
    } else {
      ctx.fillStyle = 'rgba(72, 54, 34, 0.18)'; // hoof churn marks
    }
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Fine dry grass blades
  ctx.lineWidth = 1;
  for (let i = 0; i < 900; i++) {
    const x = Math.random() * size;
    const y = Math.random() * size;
    const len = 3 + Math.random() * 6;
    ctx.strokeStyle = Math.random() > 0.5 ? 'rgba(130, 128, 72, 0.35)' : 'rgba(182, 160, 104, 0.3)';
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + (Math.random() - 0.5) * 4, y - len);
    ctx.stroke();
  }

  return finalizeColorTexture(canvas, anisotropy, 16, 16);
}

export function createHorseCoatTexture(
  baseHex: number,
  accentHex: number,
  anisotropy: number,
  dappled = false,
): THREE.CanvasTexture {
  const size = 256;
  const [canvas, ctx] = createCanvas(size);

  const base = new THREE.Color(baseHex);
  const accent = new THREE.Color(accentHex);

  ctx.fillStyle = `#${base.getHexString()}`;
  ctx.fillRect(0, 0, size, size);

  // Fine directional coat sheen & hair streaks
  for (let i = 0; i < 1800; i++) {
    const x = Math.random() * size;
    const y = Math.random() * size;
    const len = 4 + Math.random() * 10;
    const alpha = 0.06 + Math.random() * 0.1;
    ctx.strokeStyle =
      Math.random() > 0.45
        ? `rgba(${Math.round(accent.r * 255)}, ${Math.round(accent.g * 255)}, ${Math.round(accent.b * 255)}, ${alpha})`
        : `rgba(255, 245, 225, ${alpha * 0.45})`;
    ctx.lineWidth = 1 + Math.random() * 1.2;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + len, y + (Math.random() - 0.5) * 2);
    ctx.stroke();
  }

  if (dappled) {
    for (let i = 0; i < 55; i++) {
      const x = Math.random() * size;
      const y = Math.random() * size;
      const r = 6 + Math.random() * 11;
      const grad = ctx.createRadialGradient(x, y, 1, x, y, r);
      grad.addColorStop(0, 'rgba(245, 245, 245, 0.28)');
      grad.addColorStop(0.65, 'rgba(210, 210, 210, 0.16)');
      grad.addColorStop(1, 'rgba(180, 180, 180, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  return finalizeColorTexture(canvas, anisotropy);
}

export function createIkatPatternTexture(
  primaryHex: number,
  secondaryHex: number,
  anisotropy: number,
): THREE.CanvasTexture {
  const size = 256;
  const [canvas, ctx] = createCanvas(size);

  const primary = new THREE.Color(primaryHex);
  const secondary = new THREE.Color(secondaryHex);

  ctx.fillStyle = `#${primary.getHexString()}`;
  ctx.fillRect(0, 0, size, size);

  // Traditional Uzbek Abrbandi / Ikat diamond motifs + gold border trim
  const cols = 4;
  const rows = 4;
  const cellW = size / cols;
  const cellH = size / rows;

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const cx = (c + 0.5) * cellW;
      const cy = (r + 0.5) * cellH;
      ctx.fillStyle = `#${secondary.getHexString()}`;
      ctx.beginPath();
      ctx.moveTo(cx, cy - cellH * 0.38);
      ctx.lineTo(cx + cellW * 0.34, cy);
      ctx.lineTo(cx, cy + cellH * 0.38);
      ctx.lineTo(cx - cellW * 0.34, cy);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = '#f2c14e';
      ctx.beginPath();
      ctx.moveTo(cx, cy - cellH * 0.18);
      ctx.lineTo(cx + cellW * 0.15, cy);
      ctx.lineTo(cx, cy + cellH * 0.18);
      ctx.lineTo(cx - cellW * 0.15, cy);
      ctx.closePath();
      ctx.fill();
    }
  }

  // Woven border stripe
  ctx.strokeStyle = '#f2c14e';
  ctx.lineWidth = 10;
  ctx.strokeRect(5, 5, size - 10, size - 10);

  return finalizeColorTexture(canvas, anisotropy);
}

export function createUloqHideTexture(anisotropy: number): THREE.CanvasTexture {
  const size = 256;
  const [canvas, ctx] = createCanvas(size);

  ctx.fillStyle = '#3b2e26';
  ctx.fillRect(0, 0, size, size);

  // Coarse goatskin fur tufts & mottled dark/tan patches
  for (let i = 0; i < 1400; i++) {
    const x = Math.random() * size;
    const y = Math.random() * size;
    const len = 4 + Math.random() * 9;
    const pick = Math.random();
    ctx.strokeStyle =
      pick < 0.4
        ? 'rgba(30, 22, 18, 0.55)'
        : pick < 0.78
          ? 'rgba(84, 65, 50, 0.45)'
          : 'rgba(138, 114, 90, 0.35)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + (Math.random() - 0.5) * 5, y + len);
    ctx.stroke();
  }

  return finalizeColorTexture(canvas, anisotropy);
}

export function createYurtPatternTexture(anisotropy: number): THREE.CanvasTexture {
  const size = 256;
  const [canvas, ctx] = createCanvas(size);

  ctx.fillStyle = '#dfd5c3';
  ctx.fillRect(0, 0, size, size);

  // Felt texture grain
  for (let i = 0; i < 900; i++) {
    ctx.fillStyle =
      Math.random() > 0.5 ? 'rgba(180, 165, 142, 0.25)' : 'rgba(250, 246, 236, 0.25)';
    ctx.fillRect(Math.random() * size, Math.random() * size, 3, 2);
  }

  // Traditional Uzbek ornamental band (qizil & oltin naqsh)
  ctx.fillStyle = '#8b2626';
  ctx.fillRect(0, size * 0.65, size, size * 0.14);
  ctx.fillStyle = '#d4a13c';
  for (let x = 8; x < size; x += 24) {
    ctx.beginPath();
    ctx.moveTo(x, size * 0.67);
    ctx.lineTo(x + 10, size * 0.72);
    ctx.lineTo(x, size * 0.77);
    ctx.lineTo(x - 10, size * 0.72);
    ctx.closePath();
    ctx.fill();
  }

  return finalizeColorTexture(canvas, anisotropy, 3, 1);
}

export function createContactShadowTexture(): THREE.CanvasTexture {
  const size = 128;
  const [canvas, ctx] = createCanvas(size);
  const grad = ctx.createRadialGradient(size / 2, size / 2, 4, size / 2, size / 2, size / 2);
  grad.addColorStop(0, 'rgba(20, 14, 8, 0.58)');
  grad.addColorStop(0.55, 'rgba(20, 14, 8, 0.24)');
  grad.addColorStop(1, 'rgba(20, 14, 8, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}
