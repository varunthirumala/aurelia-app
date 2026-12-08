import * as THREE from 'three';

export interface ProceduralTexturePack {
  templeFloor: THREE.CanvasTexture;
  bridgeWood: THREE.CanvasTexture;
  cavernFloor: THREE.CanvasTexture;
  citadelFloor: THREE.CanvasTexture;
  stoneWall: THREE.CanvasTexture;
  bark: THREE.CanvasTexture;
  water: THREE.CanvasTexture;
  coinFace: THREE.CanvasTexture;
  contactShadow: THREE.CanvasTexture;
  particleGlow: THREE.CanvasTexture;
  dispose: () => void;
}

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  return [canvas, ctx];
}

function finishTexture(
  canvas: HTMLCanvasElement,
  anisotropy: number,
  repeatX = 1,
  repeatY = 1,
  isColor = true,
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  if (isColor) {
    tex.colorSpace = THREE.SRGBColorSpace;
  }
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = anisotropy;
  tex.needsUpdate = true;
  return tex;
}

function createTempleFloorCanvas(): HTMLCanvasElement {
  const [canvas, ctx] = makeCanvas(512, 512);
  ctx.fillStyle = '#3c3a32';
  ctx.fillRect(0, 0, 512, 512);

  // Flagstone masonry blocks
  const rows = 8;
  const cols = 6;
  const bw = 512 / cols;
  const bh = 512 / rows;

  for (let r = 0; r < rows; r++) {
    const offset = (r % 2) * (bw * 0.5);
    for (let c = -1; c <= cols; c++) {
      const x = c * bw + offset;
      const y = r * bh;
      const shade = 128 + ((r * 37 + c * 53) % 34) - 17;
      ctx.fillStyle = `rgb(${shade + 14}, ${shade + 4}, ${shade - 14})`;
      ctx.fillRect(x + 3, y + 3, bw - 6, bh - 6);

      // Subtle bevel highlight
      ctx.fillStyle = 'rgba(255,244,214,0.12)';
      ctx.fillRect(x + 3, y + 3, bw - 6, 4);
      ctx.fillStyle = 'rgba(18,16,12,0.22)';
      ctx.fillRect(x + 3, y + bh - 7, bw - 6, 4);

      // Occasional carved moss patches in joints
      if ((r * 7 + c * 13) % 5 === 0) {
        ctx.fillStyle = 'rgba(54, 108, 62, 0.55)';
        ctx.beginPath();
        ctx.arc(x + 4, y + 4, 8 + ((r + c) % 6), 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  // Subtle carved lane guide inlays (dividing 3 lanes visually)
  const laneDiv1 = Math.floor(512 * 0.345);
  const laneDiv2 = Math.floor(512 * 0.655);
  [laneDiv1, laneDiv2].forEach((lx) => {
    ctx.fillStyle = 'rgba(218, 170, 74, 0.38)';
    ctx.fillRect(lx - 4, 0, 8, 512);
    ctx.fillStyle = 'rgba(55, 42, 24, 0.45)';
    ctx.fillRect(lx - 6, 0, 2, 512);
    ctx.fillRect(lx + 4, 0, 2, 512);
  });

  // Outer carved borders
  ctx.fillStyle = '#5c5240';
  ctx.fillRect(0, 0, 26, 512);
  ctx.fillRect(486, 0, 26, 512);
  ctx.fillStyle = 'rgba(224, 178, 72, 0.32)';
  ctx.fillRect(26, 0, 5, 512);
  ctx.fillRect(481, 0, 5, 512);

  // Fine stone grain noise
  for (let i = 0; i < 4500; i++) {
    const gx = (i * 97) % 512;
    const gy = (i * 59 + Math.floor(i / 512) * 19) % 512;
    ctx.fillStyle = i % 2 === 0 ? 'rgba(0,0,0,0.08)' : 'rgba(255,245,220,0.06)';
    ctx.fillRect(gx, gy, 2, 2);
  }

  return canvas;
}

function createBridgeWoodCanvas(): HTMLCanvasElement {
  const [canvas, ctx] = makeCanvas(512, 512);
  ctx.fillStyle = '#241810';
  ctx.fillRect(0, 0, 512, 512);

  const plankCount = 12;
  const ph = 512 / plankCount;
  for (let i = 0; i < plankCount; i++) {
    const y = i * ph;
    const tone = 104 + ((i * 29) % 28) - 14;
    ctx.fillStyle = `rgb(${tone + 26}, ${tone - 6}, ${tone - 36})`;
    ctx.fillRect(10, y + 3, 492, ph - 6);

    // Wood grain lines
    ctx.strokeStyle = 'rgba(42, 24, 12, 0.28)';
    ctx.lineWidth = 1.5;
    for (let g = 0; g < 5; g++) {
      ctx.beginPath();
      ctx.moveTo(12, y + 6 + g * 7);
      ctx.bezierCurveTo(180, y + 4 + g * 7, 340, y + 10 + g * 7, 500, y + 6 + g * 7);
      ctx.stroke();
    }

    // Iron nails at edges & lane support beams
    [34, 176, 336, 478].forEach((nx) => {
      ctx.fillStyle = '#2d2d30';
      ctx.beginPath();
      ctx.arc(nx, y + ph * 0.5, 4, 0, Math.PI * 2);
      ctx.fill();
    });
  }

  // Longitudinal rope / rail strips
  ctx.fillStyle = '#4f3822';
  ctx.fillRect(0, 0, 20, 512);
  ctx.fillRect(492, 0, 20, 512);

  return canvas;
}

function createCavernFloorCanvas(): HTMLCanvasElement {
  const [canvas, ctx] = makeCanvas(512, 512);
  ctx.fillStyle = '#1b2028';
  ctx.fillRect(0, 0, 512, 512);

  const rows = 8;
  const cols = 6;
  const bw = 512 / cols;
  const bh = 512 / rows;
  for (let r = 0; r < rows; r++) {
    const off = (r % 2) * (bw * 0.5);
    for (let c = -1; c <= cols; c++) {
      const x = c * bw + off;
      const y = r * bh;
      const v = 46 + ((r * 31 + c * 17) % 18);
      ctx.fillStyle = `rgb(${v}, ${v + 8}, ${v + 18})`;
      ctx.fillRect(x + 3, y + 3, bw - 6, bh - 6);
    }
  }

  // Glowing turquoise rune channels along lane dividers
  [Math.floor(512 * 0.345), Math.floor(512 * 0.655)].forEach((lx) => {
    ctx.fillStyle = 'rgba(20, 184, 166, 0.45)';
    ctx.fillRect(lx - 3, 0, 6, 512);
    ctx.fillStyle = 'rgba(153, 246, 228, 0.35)';
    ctx.fillRect(lx - 1, 0, 2, 512);
  });

  return canvas;
}

function createCitadelFloorCanvas(): HTMLCanvasElement {
  const [canvas, ctx] = makeCanvas(512, 512);
  ctx.fillStyle = '#5c4328';
  ctx.fillRect(0, 0, 512, 512);

  const rows = 8;
  const cols = 6;
  const bw = 512 / cols;
  const bh = 512 / rows;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const x = c * bw;
      const y = r * bh;
      const v = 165 + ((r * 19 + c * 43) % 24) - 12;
      ctx.fillStyle = `rgb(${v + 24}, ${v - 2}, ${v - 48})`;
      ctx.fillRect(x + 3, y + 3, bw - 6, bh - 6);
      ctx.strokeStyle = 'rgba(245, 196, 81, 0.35)';
      ctx.lineWidth = 2;
      ctx.strokeRect(x + 7, y + 7, bw - 14, bh - 14);
    }
  }

  // Ornate gold lane lines
  [Math.floor(512 * 0.345), Math.floor(512 * 0.655)].forEach((lx) => {
    ctx.fillStyle = 'rgba(245, 185, 50, 0.72)';
    ctx.fillRect(lx - 4, 0, 8, 512);
  });

  return canvas;
}

function createStoneWallCanvas(): HTMLCanvasElement {
  const [canvas, ctx] = makeCanvas(512, 512);
  ctx.fillStyle = '#47433a';
  ctx.fillRect(0, 0, 512, 512);

  for (let r = 0; r < 8; r++) {
    const y = r * 64;
    const off = (r % 2) * 48;
    for (let c = -1; c < 6; c++) {
      const x = c * 96 + off;
      const s = 92 + ((r * 41 + c * 23) % 26);
      ctx.fillStyle = `rgb(${s + 12}, ${s + 4}, ${s - 8})`;
      ctx.fillRect(x + 3, y + 3, 90, 58);

      // Carved Mesoamerican geometric step-fret relief on alternate rows
      if (r % 3 === 1) {
        ctx.strokeStyle = 'rgba(38, 32, 24, 0.42)';
        ctx.lineWidth = 3;
        ctx.strokeRect(x + 14, y + 14, 68, 36);
        ctx.strokeRect(x + 26, y + 22, 44, 20);
      }
    }
  }

  // Vertical vine streaks
  ctx.fillStyle = 'rgba(42, 92, 50, 0.35)';
  for (let v = 0; v < 7; v++) {
    ctx.fillRect(30 + v * 72, 0, 10 + (v % 3) * 4, 180 + (v * 67) % 280);
  }

  return canvas;
}

function createBarkCanvas(): HTMLCanvasElement {
  const [canvas, ctx] = makeCanvas(256, 256);
  ctx.fillStyle = '#4c3422';
  ctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 64; i++) {
    const x = (i * 17) % 256;
    ctx.fillStyle = i % 3 === 0 ? '#322014' : '#63462f';
    ctx.fillRect(x, 0, 4 + (i % 5), 256);
  }
  // Moss flecks
  for (let i = 0; i < 24; i++) {
    ctx.fillStyle = 'rgba(56, 114, 58, 0.45)';
    ctx.beginPath();
    ctx.arc((i * 43) % 256, (i * 71) % 256, 8 + (i % 8), 0, Math.PI * 2);
    ctx.fill();
  }
  return canvas;
}

function createWaterCanvas(): HTMLCanvasElement {
  const [canvas, ctx] = makeCanvas(256, 256);
  const grad = ctx.createLinearGradient(0, 0, 256, 256);
  grad.addColorStop(0, '#0c6b78');
  grad.addColorStop(0.5, '#138a94');
  grad.addColorStop(1, '#09525e');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);

  // Flowing foam streaks
  ctx.strokeStyle = 'rgba(205, 250, 255, 0.36)';
  ctx.lineWidth = 3;
  for (let i = 0; i < 32; i++) {
    const x = (i * 29) % 256;
    const y = (i * 47) % 256;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + ((i % 3) - 1) * 8, y + 36 + (i % 24));
    ctx.stroke();
  }
  return canvas;
}

