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

  // Subtle organic soil & dry grass mottling + hoof-trampled loam
  for (let i = 0; i < 4600; i++) {
    const x = Math.random() * size;
    const y = Math.random() * size;
    const r = 1.4 + Math.random() * 6.8;
    const pick = Math.random();
    if (pick < 0.35) {
      ctx.fillStyle = 'rgba(122, 95, 56, 0.28)';
    } else if (pick < 0.66) {
      ctx.fillStyle = 'rgba(176, 148, 92, 0.24)';
    } else if (pick < 0.87) {
      ctx.fillStyle = 'rgba(104, 110, 62, 0.22)';
    } else {
      ctx.fillStyle = 'rgba(68, 50, 31, 0.2)';
    }
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Fine dry steppe grass blades & subtle hoof scuffle arcs
  ctx.lineWidth = 1;
  for (let i = 0; i < 1050; i++) {
    const x = Math.random() * size;
    const y = Math.random() * size;
    const len = 3 + Math.random() * 6.5;
    ctx.strokeStyle =
      Math.random() > 0.5 ? 'rgba(130, 128, 72, 0.36)' : 'rgba(182, 160, 104, 0.3)';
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

  // Soft anatomical coat tonal gradient (richer topline, slightly warmer underbelly/flank sheen)
  const bgGrad = ctx.createLinearGradient(0, 0, 0, size);
  bgGrad.addColorStop(0, `#${base.getHexString()}`);
  bgGrad.addColorStop(0.55, `#${base.clone().lerp(new THREE.Color(0xffffff), 0.06).getHexString()}`);
  bgGrad.addColorStop(1, `#${base.clone().lerp(accent, 0.35).getHexString()}`);
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, size, size);

  // Fine directional coat sheen & muscle hair streaks
  for (let i = 0; i < 2400; i++) {
    const x = Math.random() * size;
    const y = Math.random() * size;
    const len = 4 + Math.random() * 11;
    const alpha = 0.06 + Math.random() * 0.11;
    ctx.strokeStyle =
      Math.random() > 0.42
        ? `rgba(${Math.round(accent.r * 255)}, ${Math.round(accent.g * 255)}, ${Math.round(accent.b * 255)}, ${alpha})`
        : `rgba(255, 244, 220, ${alpha * 0.5})`;
    ctx.lineWidth = 0.9 + Math.random() * 1.1;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + len, y + (Math.random() - 0.5) * 2.2);
    ctx.stroke();
  }

  if (dappled) {
    for (let i = 0; i < 68; i++) {
      const x = Math.random() * size;
      const y = Math.random() * size;
      const r = 5 + Math.random() * 10;
      const grad = ctx.createRadialGradient(x, y, 1, x, y, r);
      grad.addColorStop(0, 'rgba(248, 248, 250, 0.34)');
      grad.addColorStop(0.65, 'rgba(195, 200, 208, 0.18)');
      grad.addColorStop(1, 'rgba(160, 165, 175, 0)');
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

  // Subtle woven silk rib lines
  ctx.strokeStyle = 'rgba(255,255,255,0.06)';
  ctx.lineWidth = 1;
  for (let y = 0; y < size; y += 4) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(size, y);
    ctx.stroke();
  }

  // Traditional Uzbek Abrbandi / Ikat stepped diamond motifs + gold brocade border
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
      ctx.moveTo(cx, cy - cellH * 0.4);
      ctx.lineTo(cx + cellW * 0.35, cy);
      ctx.lineTo(cx, cy + cellH * 0.4);
      ctx.lineTo(cx - cellW * 0.35, cy);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = '#f2c14e';
      ctx.beginPath();
      ctx.moveTo(cx, cy - cellH * 0.22);
      ctx.lineTo(cx + cellW * 0.18, cy);
      ctx.lineTo(cx, cy + cellH * 0.22);
      ctx.lineTo(cx - cellW * 0.18, cy);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = `#${primary.getHexString()}`;
      ctx.beginPath();
      ctx.arc(cx, cy, 4.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Woven gold border & inner stitching
  ctx.strokeStyle = '#f2c14e';
  ctx.lineWidth = 10;
  ctx.strokeRect(5, 5, size - 10, size - 10);
  ctx.strokeStyle = 'rgba(30, 18, 10, 0.5)';
  ctx.lineWidth = 2;
  ctx.strokeRect(13, 13, size - 26, size - 26);

  return finalizeColorTexture(canvas, anisotropy);
}

export function createFlagBannerTexture(
  primaryHex: number,
  accentHex: number,
  anisotropy: number,
): THREE.CanvasTexture {
  const size = 256;
  const [canvas, ctx] = createCanvas(size);

  const primary = new THREE.Color(primaryHex);
  const accent = new THREE.Color(accentHex);

  ctx.fillStyle = `#${primary.getHexString()}`;
  ctx.fillRect(0, 0, size, size);

  // Subtle woven pennant horizontal striping
  ctx.fillStyle = 'rgba(0,0,0,0.12)';
  ctx.fillRect(0, 0, size, 26);
  ctx.fillRect(0, size - 26, size, 26);

  // Ornamental gold border bands
  ctx.fillStyle = `#${accent.getHexString()}`;
  ctx.fillRect(0, 26, size, 10);
  ctx.fillRect(0, size - 36, size, 10);

  // Central diamond emblem
  const cx = size * 0.44;
  const cy = size * 0.5;
  ctx.strokeStyle = `#${accent.getHexString()}`;
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(cx, cy - 48);
  ctx.lineTo(cx + 42, cy);
  ctx.lineTo(cx, cy + 48);
  ctx.lineTo(cx - 42, cy);
  ctx.closePath();
  ctx.stroke();

  ctx.fillStyle = `#${accent.getHexString()}`;
  ctx.beginPath();
  ctx.moveTo(cx, cy - 22);
  ctx.lineTo(cx + 18, cy);
  ctx.lineTo(cx, cy + 22);
  ctx.lineTo(cx - 18, cy);
  ctx.closePath();
  ctx.fill();

  return finalizeColorTexture(canvas, anisotropy);
}

export function createUloqHideTexture(anisotropy: number): THREE.CanvasTexture {
  const size = 256;
  const [canvas, ctx] = createCanvas(size);

  ctx.fillStyle = '#3b2e26';
  ctx.fillRect(0, 0, size, size);

  // Coarse goatskin fur tufts & stitched hide grain
  for (let i = 0; i < 1600; i++) {
    const x = Math.random() * size;
    const y = Math.random() * size;
    const len = 4 + Math.random() * 9;
    const pick = Math.random();
    ctx.strokeStyle =
      pick < 0.4
        ? 'rgba(28, 20, 16, 0.58)'
        : pick < 0.78
          ? 'rgba(88, 68, 52, 0.46)'
          : 'rgba(142, 118, 92, 0.36)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + (Math.random() - 0.5) * 5, y + len);
    ctx.stroke();
  }

  // Rawhide seam stitch line
  ctx.strokeStyle = 'rgba(176, 146, 108, 0.45)';
  ctx.setLineDash([5, 4]);
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, size * 0.5);
  ctx.lineTo(size, size * 0.5);
  ctx.stroke();

  return finalizeColorTexture(canvas, anisotropy);
}

