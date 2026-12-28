import * as THREE from 'three';
import { GRID_COLS, GRID_ROWS } from './config.js';

export const BACK_BASE_Y = 15.55;
export const TILE_SIZE = 1.0;

// Exact ground-lock speed constant matching sim.js:
// walkPhase += simDt * 1.85 * moveMult, distance += simDt * 3.4 * moveMult
export const STRIDE_LEN = 5.4;
export const STANCE = 0.72;
export const WORLD_UNITS_PER_DIST = (STRIDE_LEN / STANCE) * (1.85 / (Math.PI * 2) / 3.4);

const PX_PER_UNIT = 22.5;
const SEG_SIZE = 256 / PX_PER_UNIT; // 11.3778 world units
const L1 = 86 / PX_PER_UNIT; // 3.8222 (hip-to-knee)
const L2 = 86 / PX_PER_UNIT; // 3.8222 (knee-to-ankle)
const ANKLE_H = 39 / PX_PER_UNIT; // 1.7333 (ankle-to-sole)

function clamp(v, min, max) {
  return Math.max(min, Math.min(max, v));
}

function lerp(a, b, t) {
  return a + (b - a) * t;
}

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
 * Analytic 2-bone IK solver in world XY.
 * bendDir = +1 bends knee/joint toward +X (rear legs), -1 toward -X (front legs).
 */
function solveLegIK(hx, hy, ax, ay, len1, len2, bendDir) {
  const dx = ax - hx;
  const dy = ay - hy;
  const rawD = Math.hypot(dx, dy);
  const minD = Math.abs(len1 - len2) + 0.4;
  const maxD = len1 + len2 - 0.06;
  const d = clamp(rawD, minD, maxD);

  const base = Math.atan2(dy, dx);
  const cosA = clamp((len1 * len1 + d * d - len2 * len2) / (2 * len1 * d), -1, 1);
  const alpha = Math.acos(cosA);
  const theta1 = base + bendDir * alpha;

  const kx = hx + Math.cos(theta1) * len1;
  const ky = hy + Math.sin(theta1) * len1;
  const targetX = rawD > maxD && rawD > 0 ? hx + (dx / rawD) * maxD : ax;
  const targetY = rawD > maxD && rawD > 0 ? hy + (dy / rawD) * maxD : ay;
  const theta2 = Math.atan2(targetY - ky, targetX - kx);
  return { theta1, theta2 };
}

/**
 * Crisp 3-band Studio Ghibli toon gradient texture.
 */
export function createToonGradient() {
  const data = new Uint8Array([
    118, 110, 100, 255,
    198, 194, 186, 255,
    255, 252, 246, 255,
  ]);
  const tex = new THREE.DataTexture(data, 3, 1, THREE.RGBAFormat);
  tex.minFilter = THREE.NearestFilter;
  tex.magFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;
  tex.needsUpdate = true;
  return tex;
}