function createCoinFaceCanvas(): HTMLCanvasElement {
  const [canvas, ctx] = makeCanvas(256, 256);
  const grad = ctx.createRadialGradient(110, 100, 18, 128, 128, 128);
  grad.addColorStop(0, '#fff3b0');
  grad.addColorStop(0.55, '#f59e0b');
  grad.addColorStop(1, '#b45309');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);

  // Outer carved ring
  ctx.strokeStyle = '#78350f';
  ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.arc(128, 128, 102, 0, Math.PI * 2);
  ctx.stroke();

  // Sun emblem in center
  ctx.fillStyle = '#fef08a';
  ctx.beginPath();
  ctx.arc(128, 128, 38, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#92400e';
  ctx.lineWidth = 6;
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(128 + Math.cos(a) * 44, 128 + Math.sin(a) * 44);
    ctx.lineTo(128 + Math.cos(a) * 84, 128 + Math.sin(a) * 84);
    ctx.stroke();
  }

  return canvas;
}

function createContactShadowCanvas(): HTMLCanvasElement {
  const [canvas, ctx] = makeCanvas(128, 128);
  const grad = ctx.createRadialGradient(64, 64, 8, 64, 64, 60);
  grad.addColorStop(0, 'rgba(0, 0, 0, 0.72)');
  grad.addColorStop(0.55, 'rgba(0, 0, 0, 0.34)');
  grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);
  return canvas;
}

