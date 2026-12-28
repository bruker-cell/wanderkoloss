import * as THREE from 'three';
import { mergeGeometries } from '../vendor/BufferGeometryUtils.js';
import { GRID_COLS, GRID_ROWS } from './config.js';

export const BACK_BASE_Y = 16.0;
export const TILE_SIZE = 1.0;

/**
 * Matches sim.js isTileOnBack(c, r) organic oval-spine silhouette.
 */
export function isLocalOnBack(x, z, margin = 0.0) {
  const nx = x / (GRID_COLS * 0.5 + margin);
  const nz = z / (GRID_ROWS * 0.5 + margin);
  const taper = 1 - 0.14 * nx;
  return nx * nx + (nz / taper) * (nz / taper) <= 0.96;
}

/**
 * Smooth dome elevation of the giant's mossy back plateau (relative to BACK_BASE_Y).
 */
export function getBackSurfaceOffset(x, z) {
  const nx = x / (GRID_COLS * 0.5);
  const nz = z / (GRID_ROWS * 0.5);
  const taper = Math.max(0.65, 1 - 0.14 * nx);
  const r2 = nx * nx + (nz / taper) * (nz / taper);
  const dome = Math.max(0, 1 - r2 * 0.88);
  const ridge = Math.cos(nz * Math.PI * 0.5) * 0.16 * Math.max(0, 1 - nx * nx);
  return dome * 0.88 + ridge;
}

/**
 * Convert simulation grid (c, r) to local coordinates inside giant.villageAnchor.
 * Supports fractional (c, r) for walking villagers.
 */
export function tileToBackLocal(c, r) {
  const x = (c - (GRID_COLS - 1) * 0.5) * TILE_SIZE;
  const z = (r - (GRID_ROWS - 1) * 0.5) * TILE_SIZE;
  const y = getBackSurfaceOffset(x, z);
  return { x, y, z };
}

/**
 * Convert local (x, z) hit point on backHitMesh to integer { c, r } tile or null.
 */
export function backLocalToTile(x, z) {
  const c = Math.round(x / TILE_SIZE + (GRID_COLS - 1) * 0.5);
  const r = Math.round(z / TILE_SIZE + (GRID_ROWS - 1) * 0.5);
  if (c < 0 || c >= GRID_COLS || r < 0 || r >= GRID_ROWS) return null;
  return { c, r };
}

/**
 * Crisp 3-band Studio Ghibli toon gradient texture.
 */