function createSoftShadowDiscTexture() {
  const size = 64;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(size / 2, size / 2, 2, size / 2, size / 2, size / 2);
  g.addColorStop(0, 'rgba(34, 28, 18, 0.42)');
  g.addColorStop(0.55, 'rgba(34, 28, 18, 0.22)');
  g.addColorStop(1, 'rgba(34, 28, 18, 0.0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Immediate painterly Ghibli moss/earth fallback texture for the giant's back.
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

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.anisotropy = 4;
  return tex;
}

function createFallbackGiantTexture(kind) {
  const isDinoBody = kind === 'giant_dino_body';
  const w = isDinoBody ? 1024 : kind.includes('leg') || kind === 'giant_foot' ? 256 : 512;
  const h = isDinoBody ? 512 : kind === 'giant_body' || kind === 'giant_tail' ? 256 : kind.includes('leg') || kind === 'giant_foot' ? 256 : 512;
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
    const grad = ctx.createLinearGradient(0, 80, 0, 420);
    grad.addColorStop(0, '#7c9c4e');
    grad.addColorStop(0.45, '#b6a96f');
    grad.addColorStop(1, '#9d8a5e');
    ctx.fillStyle = grad;
    ctx.beginPath();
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
  } else if (kind === 'giant_head') {
    ctx.fillStyle = '#a8b06a';
    ctx.beginPath();
    ctx.ellipse(310, 250, 160, 100, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  } else if (kind === 'giant_foot') {
    ctx.fillStyle = '#9c9460';
    ctx.beginPath();
    ctx.ellipse(134, 146, 56, 26, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  } else {
    ctx.fillStyle = '#a49b68';
    ctx.fillRect(92, 48, 72, 104);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.needsUpdate = true;
  return tex;
}

function buildBackPlateauGeometry() {
  const rx = GRID_COLS * 0.48 + 0.35;
  const rz = GRID_ROWS * 0.48 + 0.35;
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
      if (ri === rings) y -= 0.18;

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

function buildCliffSkirtGeometry() {
  const rx = GRID_COLS * 0.48 + 0.34;
  const rz = GRID_ROWS * 0.48 + 0.34;
  const radials = 56;
  const levels = [
    { scale: 1.0, yDrop: 0.08, v: 0.0 },
    { scale: 0.985, yDrop: 0.25, v: 0.48 },
    { scale: 0.89, yDrop: 0.48, v: 1.0 },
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
 * with articulated 3-segment 2-bone IK legs, grounded 4-beat gait,
 * soft alpha-feathered joints, and dynamic ground contact shadows.
 * @param {Record<string, any> | null} [spritePack]
 */
export function createGiant3D(spritePack = null, opts = {}) {
  const onFootstep = typeof opts.onFootstep === 'function' ? opts.onFootstep : null;
  const gradientMap = createToonGradient();

  const baseColors = {
    rim: new THREE.Color('#a8c474'),
    frontPlane: new THREE.Color('#ffffff'),
    farLeg: new THREE.Color('#829078'),
  };
  const poisonTint = new THREE.Color('#b67cd6');
  const nightTint = new THREE.Color('#7f8eb8');

  const backFallbackTex = createFallbackBackTexture();
  const backMat = new THREE.MeshToonMaterial({
    map: backFallbackTex,
    color: new THREE.Color('#ffffff'),
    gradientMap,
  });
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

  // Crisp outer ink outline for torso body
  const makePainterlyMat = (tex, tintColor) =>
    new THREE.MeshBasicMaterial({
      map: tex,
      color: tintColor.clone(),
      transparent: true,
      alphaTest: 0.08,
      side: THREE.DoubleSide,
      depthWrite: true,
    });

  // Soft alpha blending for feathered leg joints & neck cuff (eliminates jagged cutoffs!)
  const makeSoftBlendedMat = (tex, tintColor) =>
    new THREE.MeshBasicMaterial({
      map: tex,
      color: tintColor.clone(),
      transparent: true,
      alphaTest: 0.0,
      depthWrite: false,
      depthTest: true,
      side: THREE.DoubleSide,
    });

  const bodyFrontMat = makePainterlyMat(resolveTex(spritePack, 'giant_dino_body', 'giant_body'), baseColors.frontPlane);
  const headMat = makeSoftBlendedMat(resolveTex(spritePack, 'giant_head'), baseColors.frontPlane);

  const upperNearMat = makeSoftBlendedMat(resolveTex(spritePack, 'giant_leg_upper', 'giant_leg'), baseColors.frontPlane);
  const lowerNearMat = makeSoftBlendedMat(resolveTex(spritePack, 'giant_leg_lower', 'giant_leg'), baseColors.frontPlane);
  const footNearMat = makeSoftBlendedMat(resolveTex(spritePack, 'giant_foot', 'giant_leg'), baseColors.frontPlane);

  const upperFarMat = makeSoftBlendedMat(resolveTex(spritePack, 'giant_leg_upper', 'giant_leg'), baseColors.farLeg);
  const lowerFarMat = makeSoftBlendedMat(resolveTex(spritePack, 'giant_leg_lower', 'giant_leg'), baseColors.farLeg);
  const footFarMat = makeSoftBlendedMat(resolveTex(spritePack, 'giant_foot', 'giant_leg'), baseColors.farLeg);

  const root = new THREE.Group();
  const bodyGroup = new THREE.Group();
  root.add(bodyGroup);

  const villageAnchor = new THREE.Group();
  villageAnchor.position.set(0, BACK_BASE_Y, 0);
  bodyGroup.add(villageAnchor);

  // 1. Curved Organic Mossy Back Plateau
  const backHitMesh = new THREE.Mesh(buildBackPlateauGeometry(), backMat);
  backHitMesh.name = 'GiantBackPlateau';
  backHitMesh.receiveShadow = true;
  villageAnchor.add(backHitMesh);

  // 2. Thin Sunlit Mossy-Sage Rim
  const cliffMesh = new THREE.Mesh(buildCliffSkirtGeometry(), cliffMat);
  villageAnchor.add(cliffMesh);

  // 3. Single Seamless Giant Dinosaur Body Plane (tail + torso + neck)
  // Scaled slightly wider/taller so the mossy spine cradles the whole village back with zero overhang
  const BODY_W = 65.0;
  const BODY_H = 23.6;
  const BODY_Z = 6.2;
  const bodyFrontMesh = new THREE.Mesh(new THREE.PlaneGeometry(BODY_W, BODY_H), bodyFrontMat);
  bodyFrontMesh.position.set(-1.6, 10.65, BODY_Z);
  bodyFrontMesh.renderOrder = 2;
  bodyGroup.add(bodyFrontMesh);

  // 4. Articulated 3-Segment 2-Bone IK Dinosaur Legs (4-beat lateral sequence!)
  const legDefs = [
    { name: 'BL', x: -9.3, y: 8.55, z: -3.0, cycleOffset: 0.0, isBack: true, front: -1, bendDir: 1 },
    { name: 'FL', x: 7.3, y: 8.45, z: -3.0, cycleOffset: 0.25, isBack: true, front: 1, bendDir: -1 },
    { name: 'BR', x: -7.5, y: 8.65, z: BODY_Z + 0.34, cycleOffset: 0.5, isBack: false, front: -1, bendDir: 1 },
    { name: 'FR', x: 9.2, y: 8.55, z: BODY_Z + 0.42, cycleOffset: 0.75, isBack: false, front: 1, bendDir: -1 },
  ];

  // Exact pixel-matched segment geometries (PX_PER_UNIT = 22.5, SEG_SIZE = 256 / 22.5)
  const upperGeo = new THREE.PlaneGeometry(SEG_SIZE, SEG_SIZE);
  upperGeo.translate(0, -(128 - 56) / PX_PER_UNIT, 0); // hip (128,56) -> (0,0), knee (128,142) -> (0,-3.82)

  const lowerGeo = new THREE.PlaneGeometry(SEG_SIZE, SEG_SIZE);
  lowerGeo.translate(0, -(128 - 66) / PX_PER_UNIT, 0); // knee (128,66) -> (0,0), ankle (128,152) -> (0,-3.82)

  const footGeo = new THREE.PlaneGeometry(SEG_SIZE, SEG_SIZE); // ankle (128,128) -> (0,0), sole -> (0,-1.73)

  const legs = [];
  for (const def of legDefs) {
    const hipPivot = new THREE.Group();
    hipPivot.position.set(def.x, def.y, def.z);
    bodyGroup.add(hipPivot);

    const upperMesh = new THREE.Mesh(upperGeo, def.isBack ? upperFarMat : upperNearMat);
    upperMesh.renderOrder = def.isBack ? 1 : 3;
    hipPivot.add(upperMesh);

    const kneePivot = new THREE.Group();
    kneePivot.position.set(0, -L1, 0.02);
    hipPivot.add(kneePivot);

    const lowerMesh = new THREE.Mesh(lowerGeo, def.isBack ? lowerFarMat : lowerNearMat);
    lowerMesh.renderOrder = def.isBack ? 1 : 4;
    kneePivot.add(lowerMesh);

    const anklePivot = new THREE.Group();
    anklePivot.position.set(0, -L2, 0.02);
    kneePivot.add(anklePivot);

    const footMesh = new THREE.Mesh(footGeo, def.isBack ? footFarMat : footNearMat);
    footMesh.renderOrder = def.isBack ? 1 : 5;
    anklePivot.add(footMesh);

    // Rear legs slightly broader for sauropod power
    if (def.front < 0) {
      upperMesh.scale.set(1.06, 1.0, 1);
      lowerMesh.scale.set(1.04, 1.0, 1);
      footMesh.scale.set(1.04, 1.0, 1);
    }

    legs.push({
      def,
      hipPivot,
      kneePivot,
      anklePivot,
      prevInSwing: false,
      footX: def.x,
      liftY: 0,
    });
  }

  // 5. Expressive Dinosaur Head pivoted cleanly at neck tip (soft-blended cuff!)
  const neckPivot = new THREE.Group();
  neckPivot.position.set(25.8, 18.6, BODY_Z + 0.22);
  bodyGroup.add(neckPivot);

  const headPivot = new THREE.Group();
  neckPivot.add(headPivot);

  const HEAD_SIZE = 12.2;
  const headGeo = new THREE.PlaneGeometry(HEAD_SIZE, HEAD_SIZE);
  headGeo.translate(4.15, 2.05, 0);
  const headMesh = new THREE.Mesh(headGeo, headMat);
  headMesh.renderOrder = 6;
  headPivot.add(headMesh);

  const headHitMesh = new THREE.Mesh(
    new THREE.SphereGeometry(4.8, 10, 8),
    new THREE.MeshBasicMaterial({ visible: false })
  );
  headHitMesh.position.set(4.4, 2.3, 0);
  headHitMesh.name = 'GiantHeadHit';
  headPivot.add(headHitMesh);

  // 6. Ground Contact Shadows (1 InstancedMesh, 5 instances: 4 foot shadows + 1 belly shadow)
  const shadowGeo = new THREE.PlaneGeometry(1, 1);
  shadowGeo.rotateX(-Math.PI * 0.5);
  const contactShadowMat = new THREE.MeshBasicMaterial({
    map: createSoftShadowDiscTexture(),
    transparent: true,
    opacity: 0.9,
    depthWrite: false,
  });
  const contactShadows = new THREE.InstancedMesh(shadowGeo, contactShadowMat, 5);
  contactShadows.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  contactShadows.renderOrder = 0;
  root.add(contactShadows);

  // 7. Ground Dust Puffs on Footfalls (1 InstancedMesh)
  const MAX_DUST = 32;
  const dustGeo = new THREE.SphereGeometry(0.85, 8, 6);
  const dustMat = new THREE.MeshToonMaterial({
    color: '#f2e4c6',
    gradientMap,
    transparent: true,
    opacity: 0.68,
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
    for (let k = 0; k < 3; k++) {
      const idx = dustCursor % MAX_DUST;
      dustCursor++;
      dustPool[idx] = {
        x: x + (Math.random() - 0.5) * 1.8,
        y: 0.35 + Math.random() * 0.25,
        z: z + (Math.random() - 0.5) * 1.1,
        vx: -2.2 - Math.random() * 1.6,
        vy: 0.45 + Math.random() * 0.55,
        vz: (Math.random() - 0.5) * 0.9,
        life: 0,
        maxLife: 0.85 + Math.random() * 0.45,
        scale: (0.7 + Math.random() * 0.52) * strength,
      };
    }
  }

  // Smooth animation blends & weight-settle thump
  let sleepBlend = 0;
  let eatBlend = 0;
  let sprintBlend = 0;
  let poisonBlend = 0;
  let thumpOffset = 0;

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
    const up = pack.giant_leg_upper || pack.giant_leg;
    const lo = pack.giant_leg_lower || pack.giant_leg;
    const ft = pack.giant_foot || pack.giant_leg;
    if (up) {
      upperNearMat.map = up;
      upperFarMat.map = up;
      upperNearMat.needsUpdate = true;
      upperFarMat.needsUpdate = true;
    }
    if (lo) {
      lowerNearMat.map = lo;
      lowerFarMat.map = lo;
      lowerNearMat.needsUpdate = true;
      lowerFarMat.needsUpdate = true;
    }
    if (ft) {
      footNearMat.map = ft;
      footFarMat.map = ft;
      footNearMat.needsUpdate = true;
      footFarMat.needsUpdate = true;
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

    // Subtle time-of-day warmth + poison tint across body, head, and all IK leg segments
    const tod = state.timeOfDay ?? 0.3;
    const sunAngle = (tod - 0.25) * Math.PI * 2;
    const daylight = Math.max(0.28, Math.min(1.0, Math.sin(sunAngle) * 0.85 + 0.62));
    const nightAmt = (1 - daylight) * 0.42;

    tmpDayColor.copy(baseColors.frontPlane).lerp(nightTint, nightAmt).lerp(poisonTint, poisonBlend * 0.52);
    bodyFrontMat.color.copy(tmpDayColor);
    headMat.color.copy(tmpDayColor);
    upperNearMat.color.copy(tmpDayColor);
    lowerNearMat.color.copy(tmpDayColor);
    footNearMat.color.copy(tmpDayColor);

    tmpColor.copy(baseColors.farLeg).lerp(nightTint, nightAmt).lerp(poisonTint, poisonBlend * 0.5);
    upperFarMat.color.copy(tmpColor);
    lowerFarMat.color.copy(tmpColor);
    footFarMat.color.copy(tmpColor);

    cliffMat.color.copy(baseColors.rim).lerp(poisonTint, poisonBlend * 0.38);
    backMat.color.set('#ffffff').lerp(tmpColor.set('#c498d8'), poisonBlend * 0.36);

    // Decay footfall weight settle smoothly
    thumpOffset *= Math.exp(-safeDt * 8.5);

    // Heavy organic body bob, breathing, pitch roll, sleep drop & angry shake
    const strideBob = Math.sin(walkPhase * 2) * (0.24 + sprintBlend * 0.16) * (1 - sleepBlend);
    const breathBob = Math.sin(nowSec * 1.4) * 0.1;
    const shakeRoll = (g.shakeTimer || 0) > 0 ? Math.sin(nowSec * 38) * 0.08 * Math.min(1, g.shakeTimer) : 0;

    const bodyY = strideBob + breathBob - thumpOffset - sleepBlend * 4.4;
    const bodyRotZ = Math.sin(walkPhase) * 0.014 * (1 - sleepBlend) - sprintBlend * 0.032;
    bodyGroup.position.y = bodyY;
    bodyGroup.rotation.z = bodyRotZ;
    bodyGroup.rotation.x = Math.cos(walkPhase) * 0.01 * (1 - sleepBlend) + shakeRoll;

    const cosB = Math.cos(bodyRotZ);
    const sinB = Math.sin(bodyRotZ);

    // 4-Beat Lateral-Sequence Quadruped Gait with Analytic 2-Bone IK + Articulated Ankle
    const halfStride = (STRIDE_LEN * 0.5) * (1 + sprintBlend * 0.22) * (1 - sleepBlend);
    const cycleBase = walkPhase / (Math.PI * 2);

    for (let i = 0; i < legs.length; i++) {
      const leg = legs[i];
      const def = leg.def;
      const u = (((cycleBase + def.cycleOffset) % 1) + 1) % 1;
      const inSwing = u >= STANCE;

      let footOffsetX = 0;
      let liftY = 0;
      let footWorldAngle = 0;

      if (!inSwing) {
        // Stance phase: foot pinned solid on y = 0 moving backward linearly matching ground scroll!
        const s = u / STANCE;
        footOffsetX = lerp(halfStride, -halfStride, s);
        liftY = 0;
        // Flat sole until subtle heel-peel right before liftoff
        footWorldAngle = (s > 0.88 ? -((s - 0.88) / 0.12) * 0.15 : 0) * (1 - sleepBlend);
      } else {
        // Swing phase: smooth S-curve forward arc with heavy dignified lift & gentle ankle curl
        const s = (u - STANCE) / (1 - STANCE);
        const ease = s * s * (3 - 2 * s);
        footOffsetX = lerp(-halfStride, halfStride, ease);
        liftY = Math.sin(s * Math.PI) * (1.38 + sprintBlend * 0.52) * (1 - sleepBlend);
        footWorldAngle =
          (s < 0.65
            ? -0.18 * Math.sin((s / 0.65) * Math.PI)
            : 0.06 * Math.sin(((s - 0.65) / 0.35) * Math.PI)) * (1 - sleepBlend);
      }

      // Blend feet cleanly under the belly while sleeping so IK folds knees naturally
      const sleepFootX = def.x + (def.front > 0 ? 1.8 : -1.6);
      const footX = lerp(def.x + footOffsetX, sleepFootX, sleepBlend);
      const ankleWorldY = lerp(ANKLE_H + liftY, ANKLE_H + 0.1, sleepBlend);

      leg.footX = footX;
      leg.liftY = liftY;

      // Exact hip socket position in world XY after bodyGroup translation & Z rotation
      const hipWorldX = def.x * cosB - def.y * sinB;
      const hipWorldY = bodyY + def.x * sinB + def.y * cosB;

      const { theta1, theta2 } = solveLegIK(hipWorldX, hipWorldY, footX, ankleWorldY, L1, L2, def.bendDir);

      // Apply rotations compensating for bodyGroup.rotation.z so world sole stays dead flat on stance
      leg.hipPivot.rotation.z = theta1 + Math.PI * 0.5 - bodyRotZ;
      leg.kneePivot.rotation.z = theta2 - theta1;
      leg.anklePivot.rotation.z = footWorldAngle - (theta2 + Math.PI * 0.5);

      // Footfall dust & subtle heavy weight settle on Swing -> Stance transition
      if (!isLying && (state.speed || 0) > 0 && leg.prevInSwing && !inSwing) {
        const strength = 1.0 + sprintBlend * 0.45;
        spawnDustPuff(footX, def.z, strength);
        thumpOffset = Math.min(0.45, thumpOffset + 0.22 + sprintBlend * 0.12);
        if (onFootstep) onFootstep(strength);
      }
      leg.prevInSwing = inSwing;

      // Update per-foot contact shadow on ground plane (y = 0.04)
      const shScale = clamp(1.0 - liftY * 0.16, 0.52, 1.05);
      tmpDummy.position.set(footX + 0.45, 0.04, def.z);
      tmpDummy.rotation.set(0, 0, 0);
      tmpDummy.scale.set(5.4 * shScale, 1, 2.5 * shScale);
      tmpDummy.updateMatrix();
      contactShadows.setMatrixAt(i, tmpDummy.matrix);
    }

    // Instance 4: broad soft belly contact shadow beneath torso
    tmpDummy.position.set(0, 0.03, 1.5);
    tmpDummy.rotation.set(0, 0, 0);
    tmpDummy.scale.set(30 + sleepBlend * 4, 1, 13 + sleepBlend * 2);
    tmpDummy.updateMatrix();
    contactShadows.setMatrixAt(4, tmpDummy.matrix);
    contactShadows.instanceMatrix.needsUpdate = true;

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
      const s = d.scale * (0.55 + u * 1.35) * (1 - u * 0.72);
      tmpDummy.position.set(d.x, d.y, d.z);
      tmpDummy.scale.set(s * 1.35, s * 0.7, s);
      tmpDummy.rotation.set(0, u * 1.2, 0);
      tmpDummy.updateMatrix();
      dustInstanced.setMatrixAt(activeDust++, tmpDummy.matrix);
    }
    dustInstanced.count = activeDust;
    if (activeDust > 0) dustInstanced.instanceMatrix.needsUpdate = true;

    // Expressive head poses pivoting cleanly around the neck joint
    const petActive = (state.petHearts || 0) > 0;
    const petHappy = petActive ? Math.sin(nowSec * 9.5) * 0.07 : 0;
    const eatDip = eatBlend * (-0.34 + Math.sin(nowSec * 6.5) * 0.08);
    const sleepNeck = sleepBlend * -0.26;
    const angryHeadShake = (g.shakeTimer || 0) > 0 ? Math.sin(nowSec * 32) * 0.1 * Math.min(1, g.shakeTimer) : 0;

    neckPivot.rotation.z =
      Math.sin(walkPhase) * 0.032 * (1 - sleepBlend) +
      Math.sin(nowSec * 1.15) * 0.02 +
      eatDip +
      sleepNeck +
      sprintBlend * -0.09 +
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