function createParticleGlowCanvas(): HTMLCanvasElement {
  const [canvas, ctx] = makeCanvas(64, 64);
  const grad = ctx.createRadialGradient(32, 32, 2, 32, 32, 30);
  grad.addColorStop(0, 'rgba(255, 255, 255, 1)');
  grad.addColorStop(0.4, 'rgba(255, 235, 180, 0.75)');
  grad.addColorStop(1, 'rgba(255, 190, 80, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 64, 64);
  return canvas;
}

export function createProceduralTexturePack(renderer: THREE.WebGLRenderer): ProceduralTexturePack {
  const maxAniso = Math.min(8, renderer.capabilities.getMaxAnisotropy());

  const templeFloor = finishTexture(createTempleFloorCanvas(), maxAniso, 1, 2);
  const bridgeWood = finishTexture(createBridgeWoodCanvas(), maxAniso, 1, 2);
  const cavernFloor = finishTexture(createCavernFloorCanvas(), maxAniso, 1, 2);
  const citadelFloor = finishTexture(createCitadelFloorCanvas(), maxAniso, 1, 2);
  const stoneWall = finishTexture(createStoneWallCanvas(), maxAniso, 2, 2);
  const bark = finishTexture(createBarkCanvas(), maxAniso, 1, 2);
  const water = finishTexture(createWaterCanvas(), maxAniso, 4, 8);
  const coinFace = finishTexture(createCoinFaceCanvas(), maxAniso, 1, 1);

  const contactShadow = new THREE.CanvasTexture(createContactShadowCanvas());
  contactShadow.colorSpace = THREE.SRGBColorSpace;
  const particleGlow = new THREE.CanvasTexture(createParticleGlowCanvas());
  particleGlow.colorSpace = THREE.SRGBColorSpace;

  return {
    templeFloor,
    bridgeWood,
    cavernFloor,
    citadelFloor,
    stoneWall,
    bark,
    water,
    coinFace,
    contactShadow,
    particleGlow,
    dispose: () => {
      templeFloor.dispose();
      bridgeWood.dispose();
      cavernFloor.dispose();
      citadelFloor.dispose();
      stoneWall.dispose();
      bark.dispose();
      water.dispose();
      coinFace.dispose();
      contactShadow.dispose();
      particleGlow.dispose();
    },
  };
}
