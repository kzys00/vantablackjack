import * as THREE from 'three';
import { Rank, Suit } from '../game/types';

const cardFaceCache = new Map<string, THREE.CanvasTexture>();
let vantablackBackCache: THREE.CanvasTexture | null = null;
let whiteCardCache: THREE.CanvasTexture | null = null;
let feltColorCache: THREE.CanvasTexture | null = null;
let feltBumpCache: THREE.CanvasTexture | null = null;
let woodGrainCache: THREE.CanvasTexture | null = null;
let radialShadowCache: THREE.CanvasTexture | null = null;
const opponentPortraitCache = new Map<number, THREE.CanvasTexture>();

export function createFeltTextures(maxAnisotropy = 4): {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
} {
  if (feltColorCache && feltBumpCache) {
    return { map: feltColorCache, bumpMap: feltBumpCache };
  }

  const size = 512;
  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = size;
  colorCanvas.height = size;
  const cctx = colorCanvas.getContext('2d')!;

  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = size;
  bumpCanvas.height = size;
  const bctx = bumpCanvas.getContext('2d')!;

  cctx.fillStyle = '#14161b';
  cctx.fillRect(0, 0, size, size);

  bctx.fillStyle = '#808080';
  bctx.fillRect(0, 0, size, size);

  // Fine woven baize felt fibers
  for (let i = 0; i < 18000; i++) {
    const x = Math.random() * size;
    const y = Math.random() * size;
    const len = 1 + Math.random() * 2.5;
    const angle = Math.random() * Math.PI;
    const shade = Math.random() > 0.5 ? 255 : 0;

    cctx.strokeStyle = `rgba(${shade}, ${shade}, ${shade + 4}, 0.035)`;
    cctx.lineWidth = 0.8;
    cctx.beginPath();
    cctx.moveTo(x, y);
    cctx.lineTo(x + Math.cos(angle) * len, y + Math.sin(angle) * len);
    cctx.stroke();

    const bval = Math.floor(110 + Math.random() * 45);
    bctx.strokeStyle = `rgb(${bval},${bval},${bval})`;
    bctx.lineWidth = 1;
    bctx.beginPath();
    bctx.moveTo(x, y);
    bctx.lineTo(x + Math.cos(angle) * len, y + Math.sin(angle) * len);
    bctx.stroke();
  }

  const map = new THREE.CanvasTexture(colorCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(4, 3);
  map.anisotropy = maxAnisotropy;

  const bumpMap = new THREE.CanvasTexture(bumpCanvas);
  bumpMap.wrapS = THREE.RepeatWrapping;
  bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.repeat.set(6, 5);

  feltColorCache = map;
  feltBumpCache = bumpMap;
  return { map, bumpMap };
}

export function createWoodTexture(maxAnisotropy = 4): THREE.CanvasTexture {
  if (woodGrainCache) return woodGrainCache;

  const w = 512;
  const h = 512;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#120e0c';
  ctx.fillRect(0, 0, w, h);

  for (let y = 0; y < h; y += 2) {
    const wave = Math.sin(y * 0.04) * 8;
    const alpha = 0.03 + Math.random() * 0.05;
    ctx.strokeStyle = `rgba(54, 42, 34, ${alpha})`;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.bezierCurveTo(w * 0.33, y + wave, w * 0.66, y - wave, w, y);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 1);
  tex.anisotropy = maxAnisotropy;
  woodGrainCache = tex;
  return tex;
}

export function createRadialShadowTexture(): THREE.CanvasTexture {
  if (radialShadowCache) return radialShadowCache;
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(
    size / 2,
    size / 2,
    size * 0.08,
    size / 2,
    size / 2,
    size * 0.5,
  );
  grad.addColorStop(0, 'rgba(0,0,0,0.75)');
  grad.addColorStop(0.55, 'rgba(0,0,0,0.35)');
  grad.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(canvas);
  radialShadowCache = tex;
  return tex;
}

export function createVantablackBackTexture(
  maxAnisotropy = 4,
): THREE.CanvasTexture {
  if (vantablackBackCache) return vantablackBackCache;
  const w = 256;
  const h = 360;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  // 99.965% light-absorbing Vantablack void
  ctx.fillStyle = '#020203';
  ctx.fillRect(0, 0, w, h);

  // Ultra-subtle edge silhouette line so card edge stays legible on felt
  ctx.strokeStyle = 'rgba(130, 128, 122, 0.22)';
  ctx.lineWidth = 2;
  ctx.strokeRect(4, 4, w - 8, h - 8);

  // Faint geometric void emblem in near-black
  ctx.strokeStyle = 'rgba(40, 40, 46, 0.35)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.arc(w / 2, h / 2, 42, 0, Math.PI * 2);
  ctx.stroke();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  vantablackBackCache = tex;
  return tex;
}

export function createPureWhiteCardTexture(
  maxAnisotropy = 4,
): THREE.CanvasTexture {
  if (whiteCardCache) return whiteCardCache;
  const w = 256;
  const h = 360;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  // 98.1% ultra-high-reflectance pure white
  ctx.fillStyle = '#fcfcfc';
  ctx.fillRect(0, 0, w, h);

  ctx.strokeStyle = '#dcdce0';
  ctx.lineWidth = 2;
  ctx.strokeRect(10, 10, w - 20, h - 20);

  // Minimalist solar/aperture emblem
  ctx.strokeStyle = '#c8c8ce';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(w / 2, h / 2, 42, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(w / 2, h / 2, 16, 0, Math.PI * 2);
  ctx.stroke();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  whiteCardCache = tex;
  return tex;
}

function drawSuitPip(
  ctx: CanvasRenderingContext2D,
  suit: Suit,
  cx: number,
  cy: number,
  size: number,
  color: string,
): void {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.fillStyle = color;
  ctx.strokeStyle = color;
  ctx.lineWidth = Math.max(1.5, size * 0.08);

  if (suit === 'spades') {
    ctx.beginPath();
    ctx.moveTo(0, -size * 0.55);
    ctx.bezierCurveTo(
      size * 0.65,
      -size * 0.05,
      size * 0.55,
      size * 0.45,
      0,
      size * 0.2,
    );
    ctx.bezierCurveTo(
      -size * 0.55,
      size * 0.45,
      -size * 0.65,
      -size * 0.05,
      0,
      -size * 0.55,
    );
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(0, size * 0.12);
    ctx.lineTo(size * 0.16, size * 0.55);
    ctx.lineTo(-size * 0.16, size * 0.55);
    ctx.closePath();
    ctx.fill();
  } else if (suit === 'hearts') {
    ctx.beginPath();
    ctx.moveTo(0, size * 0.5);
    ctx.bezierCurveTo(
      -size * 0.65,
      size * 0.05,
      -size * 0.55,
      -size * 0.55,
      0,
      -size * 0.2,
    );
    ctx.bezierCurveTo(
      size * 0.55,
      -size * 0.55,
      size * 0.65,
      size * 0.05,
      0,
      size * 0.5,
    );
    ctx.fill();
  } else if (suit === 'diamonds') {
    ctx.beginPath();
    ctx.moveTo(0, -size * 0.55);
    ctx.lineTo(size * 0.42, 0);
    ctx.lineTo(0, size * 0.55);
    ctx.lineTo(-size * 0.42, 0);
    ctx.closePath();
    ctx.fill();
  } else {
    // clubs
    const r = size * 0.23;
    ctx.beginPath();
    ctx.arc(0, -size * 0.25, r, 0, Math.PI * 2);
    ctx.arc(-size * 0.24, size * 0.1, r, 0, Math.PI * 2);
    ctx.arc(size * 0.24, size * 0.1, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(0, size * 0.06);
    ctx.lineTo(size * 0.16, size * 0.54);
    ctx.lineTo(-size * 0.16, size * 0.54);
    ctx.closePath();
    ctx.fill();
  }

  ctx.restore();
}

export function createCardFaceTexture(
  rank: Rank,
  suit: Suit,
  hasLabelA: boolean,
  maxAnisotropy = 4,
): THREE.CanvasTexture {
  const key = `${rank}-${suit}-${hasLabelA ? 'A' : 'N'}`;
  const existing = cardFaceCache.get(key);
  if (existing) return existing;

  const w = 512;
  const h = 720;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  // High-contrast archival ivory card stock
  ctx.fillStyle = '#f3f0e8';
  ctx.fillRect(0, 0, w, h);

  // Subtle fine archival grain
  for (let i = 0; i < 1400; i++) {
    const x = Math.random() * w;
    const y = Math.random() * h;
    ctx.fillStyle = `rgba(20, 18, 16, ${Math.random() * 0.025})`;
    ctx.fillRect(x, y, 1.5, 1.5);
  }

  // Crisp outer & inner hairline borders
  ctx.strokeStyle = 'rgba(16, 16, 20, 0.45)';
  ctx.lineWidth = 3;
  ctx.strokeRect(18, 18, w - 36, h - 36);
  ctx.strokeStyle = 'rgba(16, 16, 20, 0.16)';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(28, 28, w - 56, h - 56);

  const isRed = suit === 'hearts' || suit === 'diamonds';
  const ink = isRed ? '#8c181d' : '#0b0b0e';

  // Large, high-contrast corner indices (clearly legible from 3D oblique angle)
  ctx.fillStyle = ink;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const rankFontSize = rank === '10' ? 80 : 92;
  ctx.font = `700 ${rankFontSize}px "Cinzel", Georgia, serif`;

  // Top-left index
  ctx.fillText(rank, 82, 92);
  drawSuitPip(ctx, suit, 82, 164, 52, ink);

  // Top-right subtle mirrored mini-index so fanned/overlapping cards stay readable on either side
  ctx.font = `700 ${rank === '10' ? 52 : 58}px "Cinzel", Georgia, serif`;
  ctx.fillText(rank, w - 74, 80);
  drawSuitPip(ctx, suit, w - 74, 132, 34, ink);

  // Bottom-right inverted index
  ctx.save();
  ctx.translate(w - 82, h - 92);
  ctx.rotate(Math.PI);
  ctx.font = `700 ${rankFontSize}px "Cinzel", Georgia, serif`;
  ctx.fillText(rank, 0, 0);
  drawSuitPip(ctx, suit, 0, 72, 52, ink);
  ctx.restore();

  // Center emblem: bold suit pip (and crisp court frame for J/Q/K)
  if (rank === 'J' || rank === 'Q' || rank === 'K') {
    ctx.strokeStyle = ink;
    ctx.lineWidth = 2.5;
    ctx.strokeRect(128, 198, w - 256, h - 396);
    drawSuitPip(ctx, suit, w / 2, h / 2 - 44, 118, ink);
    ctx.fillStyle = ink;
    ctx.font = '700 84px "Cinzel", Georgia, serif';
    ctx.fillText(rank, w / 2, h / 2 + 78);
  } else {
    drawSuitPip(ctx, suit, w / 2, h / 2, 164, ink);
  }

  // If "A" Label Sticker was pasted onto this card
  if (hasLabelA) {
    ctx.save();
    ctx.translate(w / 2, h / 2);
    ctx.rotate(-0.07);
    ctx.fillStyle = 'rgba(0,0,0,0.32)';
    ctx.fillRect(-104, -124, 214, 254);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(-110, -130, 214, 254);
    ctx.strokeStyle = '#09090b';
    ctx.lineWidth = 4;
    ctx.strokeRect(-110, -130, 214, 254);
    ctx.fillStyle = '#09090b';
    ctx.font = '700 154px "Cinzel", Georgia, serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('A', -3, -6);
    ctx.restore();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.anisotropy = maxAnisotropy;
  cardFaceCache.set(key, tex);
  return tex;
}

let opponentHandCache: THREE.CanvasTexture | null = null;

function createFadingStroke(
  ctx: CanvasRenderingContext2D,
  yStart: number,
  yEnd: number,
  startAlpha: number,
  endAlpha: number,
): CanvasGradient {
  const g = ctx.createLinearGradient(0, yStart, 0, yEnd);
  g.addColorStop(0, `rgba(240, 236, 228, ${startAlpha})`);
  g.addColorStop(1, `rgba(240, 236, 228, ${endAlpha})`);
  return g;
}

/**
 * Draws a sleek, anime-inspired outline-only silhouette of a quiet gentleman in a
 * low-pulled top hat and tailored suit — ZERO facial features drawn (face remains hidden in darkness).
 */
export function createOpponentPortraitTexture(
  stage: number,
  maxAnisotropy = 4,
): THREE.CanvasTexture {
  const existing = opponentPortraitCache.get(stage);
  if (existing) return existing;

  const w = 768;
  const h = 1024;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  ctx.clearRect(0, 0, w, h);

  const cx = w / 2;
  const headY = 338;

  const setStroke = (alpha = 0.88, width = 2.2) => {
    ctx.strokeStyle = `rgba(240, 236, 228, ${alpha})`;
    ctx.lineWidth = width;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
  };

  // --- 1. Stylish Anime Top Hat pulled low, casting total darkness over the face ---
  const hatTilt =
    stage === 1 ? -0.032 : stage === 2 ? 0.035 : stage === 3 ? -0.045 : -0.015;
  ctx.save();
  ctx.translate(cx, headY - 62);
  ctx.rotate(hatTilt);

  // Sweeping curved brim pulled down low across the brow
  setStroke(0.92, 2.6);
  ctx.beginPath();
  ctx.moveTo(-162, 16);
  ctx.bezierCurveTo(-116, 36, -52, 40, 0, 40);
  ctx.bezierCurveTo(52, 40, 116, 36, 162, 16);
  ctx.bezierCurveTo(148, -2, 108, -10, 78, -14);
  ctx.moveTo(-162, 16);
  ctx.bezierCurveTo(-148, -2, -108, -10, -78, -14);
  ctx.stroke();

  // Inner brim depth contour
  setStroke(0.42, 1.5);
  ctx.beginPath();
  ctx.moveTo(-144, 18);
  ctx.quadraticCurveTo(0, 32, 144, 18);
  ctx.stroke();

  // Tall, subtly flared classic top-hat crown
  setStroke(0.92, 2.6);
  ctx.beginPath();
  ctx.moveTo(-78, -12);
  ctx.bezierCurveTo(-78, -68, -86, -130, -94, -182);
  ctx.quadraticCurveTo(0, -198, 94, -182);
  ctx.bezierCurveTo(86, -130, 78, -68, 78, -12);
  ctx.stroke();

  // Crown top rim & crisp silk ribbon lines
  setStroke(0.55, 1.6);
  ctx.beginPath();
  ctx.moveTo(-91, -178);
  ctx.quadraticCurveTo(0, -166, 91, -178);
  ctx.stroke();

  setStroke(0.72, 1.8);
  ctx.beginPath();
  ctx.moveTo(-78, -36);
  ctx.quadraticCurveTo(0, -27, 78, -36);
  ctx.moveTo(-78, -18);
  ctx.quadraticCurveTo(0, -9, 78, -18);
  ctx.stroke();
  ctx.restore();

  // --- 2. Face Kept Dark / No Facial Features — Only Subtle Anime Jaw & Hair Wisps ---
  // Sleek anime hair tips peeking just beneath the shadowed hat brim
  ctx.strokeStyle = createFadingStroke(ctx, headY - 36, headY + 38, 0.65, 0.12);
  ctx.lineWidth = 1.9;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(cx - 56, headY - 34);
  ctx.quadraticCurveTo(cx - 66, headY - 4, cx - 52, headY + 26);
  ctx.moveTo(cx - 54, headY - 26);
  ctx.quadraticCurveTo(cx - 72, headY - 6, cx - 64, headY + 12);
  ctx.moveTo(cx + 56, headY - 34);
  ctx.quadraticCurveTo(cx + 66, headY - 4, cx + 52, headY + 26);
  ctx.moveTo(cx + 54, headY - 26);
  ctx.quadraticCurveTo(cx + 72, headY - 6, cx + 64, headY + 12);
  ctx.stroke();

  // Sharp anime jawline/chin fading upward into the shadow under the brim (zero eyes/nose/mouth)
  ctx.strokeStyle = createFadingStroke(ctx, headY - 20, headY + 86, 0.04, 0.78);
  ctx.lineWidth = 2.1;
  ctx.beginPath();
  ctx.moveTo(cx - 50, headY - 12);
  ctx.bezierCurveTo(cx - 50, headY + 32, cx - 28, headY + 64, cx, headY + 84);
  ctx.bezierCurveTo(cx + 28, headY + 64, cx + 50, headY + 32, cx + 50, headY - 12);
  ctx.stroke();

  // --- 3. Slender Neck, Crisp Anime Collar & Tailored Suit (Fading into Darkness Below) ---
  setStroke(0.76, 2.0);
  ctx.beginPath();
  ctx.moveTo(cx - 25, headY + 68);
  ctx.lineTo(cx - 29, headY + 132);
  ctx.moveTo(cx + 25, headY + 68);
  ctx.lineTo(cx + 29, headY + 132);
  ctx.stroke();

  // Crisp sharp anime dress-shirt collar
  setStroke(0.88, 2.1);
  ctx.beginPath();
  ctx.moveTo(cx - 32, headY + 116);
  ctx.lineTo(cx - 46, headY + 158);
  ctx.lineTo(cx - 10, headY + 144);
  ctx.lineTo(cx, headY + 154);
  ctx.lineTo(cx + 10, headY + 144);
  ctx.lineTo(cx + 46, headY + 158);
  ctx.lineTo(cx + 32, headY + 116);
  ctx.stroke();

  // Outer tailored suit shoulders & sleeves fading gently into darkness at bottom edge
  const suitFade = createFadingStroke(ctx, 440, 960, 0.92, 0.0);
  ctx.strokeStyle = suitFade;
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(cx - 238, 960);
  ctx.bezierCurveTo(cx - 224, 650, cx - 196, 516, cx - 94, 476);
  ctx.lineTo(cx - 34, 452);
  ctx.moveTo(cx + 238, 960);
  ctx.bezierCurveTo(cx + 224, 650, cx + 196, 516, cx + 94, 476);
  ctx.lineTo(cx + 34, 452);
  ctx.stroke();

  // Subtle sleeve crease lines
  ctx.strokeStyle = createFadingStroke(ctx, 560, 930, 0.42, 0.0);
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(cx - 178, 635);
  ctx.quadraticCurveTo(cx - 186, 750, cx - 182, 910);
  ctx.moveTo(cx + 178, 635);
  ctx.quadraticCurveTo(cx + 186, 750, cx + 182, 910);
  ctx.stroke();

  // Sharp tailored lapels
  ctx.strokeStyle = createFadingStroke(ctx, 455, 860, 0.85, 0.15);
  ctx.lineWidth = 2.0;
  ctx.beginPath();
  if (stage === 2 || stage === 4) {
    // Peaked evening lapels
    ctx.moveTo(cx - 36, 454);
    ctx.lineTo(cx - 94, 536);
    ctx.lineTo(cx - 64, 548);
    ctx.lineTo(cx - 86, 578);
    ctx.lineTo(cx, 728);

    ctx.moveTo(cx + 36, 454);
    ctx.lineTo(cx + 94, 536);
    ctx.lineTo(cx + 64, 548);
    ctx.lineTo(cx + 86, 578);
    ctx.lineTo(cx, 728);
  } else {
    // Classic notched lapels
    ctx.moveTo(cx - 36, 454);
    ctx.lineTo(cx - 86, 542);
    ctx.lineTo(cx - 58, 558);
    ctx.lineTo(cx - 78, 584);
    ctx.lineTo(cx, 728);

    ctx.moveTo(cx + 36, 454);
    ctx.lineTo(cx + 86, 542);
    ctx.lineTo(cx + 58, 558);
    ctx.lineTo(cx + 78, 584);
    ctx.lineTo(cx, 728);
  }
  ctx.stroke();

  // Front placket & coat buttons fading downward
  ctx.strokeStyle = createFadingStroke(ctx, 720, 940, 0.68, 0.0);
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(cx, 728);
  ctx.lineTo(cx, 935);
  ctx.stroke();

  setStroke(0.55, 1.5);
  ctx.beginPath();
  ctx.arc(cx - 16, 764, 5, 0, Math.PI * 2);
  ctx.arc(cx - 16, 822, 5, 0, Math.PI * 2);
  ctx.stroke();

  // Necktie, Cravat, or Bowtie per stage
  if (stage === 3 || stage === 4) {
    setStroke(0.84, 1.9);
    ctx.beginPath();
    ctx.moveTo(cx, headY + 153);
    ctx.lineTo(cx - 34, headY + 139);
    ctx.lineTo(cx - 34, headY + 167);
    ctx.closePath();
    ctx.moveTo(cx, headY + 153);
    ctx.lineTo(cx + 34, headY + 139);
    ctx.lineTo(cx + 34, headY + 167);
    ctx.closePath();
    ctx.stroke();
  } else {
    setStroke(0.84, 1.9);
    ctx.beginPath();
    ctx.moveTo(cx - 9, headY + 152);
    ctx.lineTo(cx - 16, 650);
    ctx.lineTo(cx, 684);
    ctx.lineTo(cx + 16, 650);
    ctx.lineTo(cx + 9, headY + 152);
    ctx.stroke();
  }

  // Stage 2 pocket-watch chain arc / pocket square line
  if (stage === 2) {
    setStroke(0.62, 1.5);
    ctx.beginPath();
    ctx.moveTo(cx - 64, 725);
    ctx.quadraticCurveTo(cx, 756, cx + 64, 725);
    ctx.stroke();
  }

  setStroke(0.6, 1.5);
  ctx.beginPath();
  ctx.moveTo(cx + 60, 626);
  ctx.lineTo(cx + 108, 636);
  ctx.moveTo(cx + 68, 627);
  ctx.lineTo(cx + 82, 606);
  ctx.lineTo(cx + 98, 633);
  ctx.stroke();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.anisotropy = maxAnisotropy;
  opponentPortraitCache.set(stage, tex);
  return tex;
}

export function createOutlineHandTexture(
  maxAnisotropy = 4,
): THREE.CanvasTexture {
  if (opponentHandCache) return opponentHandCache;

  const w = 384;
  const h = 384;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, w, h);

  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  // Sleek anime-style tailored cuff & slender hand outline
  ctx.strokeStyle = 'rgba(240, 236, 228, 0.85)';
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.moveTo(132, 24);
  ctx.lineTo(252, 24);
  ctx.lineTo(242, 108);
  ctx.lineTo(142, 108);
  ctx.closePath();
  ctx.stroke();

  // Inner shirt cuff line
  ctx.strokeStyle = 'rgba(240, 236, 228, 0.55)';
  ctx.lineWidth = 2.0;
  ctx.beginPath();
  ctx.moveTo(150, 108);
  ctx.lineTo(150, 130);
  ctx.lineTo(234, 130);
  ctx.lineTo(234, 108);
  ctx.stroke();

  // Graceful slender anime fingers poised over the table
  ctx.strokeStyle = 'rgba(240, 236, 228, 0.9)';
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.moveTo(152, 130);
  ctx.quadraticCurveTo(136, 174, 126, 222);
  ctx.quadraticCurveTo(124, 240, 138, 238);
  ctx.lineTo(156, 200);
  // Index
  ctx.lineTo(152, 304);
  ctx.quadraticCurveTo(160, 320, 169, 304);
  ctx.lineTo(178, 214);
  // Middle
  ctx.lineTo(182, 318);
  ctx.quadraticCurveTo(191, 334, 200, 318);
  ctx.lineTo(204, 214);
  // Ring
  ctx.lineTo(212, 298);
  ctx.quadraticCurveTo(221, 312, 228, 296);
  ctx.lineTo(226, 204);
  // Little
  ctx.lineTo(240, 260);
  ctx.quadraticCurveTo(248, 272, 254, 256);
  ctx.quadraticCurveTo(248, 188, 232, 130);
  ctx.stroke();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.anisotropy = maxAnisotropy;
  opponentHandCache = tex;
  return tex;
}



