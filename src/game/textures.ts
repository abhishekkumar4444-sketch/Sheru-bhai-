import * as THREE from 'three';

export interface ProceduralTextureSet {
  asphalt: THREE.CanvasTexture;
  asphaltRoughness: THREE.CanvasTexture;
  sidewalk: THREE.CanvasTexture;
  grass: THREE.CanvasTexture;
  plazaTile: THREE.CanvasTexture;
  contactShadow: THREE.CanvasTexture;
  shirtFabric: THREE.CanvasTexture;
  pantsFabric: THREE.CanvasTexture;
  khakiUniform: THREE.CanvasTexture;
  humanFace: THREE.CanvasTexture;
  policeDecal: THREE.CanvasTexture;
  facades: THREE.CanvasTexture[];
  signs: Record<string, THREE.CanvasTexture>;
  dispose: () => void;
}

function makeCanvas(width: number, height: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;
  return [canvas, ctx];
}

function finalizeTexture(
  canvas: HTMLCanvasElement,
  options: {
    repeatX?: number;
    repeatY?: number;
    maxAnisotropy: number;
    isColor?: boolean;
  },
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = options.isColor === false ? THREE.NoColorSpace : THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  if (options.repeatX || options.repeatY) {
    tex.repeat.set(options.repeatX ?? 1, options.repeatY ?? 1);
  }
  tex.anisotropy = Math.min(options.maxAnisotropy, 4);
  tex.needsUpdate = true;
  return tex;
}

function createAsphaltTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(256, 256);
  ctx.fillStyle = '#2d3239';
  ctx.fillRect(0, 0, 256, 256);

  // Fine multi-scale mineral aggregate grain
  for (let i = 0; i < 6500; i++) {
    const x = Math.random() * 256;
    const y = Math.random() * 256;
    const v = 34 + Math.floor(Math.random() * 38);
    ctx.fillStyle = `rgb(${v},${v + 2},${v + 5})`;
    ctx.fillRect(x, y, i % 5 === 0 ? 3 : 2, i % 5 === 0 ? 2 : 2);
  }

  // Subtle polished wheel-rut tracks & center wear
  const trackGradL = ctx.createLinearGradient(32, 0, 96, 0);
  trackGradL.addColorStop(0, 'rgba(18, 21, 26, 0)');
  trackGradL.addColorStop(0.5, 'rgba(18, 21, 26, 0.28)');
  trackGradL.addColorStop(1, 'rgba(18, 21, 26, 0)');
  ctx.fillStyle = trackGradL;
  ctx.fillRect(32, 0, 64, 256);

  const trackGradR = ctx.createLinearGradient(160, 0, 224, 0);
  trackGradR.addColorStop(0, 'rgba(18, 21, 26, 0)');
  trackGradR.addColorStop(0.5, 'rgba(18, 21, 26, 0.28)');
  trackGradR.addColorStop(1, 'rgba(18, 21, 26, 0)');
  ctx.fillStyle = trackGradR;
  ctx.fillRect(160, 0, 64, 256);

  // Very subtle tar crack sealing lines
  ctx.strokeStyle = 'rgba(20, 22, 26, 0.55)';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(22, 30);
  ctx.lineTo(48, 72);
  ctx.lineTo(39, 128);
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(212, 145);
  ctx.lineTo(188, 186);
  ctx.lineTo(196, 232);
  ctx.stroke();

  return finalizeTexture(canvas, { repeatX: 1, repeatY: 1, maxAnisotropy });
}

function createAsphaltRoughnessTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(128, 128);
  // Base high roughness (light gray)
  ctx.fillStyle = '#dadada';
  ctx.fillRect(0, 0, 128, 128);

  // Slightly smoother worn tire paths (darker = shinier in sunlight)
  ctx.fillStyle = '#aeaeae';
  ctx.fillRect(18, 0, 26, 128);
  ctx.fillRect(84, 0, 26, 128);

  for (let i = 0; i < 2000; i++) {
    const x = Math.random() * 128;
    const y = Math.random() * 128;
    const v = 165 + Math.floor(Math.random() * 75);
    ctx.fillStyle = `rgb(${v},${v},${v})`;
    ctx.fillRect(x, y, 2, 2);
  }

  return finalizeTexture(canvas, {
    repeatX: 1,
    repeatY: 1,
    maxAnisotropy,
    isColor: false,
  });
}

function createShirtFabricTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(128, 128);
  // Neutral bright base so material.color tints cleanly for every outfit in the Style Shop
  ctx.fillStyle = '#ededed';
  ctx.fillRect(0, 0, 128, 128);

  // Crisp woven cotton twill lines
  for (let y = 0; y < 128; y += 2) {
    ctx.fillStyle = y % 4 === 0 ? 'rgba(0,0,0,0.045)' : 'rgba(255,255,255,0.05)';
    ctx.fillRect(0, y, 128, 1);
  }
  for (let x = 0; x < 128; x += 4) {
    ctx.fillStyle = 'rgba(0,0,0,0.025)';
    ctx.fillRect(x, 0, 1, 128);
  }

  // Soft vertical button placket seam + subtle natural fold shading
  ctx.fillStyle = 'rgba(0,0,0,0.12)';
  ctx.fillRect(62, 0, 4, 128);
  ctx.fillStyle = 'rgba(255,255,255,0.22)';
  for (let y = 16; y < 120; y += 22) {
    ctx.beginPath();
    ctx.arc(64, y, 2.2, 0, Math.PI * 2);
    ctx.fill();
  }

  return finalizeTexture(canvas, { repeatX: 1, repeatY: 1, maxAnisotropy });
}

function createPantsFabricTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(128, 128);
  ctx.fillStyle = '#e8e8e8';
  ctx.fillRect(0, 0, 128, 128);

  // Diagonal denim/chino twill grain
  ctx.strokeStyle = 'rgba(0,0,0,0.055)';
  ctx.lineWidth = 1;
  for (let i = -128; i < 256; i += 4) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i + 128, 128);
    ctx.stroke();
  }

  // Subtle fabric crease shading
  for (let i = 0; i < 400; i++) {
    const x = Math.random() * 128;
    const y = Math.random() * 128;
    ctx.fillStyle = Math.random() > 0.5 ? 'rgba(0,0,0,0.035)' : 'rgba(255,255,255,0.03)';
    ctx.fillRect(x, y, 4, 2);
  }

  return finalizeTexture(canvas, { repeatX: 1, repeatY: 1, maxAnisotropy });
}

function createKhakiUniformTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(256, 256);
  // Authentic warm Indian khaki uniform base
  ctx.fillStyle = '#b49762';
  ctx.fillRect(0, 0, 256, 256);

  // Cotton twill texture
  for (let y = 0; y < 256; y += 3) {
    ctx.fillStyle = y % 6 === 0 ? 'rgba(60,42,18,0.06)' : 'rgba(255,240,200,0.05)';
    ctx.fillRect(0, y, 256, 1);
  }

  // Center shirt placket & brass buttons
  ctx.fillStyle = 'rgba(58, 42, 18, 0.25)';
  ctx.fillRect(122, 0, 12, 256);
  ctx.fillStyle = '#d4a644';
  for (let y = 42; y < 236; y += 38) {
    ctx.beginPath();
    ctx.arc(128, y, 4.5, 0, Math.PI * 2);
    ctx.fill();
  }

  // Dual flap chest pockets
  const drawPocket = (px: number) => {
    ctx.fillStyle = 'rgba(50, 36, 16, 0.14)';
    ctx.fillRect(px, 68, 58, 56);
    ctx.strokeStyle = 'rgba(58, 42, 18, 0.45)';
    ctx.lineWidth = 2;
    ctx.strokeRect(px, 68, 58, 56);
    // Flap
    ctx.fillStyle = '#a68953';
    ctx.fillRect(px - 1, 66, 60, 20);
    ctx.strokeRect(px - 1, 66, 60, 20);
    // Pocket button
    ctx.fillStyle = '#d4a644';
    ctx.beginPath();
    ctx.arc(px + 29, 77, 3, 0, Math.PI * 2);
    ctx.fill();
  };
  drawPocket(42);
  drawPocket(156);

  // Subtle shoulder yoke seam
  ctx.strokeStyle = 'rgba(58, 42, 18, 0.35)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, 30);
  ctx.lineTo(256, 30);
  ctx.stroke();

  return finalizeTexture(canvas, { repeatX: 1, repeatY: 1, maxAnisotropy });
}

function createHumanFaceTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(256, 256);
  // Warm natural South Asian adult male skin tone gradient
  const skinGrad = ctx.createLinearGradient(0, 0, 0, 256);
  skinGrad.addColorStop(0, '#c68a5e');
  skinGrad.addColorStop(0.55, '#bd8054');
  skinGrad.addColorStop(1, '#a96f48');
  ctx.fillStyle = skinGrad;
  ctx.fillRect(0, 0, 256, 256);

  // Soft cheek/forehead warmth & subtle pore variation
  for (let i = 0; i < 900; i++) {
    const x = Math.random() * 256;
    const y = Math.random() * 256;
    ctx.fillStyle = Math.random() > 0.5 ? 'rgba(255,215,180,0.045)' : 'rgba(80,40,18,0.045)';
    ctx.fillRect(x, y, 2, 2);
  }

  // Note: Three.js SphereGeometry centers u = 0.25 on +X, u = 0.5 on -Z, u = 0.75 on -X.
  // We rotate our face sphere by -Math.PI/2 around Y so u = 0.5 faces +Z directly!
  const cx = 128;

  // Forehead soft highlight
  const fGlow = ctx.createRadialGradient(cx, 78, 6, cx, 78, 42);
  fGlow.addColorStop(0, 'rgba(255, 224, 194, 0.24)');
  fGlow.addColorStop(1, 'rgba(255, 224, 194, 0)');
  ctx.fillStyle = fGlow;
  ctx.fillRect(72, 34, 112, 86);

  // Soft orbital shadows around eyes
  ctx.fillStyle = 'rgba(72, 38, 22, 0.22)';
  ctx.beginPath();
  ctx.ellipse(cx - 22, 118, 16, 10, 0, 0, Math.PI * 2);
  ctx.ellipse(cx + 22, 118, 16, 10, 0, 0, Math.PI * 2);
  ctx.fill();

  // Natural eyes (whites, dark iris, bright catchlight)
  const drawEye = (ex: number) => {
    ctx.fillStyle = '#ede8e2';
    ctx.beginPath();
    ctx.ellipse(ex, 118, 9.5, 5.2, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#241710';
    ctx.beginPath();
    ctx.arc(ex, 118, 4.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#0c0806';
    ctx.beginPath();
    ctx.arc(ex, 118, 2.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.beginPath();
    ctx.arc(ex - 1.4, 116.6, 1.1, 0, Math.PI * 2);
    ctx.fill();
    // Upper lash line
    ctx.strokeStyle = '#1b130f';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.ellipse(ex, 117.2, 9.8, 4.8, 0, Math.PI * 1.08, Math.PI * 1.92);
    ctx.stroke();
  };
  drawEye(cx - 21);
  drawEye(cx + 21);

  // Sculpted natural dark eyebrows
  ctx.strokeStyle = '#1d1612';
  ctx.lineWidth = 5;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(cx - 33, 105);
  ctx.quadraticCurveTo(cx - 21, 99, cx - 10, 104);
  ctx.moveTo(cx + 10, 104);
  ctx.quadraticCurveTo(cx + 21, 99, cx + 33, 105);
  ctx.stroke();

  // Subtle nose bridge highlight & sides
  ctx.fillStyle = 'rgba(255, 224, 195, 0.22)';
  ctx.fillRect(cx - 3, 118, 6, 28);
  ctx.fillStyle = 'rgba(84, 46, 24, 0.24)';
  ctx.beginPath();
  ctx.ellipse(cx - 5, 146, 4, 2.5, 0, 0, Math.PI * 2);
  ctx.ellipse(cx + 5, 146, 4, 2.5, 0, 0, Math.PI * 2);
  ctx.fill();

  // Light natural stubble shading along jaw & chin
  const stubble = ctx.createRadialGradient(cx, 178, 8, cx, 178, 56);
  stubble.addColorStop(0, 'rgba(32, 22, 16, 0.26)');
  stubble.addColorStop(1, 'rgba(32, 22, 16, 0)');
  ctx.fillStyle = stubble;
  ctx.fillRect(cx - 60, 146, 120, 72);

  // Natural lip line
  ctx.fillStyle = '#8b4e43';
  ctx.beginPath();
  ctx.ellipse(cx, 167, 13, 3.6, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(54, 24, 18, 0.6)';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(cx - 12, 166.5);
  ctx.quadraticCurveTo(cx, 168.5, cx + 12, 166.5);
  ctx.stroke();

  // Subtle cheek warmth
  ctx.fillStyle = 'rgba(182, 92, 68, 0.14)';
  ctx.beginPath();
  ctx.ellipse(cx - 30, 138, 12, 7, 0, 0, Math.PI * 2);
  ctx.ellipse(cx + 30, 138, 12, 7, 0, 0, Math.PI * 2);
  ctx.fill();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.min(maxAnisotropy, 4);
  tex.needsUpdate = true;
  return tex;
}

function createPoliceDecalTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(256, 96);
  ctx.clearRect(0, 0, 256, 96);

  // Subtle fictional navy/gold door stripe banner
  ctx.fillStyle = '#142942';
  ctx.fillRect(0, 14, 256, 68);
  ctx.fillStyle = '#e6b43a';
  ctx.fillRect(0, 10, 256, 5);
  ctx.fillRect(0, 81, 256, 5);

  // Fictional shield emblem on left
  ctx.fillStyle = '#e6b43a';
  ctx.beginPath();
  ctx.moveTo(36, 22);
  ctx.lineTo(54, 28);
  ctx.lineTo(50, 56);
  ctx.lineTo(36, 70);
  ctx.lineTo(22, 56);
  ctx.lineTo(18, 28);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#142942';
  ctx.font = '800 18px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('★', 36, 45);

  ctx.fillStyle = '#ffffff';
  ctx.font = '800 28px Arial, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('NAGAR', 66, 40);
  ctx.fillStyle = '#facc15';
  ctx.font = '700 22px Arial, sans-serif';
  ctx.fillText('PATROL', 66, 65);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.min(maxAnisotropy, 4);
  tex.needsUpdate = true;
  return tex;
}

function createSidewalkTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(256, 256);
  ctx.fillStyle = '#c8c0b2';
  ctx.fillRect(0, 0, 256, 256);

  const step = 64;
  for (let y = 0; y < 256; y += step) {
    for (let x = 0; x < 256; x += step) {
      const shade = 186 + Math.floor(Math.random() * 22);
      ctx.fillStyle = `rgb(${shade}, ${shade - 7}, ${shade - 18})`;
      ctx.fillRect(x + 2, y + 2, step - 4, step - 4);
    }
  }

  // Subtle grout lines
  ctx.strokeStyle = '#9a9184';
  ctx.lineWidth = 3;
  for (let i = 0; i <= 256; i += step) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i, 256);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(0, i);
    ctx.lineTo(256, i);
    ctx.stroke();
  }

  return finalizeTexture(canvas, { repeatX: 1, repeatY: 1, maxAnisotropy });
}

function createGrassTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(256, 256);
  ctx.fillStyle = '#6f8e51';
  ctx.fillRect(0, 0, 256, 256);

  for (let i = 0; i < 3200; i++) {
    const x = Math.random() * 256;
    const y = Math.random() * 256;
    const pick = Math.random();
    if (pick < 0.45) ctx.fillStyle = '#607f44';
    else if (pick < 0.8) ctx.fillStyle = '#7e9c5a';
    else ctx.fillStyle = '#92a264';
    ctx.fillRect(x, y, 2 + Math.random() * 2, 2 + Math.random() * 2);
  }

  return finalizeTexture(canvas, { repeatX: 28, repeatY: 28, maxAnisotropy });
}

function createPlazaTileTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(256, 256);
  ctx.fillStyle = '#d4c3a7';
  ctx.fillRect(0, 0, 256, 256);

  const cell = 64;
  for (let y = 0; y < 256; y += cell) {
    for (let x = 0; x < 256; x += cell) {
      const alt = ((x + y) / cell) % 2 === 0;
      ctx.fillStyle = alt ? '#ccb796' : '#dfd1b8';
      ctx.fillRect(x + 2, y + 2, cell - 4, cell - 4);
    }
  }
  ctx.strokeStyle = '#9f8b6d';
  ctx.lineWidth = 2;
  for (let i = 0; i <= 256; i += cell) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i, 256);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, i);
    ctx.lineTo(256, i);
    ctx.stroke();
  }
  return finalizeTexture(canvas, { repeatX: 3, repeatY: 3, maxAnisotropy });
}

