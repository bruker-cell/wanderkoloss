import * as THREE from 'three';
import { GRID_COLS, GRID_ROWS, BIOMES, BUILDINGS, CROPS } from './config.js';
import {
  createGiant3D,
  createToonGradient,
  BACK_BASE_Y,
  TILE_SIZE,
  WORLD_UNITS_PER_DIST,
  getBackSurfaceOffset,
  tileToBackLocal,
  backLocalToTile,
} from './giant3d.js';
import { loadSpritePack, getBuildingSpriteKey } from './sprites.js';

function clamp(v, min, max) {
  return Math.max(min, Math.min(max, v));
}

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function getValleyGroundY(x, z) {
  if (z >= -10) return -0.02;
  const t = clamp((-10 - z) / 76, 0, 1);
  return -0.02 + t * t * 3.8 + Math.sin(x * 0.08) * t * 0.9;
}

function seededRand(seed) {
  const s = Math.sin(seed * 12.9898 + 78.233) * 43758.5453;
  return s - Math.floor(s);
}

function createSunbeamTexture() {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 256;
  const ctx = c.getContext('2d');
  const gX = ctx.createLinearGradient(0, 0, 128, 0);
  gX.addColorStop(0.0, 'rgba(255, 248, 210, 0.0)');
  gX.addColorStop(0.32, 'rgba(255, 248, 210, 0.72)');
  gX.addColorStop(0.55, 'rgba(255, 244, 198, 1.0)');
  gX.addColorStop(0.78, 'rgba(255, 248, 210, 0.52)');
  gX.addColorStop(1.0, 'rgba(255, 248, 210, 0.0)');
  ctx.fillStyle = gX;
  ctx.fillRect(0, 0, 128, 256);

  ctx.globalCompositeOperation = 'destination-in';
  const gY = ctx.createLinearGradient(0, 0, 0, 256);
  gY.addColorStop(0.0, 'rgba(0,0,0,0.0)');
  gY.addColorStop(0.22, 'rgba(0,0,0,0.9)');
  gY.addColorStop(0.75, 'rgba(0,0,0,0.55)');
  gY.addColorStop(1.0, 'rgba(0,0,0,0.0)');
  ctx.fillStyle = gY;
  ctx.fillRect(0, 0, 128, 256);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createBirdGeometry() {
  // Crisp graceful V-wing bird silhouette
  const positions = new Float32Array([
    0.0, 0.0, 0.0,  -0.7, 0.36, 0.0,  -0.25, 0.04, 0.0,
    0.0, 0.0, 0.0,   0.25, 0.04, 0.0,  0.7, 0.36, 0.0,
  ]);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  return geo;
}

/**
 * Create a soft radial shadow disc texture for grounding 2.5D sprites.
 */
function createShadowTexture() {
  const size = 64;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(size / 2, size / 2, 2, size / 2, size / 2, size / 2);
  g.addColorStop(0, 'rgba(30, 24, 16, 0.46)');
  g.addColorStop(0.58, 'rgba(30, 24, 16, 0.24)');
  g.addColorStop(1, 'rgba(30, 24, 16, 0.0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Create a warm, clearly visible painterly road tile texture (dirt path or cobblestone).
 */
function createRoadTexture(isStone) {
  const size = 64;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, size, size);

  if (isStone) {
    // Warm sandy mortar base
    const mortar = ctx.createRadialGradient(32, 32, 6, 32, 32, 31);
    mortar.addColorStop(0, 'rgba(182, 166, 134, 0.94)');
    mortar.addColorStop(0.82, 'rgba(156, 140, 112, 0.84)');
    mortar.addColorStop(1, 'rgba(140, 125, 100, 0.0)');
    ctx.fillStyle = mortar;
    ctx.fillRect(0, 0, size, size);

    ctx.strokeStyle = '#53493b';
    ctx.lineWidth = 2;
    const stones = [
      [8, 9, 21, 17, '#c6bba7'],
      [33, 8, 22, 18, '#b5aa96'],
      [9, 30, 22, 21, '#b8ad99'],
      [35, 30, 20, 22, '#cabfa9'],
    ];
    for (const [x, y, w, h, col] of stones) {
      ctx.fillStyle = col;
      ctx.beginPath();
      ctx.roundRect(x, y, w, h, 6);
      ctx.fill();
      ctx.stroke();
    }
  } else {
    // Rich worn golden-ochre dirt road with soft organic border & pebbles
    const g = ctx.createRadialGradient(32, 32, 6, 32, 32, 31);
    g.addColorStop(0, 'rgba(209, 172, 114, 0.96)');
    g.addColorStop(0.68, 'rgba(186, 147, 92, 0.9)');
    g.addColorStop(0.92, 'rgba(158, 124, 78, 0.55)');
    g.addColorStop(1, 'rgba(150, 118, 76, 0.0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, size, size);

    // Hand-drawn subtle pebbles & wheel-track wear
    ctx.fillStyle = 'rgba(128, 96, 58, 0.42)';
    const pebbles = [
      [18, 22, 4, 2.5],
      [42, 19, 3.5, 2.5],
      [28, 36, 5, 3],
      [45, 40, 3.5, 2.5],
      [19, 44, 4, 2.5],
    ];
    for (const [px, py, rx, ry] of pebbles) {
      ctx.beginPath();
      ctx.ellipse(px, py, rx, ry, 0.3, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Create a painterly Ghibli heart sprite texture for petting Onbu.
 */
function createHeartTexture() {
  const size = 64;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#8ef2a8';
  ctx.strokeStyle = '#2d2218';
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.moveTo(32, 54);
  ctx.bezierCurveTo(10, 38, 6, 18, 20, 12);
  ctx.bezierCurveTo(27, 9, 32, 16, 32, 21);
  ctx.bezierCurveTo(32, 16, 37, 9, 44, 12);
  ctx.bezierCurveTo(58, 18, 54, 38, 32, 54);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Create a subtle wooden construction scaffold texture.
 */
function createScaffoldTexture() {
  const size = 128;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  ctx.strokeStyle = '#6e4d2c';
  ctx.lineWidth = 8;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(22, 122);
  ctx.lineTo(22, 24);
  ctx.moveTo(106, 122);
  ctx.lineTo(106, 24);
  ctx.moveTo(14, 96);
  ctx.lineTo(114, 96);
  ctx.moveTo(14, 52);
  ctx.lineTo(114, 52);
  ctx.stroke();

  ctx.strokeStyle = '#9c7144';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(22, 96);
  ctx.lineTo(106, 52);
  ctx.moveTo(106, 96);
  ctx.lineTo(22, 52);
  ctx.stroke();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Create a scrolling valley ground CanvasTexture with warm painterly contour bands.
 */
function createValleyGroundTexture() {
  const size = 256;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#c8cbb8';
  ctx.fillRect(0, 0, size, size);

  for (let i = 0; i < 18; i++) {
    ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.08)' : 'rgba(40,45,35,0.09)';
    const y = (i / 18) * size;
    ctx.fillRect(0, y, size, 10 + (i % 4) * 4);
  }
  for (let i = 0; i < 65; i++) {
    const x = (((Math.sin(i * 19.3) * 43758.5) % 1) + 1) % 1 * size;
    const y = (((Math.cos(i * 41.7) * 29123.4) % 1) + 1) % 1 * size;
    ctx.fillStyle = i % 3 === 0 ? 'rgba(255,250,230,0.12)' : 'rgba(30,38,26,0.12)';
    ctx.beginPath();
    ctx.ellipse(x, y, 16 + (i % 18), 5 + (i % 7), 0, 0, Math.PI * 2);
    ctx.fill();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(16, 10);
  return tex;
}

/**
 * Graceful procedural Ghibli mountain vista fallback if bg_vista is not in spritePack.
 */
function createFallbackVistaTexture() {
  const w = 1024;
  const h = 512;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d');

  const sky = ctx.createLinearGradient(0, 0, 0, h);
  sky.addColorStop(0, '#7db8d6');
  sky.addColorStop(0.52, '#c8e4e6');
  sky.addColorStop(0.8, '#efe8cc');
  sky.addColorStop(1, '#d8dec2');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, w, h);

  // Soft painterly clouds
  ctx.fillStyle = 'rgba(255, 252, 242, 0.72)';
  for (let i = 0; i < 12; i++) {
    const cx = (i / 12) * w + 40;
    const cy = 110 + (i % 3) * 42;
    ctx.beginPath();
    ctx.ellipse(cx, cy, 85 + (i % 3) * 28, 32 + (i % 2) * 14, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Distant misty mountains
  const layers = [
    { y: 315, amp: 85, col: '#90b3b0', freq: 0.008 },
    { y: 370, amp: 65, col: '#789e92', freq: 0.011 },
  ];
  for (const l of layers) {
    ctx.fillStyle = l.col;
    ctx.beginPath();
    ctx.moveTo(0, h);
    for (let x = 0; x <= w; x += 16) {
      const y = l.y - Math.abs(Math.sin(x * l.freq + l.y)) * l.amp - Math.cos(x * l.freq * 2.1) * 22;
      ctx.lineTo(x, y);
    }
    ctx.lineTo(w, h);
    ctx.closePath();
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  return tex;
}

/**
 * Build a wide seamless 3D Ghibli mountain range ribbon (1 draw call per layer).
 */
function buildMountainRidgeGeometry(width, height, depth, seed, peakCount) {
  const segX = 72;
  const positions = [];
  const indices = [];

  for (let i = 0; i <= segX; i++) {
    const u = i / segX;
    const x = (u - 0.5) * width;
    const p = u * Math.PI * 2;
    const h =
      height *
      (0.35 +
        0.34 * Math.abs(Math.sin(p * peakCount + seed)) +
        0.22 * Math.sin(p * (peakCount * 2) + seed * 1.7) +
        0.12 * Math.cos(p * (peakCount * 3) + seed * 0.6));
    const ridgeY = Math.max(2.0, h);
    const zJitter = Math.sin(p * (peakCount + 1) + seed) * depth * 0.35;

    positions.push(x, -1.5, depth * 0.5 + zJitter);
    positions.push(x, ridgeY, zJitter);
    positions.push(x, -1.5, -depth * 0.5 + zJitter);
  }

  for (let i = 0; i < segX; i++) {
    const a = i * 3;
    const b = (i + 1) * 3;
    indices.push(a, b, b + 1);
    indices.push(a, b + 1, a + 1);
    indices.push(a + 1, b + 1, b + 2);
    indices.push(a + 1, b + 2, a + 2);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Generous, readable Steam-scale 2.5D sprite sizing (~1.3x world scale + closer default camera).
 */
const SPRITE_SIZES = {
  tree: { w: 1.88, h: 2.34 },
  rock: { w: 1.38, h: 1.15 },
  berry: { w: 1.4, h: 1.28 },
  mushroom: { w: 1.34, h: 1.28 },
  spore: { w: 1.45, h: 1.52 },
  villager: { w: 0.94, h: 1.16 },
  tent: { w: 1.74, h: 1.62 },
  hut: { w: 2.02, h: 1.96 },
  farm: { w: 1.88, h: 1.58 },
  airwell: { w: 1.82, h: 2.08 },
  workshop: { w: 1.96, h: 1.9 },
  horn_tower: { w: 1.9, h: 2.68 },
  scout_tower: { w: 1.84, h: 2.62 },
  research: { w: 2.02, h: 2.02 },
  herb_doctor: { w: 1.9, h: 1.9 },
  decontaminator: { w: 1.96, h: 2.02 },
  blood_extractor: { w: 1.96, h: 2.08 },
  kitchen: { w: 1.96, h: 1.9 },
  feeder: { w: 1.96, h: 2.08 },
};

const SPRITE_CAPACITIES = {
  tree: 120,
  rock: 90,
  berry: 80,
  mushroom: 80,
  spore: 80,
  villager: 64,
  tent: 48,
  hut: 40,
  farm: 40,
  airwell: 32,
  workshop: 48,
  horn_tower: 6,
  scout_tower: 6,
  research: 6,
  herb_doctor: 24,
  decontaminator: 24,
  blood_extractor: 24,
  kitchen: 32,
  feeder: 24,
};

const CARRY_COLORS = {
  wood: '#9c6334',
  planks: '#c99254',
  berries: '#e04656',
  crops: '#e8c44d',
  stone: '#9ca6ad',
  slabs: '#b8c0c4',
  water: '#54b8eb',
  herbs: '#5ec968',
  meals: '#e89143',
  onbuFood: '#d99848',
};

const CHIMNEY_BUILDINGS = new Set(['kitchen', 'onbu_kitchen', 'hut', 'decontaminator', 'carpenter', 'stonecutter']);

export class Renderer3D {
  constructor(canvas, camera, opts = {}) {
    this.canvas = canvas;
    this.camera = camera;
    this.onFootstep = typeof opts.onFootstep === 'function' ? opts.onFootstep : null;
    this.width = 1280;
    this.height = 720;
    this.hoverTile = null;
    this.lastRenderStats = { calls: 0, triangles: 0 };
    this._lastTimeSec = 0;

    // 1. WebGLRenderer (100% offline local Three.js r187)
    this.webgl = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      alpha: false,
      powerPreference: 'high-performance',
    });
    this.webgl.outputColorSpace = THREE.SRGBColorSpace;
    this.webgl.toneMapping = THREE.ACESFilmicToneMapping;
    this.webgl.toneMappingExposure = 1.07;
    this.webgl.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));

    // 2. Scene, Light Airy Atmospheric Haze & Perspective Camera
    this.scene = new THREE.Scene();
    this.fog = new THREE.Fog('#e6e2c8', 68, 175);
    this.scene.fog = this.fog;

    this.cam3d = new THREE.PerspectiveCamera(38, 16 / 9, 0.5, 500);
    this.cam3d.position.set(3, 28, 36);
    this.cam3d.lookAt(3, BACK_BASE_Y, 0);

    // Raycaster & scratch math objects (zero per-frame allocations)
    this.raycaster = new THREE.Raycaster();
    this._ndc = new THREE.Vector2();
    this._dummy = new THREE.Object3D();
    this._vec3 = new THREE.Vector3();
    this._vec3B = new THREE.Vector3();
    this._quat = new THREE.Quaternion();
    this._euler = new THREE.Euler(0, 0, 0, 'YXZ');
    this._color = new THREE.Color();
    this._colorB = new THREE.Color();
    this._camTarget = new THREE.Vector3(3, BACK_BASE_Y, 0);

    // 3. Warm Luminous Studio-Ghibli Lighting
    this.hemiLight = new THREE.HemisphereLight('#e4f7fb', '#9ab06e', 1.18);
    this.scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight('#fff5db', 1.46);
    this.sunLight.position.set(36, 52, 28);
    this.scene.add(this.sunLight);

    this.rimLight = new THREE.DirectionalLight('#c4e8f2', 0.38);
    this.rimLight.position.set(-28, 22, -32);
    this.scene.add(this.rimLight);

    // 4. Load Ghibli 2D Sprite Pack (village + giant + landscape + props) upfront
    this.spritePack = loadSpritePack(THREE) || {};

    // 5. Dynamic Sky Dome + Sun/Moon + Stars
    this._initSky();

    // 6. Multi-layer Parallax Ghibli Landscape, Watercolor Clouds, Scrolling Props & Atmospheric Life
    this.toonGrad = createToonGradient();
    this._initLandscape();
    this._initClouds();
    this._initWorldProps();
    this._initAtmosphericLife();

    // 7. Hand-Painted 2.5D Ghibli Onbu Giant + Curved Mossy 3D Back Plateau
    this.giant = createGiant3D(this.spritePack, { onFootstep: this.onFootstep });
    this.scene.add(this.giant.root);

    // 8. Instanced 2.5D Village Layers, Roads, Carried Bundles & Atmospheric Effects
    this._initVillageLayers();
    this._initEffects();

    this.resize(canvas.clientWidth || window.innerWidth || 1280, canvas.clientHeight || window.innerHeight || 720);
  }

  _initSky() {
    this._skyCanvas = document.createElement('canvas');
    this._skyCanvas.width = 4;
    this._skyCanvas.height = 64;
    this._skyCtx = this._skyCanvas.getContext('2d');
    this._skyTex = new THREE.CanvasTexture(this._skyCanvas);
    this._skyTex.colorSpace = THREE.SRGBColorSpace;
    this._lastSkyKey = '';

    const skyGeo = new THREE.SphereGeometry(280, 20, 14);
    const skyMat = new THREE.MeshBasicMaterial({
      map: this._skyTex,
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
    });
    this.skyDome = new THREE.Mesh(skyGeo, skyMat);
    this.skyDome.renderOrder = -20;
    this.scene.add(this.skyDome);

    // Luminous Golden Sunlight Glow disc (casts warm Ghibli atmospheric bloom)
    const sunCanvas = document.createElement('canvas');
    sunCanvas.width = 128;
    sunCanvas.height = 128;
    const sctx = sunCanvas.getContext('2d');
    const sg = sctx.createRadialGradient(64, 64, 8, 64, 64, 62);
    sg.addColorStop(0, 'rgba(255, 253, 236, 0.96)');
    sg.addColorStop(0.28, 'rgba(255, 240, 190, 0.72)');
    sg.addColorStop(0.62, 'rgba(255, 224, 152, 0.24)');
    sg.addColorStop(1, 'rgba(255, 218, 140, 0)');
    sctx.fillStyle = sg;
    sctx.fillRect(0, 0, 128, 128);
    const sunTex = new THREE.CanvasTexture(sunCanvas);
    sunTex.colorSpace = THREE.SRGBColorSpace;
    this.sunSprite = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: sunTex,
        transparent: true,
        blending: THREE.AdditiveBlending,
        opacity: 0.76,
        fog: false,
        depthWrite: false,
      })
    );
    this.sunSprite.scale.set(58, 58, 1);
    this.sunSprite.renderOrder = -15;
    this.scene.add(this.sunSprite);

    // Night stars (1 draw call)
    const starCount = 90;
    const starPos = new Float32Array(starCount * 3);
    for (let i = 0; i < starCount; i++) {
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.random() * Math.PI * 0.42;
      const r = 240;
      starPos[i * 3] = r * Math.sin(phi) * Math.cos(theta);
      starPos[i * 3 + 1] = r * Math.cos(phi);
      starPos[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);
    }
    const starGeo = new THREE.BufferGeometry();
    starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
    this.starMat = new THREE.PointsMaterial({
      color: '#fff9e6',
      size: 2.2,
      transparent: true,
      opacity: 0,
      fog: false,
      depthWrite: false,
    });
    this.stars = new THREE.Points(starGeo, this.starMat);
    this.scene.add(this.stars);
  }

  _updateSky(biome, tod, weatherType) {
    const todBucket = Math.round(tod * 60);
    const key = `${biome.id}_${todBucket}_${weatherType || 'clear'}`;
    if (key === this._lastSkyKey) return;
    this._lastSkyKey = key;

    const sunAngle = (tod - 0.25) * Math.PI * 2;
    const daylight = clamp(Math.sin(sunAngle) * 0.85 + 0.58, 0.2, 1.0);
    const sunset = clamp(1 - Math.abs(Math.sin(sunAngle)) * 2.6, 0, 1);

    // Blend biome sky with luminous bg_vista turquoise-to-golden-cream palette
    const topCol = new THREE.Color('#77d5e1').lerp(new THREE.Color(biome.skyTop || '#77d5e1'), 0.28);
    const midCol = new THREE.Color('#d2eadc').lerp(new THREE.Color(biome.skyMid || '#d2eadc'), 0.28);
    const botCol = new THREE.Color('#f2e5bd').lerp(new THREE.Color(biome.skyBottom || '#f2e5bd'), 0.28);
    const nightTop = new THREE.Color('#1d2742');
    const nightBot = new THREE.Color('#394366');
    const sunsetWarm = new THREE.Color('#f0a268');

    if (weatherType === 'rain') {
      topCol.lerp(this._color.set('#7a92a6'), 0.34);
      botCol.lerp(this._color.set('#b4c4cc'), 0.34);
    } else if (weatherType === 'pollen_storm') {
      midCol.lerp(this._color.set('#b492cc'), 0.28);
      botCol.lerp(this._color.set('#d2b4e0'), 0.24);
    } else if (weatherType === 'heatwave') {
      botCol.lerp(this._color.set('#fae0a8'), 0.28);
    }

    topCol.lerp(nightTop, 1 - daylight);
    midCol.lerp(sunsetWarm, sunset * 0.3).lerp(nightTop, (1 - daylight) * 0.82);
    botCol.lerp(sunsetWarm, sunset * 0.4).lerp(nightBot, (1 - daylight) * 0.74);

    const ctx = this._skyCtx;
    const grad = ctx.createLinearGradient(0, 0, 0, 64);
    grad.addColorStop(0.0, `#${topCol.getHexString()}`);
    grad.addColorStop(0.38, `#${midCol.getHexString()}`);
    grad.addColorStop(0.58, `#${botCol.getHexString()}`);
    grad.addColorStop(1.0, `#${botCol.getHexString()}`);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 4, 64);
    this._skyTex.needsUpdate = true;

    // Warm golden atmospheric horizon fog melts bg_ground seamlessly into bg_vista mountains
    this.fog.color.copy(botCol);
    this.hemiLight.intensity = lerp(0.62, 1.2, daylight);
    this.sunLight.intensity = lerp(0.5, 1.48, daylight);
    this.sunLight.color.set('#fff5db').lerp(sunsetWarm, sunset * 0.42);
    this.starMat.opacity = clamp((0.36 - daylight) * 2.8, 0, 0.9);
    if (this.sunSprite) {
      this.sunSprite.material.opacity = lerp(0.18, 0.78, daylight);
    }

    // Harmonize far mountains & mid rolling hills with biome, daylight, sunset & weather
    const bId = biome.id || 'grassland';
    const mtnBiome = this._color.set('#ffffff');
    if (bId === 'desert') mtnBiome.set('#f5cfa0');
    else if (bId === 'mountains') mtnBiome.set('#d2e4f0');
    else if (bId === 'jungle') mtnBiome.set('#cbbce0');
    else if (bId === 'ruins') mtnBiome.set('#d8cfc4');

    if (this.bgMountainsMat) {
      this.bgMountainsMat.color
        .copy(mtnBiome)
        .lerp(sunsetWarm, sunset * 0.24)
        .lerp(nightBot, (1 - daylight) * 0.62);
      if (weatherType === 'rain') {
        this.bgMountainsMat.color.lerp(this._colorB.set('#96aebd'), 0.28);
      } else if (weatherType === 'pollen_storm') {
        this.bgMountainsMat.color.lerp(this._colorB.set('#c49ed8'), 0.22);
      }
    }

    if (this.bgHillsMat) {
      const hillTint = this._color.set('#ffffff');
      if (bId === 'desert') hillTint.set('#f0c88e');
      else if (bId === 'mountains') hillTint.set('#c6dad8');
      else if (bId === 'jungle') hillTint.set('#b8b0cc');
      else if (bId === 'ruins') hillTint.set('#ccc4b4');
      this.bgHillsMat.color
        .copy(hillTint)
        .lerp(sunsetWarm, sunset * 0.2)
        .lerp(nightBot, (1 - daylight) * 0.58);
      if (weatherType === 'rain') {
        this.bgHillsMat.color.lerp(this._colorB.set('#8ca2b0'), 0.25);
      } else if (weatherType === 'pollen_storm') {
        this.bgHillsMat.color.lerp(this._colorB.set('#b892ce'), 0.2);
      }
    }

    if (this.sunbeamMat) {
      const beamVis = weatherType === 'rain' ? 0 : clamp((daylight - 0.35) / 0.65, 0, 1);
      this.sunbeamMat.opacity = 0.085 * beamVis;
    }

    // Keep sunlit bg_ground bright, warm & harmonious (never dark muddy green!)
    if (this.groundMat) {
      const groundTarget = this._color.set('#ffffff');
      if (biome.id === 'desert') groundTarget.set('#f5d8a8');
      else if (biome.id === 'jungle') groundTarget.set('#dce8c4');
      else if (biome.id === 'mountains') groundTarget.set('#dfe8e4');
      else if (biome.id === 'ruins') groundTarget.set('#e0d8c8');
      this.groundMat.color
        .copy(groundTarget)
        .lerp(sunsetWarm, sunset * 0.2)
        .lerp(nightBot, (1 - daylight) * 0.56);
      if (weatherType === 'rain') {
        this.groundMat.color.lerp(this._colorB.set('#9cb0ba'), 0.24);
      } else if (weatherType === 'pollen_storm') {
        this.groundMat.color.lerp(this._colorB.set('#cca8de'), 0.2);
      }
    }
  }

  _initLandscape() {
    // 1. Far Dramatic Terracotta & Sage Mountain Panorama (seamless RepeatWrapping, renderOrder = -12)
    this.bgMountainsTex = this.spritePack.bg_mountains_far || createFallbackVistaTexture();
    this.bgMountainsTex.wrapS = THREE.RepeatWrapping;
    this.bgMountainsTex.wrapT = THREE.ClampToEdgeWrapping;
    this.bgMountainsTex.repeat.set(2.2, 1.0);
    this.bgMountainsTex.anisotropy = 4;
    this.bgMountainsMat = new THREE.MeshBasicMaterial({
      map: this.bgMountainsTex,
      color: new THREE.Color('#ffffff'),
      transparent: true,
      fog: false,
      depthWrite: false,
    });
    this.bgMountainsMesh = new THREE.Mesh(new THREE.PlaneGeometry(520, 80), this.bgMountainsMat);
    this.bgMountainsMesh.position.set(0, 24, -155);
    this.bgMountainsMesh.renderOrder = -12;
    this.scene.add(this.bgMountainsMesh);

    // 2. Midground Rolling Terraced Meadows & Distant Tree Groves (seamless RepeatWrapping, renderOrder = -6)
    this.bgHillsTex = this.spritePack.bg_hills_mid || createFallbackVistaTexture();
    this.bgHillsTex.wrapS = THREE.RepeatWrapping;
    this.bgHillsTex.wrapT = THREE.ClampToEdgeWrapping;
    this.bgHillsTex.repeat.set(2.8, 1.0);
    this.bgHillsTex.anisotropy = 4;
    this.bgHillsMat = new THREE.MeshBasicMaterial({
      map: this.bgHillsTex,
      color: new THREE.Color('#ffffff'),
      transparent: true,
      fog: false,
      depthWrite: false,
    });
    this.bgHillsMesh = new THREE.Mesh(new THREE.PlaneGeometry(360, 56), this.bgHillsMat);
    this.bgHillsMesh.position.set(0, 21, -84);
    this.bgHillsMesh.renderOrder = -6;
    this.scene.add(this.bgHillsMesh);

    // 3. Undulating Sunlit Valley Floor Locked 1:1 to Dinosaur Footsteps
    // Flat y=-0.02 along walking track (z >= -10), gently rising rolling hills toward z = -88
    this.groundTex = this.spritePack.bg_ground || createValleyGroundTexture();
    this.groundTex.wrapS = THREE.RepeatWrapping;
    this.groundTex.wrapT = THREE.RepeatWrapping;
    this.groundTex.repeat.set(20, 5); // 1 UV tile = 480 / 20 = 24.0 world units
    this.groundTex.anisotropy = 4;
    this.groundMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color('#ffffff'),
      map: this.groundTex,
      fog: true,
    });
    const groundGeo = new THREE.PlaneGeometry(480, 120, 48, 16);
    groundGeo.rotateX(-Math.PI * 0.5);
    const gPos = groundGeo.attributes.position;
    for (let i = 0; i < gPos.count; i++) {
      const vx = gPos.getX(i);
      const vz = gPos.getZ(i) - 28; // plane center z = -28
      gPos.setY(i, getValleyGroundY(vx, vz));
    }
    groundGeo.computeVertexNormals();
    this.groundMesh = new THREE.Mesh(groundGeo, this.groundMat);
    this.groundMesh.position.set(0, 0, -28);
    this.scene.add(this.groundMesh);

    this.ridges = [];
  }

  _initClouds() {
    // 14 Hand-painted Watercolor Ghibli Clouds (2 InstancedMesh draw calls, NO plastic spheres!)
    const cloudQuad = new THREE.PlaneGeometry(1, 1);
    this.cloudMat1 = new THREE.MeshBasicMaterial({
      map: this.spritePack.bg_cloud_1 || null,
      color: new THREE.Color('#fffdf6'),
      transparent: true,
      opacity: 0.92,
      fog: false,
      depthWrite: false,
    });
    this.cloudMat2 = new THREE.MeshBasicMaterial({
      map: this.spritePack.bg_cloud_2 || null,
      color: new THREE.Color('#fffdf6'),
      transparent: true,
      opacity: 0.88,
      fog: false,
      depthWrite: false,
    });

    this.clouds1 = [];
    this.clouds2 = [];
    for (let i = 0; i < 14; i++) {
      const entry = {
        x: -165 + (i / 14) * 330 + (seededRand(i * 3.1) - 0.5) * 18,
        y: 34 + (i % 4) * 6.5 + seededRand(i * 7.4) * 4,
        z: -102 - (i % 5) * 9.5,
        w: 38 + seededRand(i * 5.2) * 26,
        h: 19 + seededRand(i * 5.2) * 13,
        speed: 0.35 + seededRand(i * 9.1) * 0.45,
        phase: i * 1.1,
      };
      if (i % 2 === 0) this.clouds1.push(entry);
      else this.clouds2.push(entry);
    }

    this.cloudMesh1 = new THREE.InstancedMesh(cloudQuad, this.cloudMat1, this.clouds1.length);
    this.cloudMesh1.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.cloudMesh1.renderOrder = -8;
    this.cloudMesh1.frustumCulled = false;
    this.scene.add(this.cloudMesh1);

    this.cloudMesh2 = new THREE.InstancedMesh(cloudQuad, this.cloudMat2, this.clouds2.length);
    this.cloudMesh2.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.cloudMesh2.renderOrder = -8;
    this.cloudMesh2.frustumCulled = false;
    this.scene.add(this.cloudMesh2);
  }

  _initWorldProps() {
    // 72 Living Scrolling World Props (54 mid-valley strictly behind dino + 18 foreground wildflower tufts)
    // 5 InstancedMesh draw calls total (4 prop types + 1 ground shadow layer)
    const propQuad = new THREE.PlaneGeometry(1, 1);
    propQuad.translate(0, 0.5, 0);

    const makePropBucket = (key, maxCount) => {
      const mat = new THREE.MeshBasicMaterial({
        map: this.spritePack[key] || null,
        color: new THREE.Color('#ffffff'),
        transparent: true,
        alphaTest: 0.14,
        side: THREE.DoubleSide,
        fog: true,
      });
      const mesh = new THREE.InstancedMesh(propQuad, mat, maxCount);
      mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      mesh.frustumCulled = false;
      mesh.count = 0;
      this.scene.add(mesh);
      return { mesh, mat, items: [] };
    };

    this.propBuckets = {
      prop_pine: makePropBucket('prop_pine', 32),
      prop_boulder: makePropBucket('prop_boulder', 24),
      prop_ruin: makePropBucket('prop_ruin', 14),
      prop_grass: makePropBucket('prop_grass', 40),
    };

    // Prop ground shadows (1 draw call)
    const shGeo = new THREE.PlaneGeometry(1, 1);
    shGeo.rotateX(-Math.PI * 0.5);
    this.propShadowMesh = new THREE.InstancedMesh(
      shGeo,
      new THREE.MeshBasicMaterial({
        map: createShadowTexture(),
        transparent: true,
        depthWrite: false,
        fog: true,
      }),
      80
    );
    this.propShadowMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.propShadowMesh.frustumCulled = false;
    this.propShadowMesh.count = 0;
    this.scene.add(this.propShadowMesh);

    this.WORLD_PROP_SPAN = 220;

    // 54 Mid-valley props strictly behind dinosaur's walking track (z = -12 .. -68)
    for (let i = 0; i < 54; i++) {
      const r1 = seededRand(i * 11.7 + 1);
      const r2 = seededRand(i * 23.3 + 4);
      const r3 = seededRand(i * 37.9 + 9);
      const x0 = -110 + (i / 54) * 220 + (r1 - 0.5) * 6.5;
      const z = -12 - r2 * 56;
      let kind = 'prop_pine';
      let scale = 4.6 + r3 * 3.1;
      if (i % 7 === 3) {
        kind = 'prop_ruin';
        scale = 3.7 + r3 * 1.6;
      } else if (i % 4 === 1) {
        kind = 'prop_boulder';
        scale = 2.9 + r3 * 2.6;
      } else if (i % 3 === 2) {
        kind = 'prop_grass';
        scale = 2.3 + r3 * 1.4;
      }
      this.propBuckets[kind].items.push({
        x0,
        z,
        scale,
        swayAmp: kind === 'prop_pine' || kind === 'prop_grass' ? 0.032 : 0,
        phase: i * 0.83,
        fg: false,
      });
    }

    // 18 Foreground framing wildflower/shrub tufts (z = +15 .. +23, low height so dino & village stay clear)
    for (let i = 0; i < 18; i++) {
      const r1 = seededRand(i * 17.5 + 101);
      const r2 = seededRand(i * 29.1 + 202);
      const x0 = -110 + (i / 18) * 220 + (r1 - 0.5) * 9.0;
      const z = 15 + r2 * 8.0;
      const scale = 1.65 + r1 * 1.15;
      this.propBuckets.prop_grass.items.push({
        x0,
        z,
        scale,
        swayAmp: 0.06,
        phase: i * 1.37,
        fg: true,
      });
    }
  }

  _initAtmosphericLife() {
    // 1. Diagonal Golden Sunbeams (3 soft additive tilted light shafts, 1 draw call)
    this.sunbeamMat = new THREE.MeshBasicMaterial({
      map: createSunbeamTexture(),
      color: new THREE.Color('#fff1c2'),
      transparent: true,
      blending: THREE.AdditiveBlending,
      opacity: 0.085,
      fog: false,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    this.sunbeamMesh = new THREE.InstancedMesh(new THREE.PlaneGeometry(24, 108), this.sunbeamMat, 3);
    this.sunbeamMesh.renderOrder = -9;
    this.sunbeamMesh.frustumCulled = false;
    const beamConfigs = [
      { x: -34, y: 42, z: -112, rot: -0.34, sx: 1.1 },
      { x: 12, y: 46, z: -96, rot: -0.32, sx: 1.4 },
      { x: 52, y: 44, z: -78, rot: -0.36, sx: 0.95 },
    ];
    beamConfigs.forEach((b, i) => {
      this._dummy.position.set(b.x, b.y, b.z);
      this._dummy.rotation.set(0, 0, b.rot);
      this._dummy.scale.set(b.sx, 1, 1);
      this._dummy.updateMatrix();
      this.sunbeamMesh.setMatrixAt(i, this._dummy.matrix);
    });
    this.sunbeamMesh.instanceMatrix.needsUpdate = true;
    this.scene.add(this.sunbeamMesh);

    // 2. Distant Soaring Birds (7 graceful V-silhouetted birds, 1 draw call)
    const birdMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color('#3b4238'),
      side: THREE.DoubleSide,
      fog: false,
      depthWrite: false,
      transparent: true,
      opacity: 0.65,
    });
    this.birdCount = 7;
    this.birds = [];
    for (let i = 0; i < this.birdCount; i++) {
      this.birds.push({
        x0: -60 + i * 21 + (seededRand(i * 4.4) - 0.5) * 10,
        y0: 27 + seededRand(i * 8.2) * 16,
        z: -68 - seededRand(i * 12.1) * 44,
        speed: 1.6 + seededRand(i * 6.3) * 1.4,
        flapSpeed: 3.2 + seededRand(i * 3.7) * 1.8,
        scale: 1.0 + seededRand(i * 5.9) * 0.75,
        phase: i * 1.4,
      });
    }
    this.birdMesh = new THREE.InstancedMesh(createBirdGeometry(), birdMat, this.birdCount);
    this.birdMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.birdMesh.renderOrder = -7;
    this.birdMesh.frustumCulled = false;
    this.scene.add(this.birdMesh);
  }

  _initVillageLayers() {
    const anchor = this.giant.villageAnchor;

    // 1. Roads (Dirt & Stone, 2 draw calls total)
    const roadGeo = new THREE.PlaneGeometry(0.98, 0.98);
    roadGeo.rotateX(-Math.PI * 0.5);
    this.dirtRoadMesh = new THREE.InstancedMesh(
      roadGeo,
      new THREE.MeshBasicMaterial({
        map: createRoadTexture(false),
        transparent: true,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -1,
      }),
      160
    );
    this.dirtRoadMesh.count = 0;
    this.dirtRoadMesh.renderOrder = 1;
    anchor.add(this.dirtRoadMesh);

    this.stoneRoadMesh = new THREE.InstancedMesh(
      roadGeo,
      new THREE.MeshBasicMaterial({
        map: createRoadTexture(true),
        transparent: true,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -1,
      }),
      160
    );
    this.stoneRoadMesh.count = 0;
    this.stoneRoadMesh.renderOrder = 1;
    anchor.add(this.stoneRoadMesh);

    // 2. Soft Ground Shadows (1 draw call for all buildings, trees, villagers)
    const shadowGeo = new THREE.PlaneGeometry(1.0, 1.0);
    shadowGeo.rotateX(-Math.PI * 0.5);
    this.shadowInstanced = new THREE.InstancedMesh(
      shadowGeo,
      new THREE.MeshBasicMaterial({
        map: createShadowTexture(),
        transparent: true,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -2,
      }),
      360
    );
    this.shadowInstanced.count = 0;
    this.shadowInstanced.renderOrder = 2;
    anchor.add(this.shadowInstanced);

    // 3. Instanced 2.5D Sprite Billboards (1 draw call per active sprite type)
    const quadGeo = new THREE.PlaneGeometry(1, 1);
    quadGeo.translate(0, 0.5, 0);
    this.spriteBuckets = {};

    for (const key of Object.keys(SPRITE_SIZES)) {
      const cap = SPRITE_CAPACITIES[key] || 32;
      const tex = this.spritePack[key] || null;
      const mat = new THREE.MeshBasicMaterial({
        map: tex,
        transparent: true,
        alphaTest: 0.14,
        side: THREE.DoubleSide,
      });
      const mesh = new THREE.InstancedMesh(quadGeo, mat, cap);
      mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      mesh.count = 0;
      mesh.frustumCulled = false;
      anchor.add(mesh);
      this.spriteBuckets[key] = {
        mesh,
        mat,
        cap,
        size: SPRITE_SIZES[key],
        count: 0,
      };
    }

    // 4. Tiny Carried Resource Bundles next to working villagers (1 draw call)
    const carryGeo = new THREE.DodecahedronGeometry(0.17, 0);
    this.carryInstanced = new THREE.InstancedMesh(
      carryGeo,
      new THREE.MeshBasicMaterial({ color: '#ffffff' }),
      64
    );
    this.carryInstanced.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.carryInstanced.count = 0;
    this.carryInstanced.frustumCulled = false;
    anchor.add(this.carryInstanced);

    // 5. Construction Scaffolds (1 draw call)
    this.scaffoldInstanced = new THREE.InstancedMesh(
      quadGeo,
      new THREE.MeshBasicMaterial({
        map: createScaffoldTexture(),
        transparent: true,
        alphaTest: 0.15,
        side: THREE.DoubleSide,
      }),
      32
    );
    this.scaffoldInstanced.count = 0;
    this.scaffoldInstanced.frustumCulled = false;
    anchor.add(this.scaffoldInstanced);

    // 6. Subtle Hover & Selection Tile Highlight (ONLY visible when hovering/selecting)
    const ringGeo = new THREE.RingGeometry(0.36, 0.52, 4);
    ringGeo.rotateX(-Math.PI * 0.5);
    ringGeo.rotateY(Math.PI * 0.25);
    this.hoverHighlight = new THREE.Mesh(
      ringGeo,
      new THREE.MeshBasicMaterial({
        color: '#ffe89a',
        transparent: true,
        opacity: 0.85,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );
    this.hoverHighlight.visible = false;
    this.hoverHighlight.renderOrder = 3;
    anchor.add(this.hoverHighlight);

    this.selectHighlight = new THREE.Mesh(
      ringGeo,
      new THREE.MeshBasicMaterial({
        color: '#8ef2a8',
        transparent: true,
        opacity: 0.9,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );
    this.selectHighlight.visible = false;
    this.selectHighlight.renderOrder = 3;
    anchor.add(this.selectHighlight);

    // 7. Harvest / Clear Order & Parasite Target Markers (1 InstancedMesh draw call)
    const markerGeo = new THREE.RingGeometry(0.38, 0.56, 20);
    markerGeo.rotateX(-Math.PI * 0.5);
    this.harvestMarkers = new THREE.InstancedMesh(
      markerGeo,
      new THREE.MeshBasicMaterial({
        color: '#ffffff',
        transparent: true,
        opacity: 0.88,
        side: THREE.DoubleSide,
        depthWrite: false,
      }),
      64
    );
    this.harvestMarkers.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.harvestMarkers.count = 0;
    this.harvestMarkers.frustumCulled = false;
    this.harvestMarkers.renderOrder = 3;
    anchor.add(this.harvestMarkers);

    // 8. Growing Farm Crop Plot Buds (1 InstancedMesh draw call, 4 buds per built farm)
    const budGeo = new THREE.DodecahedronGeometry(0.18, 0);
    budGeo.translate(0, 0.14, 0);
    this.cropPlots = new THREE.InstancedMesh(
      budGeo,
      new THREE.MeshBasicMaterial({ color: '#ffffff' }),
      160
    );
    this.cropPlots.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.cropPlots.count = 0;
    this.cropPlots.frustumCulled = false;
    anchor.add(this.cropPlots);
  }

  _initEffects() {
    // 1. Chimney Smoke Puffs (1 InstancedMesh draw call)
    const puffGeo = new THREE.SphereGeometry(0.24, 7, 5);
    this.smokeMat = new THREE.MeshBasicMaterial({
      color: '#f2eee4',
      transparent: true,
      opacity: 0.58,
      depthWrite: false,
    });
    this.smokeInstanced = new THREE.InstancedMesh(puffGeo, this.smokeMat, 48);
    this.smokeInstanced.count = 0;
    this.giant.villageAnchor.add(this.smokeInstanced);

    // 2. Floating Weather & Delicate Sunlit Pollen Motes (1 draw call)
    const wxCount = 72;
    const wxGeo = new THREE.SphereGeometry(0.07, 6, 5);
    this.wxMat = new THREE.MeshBasicMaterial({
      color: '#fff6d6',
      transparent: true,
      opacity: 0.65,
      depthWrite: false,
    });
    this.wxInstanced = new THREE.InstancedMesh(wxGeo, this.wxMat, wxCount);
    this.wxInstanced.frustumCulled = false;
    this.scene.add(this.wxInstanced);
    this.wxParticles = [];
    for (let i = 0; i < wxCount; i++) {
      this.wxParticles.push({
        x: (Math.random() - 0.5) * 54,
        y: 6 + Math.random() * 20,
        z: (Math.random() - 0.5) * 30,
        speed: 0.65 + Math.random() * 1.1,
        phase: Math.random() * Math.PI * 2,
      });
    }

    // 3. Horn Soundwave Ring
    const hornGeo = new THREE.RingGeometry(0.85, 1.0, 32);
    hornGeo.rotateX(-Math.PI * 0.5);
    this.hornMat = new THREE.MeshBasicMaterial({
      color: '#ffe285',
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    this.hornRing = new THREE.Mesh(hornGeo, this.hornMat);
    this.hornRing.visible = false;
    this.giant.villageAnchor.add(this.hornRing);

    // 4. Pet Hearts rising above Onbu's head
    const heartTex = createHeartTexture();
    this.heartSprites = [];
    for (let i = 0; i < 5; i++) {
      const sp = new THREE.Sprite(
        new THREE.SpriteMaterial({ map: heartTex, transparent: true, opacity: 0, depthWrite: false })
      );
      sp.visible = false;
      this.scene.add(sp);
      this.heartSprites.push(sp);
    }

    // 5. Floating Feedback Text Sprites (pool of 8 crisp badges)
    this.floaterPool = [];
    for (let i = 0; i < 8; i++) {
      const c = document.createElement('canvas');
      c.width = 256;
      c.height = 64;
      const tex = new THREE.CanvasTexture(c);
      tex.colorSpace = THREE.SRGBColorSpace;
      const sp = new THREE.Sprite(
        new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false, depthWrite: false })
      );
      sp.visible = false;
      sp.renderOrder = 10;
      this.giant.villageAnchor.add(sp);
      this.floaterPool.push({ sprite: sp, canvas: c, ctx: c.getContext('2d'), tex, lastKey: '' });
    }
  }

  resize(w, h) {
    this.width = Math.max(1, w);
    this.height = Math.max(1, h);
    this.webgl.setSize(this.width, this.height, false);
    this.cam3d.aspect = this.width / this.height;
    this.cam3d.fov = this.height > this.width ? 50 : 38;
    this.cam3d.updateProjectionMatrix();
  }

  _setRayFromScreen(sx, sy) {
    this._ndc.x = (sx / this.width) * 2 - 1;
    this._ndc.y = -(sy / this.height) * 2 + 1;
    this.raycaster.setFromCamera(this._ndc, this.cam3d);
  }

  isClickOnGiantHead(sx, sy) {
    this._setRayFromScreen(sx, sy);
    const hits = this.raycaster.intersectObject(this.giant.headHitMesh, false);
    return hits.length > 0;
  }

  screenToTile(sx, sy) {
    this._setRayFromScreen(sx, sy);
    const hits = this.raycaster.intersectObject(this.giant.backHitMesh, false);
    if (!hits.length) return null;
    const localPt = this.giant.villageAnchor.worldToLocal(this._vec3.copy(hits[0].point));
    return backLocalToTile(localPt.x, localPt.z);
  }

  getRenderStats() {
    return {
      calls: this.lastRenderStats.calls,
      triangles: this.lastRenderStats.triangles,
    };
  }

  _updateCamera(state, nowSec) {
    const cam = this.camera;
    const minZ = cam.minZoom || 0.38;
    const maxZ = cam.maxZoom || 1.85;
    const zoom = clamp(cam.zoom || 0.44, minZ, maxZ);
    const zNorm = clamp((zoom - minZ) / (maxZ - minZ), 0, 1);
    const isPortrait = this.height > this.width;

    // True Steam Gameplay Camera:
    // zNorm = 0.0 (zoom 0.38): Wide epic side-view of whole seamless dinosaur, 4 IK legs, sunlit valley & canyon mesas
    // zNorm ≈ 0.04 (zoom 0.44 default): Balanced Steam hero framing — full village + unobstructed head + legs above dock
    // zNorm = 1.0 (zoom 1.85): Crisp elevated top-down city-building view
    const tDist = Math.pow(zNorm, 0.78);
    const tElev = Math.pow(zNorm, 1.55);
    const dist = lerp(isPortrait ? 80 : 72, 15.5, tDist);
    const elev = lerp(0.16, 0.74, tElev); // ~9° side profile -> ~42° close-up
    const azimuth = lerp(0.04, 0.03, zNorm);

    // Frame village center-left with dinosaur's friendly head cleanly inside right edge!
    const baseOffsetX = lerp(isPortrait ? 1.0 : 4.2, 0.0, Math.pow(zNorm, 1.1));
    const targetX = clamp(baseOffsetX - (cam.x || 0) * 0.025, -14.0, 20.0);
    const targetZ = clamp(-(cam.y || 0) * 0.023, -8.5, 8.5);
    const bodyY = this.giant.bodyGroup.position.y;
    const targetY = bodyY + BACK_BASE_Y + lerp(-5.0, 0.75, tDist);

    this._camTarget.set(targetX, targetY, targetZ);

    const shakeX =
      (state.giant?.shakeTimer || 0) > 0 ? Math.sin(nowSec * 44) * 0.42 * Math.min(1, state.giant.shakeTimer) : 0;

    const horiz = Math.cos(elev) * dist;
    const camX = targetX + Math.sin(azimuth) * horiz + shakeX;
    const camY = Math.max(5.0, targetY + Math.sin(elev) * dist);
    const camZ = targetZ + Math.cos(azimuth) * horiz;

    this.cam3d.position.set(camX, camY, camZ);
    this.cam3d.lookAt(this._camTarget);
    this.cam3d.updateMatrixWorld();
  }

  _updateEnvironment(state, biome, nowSec) {
    const tod = state.timeOfDay ?? 0.3;
    const weatherType = state.weather?.type || 'clear';
    this._updateSky(biome, tod, weatherType);

    const sunAngle = (tod - 0.25) * Math.PI * 2;
    const daylight = clamp(Math.sin(sunAngle) * 0.85 + 0.58, 0.2, 1.0);
    const sx = Math.cos(sunAngle) * 115 + 24;
    const sy = clamp(Math.sin(sunAngle) * 52 + 28, 22, 68);
    this.sunSprite.position.set(sx, sy, -158);
    this.sunLight.position.set(clamp(sx * 0.4, -60, 60), Math.max(26, sy * 0.7), 34);

    // Exact world travel locked 1:1 to dinosaur footsteps!
    const dist = state.distance || 0;
    const worldX = dist * WORLD_UNITS_PER_DIST;

    // 1. Far terracotta/sage mountain parallax (repeat=2.2 over width 520 => 1 tile = 236.36 units)
    if (this.bgMountainsTex) {
      this.bgMountainsTex.offset.x = ((worldX * 0.04) / 236.36) % 1;
    }
    if (this.bgMountainsMesh) {
      this.bgMountainsMesh.position.x = this._camTarget.x * 0.55;
    }

    // 2. Midground rolling green/ochre hills parallax (repeat=2.8 over width 360 => 1 tile = 128.57 units)
    if (this.bgHillsTex) {
      this.bgHillsTex.offset.x = ((worldX * 0.18) / 128.57) % 1;
    }
    if (this.bgHillsMesh) {
      this.bgHillsMesh.position.x = this._camTarget.x * 0.25;
    }

    // 3. Valley floor exact 1:1 ground lock (repeat=20 over width 480 => 1 tile = 24.0 world units)
    this.groundTex.offset.x = (worldX / 24.0) % 1;

    // 4. Painted Watercolor Ghibli Clouds drifting gently across the sky
    const cloudTint = this._color.set('#fffdf6').lerp(this._colorB.set('#f8ebc4'), 0.2);
    if (weatherType === 'rain') cloudTint.lerp(this._colorB.set('#8ca0b0'), 0.36);
    else if (weatherType === 'pollen_storm') cloudTint.lerp(this._colorB.set('#c4a4d8'), 0.24);
    const nightAmt = (1 - daylight) * 0.52;
    cloudTint.lerp(this._colorB.set('#3d4868'), nightAmt);
    this.cloudMat1.color.copy(cloudTint);
    this.cloudMat2.color.copy(cloudTint);

    const spanC = 330;
    const updateCloudGroup = (list, mesh) => {
      for (let i = 0; i < list.length; i++) {
        const cl = list[i];
        const cx = ((((cl.x - nowSec * cl.speed - worldX * 0.06) + spanC * 0.5) % spanC) + spanC) % spanC - spanC * 0.5;
        this._dummy.position.set(cx, cl.y + Math.sin(nowSec * 0.35 + cl.phase) * 0.45, cl.z);
        this._dummy.rotation.set(0, 0, 0);
        this._dummy.scale.set(cl.w, cl.h, 1);
        this._dummy.updateMatrix();
        mesh.setMatrixAt(i, this._dummy.matrix);
      }
      mesh.instanceMatrix.needsUpdate = true;
    };
    updateCloudGroup(this.clouds1, this.cloudMesh1);
    updateCloudGroup(this.clouds2, this.cloudMesh2);

    // 5. Living Scrolling World Props (locked 1:1 to dinosaur footsteps, riding undulating terrain!)
    const bId = biome.id || 'grassland';
    const propTint = this._color.set('#ffffff');
    if (bId === 'desert') propTint.set('#e8be84');
    else if (bId === 'mountains') propTint.set('#d2e2e0');
    else if (bId === 'jungle') propTint.set('#cab8da');
    else if (bId === 'ruins') propTint.set('#d8cfc2');
    propTint.lerp(this._colorB.set('#465272'), nightAmt);

    const spanP = this.WORLD_PROP_SPAN || 220;
    let pShCount = 0;

    for (const bucket of Object.values(this.propBuckets)) {
      bucket.mat.color.copy(propTint);
      const items = bucket.items;
      for (let i = 0; i < items.length; i++) {
        const it = items[i];
        const px = ((((it.x0 - worldX) + spanP * 0.5) % spanP) + spanP) % spanP - spanP * 0.5;
        const py = getValleyGroundY(px, it.z);
        const sway = it.swayAmp ? Math.sin(nowSec * 1.45 + it.phase) * it.swayAmp : 0;

        this._dummy.position.set(px, py - 0.08, it.z);
        this._dummy.rotation.set(0, 0, sway);
        this._dummy.scale.set(it.scale, it.scale, 1);
        this._dummy.updateMatrix();
        bucket.mesh.setMatrixAt(i, this._dummy.matrix);

        if (!it.fg && pShCount < 80) {
          this._dummy.position.set(px, py + 0.04, it.z);
          this._dummy.rotation.set(0, 0, 0);
          this._dummy.scale.set(it.scale * 0.9, 1, it.scale * 0.42);
          this._dummy.updateMatrix();
          this.propShadowMesh.setMatrixAt(pShCount++, this._dummy.matrix);
        }
      }
      bucket.mesh.count = items.length;
      if (items.length > 0) bucket.mesh.instanceMatrix.needsUpdate = true;
    }
    this.propShadowMesh.count = pShCount;
    if (pShCount > 0) this.propShadowMesh.instanceMatrix.needsUpdate = true;

    // 6. Distant Soaring Birds gliding lazily across the sky
    for (let i = 0; i < this.birdCount; i++) {
      const bd = this.birds[i];
      const bx = ((((bd.x0 + nowSec * bd.speed - worldX * 0.05) + 95) % 190) + 190) % 190 - 95;
      const by = bd.y0 + Math.sin(nowSec * 0.8 + bd.phase) * 1.4;
      const flap = 0.55 + Math.abs(Math.sin(nowSec * bd.flapSpeed + bd.phase)) * 0.75;
      this._dummy.position.set(bx, by, bd.z);
      this._dummy.rotation.set(0, 0, Math.sin(nowSec * 0.7 + bd.phase) * 0.08);
      this._dummy.scale.set(bd.scale, bd.scale * flap, 1);
      this._dummy.updateMatrix();
      this.birdMesh.setMatrixAt(i, this._dummy.matrix);
    }
    this.birdMesh.instanceMatrix.needsUpdate = true;
  }

  _updateVillage(state, nowSec) {
    for (const b of Object.values(this.spriteBuckets)) {
      b.count = 0;
    }
    let dirtRoadCount = 0;
    let stoneRoadCount = 0;
    let shadowCount = 0;
    let carryCount = 0;
    let scaffoldCount = 0;
    let smokeCount = 0;
    let markerCount = 0;
    let cropBudCount = 0;

    // Cylindrical-tilted billboard quaternion facing camera cleanly from back's local space
    this._euler.set(
      -0.2,
      Math.atan2(this.cam3d.position.x - this._camTarget.x, this.cam3d.position.z - this._camTarget.z),
      0,
      'YXZ'
    );
    this._quat.setFromEuler(this._euler);

    const pushShadow = (x, y, z, sx, sz) => {
      if (shadowCount >= 360) return;
      this._dummy.position.set(x, y + 0.032, z);
      this._dummy.rotation.set(0, 0, 0);
      this._dummy.scale.set(sx, 1, sz);
      this._dummy.updateMatrix();
      this.shadowInstanced.setMatrixAt(shadowCount++, this._dummy.matrix);
    };

    const pushSprite = (key, x, y, z, scaleMult = 1.0, swayZ = 0, tintHex = null) => {
      const bucket = this.spriteBuckets[key];
      if (!bucket || bucket.count >= bucket.cap) return;
      const idx = bucket.count++;
      this._dummy.position.set(x, y + 0.025, z);
      this._dummy.quaternion.copy(this._quat);
      if (swayZ !== 0) {
        this._dummy.rotateZ(swayZ);
      }
      this._dummy.scale.set(bucket.size.w * scaleMult, bucket.size.h * scaleMult, 1);
      this._dummy.updateMatrix();
      bucket.mesh.setMatrixAt(idx, this._dummy.matrix);
      this._color.set(tintHex !== null ? tintHex : '#ffffff');
      bucket.mesh.setColorAt(idx, this._color);
    };

    const CROP_BUD_COLORS = {
      beets: '#c94e5c',
      cactus: '#5ca650',
      mushrooms: '#d99f5b',
      herbs: '#68c978',
    };
    const BUD_OFFSETS = [
      [-0.58, -0.52],
      [0.58, -0.52],
      [-0.58, 0.56],
      [0.58, 0.56],
    ];

    // 1. Tiles: Roads, Natural Features, Harvest Markers, Buildings & Growing Farm Plots
    for (const tile of state.tiles) {
      if (tile.blocked) continue;
      const pos = tileToBackLocal(tile.c, tile.r);

      if (tile.road) {
        this._dummy.position.set(pos.x, pos.y + 0.045, pos.z);
        this._dummy.rotation.set(0, 0, 0);
        this._dummy.scale.set(1.12, 1, 1.12);
        this._dummy.updateMatrix();
        if (tile.road === 'stone_road' && stoneRoadCount < 160) {
          this.stoneRoadMesh.setMatrixAt(stoneRoadCount++, this._dummy.matrix);
        } else if (dirtRoadCount < 160) {
          this.dirtRoadMesh.setMatrixAt(dirtRoadCount++, this._dummy.matrix);
        }
      }

      if (tile.feature) {
        const f = tile.feature;
        if (f === 'tree') {
          const sway = Math.sin(nowSec * 1.8 + tile.c * 0.7 + tile.r * 0.5) * 0.045;
          pushShadow(pos.x, pos.y, pos.z, 1.38, 1.04);
          pushSprite('tree', pos.x, pos.y, pos.z, 1.0, sway);
        } else if (f === 'spore') {
          const pulse = 0.92 + Math.sin(nowSec * 4.2 + tile.c) * 0.14;
          pushShadow(pos.x, pos.y, pos.z, 1.15, 0.9);
          pushSprite('spore', pos.x, pos.y, pos.z, pulse, 0, '#e6b8ff');
        } else if (f === 'parasite') {
          const pulse = 1.2 + Math.sin(nowSec * 5.6 + tile.c * 0.9) * 0.14;
          pushShadow(pos.x, pos.y, pos.z, 1.3, 0.98);
          pushSprite('spore', pos.x, pos.y, pos.z, pulse, 0, '#ff5c7a');
        } else if (this.spriteBuckets[f]) {
          pushShadow(pos.x, pos.y, pos.z, 1.1, 0.88);
          pushSprite(f, pos.x, pos.y, pos.z, 1.0);
        }

        // Pulsing harvest order or parasite warning ring
        if ((tile.markedHarvest || f === 'parasite') && markerCount < 64) {
          const pulseS = 0.95 + Math.sin(nowSec * 5.2 + tile.c + tile.r) * 0.14;
          this._dummy.position.set(pos.x, pos.y + 0.075, pos.z);
          this._dummy.rotation.set(0, 0, 0);
          this._dummy.scale.set(pulseS, 1, pulseS);
          this._dummy.updateMatrix();
          this.harvestMarkers.setMatrixAt(markerCount, this._dummy.matrix);
          this._color.set(f === 'parasite' ? '#ff4f6e' : '#ffcf5c');
          this.harvestMarkers.setColorAt(markerCount, this._color);
          markerCount++;
        }
      }

      if (tile.building) {
        const b = tile.building;
        const spriteKey = getBuildingSpriteKey ? getBuildingSpriteKey(b.id) : 'hut';
        const resolvedKey = this.spriteBuckets[spriteKey] ? spriteKey : 'hut';
        pushShadow(pos.x, pos.y, pos.z, 1.72, 1.32);

        if (!b.built) {
          const prog = clamp(b.buildProgress || 0, 0.15, 1);
          pushSprite(resolvedKey, pos.x, pos.y, pos.z, 0.55 + prog * 0.45, 0, '#d6c8b0');
          if (scaffoldCount < 32) {
            this._dummy.position.set(pos.x, pos.y + 0.05, pos.z + 0.14);
            this._dummy.quaternion.copy(this._quat);
            this._dummy.scale.set(1.82, 1.72, 1);
            this._dummy.updateMatrix();
            this.scaffoldInstanced.setMatrixAt(scaffoldCount++, this._dummy.matrix);
          }
        } else {
          const tint = b.damaged ? (Math.sin(nowSec * 8) > 0 ? '#ff9b85' : '#e08070') : '#ffffff';
          pushSprite(resolvedKey, pos.x, pos.y, pos.z, 1.0, 0, tint);

          // Growing farm crop plots around every built farm
          if (b.id === 'farm' && this.cropPlots) {
            const crop = CROPS[b.crop] || CROPS.beets;
            const growRatio = clamp((b.prodTimer || 0) / (crop.growSec || 18), 0.25, 1.0);
            const budCol = CROP_BUD_COLORS[b.crop] || '#68c978';
            for (const [ox, oz] of BUD_OFFSETS) {
              if (cropBudCount >= 160) break;
              this._dummy.position.set(pos.x + ox, pos.y + 0.02, pos.z + oz);
              this._dummy.rotation.set(0, (tile.c + tile.r) * 0.6, 0);
              this._dummy.scale.set(0.75 + growRatio * 0.45, growRatio * 1.45, 0.75 + growRatio * 0.45);
              this._dummy.updateMatrix();
              this.cropPlots.setMatrixAt(cropBudCount, this._dummy.matrix);
              this._color.set(budCol);
              this.cropPlots.setColorAt(cropBudCount, this._color);
              cropBudCount++;
            }
          }

          if (!b.damaged && CHIMNEY_BUILDINGS.has(b.id) && smokeCount < 46) {
            for (let s = 0; s < 2 && smokeCount < 48; s++) {
              const phase = (nowSec * 0.48 + tile.c * 0.37 + tile.r * 0.23 + s * 0.5) % 1;
              const sc = (0.48 + phase * 1.15) * (1 - phase * 0.45);
              this._dummy.position.set(
                pos.x + Math.sin(nowSec * 1.4 + phase * 4) * 0.18 - phase * 0.5,
                pos.y + 1.65 + phase * 1.85,
                pos.z
              );
              this._dummy.rotation.set(0, 0, 0);
              this._dummy.scale.set(sc, sc * 0.85, sc);
              this._dummy.updateMatrix();
              this.smokeInstanced.setMatrixAt(smokeCount++, this._dummy.matrix);
            }
          }
        }
      }
    }

    // 2. Villagers walking across Onbu's back (+ carried resource bundles!)
    for (const v of state.villagers || []) {
      const vx = v.x ?? 14;
      const vy = v.y ?? 8;
      const pos = tileToBackLocal(vx, vy);
      const bob = Math.abs(Math.sin(v.bob || 0)) * 0.14;
      const lean = Math.sin(v.bob || 0) * 0.08;
      pushShadow(pos.x, pos.y, pos.z, 0.62, 0.48);
      pushSprite('villager', pos.x, pos.y + bob, pos.z, 1.0, lean, v.sick ? '#c59ae0' : '#ffffff');

      if (v.carrying && carryCount < 64) {
        const carryCol = CARRY_COLORS[v.carrying] || '#d8b272';
        this._dummy.position.set(pos.x + 0.34, pos.y + 0.46 + bob * 1.15, pos.z + 0.18);
        this._dummy.rotation.set(0, nowSec * 1.2 + vx, lean);
        this._dummy.scale.set(1.05, 0.9, 1.05);
        this._dummy.updateMatrix();
        this.carryInstanced.setMatrixAt(carryCount, this._dummy.matrix);
        this._color.set(carryCol);
        this.carryInstanced.setColorAt(carryCount, this._color);
        carryCount++;
      }
    }

    // Commit instanced counts & matrices
    this.dirtRoadMesh.count = dirtRoadCount;
    if (dirtRoadCount > 0) this.dirtRoadMesh.instanceMatrix.needsUpdate = true;

    this.stoneRoadMesh.count = stoneRoadCount;
    if (stoneRoadCount > 0) this.stoneRoadMesh.instanceMatrix.needsUpdate = true;

    this.shadowInstanced.count = shadowCount;
    if (shadowCount > 0) this.shadowInstanced.instanceMatrix.needsUpdate = true;

    this.carryInstanced.count = carryCount;
    if (carryCount > 0) {
      this.carryInstanced.instanceMatrix.needsUpdate = true;
      if (this.carryInstanced.instanceColor) this.carryInstanced.instanceColor.needsUpdate = true;
    }

    this.scaffoldInstanced.count = scaffoldCount;
    if (scaffoldCount > 0) this.scaffoldInstanced.instanceMatrix.needsUpdate = true;

    this.smokeInstanced.count = smokeCount;
    if (smokeCount > 0) this.smokeInstanced.instanceMatrix.needsUpdate = true;

    if (this.harvestMarkers) {
      this.harvestMarkers.count = markerCount;
      if (markerCount > 0) {
        this.harvestMarkers.instanceMatrix.needsUpdate = true;
        if (this.harvestMarkers.instanceColor) this.harvestMarkers.instanceColor.needsUpdate = true;
      }
    }

    if (this.cropPlots) {
      this.cropPlots.count = cropBudCount;
      if (cropBudCount > 0) {
        this.cropPlots.instanceMatrix.needsUpdate = true;
        if (this.cropPlots.instanceColor) this.cropPlots.instanceColor.needsUpdate = true;
      }
    }

    for (const bucket of Object.values(this.spriteBuckets)) {
      bucket.mesh.count = bucket.count;
      if (bucket.count > 0) {
        bucket.mesh.instanceMatrix.needsUpdate = true;
        if (bucket.mesh.instanceColor) bucket.mesh.instanceColor.needsUpdate = true;
      }
    }

    // 3. Subtle Build Grid Highlight ONLY when hovering or placing/selecting
    const ht = this.hoverTile;
    if (ht && ht.c >= 0 && ht.c < GRID_COLS && ht.r >= 0 && ht.r < GRID_ROWS) {
      const tile = state.tiles[ht.r * GRID_COLS + ht.c];
      if (tile && !tile.blocked) {
        const pos = tileToBackLocal(ht.c, ht.r);
        this.hoverHighlight.position.set(pos.x, pos.y + 0.07, pos.z);
        const tool = state.selectedTool || 'inspect';
        const isBuild = tool !== 'inspect' && tool !== 'harvest' && BUILDINGS[tool];
        const canPlace = !isBuild || (!tile.building && tile.feature !== 'spore');
        this.hoverHighlight.material.color.set(canPlace ? '#ffe999' : '#f2796b');
        this.hoverHighlight.visible = true;
      } else {
        this.hoverHighlight.visible = false;
      }
    } else {
      this.hoverHighlight.visible = false;
    }

    const st = state.selectedTile;
    if (st && st.c >= 0 && st.c < GRID_COLS && st.r >= 0 && st.r < GRID_ROWS) {
      const pos = tileToBackLocal(st.c, st.r);
      this.selectHighlight.position.set(pos.x, pos.y + 0.08, pos.z);
      this.selectHighlight.visible = true;
    } else {
      this.selectHighlight.visible = false;
    }
  }

  _updateEffects(state, biome, nowSec) {
    // 1. Dynamic Weather & Sunlit Pollen Particles
    const bId = biome.id || 'grassland';
    const weatherType = state.weather?.type || 'clear';

    if (weatherType === 'rain') {
      this.wxMat.color.set('#b8dcff');
      this.wxMat.opacity = 0.7;
    } else if (weatherType === 'pollen_storm' || bId === 'jungle' || bId === 'ruins') {
      this.wxMat.color.set('#d27ef7');
      this.wxMat.opacity = 0.76;
    } else if (weatherType === 'heatwave' || bId === 'desert') {
      this.wxMat.color.set('#f5cf8e');
      this.wxMat.opacity = 0.62;
    } else if (bId === 'mountains') {
      this.wxMat.color.set('#e8f2f7');
      this.wxMat.opacity = 0.48;
    } else {
      this.wxMat.color.set('#fff6d2');
      this.wxMat.opacity = 0.56;
    }

    const isRain = weatherType === 'rain';
    const windX = isRain ? -3.4 : bId === 'desert' ? -6.5 : bId === 'mountains' ? -3.2 : -1.6;
    for (let i = 0; i < this.wxParticles.length; i++) {
      const p = this.wxParticles[i];
      const px = (((p.x + nowSec * windX * p.speed + 24) % 48) + 48) % 48 - 24;
      const py = isRain
        ? (((p.y - nowSec * 14 * p.speed) % 18) + 18) % 18 + 2
        : p.y + Math.sin(nowSec * 1.45 + p.phase) * 0.95;
      const pz = p.z + Math.cos(nowSec * 0.9 + p.phase) * 0.7;

      this._dummy.position.set(px, py, pz);
      if (isRain) {
        this._dummy.rotation.set(0, 0, -0.22);
        this._dummy.scale.set(0.28, 2.7, 0.28);
      } else {
        const sc = bId === 'mountains' ? 2.1 : weatherType === 'pollen_storm' ? 1.25 : 0.88;
        this._dummy.rotation.set(0, 0, 0);
        this._dummy.scale.set(sc, sc * (bId === 'mountains' ? 0.5 : 1), sc);
      }
      this._dummy.updateMatrix();
      this.wxInstanced.setMatrixAt(i, this._dummy.matrix);
    }
    this.wxInstanced.instanceMatrix.needsUpdate = true;

    // 2. Horn Soundwave Ring
    const hw = state.hornWave || 0;
    if (hw > 0.01) {
      const prog = 1 - hw;
      this.hornRing.visible = true;
      this.hornRing.position.set(0, 1.4 + prog * 2.5, 0);
      const r = 1.5 + prog * 18;
      this.hornRing.scale.set(r, r, 1);
      this.hornMat.opacity = hw * 0.85;
    } else {
      this.hornRing.visible = false;
    }

    // 3. Pet Hearts rising above Onbu's head
    const ph = state.petHearts || 0;
    if (ph > 0.01) {
      const headPos = this.giant.getHeadWorldPos(this._vec3B);
      const prog = 1 - ph;
      for (let i = 0; i < this.heartSprites.length; i++) {
        const sp = this.heartSprites[i];
        sp.visible = true;
        const spread = (i - 2) * 1.15;
        sp.position.set(
          headPos.x + 1.0 + spread + Math.sin(nowSec * 4 + i) * 0.35,
          headPos.y + 3.2 + prog * 4.5 + (i % 2) * 0.7,
          headPos.z + (i % 3 - 1) * 0.8
        );
        const s = 1.3 + (1 - prog) * 0.35;
        sp.scale.set(s, s, 1);
        sp.material.opacity = clamp(ph * 1.3, 0, 1);
      }
    } else {
      for (const sp of this.heartSprites) sp.visible = false;
    }

    // 4. Floating Feedback Numbers (pool of 8 crisp badges)
    const floaters = state.floaters || [];
    const activeCount = Math.min(floaters.length, this.floaterPool.length);
    for (let i = 0; i < this.floaterPool.length; i++) {
      const slot = this.floaterPool[i];
      if (i >= activeCount) {
        slot.sprite.visible = false;
        continue;
      }
      const fl = floaters[floaters.length - 1 - i];
      const key = `${fl.text}_${fl.color}`;
      if (slot.lastKey !== key) {
        slot.lastKey = key;
        const ctx = slot.ctx;
        ctx.clearRect(0, 0, 256, 64);
        ctx.font = 'bold 26px Georgia, serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.lineWidth = 5;
        ctx.strokeStyle = 'rgba(38, 27, 18, 0.92)';
        ctx.strokeText(fl.text, 128, 32);
        ctx.fillStyle = fl.color || '#fff7e6';
        ctx.fillText(fl.text, 128, 32);
        slot.tex.needsUpdate = true;
      }
      const u = 1 - clamp((fl.life || 0) / (fl.maxLife || 1.5), 0, 1);
      const pos = tileToBackLocal(fl.c ?? 14, fl.r ?? 8);
      slot.sprite.position.set(pos.x, pos.y + 1.9 + u * 1.9, pos.z);
      slot.sprite.scale.set(3.4, 0.85, 1);
      slot.sprite.material.opacity = clamp(1 - u * 0.95, 0, 1);
      slot.sprite.visible = true;
    }
  }

  render(state, nowSec = 0) {
    const dt = this._lastTimeSec > 0 ? Math.min(0.05, Math.max(0, nowSec - this._lastTimeSec)) : 0.016;
    this._lastTimeSec = nowSec;

    const biome = BIOMES[state.biome] || BIOMES.grassland;

    // 1. Animate Hand-Painted 2.5D Onbu Giant
    this.giant.update(state, dt, nowSec);

    // 2. Smooth Steam 3D Perspective Camera (close-up village <-> epic side-view)
    this._updateCamera(state, nowSec);

    // 3. Sky, sun/moon, stars, bg_vista panorama, valley floor, parallax ridges, 3D clouds
    this._updateEnvironment(state, biome, nowSec);

    // 4. 2.5D Instanced Village sprites, roads, carried bundles, shadows, scaffolds, smoke
    this._updateVillage(state, nowSec);

    // 5. Weather/pollen particles, horn waves, pet hearts, floaters
    this._updateEffects(state, biome, nowSec);

    // 6. Render & capture WebGL draw call stats
    this.webgl.render(this.scene, this.cam3d);
    this.lastRenderStats.calls = this.webgl.info.render.calls;
    this.lastRenderStats.triangles = this.webgl.info.render.triangles;
  }
}
