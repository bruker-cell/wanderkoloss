import * as THREE from 'three';
import { GRID_COLS, GRID_ROWS, BIOMES, BUILDINGS } from './config.js';
import {
  createGiant3D,
  createToonGradient,
  BACK_BASE_Y,
  TILE_SIZE,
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
  constructor(canvas, camera) {
    this.canvas = canvas;
    this.camera = camera;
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

    // 2. Scene, Warm Golden Atmospheric Fog (melts sunlit ground into bg_vista mountains) & Perspective Camera
    this.scene = new THREE.Scene();
    this.fog = new THREE.Fog('#efe2be', 72, 195);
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

    // 4. Load Ghibli 2D Sprite Pack (village + giant + bg_vista) upfront
    this.spritePack = loadSpritePack(THREE) || {};

    // 5. Dynamic Sky Dome + Sun/Moon + Stars
    this._initSky();

    // 6. Painted Ghibli Mountain Vista + Scrolling Valley Ground + 3 Parallax Ridges + 3D Clouds
    this.toonGrad = createToonGradient();
    this._initLandscape();
    this._initClouds();

    // 7. Hand-Painted 2.5D Ghibli Onbu Giant + Curved Mossy 3D Back Plateau
    this.giant = createGiant3D(this.spritePack);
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
    this.skyDome.renderOrder = -10;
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
    this.sunSprite.renderOrder = -4;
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

    // Harmonize painted Ghibli mountain vista with daylight, sunset & weather
    if (this.bgVistaMat) {
      this.bgVistaMat.color
        .set('#ffffff')
        .lerp(sunsetWarm, sunset * 0.2)
        .lerp(nightBot, (1 - daylight) * 0.62);
      if (weatherType === 'rain') {
        this.bgVistaMat.color.lerp(this._color.set('#a0b4c2'), 0.26);
      } else if (weatherType === 'pollen_storm') {
        this.bgVistaMat.color.lerp(this._color.set('#caa4de'), 0.2);
      }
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
    // 1. Wide painted Ghibli Mountain & Sky Vista panorama (1 draw call)
    // Positioned so turquoise-to-gold sky, cumulus clouds & terracotta/sage mountains
    // shine beautifully in BOTH default village view AND zoomed-out full-dino view!
    const vistaTex = this.spritePack.bg_vista || createFallbackVistaTexture();
    this.bgVistaMat = new THREE.MeshBasicMaterial({
      map: vistaTex,
      color: new THREE.Color('#ffffff'),
      fog: false,
      depthWrite: false,
    });
    const vistaGeo = new THREE.PlaneGeometry(420, 68);
    this.bgVistaMesh = new THREE.Mesh(vistaGeo, this.bgVistaMat);
    this.bgVistaMesh.position.set(0, 32, -155);
    this.bgVistaMesh.renderOrder = -5;
    this.scene.add(this.bgVistaMesh);

    // 2. Bright, warm, sunlit painted valley floor using bg_ground (RepeatWrapping, scrolls with state.distance)
    // Ends right in front of bgVistaMesh (z=-154) bathed in golden horizon fog so it melts seamlessly into the mountains!
    this.groundTex = this.spritePack.bg_ground || createValleyGroundTexture();
    this.groundTex.wrapS = THREE.RepeatWrapping;
    this.groundTex.wrapT = THREE.RepeatWrapping;
    this.groundTex.repeat.set(18, 9);
    this.groundTex.anisotropy = 4;
    this.groundMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color('#ffffff'),
      map: this.groundTex,
      fog: true,
    });
    const groundGeo = new THREE.PlaneGeometry(480, 220);
    groundGeo.rotateX(-Math.PI * 0.5);
    this.groundMesh = new THREE.Mesh(groundGeo, this.groundMat);
    this.groundMesh.position.set(0, -0.05, -44);
    this.scene.add(this.groundMesh);

    this.ridges = [];
  }

  _initClouds() {
    // 16 fluffy layered Ghibli cumulus cloud clusters rendered in 1 InstancedMesh draw call
    const puffGeo = new THREE.SphereGeometry(1, 10, 8);
    this.cloudMat = new THREE.MeshToonMaterial({
      color: '#fffdf4',
      gradientMap: this.toonGrad,
      transparent: true,
      opacity: 0.88,
    });
    this.cloudClusters = [];
    let totalPuffs = 0;

    for (let i = 0; i < 16; i++) {
      const puffCount = 3 + (i % 3);
      const puffs = [];
      for (let p = 0; p < puffCount; p++) {
        puffs.push({
          ox: (p - (puffCount - 1) * 0.5) * (2.9 + (i % 2) * 0.75),
          oy: (p % 2 === 0 ? 0.55 : -0.2) + (p === 1 ? 0.8 : 0),
          oz: (p % 2 - 0.5) * 1.1,
          sx: 3.4 + (p === 1 ? 1.5 : 0) + (i % 3) * 0.55,
          sy: 1.8 + (p === 1 ? 0.78 : 0),
          sz: 2.3 + (i % 2) * 0.6,
        });
      }
      totalPuffs += puffCount;
      this.cloudClusters.push({
        x: -135 + (i / 16) * 270 + (Math.random() - 0.5) * 12,
        y: 26.0 + (i % 5) * 3.8,
        z: -50 - (i % 4) * 22,
        speed: 0.48 + (i % 4) * 0.22,
        puffs,
      });
    }

    this.cloudInstanced = new THREE.InstancedMesh(puffGeo, this.cloudMat, totalPuffs);
    this.cloudInstanced.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.scene.add(this.cloudInstanced);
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

    // 2. Floating Weather & Sunlit Pollen Particles (1 draw call)
    const wxCount = 72;
    const wxGeo = new THREE.SphereGeometry(0.14, 6, 5);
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
    const minZ = cam.minZoom || 0.42;
    const maxZ = cam.maxZoom || 1.85;
    const zoom = clamp(cam.zoom || 1.05, minZ, maxZ);
    const zNorm = clamp((zoom - minZ) / (maxZ - minZ), 0, 1);
    const isPortrait = this.height > this.width;

    // True Steam Gameplay Camera:
    // zNorm = 0.0 (zoom 0.42): Epic side-view of whole seamless dinosaur, 4 legs, tail, sunlit valley & bg_vista
    // zNorm = 0.44 (zoom 1.05 default): Crisp elevated 3/4 view of village + friendly dino head on right + Ghibli vista
    // zNorm = 1.0 (zoom 1.85): Close-up village management view
    const tDist = Math.pow(zNorm, 0.72);
    const tElev = Math.pow(zNorm, 1.85);
    const dist = lerp(isPortrait ? 78 : 66, 15.5, tDist);
    const elev = lerp(0.14, 0.68, tElev); // ~8 deg epic side-view -> ~14.8 deg scenic village+vista default -> ~39 deg close-up
    const azimuth = lerp(0.05, 0.03, zNorm);

    // Frame village center-left with dinosaur's friendly head clearly visible on the right!
    const baseOffsetX = lerp(isPortrait ? 1.5 : 3.2, 0.0, Math.pow(zNorm, 1.35));
    const targetX = clamp(baseOffsetX - (cam.x || 0) * 0.025, -14.0, 20.0);
    const targetZ = clamp(-(cam.y || 0) * 0.023, -8.5, 8.5);
    const bodyY = this.giant.bodyGroup.position.y;
    const targetY = bodyY + BACK_BASE_Y + lerp(-4.4, 0.75, tDist);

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

    // Warm golden sunlight glow arc in front of bg_vista sky
    const sunAngle = (tod - 0.25) * Math.PI * 2;
    const sx = Math.cos(sunAngle) * 115 + 24;
    const sy = clamp(Math.sin(sunAngle) * 52 + 28, 18, 68);
    this.sunSprite.position.set(sx, sy, -152);
    this.sunLight.position.set(clamp(sx * 0.4, -60, 60), Math.max(26, sy * 0.7), 34);

    // Subtle parallax shift for painted Ghibli mountain vista so edges never show
    if (this.bgVistaMesh) {
      this.bgVistaMesh.position.x = this._camTarget.x * 0.45;
    }

    // Scroll sunlit painted valley floor smoothly with state.distance
    const dist = state.distance || 0;
    this.groundTex.offset.x = (dist * 0.045) % 1;

    // Update drifting layered 3D cumulus clouds
    let ci = 0;
    const cloudTint = this._color.set('#fffdf6').lerp(this._colorB.set('#f5ebbe'), 0.22);
    if (weatherType === 'rain') cloudTint.lerp(this._colorB.set('#96a8b5'), 0.35);
    this.cloudMat.color.copy(cloudTint);

    for (const cl of this.cloudClusters) {
      const cx = (((cl.x - nowSec * cl.speed - dist * 0.14 + 135) % 270) + 270) % 270 - 135;
      for (const p of cl.puffs) {
        this._dummy.position.set(cx + p.ox, cl.y + p.oy + Math.sin(nowSec * 0.4 + cl.z) * 0.25, cl.z + p.oz);
        this._dummy.scale.set(p.sx, p.sy, p.sz);
        this._dummy.rotation.set(0, 0, 0);
        this._dummy.updateMatrix();
        this.cloudInstanced.setMatrixAt(ci++, this._dummy.matrix);
      }
    }
    this.cloudInstanced.instanceMatrix.needsUpdate = true;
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

    // 1. Tiles: Roads, Natural Features, Buildings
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
        } else if (this.spriteBuckets[f]) {
          pushShadow(pos.x, pos.y, pos.z, 1.1, 0.88);
          pushSprite(f, pos.x, pos.y, pos.z, 1.0);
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