function createContactShadowTexture(): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(128, 128);
  const grad = ctx.createRadialGradient(64, 64, 8, 64, 64, 60);
  grad.addColorStop(0, 'rgba(10, 12, 16, 0.58)');
  grad.addColorStop(0.55, 'rgba(10, 12, 16, 0.25)');
  grad.addColorStop(1, 'rgba(10, 12, 16, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

interface FacadeStyle {
  wall: string;
  trim: string;
  windowColor: string;
  windowFrame: string;
  cols: number;
  rows: number;
  hasBalcony: boolean;
  accentBand: string;
}

function createFacadeTexture(style: FacadeStyle, maxAnisotropy: number): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(256, 256);

  // Base plastered wall
  ctx.fillStyle = style.wall;
  ctx.fillRect(0, 0, 256, 256);

  // Subtle vertical plaster weathering
  for (let i = 0; i < 650; i++) {
    const x = Math.random() * 256;
    const y = Math.random() * 256;
    ctx.fillStyle = Math.random() > 0.5 ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.05)';
    ctx.fillRect(x, y, 6 + Math.random() * 8, 3);
  }

  // Horizontal cornice / floor separator bands
  const rowH = 256 / style.rows;
  const colW = 256 / style.cols;

  for (let r = 0; r < style.rows; r++) {
    const bandY = Math.round(r * rowH);
    ctx.fillStyle = style.trim;
    ctx.fillRect(0, bandY, 256, 6);

    if (r === style.rows - 1) {
      // Subtle painted band near ground level
      ctx.fillStyle = style.accentBand;
      ctx.fillRect(0, bandY + 6, 256, 8);
    }

    for (let c = 0; c < style.cols; c++) {
      const wx = Math.round(c * colW + colW * 0.2);
      const ww = Math.round(colW * 0.6);
      const wy = Math.round(bandY + rowH * 0.25);
      const wh = Math.round(rowH * 0.52);

      // Frame recess
      ctx.fillStyle = style.windowFrame;
      ctx.fillRect(wx - 3, wy - 3, ww + 6, wh + 6);

      // Window glass gradient
      const glassGrad = ctx.createLinearGradient(wx, wy, wx + ww, wy + wh);
      glassGrad.addColorStop(0, style.windowColor);
      glassGrad.addColorStop(0.55, '#1f3347');
      glassGrad.addColorStop(1, '#121f2d');
      ctx.fillStyle = glassGrad;
      ctx.fillRect(wx, wy, ww, wh);

      // Subtle sky reflection diagonal
      ctx.fillStyle = 'rgba(210, 232, 255, 0.22)';
      ctx.beginPath();
      ctx.moveTo(wx, wy);
      ctx.lineTo(wx + ww * 0.55, wy);
      ctx.lineTo(wx, wy + wh * 0.6);
      ctx.closePath();
      ctx.fill();

      // Mullion divider
      ctx.fillStyle = style.windowFrame;
      ctx.fillRect(wx + Math.floor(ww / 2) - 1, wy, 2, wh);
      ctx.fillRect(wx, wy + Math.floor(wh * 0.52), ww, 2);

      // Concrete sunshade / chajja above each window (iconic Indian architecture)
      ctx.fillStyle = style.trim;
      ctx.fillRect(wx - 5, wy - 7, ww + 10, 5);
      ctx.fillStyle = 'rgba(0,0,0,0.22)';
      ctx.fillRect(wx - 3, wy - 2, ww + 6, 3);

      // Optional thin balcony railing
      if (style.hasBalcony && r < style.rows - 1) {
        ctx.fillStyle = 'rgba(28, 32, 38, 0.45)';
        ctx.fillRect(wx - 4, wy + wh + 2, ww + 8, 4);
      }
    }
  }

  return finalizeTexture(canvas, { repeatX: 1, repeatY: 1, maxAnisotropy });
}

