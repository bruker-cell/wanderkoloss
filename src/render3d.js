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
  g.addColorStop(0, 'rgba(32, 26, 18, 0.44)');
  g.addColorStop(0.6, 'rgba(32, 26, 18, 0.22)');
  g.addColorStop(1, 'rgba(32, 26, 18, 0.0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Create a warm painterly road tile texture (dirt path or cobblestone).
 */
function createRoadTexture(isStone) {
  const size = 64;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, size, size);

  if (isStone) {
    ctx.fillStyle = '#a89f8e';
    ctx.strokeStyle = '#5c5446';
    ctx.lineWidth = 2;
    const stones = [
      [12, 12, 18, 15],
      [34, 10, 19, 16],
      [10, 32, 21, 18],
      [35, 31, 18, 20],
    ];
    for (const [x, y, w, h] of stones) {
      ctx.beginPath();
      ctx.roundRect(x, y, w, h, 5);
      ctx.fill();
      ctx.stroke();
    }
  } else {
    const g = ctx.createRadialGradient(32, 32, 4, 32, 32, 30);
    g.addColorStop(0, 'rgba(186, 149, 98, 0.92)');
    g.addColorStop(0.72, 'rgba(164, 128, 82, 0.78)');
    g.addColorStop(1, 'rgba(150, 118, 76, 0.0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, size, size);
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
  // Vertical posts
  ctx.beginPath();
  ctx.moveTo(22, 122);
  ctx.lineTo(22, 24);
  ctx.moveTo(106, 122);
  ctx.lineTo(106, 24);
  // Horizontal beams
  ctx.moveTo(14, 96);
  ctx.lineTo(114, 96);
  ctx.moveTo(14, 52);
  ctx.lineTo(114, 52);
  ctx.stroke();

  // Cross bracing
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
    const x = ((Math.sin(i * 19.3) * 43758.5) % 1 + 1) % 1 * size;
    const y = ((Math.cos(i * 41.7) * 29123.4) % 1 + 1) % 1 * size;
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
 * Build a wide seamless 3D Ghibli mountain range ribbon (1 draw call per layer!).
 */
function buildMountainRidgeGeometry(width, height, depth, seed, peakCount) {
  const segX = 72;
  const positions = [];
  const indices = [];

  for (let i = 0; i <= segX; i++) {
    const u = i / segX;
    const x = (u - 0.5) * width;
    // Periodic phase so left/right edges tile seamlessly when scrolling!
    const p = u * Math.PI * 2;
    const h =
      height *
      (0.35 +
        0.34 * Math.abs(Math.sin(p * peakCount + seed)) +
        0.22 * Math.sin(p * (peakCount * 2) + seed * 1.7) +
        0.12 * Math.cos(p * (peakCount * 3) + seed * 0.6));
    const ridgeY = Math.max(2.0, h);
    const zJitter = Math.sin(p * (peakCount + 1) + seed) * depth * 0.35;

    // Bottom-front, Crest, Bottom-back
    positions.push(x, -1.5, depth * 0.5 + zJitter);
    positions.push(x, ridgeY, zJitter);
    positions.push(x, -1.5, -depth * 0.5 + zJitter);
  }

  for (let i = 0; i < segX; i++) {
    const a = i * 3;
    const b = (i + 1) * 3;
    // Front slope
    indices.push(a, b, b + 1);
    indices.push(a, b + 1, a + 1);
    // Back slope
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
 * Sprite visual sizing & vertical offset per sprite key.
 */
const SPRITE_SIZES = {
  tree: { w: 1.55, h: 1.95 },
  rock: { w: 1.15, h: 0.95 },
  berry: { w: 1.15, h: 1.05 },
  mushroom: { w: 1.1, h: 1.05 },
  spore: { w: 1.2, h: 1.25 },
  villager: { w: 0.68, h: 0.85 },
  tent: { w: 1.45, h: 1.35 },
  hut: { w: 1.7, h: 1.65 },
  farm: { w: 1.6, h: 1.35 },
  airwell: { w: 1.55, h: 1.75 },
  workshop: { w: 1.65, h: 1.6 },
  horn_tower: { w: 1.6, h: 2.25 },
  scout_tower: { w: 1.55, h: 2.2 },
  research: { w: 1.7, h: 1.7 },
  herb_doctor: { w: 1.6, h: 1.6 },
  decontaminator: { w: 1.65, h: 1.7 },
  blood_extractor: { w: 1.65, h: 1.75 },
  kitchen: { w: 1.65, h: 1.6 },
  feeder: { w: 1.65, h: 1.75 },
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
    this.webgl.toneMappingExposure = 1.06;
    this.webgl.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));

    // 2. Scene, Fog & Perspective Camera
    this.scene = new THREE.Scene();
    this.fog = new THREE.FogExp2('#d8e6cf', 0.0042);
    this.scene.fog = this.fog;

    this.cam3d = new THREE.PerspectiveCamera(40, 16 / 9, 0.5, 420);
    this.cam3d.position.set(0, 22, 34);
    this.cam3d.lookAt(0, BACK_BASE_Y, 0);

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
    this._camTarget = new THREE.Vector3(0, BACK_BASE_Y + 0.6, 0);

    // 3. Studio-Ghibli Lighting
    this.hemiLight = new THREE.HemisphereLight('#d6eef5', '#73824d', 1.08);
    this.scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight('#fff2d4', 1.38);
    this.sunLight.position.set(36, 48, 28);
    this.scene.add(this.sunLight);

    this.rimLight = new THREE.DirectionalLight('#b4d8e8', 0.35);
    this.rimLight.position.set(-28, 18, -32);
    this.scene.add(this.rimLight);

    // 4. Dynamic Sky Dome + Sun/Moon + Stars
    this._initSky();

    // 5. Scrolling Valley Ground + 3 Layered Mountain Ranges + 3D Clouds
    this.toonGrad = createToonGradient();
    this._initLandscape();
    this._initClouds();

    // 6. Monumental 3D Onbu Giant
    this.giant = createGiant3D();
    this.scene.add(this.giant.root);

    // 7. Load Ghibli 2D Sprite Pack & Build Instanced 2.5D Village Layers
    this.spritePack = loadSpritePack(THREE) || {};
    if (this.spritePack.back_terrain) {
      this.giant.setBackTexture(this.spritePack.back_terrain);
    }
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

    const skyGeo = new THREE.SphereGeometry(260, 20, 14);
    const skyMat = new THREE.MeshBasicMaterial({
      map: this._skyTex,
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
    });
    this.skyDome = new THREE.Mesh(skyGeo, skyMat);
    this.scene.add(this.skyDome);

    // Glowing Sun / Moon disc
    const sunCanvas = document.createElement('canvas');
    sunCanvas.width = 64;
    sunCanvas.height = 64;
    const sctx = sunCanvas.getContext('2d');
    const sg = sctx.createRadialGradient(32, 32, 6, 32, 32, 30);
    sg.addColorStop(0, 'rgba(255, 252, 232, 1)');
    sg.addColorStop(0.45, 'rgba(255, 238, 184, 0.85)');
    sg.addColorStop(1, 'rgba(255, 224, 150, 0)');
    sctx.fillStyle = sg;
    sctx.fillRect(0, 0, 64, 64);
    const sunTex = new THREE.CanvasTexture(sunCanvas);
    sunTex.colorSpace = THREE.SRGBColorSpace;
    this.sunSprite = new THREE.Sprite(
      new THREE.SpriteMaterial({ map: sunTex, transparent: true, fog: false, depthWrite: false })
    );
    this.sunSprite.scale.set(28, 28, 1);
    this.scene.add(this.sunSprite);

    // Night stars (1 draw call)
    const starCount = 90;
    const starPos = new Float32Array(starCount * 3);
    for (let i = 0; i < starCount; i++) {
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.random() * Math.PI * 0.42;
      const r = 230;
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

  _updateSky(biome, tod) {
    // Quantize updates so we don't re-upload canvas every frame
    const todBucket = Math.round(tod * 60);
    const key = `${biome.id}_${todBucket}`;
    if (key === this._lastSkyKey) return;
    this._lastSkyKey = key;

    // Daylight curve: 0.25..0.75 is bright day, 0..0.15 & 0.85..1 is twilight/night
    const sunAngle = (tod - 0.25) * Math.PI * 2;
    const daylight = clamp(Math.sin(sunAngle) * 0.85 + 0.55, 0.14, 1.0);
    const sunset = clamp(1 - Math.abs(Math.sin(sunAngle)) * 2.6, 0, 1);

    const topCol = new THREE.Color(biome.skyTop);
    const midCol = new THREE.Color(biome.skyMid);
    const botCol = new THREE.Color(biome.skyBottom);
    const nightTop = new THREE.Color('#1d2742');
    const nightBot = new THREE.Color('#394366');
    const sunsetWarm = new THREE.Color('#e89964');

    topCol.lerp(nightTop, 1 - daylight);
    midCol.lerp(sunsetWarm, sunset * 0.32).lerp(nightTop, (1 - daylight) * 0.85);
    botCol.lerp(sunsetWarm, sunset * 0.45).lerp(nightBot, (1 - daylight) * 0.78);

    const ctx = this._skyCtx;
    const grad = ctx.createLinearGradient(0, 0, 0, 64);
    grad.addColorStop(0.0, `#${topCol.getHexString()}`);
    grad.addColorStop(0.36, `#${midCol.getHexString()}`);
    grad.addColorStop(0.55, `#${botCol.getHexString()}`);
    grad.addColorStop(1.0, `#${botCol.getHexString()}`);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 4, 64);
    this._skyTex.needsUpdate = true;

    // Sync fog & lights smoothly
    this.fog.color.copy(botCol);
    this.hemiLight.intensity = lerp(0.52, 1.12, daylight);
    this.sunLight.intensity = lerp(0.45, 1.4, daylight);
    this.sunLight.color.set('#fff3d6').lerp(sunsetWarm, sunset * 0.45);
    this.starMat.opacity = clamp((0.36 - daylight) * 2.8, 0, 0.9);
  }

  _initLandscape() {
    // Wide scrolling valley floor at y = 0
    this.groundTex = createValleyGroundTexture();
    this.groundMat = new THREE.MeshToonMaterial({
      color: '#4e6b4f',
      map: this.groundTex,
      gradientMap: this.toonGrad,
    });
    const groundGeo = new THREE.PlaneGeometry(420, 260);
    groundGeo.rotateX(-Math.PI * 0.5);
    this.groundMesh = new THREE.Mesh(groundGeo, this.groundMat);
    this.groundMesh.position.set(0, -0.05, -20);
    this.scene.add(this.groundMesh);

    // 3 layered parallax Ghibli mountain ridges (3 draw calls total!)
    this.ridges = [];
    const ridgeSpecs = [
      { z: -48, width: 320, height: 20, depth: 18, seed: 1.2, peaks: 4, speed: 0.34, colorKey: 'hillNear' },
      { z: -86, width: 380, height: 36, depth: 24, seed: 3.7, peaks: 3, speed: 0.18, colorKey: 'hillMid' },
      { z: -132, width: 440, height: 54, depth: 30, seed: 6.1, peaks: 3, speed: 0.08, colorKey: 'hillFar' },
    ];
    for (const spec of ridgeSpecs) {
      const geo = buildMountainRidgeGeometry(spec.width, spec.height, spec.depth, spec.seed, spec.peaks);
      const mat = new THREE.MeshToonMaterial({
        color: '#6b8c76',
        gradientMap: this.toonGrad,
      });
      const mesh = new THREE.Mesh(geo, mat);
      mesh.position.set(0, 0, spec.z);
      this.scene.add(mesh);
      this.ridges.push({ mesh, mat, spec });
    }
  }

  _initClouds() {
    // 14 fluffy Ghibli cumulus cloud clusters rendered in 1 InstancedMesh draw call!
    const puffGeo = new THREE.SphereGeometry(1, 10, 8);
    this.cloudMat = new THREE.MeshToonMaterial({
      color: '#fbf6e9',
      gradientMap: this.toonGrad,
      transparent: true,
      opacity: 0.92,
    });
    this.cloudClusters = [];
    let totalPuffs = 0;

    for (let i = 0; i < 14; i++) {
      const puffCount = 3 + (i % 3);
      const puffs = [];
      for (let p = 0; p < puffCount; p++) {
        puffs.push({
          ox: (p - (puffCount - 1) * 0.5) * (2.6 + (i % 2) * 0.7),
          oy: (p % 2 === 0 ? 0.5 : -0.25) + (p === 1 ? 0.7 : 0),
          oz: (p % 2 - 0.5) * 1.1,
          sx: 3.0 + (p === 1 ? 1.3 : 0) + (i % 3) * 0.5,
          sy: 1.65 + (p === 1 ? 0.7 : 0),
          sz: 2.2 + (i % 2) * 0.6,
        });
      }
      totalPuffs += puffCount;
      // Keep clouds safely in sky/background (z <= -28) so camera never clips them, while framing the horizon!
      this.cloudClusters.push({
        x: -115 + (i / 14) * 230 + (Math.random() - 0.5) * 12,
        y: 13.5 + (i % 5) * 3.1,
        z: -32 - (i % 4) * 22,
        speed: 0.55 + (i % 4) * 0.25,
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
    const roadGeo = new THREE.PlaneGeometry(0.96, 0.96);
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

    // 2. Soft Ground Shadows (1 draw call for all buildings, trees, villagers!)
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

    // 3. Instanced 2.5D Sprite Billboards (1 draw call per active sprite type!)
    // Unit quad anchored at bottom-center (0, 0, 0) -> top (0, 1, 0)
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

    // 4. Construction Scaffolds (1 draw call!)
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

    // 5. Subtle Hover & Selection Tile Highlight (ONLY visible when hovering/selecting!)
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
    // 1. Chimney Smoke Puffs (1 InstancedMesh draw call!)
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

    // 2. Biome Weather Particles (spores / desert sand / mountain mist / grassland pollen — 1 draw call!)
    const wxCount = 64;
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
        x: (Math.random() - 0.5) * 48,
        y: 2 + Math.random() * 18,
        z: (Math.random() - 0.5) * 28,
        speed: 0.6 + Math.random() * 1.1,
        phase: Math.random() * Math.PI * 2,
      });
    }

    // 3. Horn Soundwave Rings (2 rings on villageAnchor)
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

    // 4. Pet Hearts (5 sprites rising above Onbu's head!)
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

    // 5. Floating Feedback Text Sprites (small pool of 8 crisp badges)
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
    // Slightly wider FOV so Onbu, walking legs, sky & clouds frame heroically on both desktop and portrait mobile
    this.cam3d.fov = this.height > this.width ? 52 : 42;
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
    const zoom = clamp(cam.zoom || 0.86, 0.36, 1.85);
    const zNorm = clamp((zoom - 0.36) / (1.85 - 0.36), 0, 1);
    const isPortrait = this.height > this.width;

    // Seamless transition: wide cinematic side-view (zNorm=0) -> heroic 3/4 default (0.34) -> close-up village (1.0)
    const tDist = Math.pow(zNorm, 1.15);
    const tElev = Math.pow(zNorm, 1.55);
    const dist = lerp(isPortrait ? 64 : 58, 16.0, tDist);
    const elev = lerp(0.18, 0.86, tElev); // ~10 deg ultra-wide -> ~17 deg default hero -> ~49 deg close-up
    const azimuth = lerp(0.14, 0.04, zNorm); // subtle heroic 3/4 angle toward head

    // Nudge target slightly right at default/wide zoom so Onbu's head sits cleanly left of #giant-panel
    const baseOffsetX = lerp(isPortrait ? 1.0 : 4.2, 0.0, tDist);
    const targetX = clamp(baseOffsetX - (cam.x || 0) * 0.026, -13.5, 18.0);
    const targetZ = clamp(-(cam.y || 0) * 0.024, -8.5, 8.5);
    const bodyY = this.giant.bodyGroup.position.y;
    const targetY = bodyY + BACK_BASE_Y + lerp(-0.8, 0.65, tDist);

    this._camTarget.set(targetX, targetY, targetZ);

    const shakeX =
      (state.giant?.shakeTimer || 0) > 0 ? Math.sin(nowSec * 44) * 0.45 * Math.min(1, state.giant.shakeTimer) : 0;

    const horiz = Math.cos(elev) * dist;
    const camX = targetX + Math.sin(azimuth) * horiz + shakeX;
    const camY = Math.max(4.5, targetY + Math.sin(elev) * dist);
    const camZ = targetZ + Math.cos(azimuth) * horiz;

    this.cam3d.position.set(camX, camY, camZ);
    this.cam3d.lookAt(this._camTarget);
    this.cam3d.updateMatrixWorld();
  }

  _updateEnvironment(state, biome, nowSec) {
    const tod = state.timeOfDay ?? 0.3;
    this._updateSky(biome, tod);

    // Sun/Moon arc in sky
    const sunAngle = (tod - 0.25) * Math.PI * 2;
    const sx = Math.cos(sunAngle) * 165;
    const sy = Math.max(12, Math.sin(sunAngle) * 135 + 22);
    this.sunSprite.position.set(sx, sy, -175);
    this.sunLight.position.set(clamp(sx * 0.4, -60, 60), Math.max(22, sy * 0.5), 34);

    // Scroll valley floor & tint to biome
    const dist = state.distance || 0;
    this.groundMat.color.set(biome.ground || '#3d5846');
    this.groundTex.offset.x = (dist * 0.06) % 1;

    // Scroll 3 parallax Ghibli mountain ridges
    for (const r of this.ridges) {
      r.mat.color.set(biome[r.spec.colorKey] || '#618772');
      const span = r.spec.width * 0.5;
      r.mesh.position.x = -((dist * r.spec.speed * 1.4) % span) + span * 0.5;
    }

    // Update drifting 3D cumulus clouds
    let ci = 0;
    const cloudTint = this._color.set('#fffcf4').lerp(this._colorB.set(biome.skyBottom || '#e5e9cf'), 0.28);
    this.cloudMat.color.copy(cloudTint);

    for (const cl of this.cloudClusters) {
      const cx = ((cl.x - nowSec * cl.speed - dist * 0.14 + 130) % 260 + 260) % 260 - 130;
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
    // Reset all bucket counts
    for (const b of Object.values(this.spriteBuckets)) {
      b.count = 0;
    }
    let dirtRoadCount = 0;
    let stoneRoadCount = 0;
    let shadowCount = 0;
    let scaffoldCount = 0;
    let smokeCount = 0;

    // Cylindrical-tilted billboard quaternion facing camera cleanly from back's local space
    this._euler.set(-0.22, Math.atan2(this.cam3d.position.x - this._camTarget.x, this.cam3d.position.z - this._camTarget.z), 0, 'YXZ');
    this._quat.setFromEuler(this._euler);

    const pushShadow = (x, y, z, sx, sz) => {
      if (shadowCount >= 360) return;
      this._dummy.position.set(x, y + 0.03, z);
      this._dummy.rotation.set(0, 0, 0);
      this._dummy.scale.set(sx, 1, sz);
      this._dummy.updateMatrix();
      this.shadowInstanced.setMatrixAt(shadowCount++, this._dummy.matrix);
    };

    const pushSprite = (key, x, y, z, scaleMult = 1.0, swayZ = 0, tintHex = null) => {
      const bucket = this.spriteBuckets[key];
      if (!bucket || bucket.count >= bucket.cap) return;
      const idx = bucket.count++;
      this._dummy.position.set(x, y + 0.02, z);
      this._dummy.quaternion.copy(this._quat);
      if (swayZ !== 0) {
        this._dummy.rotateZ(swayZ);
      }
      this._dummy.scale.set(bucket.size.w * scaleMult, bucket.size.h * scaleMult, 1);
      this._dummy.updateMatrix();
      bucket.mesh.setMatrixAt(idx, this._dummy.matrix);
      if (tintHex !== null) {
        this._color.set(tintHex);
      } else {
        this._color.set('#ffffff');
      }
      bucket.mesh.setColorAt(idx, this._color);
    };

    // 1. Tiles: Roads, Natural Features, Buildings
    for (const tile of state.tiles) {
      if (tile.blocked) continue;
      const pos = tileToBackLocal(tile.c, tile.r);

      if (tile.road) {
        this._dummy.position.set(pos.x, pos.y + 0.025, pos.z);
        this._dummy.rotation.set(0, 0, 0);
        this._dummy.scale.set(1.04, 1, 1.04);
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
          pushShadow(pos.x, pos.y, pos.z, 1.15, 0.85);
          pushSprite('tree', pos.x, pos.y, pos.z, 1.0, sway);
        } else if (f === 'spore') {
          const pulse = 0.92 + Math.sin(nowSec * 4.2 + tile.c) * 0.14;
          pushShadow(pos.x, pos.y, pos.z, 0.95, 0.75);
          pushSprite('spore', pos.x, pos.y, pos.z, pulse, 0, '#e6b8ff');
        } else if (this.spriteBuckets[f]) {
          pushShadow(pos.x, pos.y, pos.z, 0.9, 0.72);
          pushSprite(f, pos.x, pos.y, pos.z, 1.0);
        }
      }

      if (tile.building) {
        const b = tile.building;
        const spriteKey = getBuildingSpriteKey ? getBuildingSpriteKey(b.id) : 'hut';
        const resolvedKey = this.spriteBuckets[spriteKey] ? spriteKey : 'hut';
        pushShadow(pos.x, pos.y, pos.z, 1.45, 1.12);

        if (!b.built) {
          const prog = clamp(b.buildProgress || 0, 0.15, 1);
          pushSprite(resolvedKey, pos.x, pos.y, pos.z, 0.55 + prog * 0.45, 0, '#d6c8b0');
          if (scaffoldCount < 32) {
            this._dummy.position.set(pos.x, pos.y + 0.04, pos.z + 0.12);
            this._dummy.quaternion.copy(this._quat);
            this._dummy.scale.set(1.55, 1.45, 1);
            this._dummy.updateMatrix();
            this.scaffoldInstanced.setMatrixAt(scaffoldCount++, this._dummy.matrix);
          }
        } else {
          const tint = b.damaged ? (Math.sin(nowSec * 8) > 0 ? '#ff9b85' : '#e08070') : '#ffffff';
          pushSprite(resolvedKey, pos.x, pos.y, pos.z, 1.0, 0, tint);

          // Cozy rising chimney smoke for active workshops/kitchens/huts
          if (!b.damaged && CHIMNEY_BUILDINGS.has(b.id) && smokeCount < 46) {
            for (let s = 0; s < 2 && smokeCount < 48; s++) {
              const phase = (nowSec * 0.48 + tile.c * 0.37 + tile.r * 0.23 + s * 0.5) % 1;
              const sc = (0.45 + phase * 1.1) * (1 - phase * 0.45);
              this._dummy.position.set(
                pos.x + Math.sin(nowSec * 1.4 + phase * 4) * 0.18 - phase * 0.5,
                pos.y + 1.35 + phase * 1.75,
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

    // 2. Villagers walking across Onbu's back
    for (const v of state.villagers || []) {
      const vx = v.x ?? 14;
      const vy = v.y ?? 8;
      const pos = tileToBackLocal(vx, vy);
      const bob = Math.abs(Math.sin(v.bob || 0)) * 0.12;
      const lean = Math.sin(v.bob || 0) * 0.08;
      pushShadow(pos.x, pos.y, pos.z, 0.48, 0.38);
      pushSprite('villager', pos.x, pos.y + bob, pos.z, 1.0, lean, v.sick ? '#c59ae0' : '#ffffff');
    }

    // Commit instanced counts & matrices
    this.dirtRoadMesh.count = dirtRoadCount;
    if (dirtRoadCount > 0) this.dirtRoadMesh.instanceMatrix.needsUpdate = true;

    this.stoneRoadMesh.count = stoneRoadCount;
    if (stoneRoadCount > 0) this.stoneRoadMesh.instanceMatrix.needsUpdate = true;

    this.shadowInstanced.count = shadowCount;
    if (shadowCount > 0) this.shadowInstanced.instanceMatrix.needsUpdate = true;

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

    // 3. Subtle Build Grid Highlight ONLY when hovering or placing/selecting!
    const ht = this.hoverTile;
    if (ht && ht.c >= 0 && ht.c < GRID_COLS && ht.r >= 0 && ht.r < GRID_ROWS) {
      const tile = state.tiles[ht.r * GRID_COLS + ht.c];
      if (tile && !tile.blocked) {
        const pos = tileToBackLocal(ht.c, ht.r);
        this.hoverHighlight.position.set(pos.x, pos.y + 0.06, pos.z);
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
      this.selectHighlight.position.set(pos.x, pos.y + 0.07, pos.z);
      this.selectHighlight.visible = true;
    } else {
      this.selectHighlight.visible = false;
    }
  }

  _updateEffects(state, biome, nowSec) {
    // 1. Biome Weather Particles
    const bId = biome.id || 'grassland';
    if (bId === 'jungle' || bId === 'ruins') {
      this.wxMat.color.set('#c57af2');
      this.wxMat.opacity = 0.72;
    } else if (bId === 'desert') {
      this.wxMat.color.set('#f0c88a');
      this.wxMat.opacity = 0.62;
    } else if (bId === 'mountains') {
      this.wxMat.color.set('#e6f0f5');
      this.wxMat.opacity = 0.45;
    } else {
      this.wxMat.color.set('#fff5cc');
      this.wxMat.opacity = 0.5;
    }

    const windX = bId === 'desert' ? -6.5 : bId === 'mountains' ? -3.2 : -1.8;
    for (let i = 0; i < this.wxParticles.length; i++) {
      const p = this.wxParticles[i];
      const px = ((p.x + nowSec * windX * p.speed + 24) % 48 + 48) % 48 - 24;
      const py = p.y + Math.sin(nowSec * 1.5 + p.phase) * 0.9;
      const pz = p.z + Math.cos(nowSec * 0.9 + p.phase) * 0.7;
      const sc = bId === 'mountains' ? 2.2 : bId === 'jungle' || bId === 'ruins' ? 1.15 : 0.85;
      this._dummy.position.set(px, py, pz);
      this._dummy.rotation.set(0, 0, 0);
      this._dummy.scale.set(sc, sc * (bId === 'mountains' ? 0.5 : 1), sc);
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
          headPos.x + 1.2 + spread + Math.sin(nowSec * 4 + i) * 0.35,
          headPos.y + 2.4 + prog * 4.5 + (i % 2) * 0.7,
          headPos.z + (i % 3 - 1) * 0.8
        );
        const s = 1.25 + (1 - prog) * 0.35;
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
      slot.sprite.position.set(pos.x, pos.y + 1.7 + u * 1.9, pos.z);
      slot.sprite.scale.set(3.4, 0.85, 1);
      slot.sprite.material.opacity = clamp(1 - u * 0.95, 0, 1);
      slot.sprite.visible = true;
    }
  }

  render(state, nowSec = 0) {
    const dt = this._lastTimeSec > 0 ? Math.min(0.05, Math.max(0, nowSec - this._lastTimeSec)) : 0.016;
    this._lastTimeSec = nowSec;

    const biome = BIOMES[state.biome] || BIOMES.grassland;

    // 1. Animate 3D Onbu Giant (legs, dust puffs, tail, neck, head, eyes, sleep/eat/poison)
    this.giant.update(state, dt, nowSec);

    // 2. Smooth 3D perspective camera (close-up village <-> wide cinematic side-view)
    this._updateCamera(state, nowSec);

    // 3. Sky, sun/moon, stars, valley floor, parallax mountain ridges, 3D clouds
    this._updateEnvironment(state, biome, nowSec);

    // 4. 2.5D Instanced Village sprites, roads, shadows, scaffolds, smoke, hover grid
    this._updateVillage(state, nowSec);

    // 5. Biome weather particles, horn waves, pet hearts, floaters
    this._updateEffects(state, biome, nowSec);

    // 6. Render & capture WebGL draw call stats
    this.webgl.render(this.scene, this.cam3d);
    this.lastRenderStats.calls = this.webgl.info.render.calls;
    this.lastRenderStats.triangles = this.webgl.info.render.triangles;
  }
}
