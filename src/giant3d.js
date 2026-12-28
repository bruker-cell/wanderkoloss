import * as THREE from 'three';
import { mergeGeometries } from '../vendor/BufferGeometryUtils.js';
import { GRID_COLS, GRID_ROWS } from './config.js';

export const BACK_BASE_Y = 7.4;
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
 * if sprites.js has not yet supplied giant_head / giant_body / giant_leg / giant_tail.
 */
function createFallbackGiantTexture(kind) {
  const w = kind === 'giant_leg' ? 256 : 512;
  const h = kind === 'giant_body' || kind === 'giant_tail' ? 256 : kind === 'giant_leg' ? 256 : 512;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, w, h);
  ctx.strokeStyle = '#36271c';
  ctx.lineWidth = 5;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  if (kind === 'giant_head') {
    // Pale curved horns
    ctx.fillStyle = '#e2d2ab';
    ctx.beginPath();
    ctx.moveTo(190, 175);
    ctx.quadraticCurveTo(95, 95, 68, 52);
    ctx.quadraticCurveTo(135, 78, 225, 145);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Neck + head silhouette facing right
    const grad = ctx.createLinearGradient(80, 120, 420, 380);
    grad.addColorStop(0, '#6e8749');
    grad.addColorStop(0.55, '#829958');
    grad.addColorStop(1, '#9b966b');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(45, 315);
    ctx.quadraticCurveTo(145, 165, 290, 165);
    ctx.quadraticCurveTo(435, 175, 462, 245);
    ctx.quadraticCurveTo(465, 315, 360, 338);
    ctx.quadraticCurveTo(220, 365, 65, 395);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Hanging moss beard
    ctx.strokeStyle = '#4e7337';
    ctx.lineWidth = 8;
    for (let i = 0; i < 6; i++) {
      const bx = 250 + i * 32;
      ctx.beginPath();
      ctx.moveTo(bx, 335);
      ctx.quadraticCurveTo(bx - 12, 395, bx + 4, 445 - (i % 2) * 28);
      ctx.stroke();
    }

    // Gentle dark eye
    ctx.fillStyle = '#f2be5c';
    ctx.strokeStyle = '#2d2016';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.ellipse(325, 232, 22, 18, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#241a12';
    ctx.beginPath();
    ctx.arc(330, 232, 11, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fffdf2';
    ctx.beginPath();
    ctx.arc(335, 226, 4.5, 0, Math.PI * 2);
    ctx.fill();
  } else if (kind === 'giant_body') {
    const grad = ctx.createLinearGradient(0, 20, 0, 220);
    grad.addColorStop(0, '#6b8447');
    grad.addColorStop(0.5, '#7c8b56');
    grad.addColorStop(1, '#98916a');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(28, 78);
    ctx.quadraticCurveTo(256, 22, 484, 78);
    ctx.quadraticCurveTo(492, 168, 420, 198);
    ctx.quadraticCurveTo(256, 228, 92, 198);
    ctx.quadraticCurveTo(20, 168, 28, 78);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Hanging belly vines
    ctx.strokeStyle = '#4b6f35';
    ctx.lineWidth = 6;
    for (let i = 0; i < 9; i++) {
      const vx = 78 + i * 44;
      ctx.beginPath();
      ctx.moveTo(vx, 185);
      ctx.quadraticCurveTo(vx - 10, 220, vx + 6, 246 - (i % 3) * 12);
      ctx.stroke();
    }
  } else if (kind === 'giant_leg') {
    const grad = ctx.createLinearGradient(60, 16, 190, 240);
    grad.addColorStop(0, '#6d824b');
    grad.addColorStop(0.65, '#868a62');
    grad.addColorStop(1, '#756850');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(76, 18);
    ctx.lineTo(182, 18);
    ctx.quadraticCurveTo(192, 130, 202, 218);
    ctx.quadraticCurveTo(128, 242, 56, 218);
    ctx.quadraticCurveTo(68, 128, 76, 18);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (kind === 'giant_tail') {
    const grad = ctx.createLinearGradient(490, 80, 20, 160);
    grad.addColorStop(0, '#72884c');
    grad.addColorStop(0.7, '#647d42');
    grad.addColorStop(1, '#547338');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(492, 68);
    ctx.quadraticCurveTo(285, 62, 34, 142);
    ctx.quadraticCurveTo(185, 178, 492, 164);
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
  const rx = GRID_COLS * 0.5 + 0.55;
  const rz = GRID_ROWS * 0.5 + 0.55;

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
      if (ri === rings) y -= 0.24;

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
 * Build a slim, organic mossy-earth lip skirt beneath the back plateau
 * so the 3D plateau blends seamlessly into the painted 2.5D giant_body.
 */
function buildCliffSkirtGeometry() {
  const rx = GRID_COLS * 0.5 + 0.52;
  const rz = GRID_ROWS * 0.5 + 0.52;
  const radials = 56;
  const levels = [
    { scale: 1.0, yDrop: 0.14, v: 0.0 },
    { scale: 1.015, yDrop: 0.58, v: 0.45 },
    { scale: 0.94, yDrop: 1.25, v: 1.0 },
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
 * Create the hand-painted 2.5D Ghibli Onbu giant seamlessly combined
 * with the curved organic mossy 3D back plateau and rocky cliff rim.
 * @param {Record<string, any> | null} [spritePack]
 */
export function createGiant3D(spritePack = null) {
  const gradientMap = createToonGradient();

  const baseColors = {
    cliff: new THREE.Color('#7c8662'),
    frontPlane: new THREE.Color('#ffffff'),
    backPlane: new THREE.Color('#97a391'),
    farLeg: new THREE.Color('#8f9b8a'),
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
    color: baseColors.cliff.clone(),
    gradientMap,
  });

  const resolveTex = (pack, key) => {
    if (pack && pack[key]) return pack[key];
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

  const bodyFrontMat = makePainterlyMat(resolveTex(spritePack, 'giant_body'), baseColors.frontPlane);
  const bodyBackMat = makePainterlyMat(resolveTex(spritePack, 'giant_body'), baseColors.backPlane);
  const headMat = makePainterlyMat(resolveTex(spritePack, 'giant_head'), baseColors.frontPlane);
  const tailMat = makePainterlyMat(resolveTex(spritePack, 'giant_tail'), baseColors.frontPlane);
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

  // 2. Slim, Textured Mossy-Earth Lip Skirt beneath plateau (blends organically into giant_body)
  const cliffGeo = buildCliffSkirtGeometry();
  const cliffMesh = new THREE.Mesh(cliffGeo, cliffMat);
  villageAnchor.add(cliffMesh);

  // 3. Multi-layered Hand-Painted 2.5D Giant Torso / Belly
  // Raised cleanly to hug the mossy plateau rim so back & painted torso read as one organic creature
  const bodyFrontGeo = new THREE.PlaneGeometry(30.6, 11.6);
  const bodyFrontMesh = new THREE.Mesh(bodyFrontGeo, bodyFrontMat);
  bodyFrontMesh.position.set(-0.3, 4.35, 5.85);
  bodyFrontMesh.rotation.x = -0.05;
  bodyGroup.add(bodyFrontMesh);

  // Secondary rear parallax torso silhouette for depth when viewing from 3/4 angles
  const bodyBackGeo = new THREE.PlaneGeometry(28.5, 11.0);
  const bodyBackMesh = new THREE.Mesh(bodyBackGeo, bodyBackMat);
  bodyBackMesh.position.set(-0.7, 4.45, -4.6);
  bodyGroup.add(bodyBackMesh);

  // 4. Four Animated Hand-Painted Walking Legs (depth-tinted back legs + stride phase)
  const legDefs = [
    { name: 'FR', x: 7.8, z: 6.75, phase: 0.0, isBack: false, front: 1 },
    { name: 'BR', x: -7.8, z: 6.55, phase: Math.PI + 0.45, isBack: false, front: -1 },
    { name: 'FL', x: 6.2, z: -3.9, phase: Math.PI, isBack: true, front: 1 },
    { name: 'BL', x: -9.2, z: -3.9, phase: 0.45, isBack: true, front: -1 },
  ];

  // Pivot near top of leg so hip swing feels grounded and heavy
  const legGeo = new THREE.PlaneGeometry(5.9, 6.5);
  legGeo.translate(0, -2.6, 0);

  const hipBaseY = 5.05;
  const legs = [];
  for (const def of legDefs) {
    const hipPivot = new THREE.Group();
    hipPivot.position.set(def.x, hipBaseY, def.z);
    bodyGroup.add(hipPivot);

    const legMesh = new THREE.Mesh(legGeo, def.isBack ? farLegMat : nearLegMat);
    if (def.front < 0) {
      // Subtle width variation on hind legs for organic silhouette
      legMesh.scale.set(1.06, 1.0, 1);
    }
    hipPivot.add(legMesh);

    legs.push({
      def,
      hipPivot,
      prevCos: Math.cos(def.phase),
    });
  }

  // 5. Swaying Hand-Painted Mossy Tail
  const tailPivot = new THREE.Group();
  tailPivot.position.set(-12.4, BACK_BASE_Y - 2.35, 2.2);
  bodyGroup.add(tailPivot);

  const tailGeo = new THREE.PlaneGeometry(15.6, 7.8);
  tailGeo.translate(-6.7, -0.35, 0);
  const tailMesh = new THREE.Mesh(tailGeo, tailMat);
  tailPivot.add(tailMesh);

  // 6. Expressive Hand-Painted Giant Head (clearly visible on the right of the village!)
  const neckPivot = new THREE.Group();
  neckPivot.position.set(12.2, BACK_BASE_Y - 1.35, 2.2);
  bodyGroup.add(neckPivot);

  const headPivot = new THREE.Group();
  headPivot.position.set(3.8, 1.45, 0.25);
  neckPivot.add(headPivot);

  const headGeo = new THREE.PlaneGeometry(12.8, 12.8);
  headGeo.translate(0.7, 0.25, 0);
  const headMesh = new THREE.Mesh(headGeo, headMat);
  headMesh.rotation.y = 0.08;
  headMesh.rotation.x = -0.05;
  headPivot.add(headMesh);

  // Generous invisible raycast target for clicking head to pet the giant!
  const headHitMesh = new THREE.Mesh(
    new THREE.SphereGeometry(5.2, 10, 8),
    new THREE.MeshBasicMaterial({ visible: false })
  );
  headHitMesh.position.set(0.9, 0.25, 0);
  headHitMesh.name = 'GiantHeadHit';
  headPivot.add(headHitMesh);

  // 7. Ground Dust Puffs on Footfalls (1 InstancedMesh draw call)
  const MAX_DUST = 24;
  const dustGeo = new THREE.SphereGeometry(0.78, 8, 6);
  const dustMat = new THREE.MeshToonMaterial({
    color: '#e8d9be',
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
        x: x + (Math.random() - 0.5) * 1.1,
        y: 0.35 + Math.random() * 0.25,
        z: z + (Math.random() - 0.5) * 1.1,
        vx: -2.2 - Math.random() * 1.4,
        vy: 0.55 + Math.random() * 0.5,
        vz: (Math.random() - 0.5) * 0.8,
        life: 0,
        maxLife: 0.95 + Math.random() * 0.45,
        scale: (0.72 + Math.random() * 0.45) * strength,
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
    if (pack.giant_body) {
      bodyFrontMat.map = pack.giant_body;
      bodyBackMat.map = pack.giant_body;
      bodyFrontMat.needsUpdate = true;
      bodyBackMat.needsUpdate = true;
    }
    if (pack.giant_head) {
      headMat.map = pack.giant_head;
      headMat.needsUpdate = true;
    }
    if (pack.giant_tail) {
      tailMat.map = pack.giant_tail;
      tailMat.needsUpdate = true;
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
    headPivot.getWorldPosition(outVec);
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
    tailMat.color.copy(tmpDayColor);
    nearLegMat.color.copy(tmpDayColor);

    bodyBackMat.color.copy(baseColors.backPlane).lerp(nightTint, nightAmt).lerp(poisonTint, poisonBlend * 0.5);
    farLegMat.color.copy(baseColors.farLeg).lerp(nightTint, nightAmt).lerp(poisonTint, poisonBlend * 0.5);

    cliffMat.color.copy(baseColors.cliff).lerp(poisonTint, poisonBlend * 0.42);
    backMat.color.set('#ffffff').lerp(tmpColor.set('#c498d8'), poisonBlend * 0.36);

    // Body bob, breathing, sleep drop, angry shake
    const strideBob = Math.sin(walkPhase * 2) * (0.26 + sprintBlend * 0.16) * (1 - sleepBlend);
    const breathBob = Math.sin(nowSec * 1.4) * 0.11;
    const shakeRoll = (g.shakeTimer || 0) > 0 ? Math.sin(nowSec * 38) * 0.08 * Math.min(1, g.shakeTimer) : 0;

    bodyGroup.position.y = strideBob + breathBob - sleepBlend * 3.1;
    bodyGroup.rotation.z = Math.sin(walkPhase) * 0.016 * (1 - sleepBlend) - sprintBlend * 0.04;
    bodyGroup.rotation.x = Math.cos(walkPhase) * 0.012 * (1 - sleepBlend) + shakeRoll;

    // 4 Animated Walking Legs + Footfall Dust Puffs
    const strideAmp = (0.3 + sprintBlend * 0.16) * (1 - sleepBlend);
    for (const leg of legs) {
      const p = walkPhase + leg.def.phase;
      const sinP = Math.sin(p);
      const cosP = Math.cos(p);

      const swing = sinP * strideAmp;
      const lift = Math.max(0, -cosP) * (0.58 + sprintBlend * 0.22) * (1 - sleepBlend);

      leg.hipPivot.rotation.z = swing + sleepBlend * (leg.def.front > 0 ? 0.62 : -0.58);
      leg.hipPivot.position.y = hipBaseY + lift + sleepBlend * 1.85;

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

    // Smooth swaying tail
    const tailAmp = 0.11 * (1 - sleepBlend * 0.65);
    tailPivot.rotation.z = Math.sin(nowSec * 1.35 + walkPhase * 0.4) * tailAmp - sleepBlend * 0.14;
    tailPivot.rotation.y = Math.sin(nowSec * 0.95) * 0.08 * (1 - sleepBlend * 0.6);

    // Expressive head poses: walking nod, sleeping dip, eating chew, sprint lean, happy pet bob
    const petActive = (state.petHearts || 0) > 0;
    const petHappy = petActive ? Math.sin(nowSec * 9.5) * 0.075 : 0;
    const eatDip = eatBlend * (-0.42 + Math.sin(nowSec * 6.5) * 0.09);
    const sleepNeck = sleepBlend * -0.34;
    const angryHeadShake = (g.shakeTimer || 0) > 0 ? Math.sin(nowSec * 32) * 0.11 * Math.min(1, g.shakeTimer) : 0;

    neckPivot.rotation.z =
      Math.sin(walkPhase) * 0.048 * (1 - sleepBlend) +
      Math.sin(nowSec * 1.15) * 0.025 +
      eatDip +
      sleepNeck +
      sprintBlend * -0.12;
    neckPivot.rotation.y = Math.sin(nowSec * 0.6) * 0.05 * (1 - sleepBlend);

    headPivot.rotation.z =
      -neckPivot.rotation.z * 0.35 +
      petHappy +
      angryHeadShake +
      eatBlend * Math.sin(nowSec * 8.0) * 0.07;

    const headScale = 1 + (petActive ? Math.sin(nowSec * 9.5) * 0.022 : 0) + Math.sin(nowSec * 1.4) * 0.008;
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