function createSignTexture(
  title: string,
  subtitle: string,
  bgColor: string,
  textColor: string,
  accentColor: string,
  maxAnisotropy: number,
): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(512, 160);
  ctx.fillStyle = bgColor;
  ctx.fillRect(0, 0, 512, 160);

  // Border trim
  ctx.strokeStyle = accentColor;
  ctx.lineWidth = 10;
  ctx.strokeRect(8, 8, 496, 144);

  ctx.fillStyle = textColor;
  ctx.font = '800 58px "Barlow Condensed", Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(title, 256, 66);

  ctx.fillStyle = accentColor;
  ctx.font = '600 24px "Plus Jakarta Sans", Arial, sans-serif';
  ctx.fillText(subtitle, 256, 118);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.min(maxAnisotropy, 4);
  tex.needsUpdate = true;
  return tex;
}

export function createProceduralTextures(maxAnisotropy: number): ProceduralTextureSet {
  const asphalt = createAsphaltTexture(maxAnisotropy);
  const asphaltRoughness = createAsphaltRoughnessTexture(maxAnisotropy);
  const sidewalk = createSidewalkTexture(maxAnisotropy);
  const grass = createGrassTexture(maxAnisotropy);
  const plazaTile = createPlazaTileTexture(maxAnisotropy);
  const contactShadow = createContactShadowTexture();
  const shirtFabric = createShirtFabricTexture(maxAnisotropy);
  const pantsFabric = createPantsFabricTexture(maxAnisotropy);
  const khakiUniform = createKhakiUniformTexture(maxAnisotropy);
  const humanFace = createHumanFaceTexture(maxAnisotropy);
  const policeDecal = createPoliceDecalTexture(maxAnisotropy);

  const facadeStyles: FacadeStyle[] = [
    // Warm sandstone cream
    {
      wall: '#dfccb0',
      trim: '#b69c7a',
      windowColor: '#486c8a',
      windowFrame: '#e9dfd0',
      cols: 4,
      rows: 4,
      hasBalcony: true,
      accentBand: '#c46a3b',
    },
    // Terracotta coral
    {
      wall: '#c97b5d',
      trim: '#e4d5c3',
      windowColor: '#446883',
      windowFrame: '#efe4d6',
      cols: 3,
      rows: 4,
      hasBalcony: true,
      accentBand: '#8c4b34',
    },
    // Coastal teal-slate concrete
    {
      wall: '#7ea1a3',
      trim: '#d9dfdd',
      windowColor: '#375870',
      windowFrame: '#e8eeec',
      cols: 4,
      rows: 5,
      hasBalcony: false,
      accentBand: '#3f5f64',
    },
    // Mustard ochre stucco
    {
      wall: '#d8b26a',
      trim: '#f0e2c6',
      windowColor: '#3f5f78',
      windowFrame: '#ede0c8',
      cols: 3,
      rows: 3,
      hasBalcony: true,
      accentBand: '#9e6c2a',
    },
    // Modern cool stone office tower
    {
      wall: '#b8c0c7',
      trim: '#69747e',
      windowColor: '#5680a1',
      windowFrame: '#33414f',
      cols: 5,
      rows: 5,
      hasBalcony: false,
      accentBand: '#2e506b',
    },
    // Soft blush plaster residential
    {
      wall: '#d8b3a6',
      trim: '#efe3dc',
      windowColor: '#4b6c85',
      windowFrame: '#f2e8e2',
      cols: 4,
      rows: 4,
      hasBalcony: true,
      accentBand: '#8f594c',
    },
  ];

  const facades = facadeStyles.map((style) => createFacadeTexture(style, maxAnisotropy));

  const signs: Record<string, THREE.CanvasTexture> = {
    chai: createSignTexture('CHAI CORNER', 'TEA · SNACKS · ADDA', '#1e2c26', '#f7ead0', '#e8a238', maxAnisotropy),
    bazaar: createSignTexture('SUPER BAZAAR', 'GROCERY & DAILY NEEDS', '#7d2922', '#fff4e4', '#f4c056', maxAnisotropy),
    cinema: createSignTexture('SHERU TALKIES', 'CINEMA & PALACE', '#1b2738', '#f6efe2', '#e05845', maxAnisotropy),
    medical: createSignTexture('CITY MEDICAL', 'PHARMACY · 24 HRS', '#f2f5f4', '#165a4a', '#23947a', maxAnisotropy),
    bakery: createSignTexture('ROYAL BAKERY', 'FRESH BREAD & CAKES', '#4a2b20', '#fff0d9', '#f0a94f', maxAnisotropy),
    garage: createSignTexture('BHAI GARAGE', 'REPAIRS & SERVICE', '#222831', '#f1f5f9', '#f08a24', maxAnisotropy),
    mechanic: createSignTexture('MECHANIC BAY', 'REPAIR · WASH · SERVICE', '#0f2933', '#e0f7fa', '#22d3ee', maxAnisotropy),
    chowk: createSignTexture('SHERU CHOWK', 'OLD CITY DISTRICT', '#1f2933', '#f8edd8', '#e59a32', maxAnisotropy),
    park: createSignTexture('CITY PARK', 'GARDENS · FOUNTAIN · WALK', '#1d3a24', '#f2f7ef', '#86cf6b', maxAnisotropy),
    safehouse: createSignTexture('SAFE HOUSE', "SHERU BHAI'S VILLA", '#1c2026', '#f9efd6', '#e0b048', maxAnisotropy),
    petrol: createSignTexture('PETROL STATION', 'FUEL · 24 HRS SERVICE', '#8f1f1b', '#fff5ea', '#f5c249', maxAnisotropy),
  };

  return {
    asphalt,
    asphaltRoughness,
    sidewalk,
    grass,
    plazaTile,
    contactShadow,
    shirtFabric,
    pantsFabric,
    khakiUniform,
    humanFace,
    policeDecal,
    facades,
    signs,
    dispose: () => {
      asphalt.dispose();
      asphaltRoughness.dispose();
      sidewalk.dispose();
      grass.dispose();
      plazaTile.dispose();
      contactShadow.dispose();
      shirtFabric.dispose();
      pantsFabric.dispose();
      khakiUniform.dispose();
      humanFace.dispose();
      policeDecal.dispose();
      facades.forEach((f) => f.dispose());
      Object.values(signs).forEach((s) => s.dispose());
    },
  };
}
