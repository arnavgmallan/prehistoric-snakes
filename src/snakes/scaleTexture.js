import * as THREE from 'three';

function hexToRgb(hex) {
  const n = parseInt(hex.replace('#', ''), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function mixRgb(a, b, t) {
  return [
    Math.round(a[0] + (b[0] - a[0]) * t),
    Math.round(a[1] + (b[1] - a[1]) * t),
    Math.round(a[2] + (b[2] - a[2]) * t)
  ];
}

function rgbStr(c) {
  return `rgb(${c[0]},${c[1]},${c[2]})`;
}

// Deterministic pseudo-random for crisp organic scale variation
function hash2(x, y) {
  const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
  return s - Math.floor(s);
}

/**
 * Generates high-detail 512x512 procedural reptile scale albedo, bump/normal, and roughness maps.
 * UV convention:
 * - U wraps around circumference (0.0 & 1.0 = dorsal spine, 0.5 = ventral belly)
 * - V runs along length of the snake
 */
export function createSnakeScaleTextures(species) {
  const W = 512;
  const H = 512;

  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = W;
  colorCanvas.height = H;
  const cCtx = colorCanvas.getContext('2d');

  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = W;
  bumpCanvas.height = H;
  const bCtx = bumpCanvas.getContext('2d');

  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = W;
  roughCanvas.height = H;
  const rCtx = roughCanvas.getContext('2d');

  const baseRgb = hexToRgb(species.colors.base);
  const secRgb = hexToRgb(species.colors.secondary);
  const accRgb = hexToRgb(species.colors.accent);
  const bellyRgb = hexToRgb(species.colors.belly);

  // Fill dark crevice base
  cCtx.fillStyle = rgbStr(mixRgb(secRgb, [10, 10, 10], 0.45));
  cCtx.fillRect(0, 0, W, H);
  bCtx.fillStyle = '#202020';
  bCtx.fillRect(0, 0, W, H);
  rCtx.fillStyle = '#cfcfcf';
  rCtx.fillRect(0, 0, W, H);

  // Scale grid parameters: ~26 rows around body, ~34 rows along segment repeat
  const cols = 28;
  const rows = 36;
  const dx = W / cols;
  const dy = H / rows;

  for (let row = -1; row <= rows + 1; row++) {
    const vNorm = (row / rows + 1) % 1;
    for (let col = -1; col <= cols + 1; col++) {
      const offsetX = (row % 2) * (dx * 0.5);
      const cx = col * dx + offsetX;
      const cy = row * dy;
      const uNorm = ((cx / W) % 1 + 1) % 1;

      // Distance from dorsal midline (0 or 1) vs belly (0.5)
      const bellyDist = Math.abs(uNorm - 0.5) * 2; // 0 at belly, 1 at spine
      const isBelly = bellyDist < 0.24;

      const jitter = (hash2(col + 11, row + 23) - 0.5) * 0.14;

      let scaleColor;
      if (isBelly) {
        const band = Math.sin(vNorm * Math.PI * 2 * 12) * 0.5 + 0.5;
        scaleColor = mixRgb(bellyRgb, accRgb, 0.08 + band * 0.12);
      } else {
        // Species-specific pattern formula
        const angle = (uNorm - 0.5) * Math.PI * 2;
        const dorsalFactor = Math.cos(angle) * 0.5 + 0.5; // 1 on top back, 0 on belly
        let p = 0;

        if (species.patternType === 'blotched') {
          // Titanoboa mottled river blotches
          const wave = Math.sin(vNorm * Math.PI * 10 + Math.cos(uNorm * Math.PI * 4) * 1.4);
          const wave2 = Math.cos(vNorm * Math.PI * 18 - uNorm * Math.PI * 6);
          p = wave * 0.65 + wave2 * 0.35;
        } else if (species.patternType === 'diamonds') {
          // Vasuki Indicus bold diamond saddles
          const d1 = Math.abs(((vNorm * 6) % 1) - 0.5) * 2;
          const d2 = Math.abs(uNorm - 0.5) * 2;
          const diamond = d1 + (1 - d2) * 0.85;
          p = diamond > 1.08 ? -0.75 : diamond > 0.88 ? 0.7 : 0.15;
        } else if (species.patternType === 'saddles') {
          // Yurlunggur broad earthy saddles + olive rings
          const band = Math.sin(vNorm * Math.PI * 8);
          p = band > 0.25 ? -0.65 : band > -0.1 ? 0.6 : 0.1;
        } else if (species.patternType === 'rings') {
          // Wonambi dappled Rainbow-Serpent ocelli
          const cellV = ((vNorm * 7) % 1) - 0.5;
          const cellU = ((uNorm * 4) % 1) - 0.5;
          const dist = Math.hypot(cellV, cellU);
          p = dist < 0.22 ? 0.8 : dist < 0.36 ? -0.8 : 0.05;
        } else {
          // Eoconstrictor sleek Messel iridescent chevrons
          const chev = Math.sin(vNorm * Math.PI * 14 + Math.abs(uNorm - 0.5) * 9);
          p = chev * 0.7;
        }

        if (p < -0.25) {
          scaleColor = mixRgb(baseRgb, secRgb, Math.min(1, (-p) * 1.05));
        } else if (p > 0.25) {
          scaleColor = mixRgb(baseRgb, accRgb, Math.min(1, p * 0.95));
        } else {
          scaleColor = mixRgb(baseRgb, secRgb, 0.22 * (1 - dorsalFactor));
        }

        // Organic per-scale variation
        scaleColor = mixRgb(
          scaleColor,
          jitter > 0 ? accRgb : secRgb,
          Math.abs(jitter)
        );
      }

      // Draw diamond/hexagonal overlapping keeled scale
      const wScale = isBelly ? dx * 1.35 : dx * 0.62;
      const hScale = isBelly ? dy * 0.62 : dy * 0.78;

      const drawScaleShape = (ctx) => {
        ctx.beginPath();
        ctx.moveTo(cx, cy - hScale);
        ctx.quadraticCurveTo(cx + wScale, cy - hScale * 0.15, cx + wScale * 0.78, cy + hScale * 0.65);
        ctx.quadraticCurveTo(cx, cy + hScale * 1.15, cx - wScale * 0.78, cy + hScale * 0.65);
        ctx.quadraticCurveTo(cx - wScale, cy - hScale * 0.15, cx, cy - hScale);
        ctx.closePath();
      };

      // Color pass with subtle rim shadow
      const grad = cCtx.createRadialGradient(
        cx, cy - hScale * 0.15, dx * 0.05,
        cx, cy, Math.max(wScale, hScale) * 1.15
      );
      grad.addColorStop(0, rgbStr(mixRgb(scaleColor, [255, 252, 235], 0.14)));
      grad.addColorStop(0.68, rgbStr(scaleColor));
      grad.addColorStop(1, rgbStr(mixRgb(scaleColor, [8, 10, 8], 0.52)));

      cCtx.fillStyle = grad;
      drawScaleShape(cCtx);
      cCtx.fill();

      // Bump pass (domed scale + central keel ridge for realistic light catch!)
      const bGrad = bCtx.createRadialGradient(cx, cy, 1, cx, cy, Math.max(wScale, hScale));
      bGrad.addColorStop(0, '#f0f0f0');
      bGrad.addColorStop(0.7, '#999999');
      bGrad.addColorStop(1, '#2a2a2a');
      bCtx.fillStyle = bGrad;
      drawScaleShape(bCtx);
      bCtx.fill();

      if (!isBelly) {
        // Keeled dorsal scale ridge
        bCtx.strokeStyle = '#ffffff';
        bCtx.lineWidth = 1.4;
        bCtx.beginPath();
        bCtx.moveTo(cx, cy - hScale * 0.65);
        bCtx.lineTo(cx, cy + hScale * 0.7);
        bCtx.stroke();
      }

      // Roughness pass (glossy scale center, matte seam)
      rCtx.fillStyle = isBelly ? '#686868' : species.iridescence > 0.6 ? '#323232' : '#4a4a4a';
      drawScaleShape(rCtx);
      rCtx.fill();
    }
  }

  const map = new THREE.CanvasTexture(colorCanvas);
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(1, 7);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 4;

  const bumpMap = new THREE.CanvasTexture(bumpCanvas);
  bumpMap.wrapS = THREE.RepeatWrapping;
  bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.repeat.set(1, 7);
  bumpMap.anisotropy = 4;

  const roughnessMap = new THREE.CanvasTexture(roughCanvas);
  roughnessMap.wrapS = THREE.RepeatWrapping;
  roughnessMap.wrapT = THREE.RepeatWrapping;
  roughnessMap.repeat.set(1, 7);

  return { map, bumpMap, roughnessMap };
}
