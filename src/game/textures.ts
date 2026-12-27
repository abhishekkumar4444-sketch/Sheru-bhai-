import * as THREE from 'three';

export interface ProceduralTextureSet {
  asphalt: THREE.CanvasTexture;
  sidewalk: THREE.CanvasTexture;
  grass: THREE.CanvasTexture;
  plazaTile: THREE.CanvasTexture;
  contactShadow: THREE.CanvasTexture;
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
  ctx.fillStyle = '#333840';
  ctx.fillRect(0, 0, 256, 256);

  // Subtle aggregate grain for realistic road texture at low memory cost
  for (let i = 0; i < 4200; i++) {
    const x = Math.random() * 256;
    const y = Math.random() * 256;
    const v = 38 + Math.floor(Math.random() * 34);
    ctx.fillStyle = `rgb(${v},${v + 2},${v + 6})`;
    ctx.fillRect(x, y, 2, 2);
  }

  // Slight weathered tire tracks
  ctx.fillStyle = 'rgba(20, 23, 28, 0.22)';
  ctx.fillRect(42, 0, 44, 256);
  ctx.fillRect(170, 0, 44, 256);

  return finalizeTexture(canvas, { repeatX: 1, repeatY: 1, maxAnisotropy });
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
  const sidewalk = createSidewalkTexture(maxAnisotropy);
  const grass = createGrassTexture(maxAnisotropy);
  const plazaTile = createPlazaTileTexture(maxAnisotropy);
  const contactShadow = createContactShadowTexture();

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
    chowk: createSignTexture('SHERU CHOWK', 'OLD CITY DISTRICT', '#1f2933', '#f8edd8', '#e59a32', maxAnisotropy),
    park: createSignTexture('CITY PARK', 'GARDENS · FOUNTAIN · WALK', '#1d3a24', '#f2f7ef', '#86cf6b', maxAnisotropy),
    safehouse: createSignTexture('SAFE HOUSE', "SHERU BHAI'S VILLA", '#1c2026', '#f9efd6', '#e0b048', maxAnisotropy),
    petrol: createSignTexture('PETROL STATION', 'FUEL · 24 HRS SERVICE', '#8f1f1b', '#fff5ea', '#f5c249', maxAnisotropy),
  };

  return {
    asphalt,
    sidewalk,
    grass,
    plazaTile,
    contactShadow,
    facades,
    signs,
    dispose: () => {
      asphalt.dispose();
      sidewalk.dispose();
      grass.dispose();
      plazaTile.dispose();
      contactShadow.dispose();
      facades.forEach((f) => f.dispose());
      Object.values(signs).forEach((s) => s.dispose());
    },
  };
}