export function createYurtPatternTexture(anisotropy: number): THREE.CanvasTexture {
  const size = 256;
  const [canvas, ctx] = createCanvas(size);

  ctx.fillStyle = '#e1d7c5';
  ctx.fillRect(0, 0, size, size);

  // Felt texture grain
  for (let i = 0; i < 1000; i++) {
    ctx.fillStyle =
      Math.random() > 0.5 ? 'rgba(178, 162, 138, 0.25)' : 'rgba(252, 248, 238, 0.26)';
    ctx.fillRect(Math.random() * size, Math.random() * size, 3, 2);
  }

  // Subtle woven rope bands & kerege shadow hint
  ctx.fillStyle = '#5a3a22';
  ctx.fillRect(0, size * 0.59, size, 5);
  ctx.fillRect(0, size * 0.81, size, 5);

  // Traditional Uzbek ornamental band (qizil & oltin naqsh)
  ctx.fillStyle = '#8b2626';
  ctx.fillRect(0, size * 0.64, size, size * 0.15);
  ctx.fillStyle = '#e0ac44';
  for (let x = 8; x < size; x += 24) {
    ctx.beginPath();
    ctx.moveTo(x, size * 0.66);
    ctx.lineTo(x + 10, size * 0.715);
    ctx.lineTo(x, size * 0.77);
    ctx.lineTo(x - 10, size * 0.715);
    ctx.closePath();
    ctx.fill();
  }

  return finalizeColorTexture(canvas, anisotropy, 3, 1);
}

export function createContactShadowTexture(): THREE.CanvasTexture {
  const size = 128;
  const [canvas, ctx] = createCanvas(size);
  const grad = ctx.createRadialGradient(size / 2, size / 2, 4, size / 2, size / 2, size / 2);
  grad.addColorStop(0, 'rgba(20, 14, 8, 0.62)');
  grad.addColorStop(0.55, 'rgba(20, 14, 8, 0.26)');
  grad.addColorStop(1, 'rgba(20, 14, 8, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}