export function createToonGradient() {
  const data = new Uint8Array([
    118, 110, 100, 255, // warm shadow
    198, 194, 186, 255, // soft midtone
    255, 252, 246, 255, // sunlit highlight
  ]);
  const tex = new THREE.DataTexture(data, 3, 1, THREE.RGBAFormat);
  tex.minFilter = THREE.NearestFilter;
  tex.magFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Immediate painterly Ghibli moss/earth fallback texture for the giant's back
 * before (or if) assets/sprites/back_terrain.png loads.
 */
function createFallbackBackTexture() {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');

  const grad = ctx.createRadialGradient(size * 0.5, size * 0.5, size * 0.08, size * 0.5, size * 0.5, size * 0.56);
  grad.addColorStop(0, '#89ae5b');
  grad.addColorStop(0.55, '#73984c');
  grad.addColorStop(0.88, '#5e7e3e');
  grad.addColorStop(1, '#586944');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  for (let i = 0; i < 120; i++) {
    const px = (((Math.sin(i * 12.9898) * 43758.5453) % 1) + 1) % 1 * size;
    const py = (((Math.sin(i * 78.233) * 43758.5453) % 1) + 1) % 1 * size;
    const rad = 14 + (i % 28);
    ctx.fillStyle =
      i % 5 === 0
        ? 'rgba(155, 132, 86, 0.22)'
        : i % 3 === 0
          ? 'rgba(164, 194, 102, 0.22)'
          : 'rgba(72, 102, 46, 0.18)';
    ctx.beginPath();
    ctx.ellipse(px, py, rad * 1.2, rad * 0.85, (i * 0.7) % Math.PI, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.lineWidth = 1.5;
  for (let i = 0; i < 240; i++) {
    const px = (((Math.sin(i * 45.12 + 3) * 23421.6) % 1) + 1) % 1 * size;
    const py = (((Math.cos(i * 91.77 + 1) * 19831.2) % 1) + 1) % 1 * size;
    ctx.strokeStyle = i % 2 === 0 ? 'rgba(65, 96, 40, 0.35)' : 'rgba(182, 208, 114, 0.35)';
    ctx.beginPath();
    ctx.moveTo(px, py);
    ctx.lineTo(px + ((i % 5) - 2), py - 5 - (i % 4));
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.anisotropy = 4;
  return tex;
}

/**
 * Graceful hand-painted Ghibli fallback CanvasTextures for giant parts
 * if sprites.js has not yet supplied giant_dino_body / giant_head / giant_leg.
 */
function createFallbackGiantTexture(kind) {
  const isDinoBody = kind === 'giant_dino_body';
  const w = isDinoBody ? 1024 : kind === 'giant_leg' ? 256 : 512;
  const h = isDinoBody ? 512 : kind === 'giant_body' || kind === 'giant_tail' ? 256 : kind === 'giant_leg' ? 256 : 512;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, w, h);
  ctx.strokeStyle = '#3a2a1d';
  ctx.lineWidth = 5;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  if (isDinoBody) {
    // Seamless sauropod body + tail + neck fallback matching giant_dino_body.png proportions
    const grad = ctx.createLinearGradient(0, 80, 0, 420);
    grad.addColorStop(0, '#7c9c4e');
    grad.addColorStop(0.45, '#b6a96f');
    grad.addColorStop(1, '#9d8a5e');
    ctx.fillStyle = grad;
    ctx.beginPath();
    // Tail tip -> back -> neck tip -> belly -> tail underside
    ctx.moveTo(280, 460);
    ctx.quadraticCurveTo(30, 440, 40, 360);
    ctx.quadraticCurveTo(60, 290, 350, 210);
    ctx.quadraticCurveTo(540, 110, 740, 145);
    ctx.quadraticCurveTo(850, 115, 965, 25);
    ctx.lineTo(995, 85);
    ctx.quadraticCurveTo(860, 190, 760, 320);
    ctx.quadraticCurveTo(560, 405, 360, 350);
    ctx.quadraticCurveTo(160, 330, 85, 375);
    ctx.quadraticCurveTo(95, 425, 280, 460);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Mossy upper back ridge
    ctx.fillStyle = '#7da548';
    ctx.beginPath();
    ctx.ellipse(545, 165, 210, 52, 0, 0, Math.PI * 2);
    ctx.fill();
  } else if (kind === 'giant_head') {
    // Pale curved horns
    ctx.fillStyle = '#e8dbb8';
    ctx.beginPath();
    ctx.moveTo(190, 175);
    ctx.quadraticCurveTo(115, 95, 95, 58);
    ctx.quadraticCurveTo(155, 84, 235, 145);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Neck stub + friendly dino head facing right
    const grad = ctx.createLinearGradient(60, 140, 450, 380);
    grad.addColorStop(0, '#8ea35a');
    grad.addColorStop(0.55, '#a8b06a');
    grad.addColorStop(1, '#bfb47c');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(25, 260);
    ctx.quadraticCurveTo(150, 140, 310, 140);
    ctx.quadraticCurveTo(455, 165, 485, 255);
    ctx.quadraticCurveTo(480, 325, 365, 342);
    ctx.quadraticCurveTo(210, 355, 78, 445);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Gentle dark eye
    ctx.fillStyle = '#241a12';
    ctx.beginPath();
    ctx.arc(335, 222, 14, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fffdf2';
    ctx.beginPath();
    ctx.arc(340, 216, 4.5, 0, Math.PI * 2);
    ctx.fill();
  } else if (kind === 'giant_leg') {
    const grad = ctx.createLinearGradient(70, 12, 185, 240);
    grad.addColorStop(0, '#b5a870');
    grad.addColorStop(0.65, '#9d9566');
    grad.addColorStop(1, '#857c56');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(76, 14);
    ctx.lineTo(176, 14);
    ctx.quadraticCurveTo(186, 130, 188, 228);
    ctx.quadraticCurveTo(128, 246, 76, 228);
    ctx.quadraticCurveTo(84, 128, 76, 14);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Build the curved organic oval mossy plateau top geometry.
 */
function buildBackPlateauGeometry() {
  const rx = GRID_COLS * 0.5 + 0.52;
  const rz = GRID_ROWS * 0.5 + 0.52;

  const positions = [];
  const uvs = [];
  const indices = [];

  const rings = 12;
  const radials = 56;

  positions.push(0, getBackSurfaceOffset(0, 0), 0);
  uvs.push(0.5, 0.5);

  for (let ri = 1; ri <= rings; ri++) {
    const frac = ri / rings;
    for (let ai = 0; ai < radials; ai++) {
      const ang = (ai / radials) * Math.PI * 2;
      const cosA = Math.cos(ang);
      const sinA = Math.sin(ang);
      const nx = cosA * frac * 0.985;
      const taper = 1 - 0.14 * nx;
      const nz = sinA * frac * 0.985 * taper;

      const wobble = 1 + (Math.sin(ang * 5) * 0.018 + Math.cos(ang * 9) * 0.012) * frac;
      const x = nx * rx * wobble;
      const z = nz * rz * wobble;
      let y = getBackSurfaceOffset(x, z);
      if (ri === rings) y -= 0.16;

      positions.push(x, y, z);
      uvs.push(0.5 + x / (GRID_COLS + 1.4), 0.5 + z / (GRID_ROWS + 1.4));
    }
  }

  for (let ai = 0; ai < radials; ai++) {
    const next = (ai + 1) % radials;
    indices.push(0, 1 + next, 1 + ai);
  }
  for (let ri = 1; ri < rings; ri++) {
    const row0 = 1 + (ri - 1) * radials;
    const row1 = 1 + ri * radials;
    for (let ai = 0; ai < radials; ai++) {
      const next = (ai + 1) % radials;
      indices.push(row0 + ai, row0 + next, row1 + next);
      indices.push(row0 + ai, row1 + next, row1 + ai);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Build a thin, soft, sunlit mossy-sage rim beneath the back plateau
 * so it blends organically into the dinosaur's mossy upper back ridge
 * with NO harsh dark brown pancake lip.
 */
function buildCliffSkirtGeometry() {
  const rx = GRID_COLS * 0.5 + 0.5;
  const rz = GRID_ROWS * 0.5 + 0.5;
  const radials = 56;
  const levels = [
    { scale: 1.0, yDrop: 0.08, v: 0.0 },
    { scale: 0.99, yDrop: 0.32, v: 0.48 },
    { scale: 0.91, yDrop: 0.66, v: 1.0 },
  ];

  const positions = [];
  const uvs = [];
  const indices = [];

  for (let li = 0; li < levels.length; li++) {
    const lv = levels[li];
    for (let ai = 0; ai < radials; ai++) {
      const ang = (ai / radials) * Math.PI * 2;
      const cosA = Math.cos(ang);
      const sinA = Math.sin(ang);
      const nx = cosA * 0.985;
      const taper = 1 - 0.14 * nx;
      const nz = sinA * 0.985 * taper;
      const wobble = 1 + Math.sin(ang * 5) * 0.018 + Math.cos(ang * 9) * 0.012;
      const x = nx * rx * wobble * lv.scale;
      const z = nz * rz * wobble * lv.scale;
      const baseY = getBackSurfaceOffset(nx * rx, nz * rz);
      positions.push(x, baseY - lv.yDrop, z);
      uvs.push((ai / radials) * 6.0, lv.v);
    }
  }

  for (let li = 0; li < levels.length - 1; li++) {
    const r0 = li * radials;
    const r1 = (li + 1) * radials;
    for (let ai = 0; ai < radials; ai++) {
      const next = (ai + 1) % radials;
      indices.push(r0 + ai, r0 + next, r1 + next);
      indices.push(r0 + ai, r1 + next, r1 + ai);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Create the seamless, zero-gap hand-painted 2.5D Ghibli giant dinosaur
 * combined with the sunlit curved mossy 3D village back plateau.
 * @param {Record<string, any> | null} [spritePack]
 */
export function createGiant3D(spritePack = null) {
  const gradientMap = createToonGradient();

  const baseColors = {
    rim: new THREE.Color('#a8c474'),
    frontPlane: new THREE.Color('#ffffff'),
    farLeg: new THREE.Color('#86947c'),
  };
  const poisonTint = new THREE.Color('#b67cd6');
  const nightTint = new THREE.Color('#7f8eb8');

  const backFallbackTex = createFallbackBackTexture();
  const backMat = new THREE.MeshToonMaterial({
    map: backFallbackTex,
    color: new THREE.Color('#ffffff'),
    gradientMap,
  });
  // Soft sunlit mossy-sage rim with subtle warm self-lit fill so it never turns dark brown
  const cliffMat = new THREE.MeshToonMaterial({
    map: backFallbackTex,
    color: baseColors.rim.clone(),
    emissive: new THREE.Color('#425728'),
    emissiveIntensity: 0.34,
    gradientMap,
  });

  const resolveTex = (pack, key, fallbackKey = null) => {
    if (pack && pack[key]) return pack[key];
    if (fallbackKey && pack && pack[fallbackKey]) return pack[fallbackKey];
    return createFallbackGiantTexture(key);
  };

  const makePainterlyMat = (tex, tintColor) =>
    new THREE.MeshBasicMaterial({
      map: tex,
      color: tintColor.clone(),
      transparent: true,
      alphaTest: 0.08,
      side: THREE.DoubleSide,
      depthWrite: true,
    });

  const bodyFrontMat = makePainterlyMat(resolveTex(spritePack, 'giant_dino_body', 'giant_body'), baseColors.frontPlane);
  const headMat = makePainterlyMat(resolveTex(spritePack, 'giant_head'), baseColors.frontPlane);
  const nearLegMat = makePainterlyMat(resolveTex(spritePack, 'giant_leg'), baseColors.frontPlane);
  const farLegMat = makePainterlyMat(resolveTex(spritePack, 'giant_leg'), baseColors.farLeg);

  const root = new THREE.Group();
  const bodyGroup = new THREE.Group();
  root.add(bodyGroup);

  // Anchor where Renderer3D mounts all village buildings, features, roads, villagers
  const villageAnchor = new THREE.Group();
  villageAnchor.position.set(0, BACK_BASE_Y, 0);
  bodyGroup.add(villageAnchor);

  // 1. Curved Organic Mossy Back Plateau (also serves as backHitMesh for tile raycasting!)
  const backPlateauGeo = buildBackPlateauGeometry();
  const backHitMesh = new THREE.Mesh(backPlateauGeo, backMat);
  backHitMesh.name = 'GiantBackPlateau';
  backHitMesh.receiveShadow = true;
  villageAnchor.add(backHitMesh);

  // 2. Thin, Soft Sunlit Mossy-Sage Rim beneath plateau (blends naturally into dinosaur's mossy ridge)
  const cliffGeo = buildCliffSkirtGeometry();
  const cliffMesh = new THREE.Mesh(cliffGeo, cliffMat);
  villageAnchor.add(cliffMesh);

  // 3. Single Seamless Giant Dinosaur Body Plane (tail + muscular torso + mossy back + long curved neck!)
  // Measured directly against giant_dino_body.png (1024x512):
  //   mossy back plateau: u=0.34..0.74, v=0.74..0.79 -> aligns with x=-11.7..+12.3, y=16.2..17.3 (hugs BACK_BASE_Y=16.0!)
  //   rear hip socket:    u=0.42, v=0.30..0.55       -> x=-6.9, y=6.3..11.9
  //   front shoulder:     u=0.68, v=0.30..0.52       -> x=+8.7, y=6.3..11.2
  //   neck cut tip:       u=0.955, v=0.88            -> x=+25.2, y=+19.35
  const BODY_W = 60.0;
  const BODY_H = 22.5;
  const BODY_Z = 6.0;
  const bodyFrontGeo = new THREE.PlaneGeometry(BODY_W, BODY_H);
  const bodyFrontMesh = new THREE.Mesh(bodyFrontGeo, bodyFrontMat);
  bodyFrontMesh.position.set(-2.1, 10.8, BODY_Z);
  bodyGroup.add(bodyFrontMesh);

  // 4. Four Animated Dinosaur Pillar Legs deeply tucked into shoulder & hip sockets (ZERO detachment!)
  // Near legs sit just in front of bodyFrontMesh; far legs sit behind body, slightly darker for 2.5D depth.
  const legDefs = [
    { name: 'FR', x: 8.6, y: 8.55, z: BODY_Z + 0.42, phase: 0.0, isBack: false, front: 1 },
    { name: 'BR', x: -7.0, y: 8.65, z: BODY_Z + 0.34, phase: Math.PI + 0.45, isBack: false, front: -1 },
    { name: 'FL', x: 6.8, y: 8.45, z: -3.2, phase: Math.PI, isBack: true, front: 1 },
    { name: 'BL', x: -8.8, y: 8.55, z: -3.2, phase: 0.45, isBack: true, front: -1 },
  ];

  // Pivot right inside the upper thigh/shoulder joint so top of leg stays ~3 units deep inside body while swinging
  const legGeo = new THREE.PlaneGeometry(9.6, 9.6);
  legGeo.translate(0, -3.9, 0);

  const legs = [];
  for (const def of legDefs) {
    const hipPivot = new THREE.Group();
    hipPivot.position.set(def.x, def.y, def.z);
    bodyGroup.add(hipPivot);

    const legMesh = new THREE.Mesh(legGeo, def.isBack ? farLegMat : nearLegMat);
    if (def.front < 0) {
      legMesh.scale.set(1.06, 1.0, 1);
    }
    hipPivot.add(legMesh);

    legs.push({
      def,
      hipPivot,
      prevCos: Math.cos(def.phase),
    });
  }

  // 5. Expressive Seamless Dinosaur Head anchored directly onto the neck tip with generous overlap!
  // Pivots right around (23.5, 18.2) in the upper neck so nodding/eating/sleeping NEVER shows a gap.
  const neckPivot = new THREE.Group();
  neckPivot.position.set(23.5, 18.2, BODY_Z + 0.22);
  bodyGroup.add(neckPivot);

  const headPivot = new THREE.Group();
  neckPivot.add(headPivot);

  const HEAD_SIZE = 12.2;
  const headGeo = new THREE.PlaneGeometry(HEAD_SIZE, HEAD_SIZE);
  // Align giant_head.png tapered neck-base stub directly onto the neck pivot origin (0, 0, 0)
  headGeo.translate(4.15, 2.05, 0);
  const headMesh = new THREE.Mesh(headGeo, headMat);
  headPivot.add(headMesh);

  // Generous invisible raycast target over the dinosaur's head for petting!
  const headHitMesh = new THREE.Mesh(
    new THREE.SphereGeometry(4.8, 10, 8),
    new THREE.MeshBasicMaterial({ visible: false })
  );
  headHitMesh.position.set(4.4, 2.3, 0);
  headHitMesh.name = 'GiantHeadHit';
  headPivot.add(headHitMesh);

  // 6. Ground Dust Puffs on Footfalls (1 InstancedMesh draw call)
  const MAX_DUST = 24;
  const dustGeo = new THREE.SphereGeometry(0.95, 8, 6);
  const dustMat = new THREE.MeshToonMaterial({
    color: '#f2e4c6',
    gradientMap,
    transparent: true,
    opacity: 0.72,
    depthWrite: false,
  });
  const dustInstanced = new THREE.InstancedMesh(dustGeo, dustMat, MAX_DUST);
  dustInstanced.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  dustInstanced.count = 0;
  root.add(dustInstanced);

  const dustPool = [];
  let dustCursor = 0;
  const tmpDummy = new THREE.Object3D();
  const tmpColor = new THREE.Color();
  const tmpDayColor = new THREE.Color();

  function spawnDustPuff(x, z, strength = 1.0) {
    for (let k = 0; k < 2; k++) {
      const idx = dustCursor % MAX_DUST;
      dustCursor++;
      dustPool[idx] = {
        x: x + (Math.random() - 0.5) * 1.4,
        y: 0.45 + Math.random() * 0.3,
        z: z + (Math.random() - 0.5) * 1.2,
        vx: -2.4 - Math.random() * 1.5,
        vy: 0.6 + Math.random() * 0.55,
        vz: (Math.random() - 0.5) * 0.8,
        life: 0,
        maxLife: 0.95 + Math.random() * 0.45,
        scale: (0.78 + Math.random() * 0.48) * strength,
      };
    }
  }

  // Smooth animation blends
  let sleepBlend = 0;
  let eatBlend = 0;
  let sprintBlend = 0;
  let poisonBlend = 0;

  function setBackTexture(tex) {
    if (!tex) return;
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(3.0, 1.9);
    tex.anisotropy = 4;
    backMat.map = tex;
    backMat.needsUpdate = true;
    cliffMat.map = tex;
    cliffMat.needsUpdate = true;
  }

  function setSpritePack(pack) {
    if (!pack) return;
    if (pack.back_terrain) setBackTexture(pack.back_terrain);
    if (pack.giant_dino_body) {
      bodyFrontMat.map = pack.giant_dino_body;
      bodyFrontMat.needsUpdate = true;
    } else if (pack.giant_body) {
      bodyFrontMat.map = pack.giant_body;
      bodyFrontMat.needsUpdate = true;
    }
    if (pack.giant_head) {
      headMat.map = pack.giant_head;
      headMat.needsUpdate = true;
    }
    if (pack.giant_leg) {
      nearLegMat.map = pack.giant_leg;
      farLegMat.map = pack.giant_leg;
      nearLegMat.needsUpdate = true;
      farLegMat.needsUpdate = true;
    }
  }

  if (spritePack && spritePack.back_terrain) {
    setBackTexture(spritePack.back_terrain);
  }

  function getHeadWorldPos(outVec = new THREE.Vector3()) {
    headHitMesh.getWorldPosition(outVec);
    return outVec;
  }

  function update(state, dt, nowSec) {
    const g = state.giant || {};
    const safeDt = Math.min(dt || 0.016, 0.1);
    const walkPhase = g.walkPhase || 0;
    const gState = g.state || 'walking';
    const isLying = gState === 'sleeping' || gState === 'lying';
    const isEating = gState === 'eating';
    const isSprinting = gState === 'sprinting';

    const blendK = Math.min(1, safeDt * 3.2);
    sleepBlend += ((isLying ? 1 : 0) - sleepBlend) * blendK;
    eatBlend += ((isEating ? 1 : 0) - eatBlend) * blendK;
    sprintBlend += ((isSprinting ? 1 : 0) - sprintBlend) * blendK;
    const targetPoison = Math.min(1, Math.max(0, ((g.poison || 0) - 8) / 82));
    poisonBlend += (targetPoison - poisonBlend) * Math.min(1, safeDt * 2.5);

    // Subtle time-of-day warmth + poison purple tint across all painted 2.5D planes & plateau
    const tod = state.timeOfDay ?? 0.3;
    const sunAngle = (tod - 0.25) * Math.PI * 2;
    const daylight = Math.max(0.28, Math.min(1.0, Math.sin(sunAngle) * 0.85 + 0.62));
    const nightAmt = (1 - daylight) * 0.42;

    tmpDayColor.copy(baseColors.frontPlane).lerp(nightTint, nightAmt).lerp(poisonTint, poisonBlend * 0.52);
    bodyFrontMat.color.copy(tmpDayColor);
    headMat.color.copy(tmpDayColor);
    nearLegMat.color.copy(tmpDayColor);

    farLegMat.color.copy(baseColors.farLeg).lerp(nightTint, nightAmt).lerp(poisonTint, poisonBlend * 0.5);

    cliffMat.color.copy(baseColors.rim).lerp(poisonTint, poisonBlend * 0.38);
    backMat.color.set('#ffffff').lerp(tmpColor.set('#c498d8'), poisonBlend * 0.36);

    // Body bob, gentle breathing, sleep drop, angry shake
    const strideBob = Math.sin(walkPhase * 2) * (0.28 + sprintBlend * 0.18) * (1 - sleepBlend);
    const breathBob = Math.sin(nowSec * 1.4) * 0.12;
    const shakeRoll = (g.shakeTimer || 0) > 0 ? Math.sin(nowSec * 38) * 0.08 * Math.min(1, g.shakeTimer) : 0;

    bodyGroup.position.y = strideBob + breathBob - sleepBlend * 4.8;
    bodyGroup.rotation.z = Math.sin(walkPhase) * 0.014 * (1 - sleepBlend) - sprintBlend * 0.035;
    bodyGroup.rotation.x = Math.cos(walkPhase) * 0.01 * (1 - sleepBlend) + shakeRoll;

    // 4 Animated Walking Legs (pivoting deeply inside hip/shoulder sockets so they NEVER detach!)
    const strideAmp = (0.24 + sprintBlend * 0.14) * (1 - sleepBlend);
    for (const leg of legs) {
      const p = walkPhase + leg.def.phase;
      const sinP = Math.sin(p);
      const cosP = Math.cos(p);

      const swing = sinP * strideAmp;
      const lift = Math.max(0, -cosP) * (0.62 + sprintBlend * 0.25) * (1 - sleepBlend);

      leg.hipPivot.rotation.z = swing + sleepBlend * (leg.def.front > 0 ? 0.55 : -0.52);
      leg.hipPivot.position.y = leg.def.y + lift + sleepBlend * 2.4;

      // Spawn dust puff when foot plants down
      if (!isLying && (state.speed || 0) > 0 && leg.prevCos < 0.7 && cosP >= 0.7) {
        spawnDustPuff(leg.def.x, leg.def.z, 1.0 + sprintBlend * 0.45);
      }
      leg.prevCos = cosP;
    }

    // Update dust puffs
    let activeDust = 0;
    for (let i = 0; i < dustPool.length; i++) {
      const d = dustPool[i];
      if (!d || d.life >= d.maxLife) continue;
      d.life += safeDt;
      if (d.life >= d.maxLife) continue;
      d.x += d.vx * safeDt * (1 + sprintBlend * 0.6);
      d.y += d.vy * safeDt;
      d.z += d.vz * safeDt;
      const u = d.life / d.maxLife;
      const s = d.scale * (0.55 + u * 1.35) * (1 - u * 0.7);
      tmpDummy.position.set(d.x, d.y, d.z);
      tmpDummy.scale.set(s * 1.25, s * 0.75, s);
      tmpDummy.rotation.set(0, u * 1.2, 0);
      tmpDummy.updateMatrix();
      dustInstanced.setMatrixAt(activeDust++, tmpDummy.matrix);
    }
    dustInstanced.count = activeDust;
    if (activeDust > 0) dustInstanced.instanceMatrix.needsUpdate = true;

    // Expressive head poses pivoting cleanly around the neck joint (NEVER separates!)
    const petActive = (state.petHearts || 0) > 0;
    const petHappy = petActive ? Math.sin(nowSec * 9.5) * 0.07 : 0;
    const eatDip = eatBlend * (-0.34 + Math.sin(nowSec * 6.5) * 0.08);
    const sleepNeck = sleepBlend * -0.26;
    const angryHeadShake = (g.shakeTimer || 0) > 0 ? Math.sin(nowSec * 32) * 0.1 * Math.min(1, g.shakeTimer) : 0;

    neckPivot.rotation.z =
      Math.sin(walkPhase) * 0.036 * (1 - sleepBlend) +
      Math.sin(nowSec * 1.15) * 0.02 +
      eatDip +
      sleepNeck +
      sprintBlend * -0.1 +
      petHappy +
      angryHeadShake;

    const headScale = 1 + (petActive ? Math.sin(nowSec * 9.5) * 0.02 : 0) + Math.sin(nowSec * 1.4) * 0.006;
    headMesh.scale.set(headScale, headScale, 1);
  }

  return {
    root,
    bodyGroup,
    villageAnchor,
    headHitMesh,
    backHitMesh,
    setBackTexture,
    setSpritePack,
    getHeadWorldPos,
    update,
  };
}
