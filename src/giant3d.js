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
  // Subtle organic spine ridge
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
    112, 104, 96, 255,   // deep warm shadow
    194, 190, 182, 255,  // soft midtone
    255, 252, 246, 255,  // bright sunlit highlight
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

  // Warm lush olive-moss base
  const grad = ctx.createRadialGradient(size * 0.5, size * 0.5, size * 0.08, size * 0.5, size * 0.5, size * 0.56);
  grad.addColorStop(0, '#89ae5b');
  grad.addColorStop(0.55, '#73984c');
  grad.addColorStop(0.88, '#5e7e3e');
  grad.addColorStop(1, '#586944');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  // Soft painterly earth & clover patches
  for (let i = 0; i < 120; i++) {
    const px = ((Math.sin(i * 12.9898) * 43758.5453) % 1 + 1) % 1 * size;
    const py = ((Math.sin(i * 78.233) * 43758.5453) % 1 + 1) % 1 * size;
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

  // Tiny hand-drawn grass blades & wildflowers
  ctx.lineWidth = 1.5;
  for (let i = 0; i < 260; i++) {
    const px = ((Math.sin(i * 45.12 + 3) * 23421.6) % 1 + 1) % 1 * size;
    const py = ((Math.cos(i * 91.77 + 1) * 19831.2) % 1 + 1) % 1 * size;
    ctx.strokeStyle = i % 2 === 0 ? 'rgba(65, 96, 40, 0.35)' : 'rgba(182, 208, 114, 0.35)';
    ctx.beginPath();
    ctx.moveTo(px, py);
    ctx.lineTo(px + ((i % 5) - 2), py - 5 - (i % 4));
    ctx.stroke();

    if (i % 19 === 0) {
      ctx.fillStyle = i % 38 === 0 ? 'rgba(247, 232, 164, 0.7)' : 'rgba(242, 240, 224, 0.65)';
      ctx.beginPath();
      ctx.arc(px, py - 3, 2, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.anisotropy = 4;
  return tex;
}

/**
 * Helper to create an organic BackSide ink outline mesh for smooth curved parts.
 */
function addInkShell(mesh, inkMat, scaleX = 1.035, scaleY = 1.035, scaleZ = 1.035) {
  const shell = new THREE.Mesh(mesh.geometry, inkMat);
  shell.scale.set(scaleX, scaleY, scaleZ);
  mesh.add(shell);
  return shell;
}

/**
 * Build the curved organic oval mossy plateau top geometry.
 */
function buildBackPlateauGeometry() {
  const segX = 48;
  const segZ = 28;
  const rx = GRID_COLS * 0.5 + 0.55;
  const rz = GRID_ROWS * 0.5 + 0.55;

  const positions = [];
  const uvs = [];
  const indices = [];

  // Polar-like concentric rings for super clean organic oval edge!
  const rings = 12;
  const radials = 56;

  // Center vertex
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

      // Gentle organic wobble on outer rim
      const wobble = 1 + (Math.sin(ang * 5) * 0.018 + Math.cos(ang * 9) * 0.012) * frac;
      const x = nx * rx * wobble;
      const z = nz * rz * wobble;
      let y = getBackSurfaceOffset(x, z);
      // Slight rounded lip drop on outermost ring
      if (ri === rings) y -= 0.24;

      positions.push(x, y, z);
      uvs.push(0.5 + x / (GRID_COLS + 1.4), 0.5 + z / (GRID_ROWS + 1.4));
    }
  }

  // Center fan triangles
  for (let ai = 0; ai < radials; ai++) {
    const next = (ai + 1) % radials;
    indices.push(0, 1 + next, 1 + ai);
  }
  // Ring quads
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
 * Build the rocky cliff skirt + mossy rim ledges around the back plateau.
 */
function buildCliffSkirtGeometry() {
  const rx = GRID_COLS * 0.5 + 0.55;
  const rz = GRID_ROWS * 0.5 + 0.55;
  const radials = 56;
  const levels = [
    { scale: 1.0, yDrop: 0.22 },
    { scale: 1.03, yDrop: 0.95 },
    { scale: 0.96, yDrop: 2.15 },
    { scale: 0.84, yDrop: 3.35 },
  ];

  const positions = [];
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
      const rockCrag = 1 + (li === 1 ? Math.sin(ang * 13) * 0.025 : Math.cos(ang * 11) * 0.015);
      const x = nx * rx * wobble * lv.scale * rockCrag;
      const z = nz * rz * wobble * lv.scale * rockCrag;
      const baseY = getBackSurfaceOffset(nx * rx, nz * rz);
      positions.push(x, baseY - lv.yDrop, z);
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
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Create a merged cluster of hanging curved belly vines using TubeGeometry.
 */
function buildBellyVinesGeometry(sideSign) {
  const geos = [];
  const count = 6;
  for (let i = 0; i < count; i++) {
    const t = i / (count - 1);
    const x = -9.5 + t * 18.5;
    const nx = x / 14;
    const taper = 1 - 0.14 * nx;
    const z = sideSign * (6.2 * taper + Math.sin(i * 2.1) * 0.5);
    const topY = BACK_BASE_Y - 1.2;
    const len = 2.6 + (i % 3) * 0.85;
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(x, topY, z),
      new THREE.Vector3(x - 0.25, topY - len * 0.45, z + sideSign * 0.35),
      new THREE.Vector3(x + 0.18, topY - len * 0.82, z + sideSign * 0.12),
      new THREE.Vector3(x - 0.12, topY - len, z + sideSign * 0.28),
    ]);
    const tube = new THREE.TubeGeometry(curve, 8, 0.13, 5, false);
    geos.push(tube);
  }
  return mergeGeometries(geos, false);
}

/**
 * Create the complete monumental 3D Onbu giant.
 */
export function createGiant3D() {
  const gradientMap = createToonGradient();

  // Base Ghibli warm olive / ochre / moss palette
  const baseColors = {
    skin: new THREE.Color('#6f7e4d'),
    belly: new THREE.Color('#8e8b65'),
    cliff: new THREE.Color('#8a7d60'),
    moss: new THREE.Color('#5a7a3e'),
    horn: new THREE.Color('#dfd0ab'),
    toe: new THREE.Color('#594b3b'),
    vine: new THREE.Color('#4f7036'),
  };
  const poisonTint = new THREE.Color('#7f4d94');

  const skinMat = new THREE.MeshToonMaterial({ color: baseColors.skin.clone(), gradientMap });
  const bellyMat = new THREE.MeshToonMaterial({ color: baseColors.belly.clone(), gradientMap });
  const cliffMat = new THREE.MeshToonMaterial({ color: baseColors.cliff.clone(), gradientMap });
  const mossMat = new THREE.MeshToonMaterial({ color: baseColors.moss.clone(), gradientMap });
  const hornMat = new THREE.MeshToonMaterial({ color: baseColors.horn.clone(), gradientMap });
  const toeMat = new THREE.MeshToonMaterial({ color: baseColors.toe.clone(), gradientMap });
  const vineMat = new THREE.MeshToonMaterial({ color: baseColors.vine.clone(), gradientMap });
  const inkMat = new THREE.MeshBasicMaterial({ color: '#2b2017', side: THREE.BackSide });

  const backFallbackTex = createFallbackBackTexture();
  const backMat = new THREE.MeshToonMaterial({
    map: backFallbackTex,
    color: new THREE.Color('#ffffff'),
    gradientMap,
  });

  const root = new THREE.Group();
  const bodyGroup = new THREE.Group();
  root.add(bodyGroup);

  // Anchor where Renderer3D mounts all village buildings, features, roads, villagers
  const villageAnchor = new THREE.Group();
  villageAnchor.position.set(0, BACK_BASE_Y, 0);
  bodyGroup.add(villageAnchor);

  // 1. Curved Organic Mossy Back Plateau (also serves as backHitMesh for raycasting!)
  const backPlateauGeo = buildBackPlateauGeometry();
  const backHitMesh = new THREE.Mesh(backPlateauGeo, backMat);
  backHitMesh.name = 'GiantBackPlateau';
  backHitMesh.receiveShadow = true;
  villageAnchor.add(backHitMesh);

  // 2. Rocky Cliff Rim Skirt beneath plateau
  const cliffGeo = buildCliffSkirtGeometry();
  const cliffMesh = new THREE.Mesh(cliffGeo, cliffMat);
  villageAnchor.add(cliffMesh);

  // Decorative mossy boulder clumps along rim (merged into 1 draw call!)
  const rimRocks = [];
  for (let i = 0; i < 18; i++) {
    const ang = (i / 18) * Math.PI * 2 + 0.14;
    const nx = Math.cos(ang) * 0.97;
    const taper = 1 - 0.14 * nx;
    const nz = Math.sin(ang) * 0.97 * taper;
    const x = nx * (GRID_COLS * 0.5 + 0.5);
    const z = nz * (GRID_ROWS * 0.5 + 0.5);
    const y = getBackSurfaceOffset(x, z) - 0.55;
    const boulder = new THREE.DodecahedronGeometry(0.65 + (i % 3) * 0.22, 1);
    boulder.scale(1.3, 0.72, 1.1);
    boulder.translate(x, y, z);
    rimRocks.push(boulder);
  }
  const mergedRimRocks = new THREE.Mesh(mergeGeometries(rimRocks, false), mossMat);
  villageAnchor.add(mergedRimRocks);

  // 3. Massive Organic Torso & Ribcage
  const torsoGeo = new THREE.SphereGeometry(1, 28, 18);
  torsoGeo.scale(13.8, 4.3, 7.6);
  const torsoMesh = new THREE.Mesh(torsoGeo, skinMat);
  torsoMesh.position.set(-0.3, BACK_BASE_Y - 3.0, 0);
  addInkShell(torsoMesh, inkMat, 1.022, 1.035, 1.028);
  bodyGroup.add(torsoMesh);

  // Warm underbelly shell
  const bellyGeo = new THREE.SphereGeometry(1, 22, 14);
  bellyGeo.scale(11.6, 2.7, 6.2);
  const bellyMesh = new THREE.Mesh(bellyGeo, bellyMat);
  bellyMesh.position.set(-0.2, BACK_BASE_Y - 4.7, 0);
  bodyGroup.add(bellyMesh);

  // Hanging belly vines (2 sway groups: near + far side)
  const nearVines = new THREE.Mesh(buildBellyVinesGeometry(1), vineMat);
  const farVines = new THREE.Mesh(buildBellyVinesGeometry(-1), vineMat);
  bodyGroup.add(nearVines, farVines);

  // 4. Four Articulated Walking Legs
  const legDefs = [
    { name: 'FL', x: 7.6, z: -5.4, phase: 0.0, side: -1, front: 1 },
    { name: 'FR', x: 7.6, z: 5.4, phase: Math.PI, side: 1, front: 1 },
    { name: 'BL', x: -7.8, z: -5.2, phase: Math.PI + 0.55, side: -1, front: -1 },
    { name: 'BR', x: -7.8, z: 5.2, phase: 0.55, side: 1, front: -1 },
  ];

  // Shared flared pillar shin LatheGeometry
  const shinPoints = [
    new THREE.Vector2(1.45, 0.0),
    new THREE.Vector2(1.38, 0.55),
    new THREE.Vector2(1.05, 1.8),
    new THREE.Vector2(1.12, 3.1),
    new THREE.Vector2(1.24, 3.6),
  ];
  const shinGeo = new THREE.LatheGeometry(shinPoints, 12);
  const thighGeo = new THREE.CapsuleGeometry(1.35, 2.2, 6, 12);
  const kneePadGeo = new THREE.SphereGeometry(1.18, 10, 8);
  const toeGeo = new THREE.CapsuleGeometry(0.32, 0.42, 4, 8);

  const legs = [];
  for (const def of legDefs) {
    const hipPivot = new THREE.Group();
    hipPivot.position.set(def.x, BACK_BASE_Y - 2.6, def.z);
    bodyGroup.add(hipPivot);

    const thighMesh = new THREE.Mesh(thighGeo, skinMat);
    thighMesh.position.set(0, -1.5, 0);
    addInkShell(thighMesh, inkMat, 1.045, 1.025, 1.045);
    hipPivot.add(thighMesh);

    // Mossy shoulder/knee guard
    const kneePad = new THREE.Mesh(kneePadGeo, mossMat);
    kneePad.scale.set(1.15, 0.72, 1.05);
    kneePad.position.set(0.35 * def.front, -2.5, 0.35 * def.side);
    hipPivot.add(kneePad);

    const kneePivot = new THREE.Group();
    kneePivot.position.set(0, -2.7, 0);
    hipPivot.add(kneePivot);

    const shinMesh = new THREE.Mesh(shinGeo, bellyMat);
    shinMesh.position.set(0, -2.2, 0);
    addInkShell(shinMesh, inkMat, 1.045, 1.02, 1.045);
    kneePivot.add(shinMesh);

    // 3 blunt stone-ochre toes merged per foot (1 draw call per foot)
    const toeGeos = [];
    for (let ti = -1; ti <= 1; ti++) {
      const tg = toeGeo.clone();
      tg.rotateZ(Math.PI * 0.42);
      tg.rotateY(ti * 0.38);
      tg.translate(1.25, -1.85, ti * 0.56);
      toeGeos.push(tg);
    }
    const toesMesh = new THREE.Mesh(mergeGeometries(toeGeos, false), toeMat);
    kneePivot.add(toesMesh);

    legs.push({
      def,
      hipPivot,
      kneePivot,
      prevCos: Math.cos(def.phase),
    });
  }

  // 5. Long Swaying Mossy Tail (3 articulated segments)
  const tail1 = new THREE.Group();
  tail1.position.set(-12.6, BACK_BASE_Y - 2.4, 0);
  bodyGroup.add(tail1);

  const t1Geo = new THREE.CapsuleGeometry(1.85, 3.6, 6, 12);
  t1Geo.rotateZ(Math.PI * 0.5);
  const t1Mesh = new THREE.Mesh(t1Geo, skinMat);
  t1Mesh.position.set(-2.2, -0.25, 0);
  addInkShell(t1Mesh, inkMat, 1.03, 1.05, 1.05);
  tail1.add(t1Mesh);

  const tail2 = new THREE.Group();
  tail2.position.set(-4.3, -0.45, 0);
  tail1.add(tail2);

  const t2Geo = new THREE.CapsuleGeometry(1.25, 3.5, 6, 12);
  t2Geo.rotateZ(Math.PI * 0.5);
  const t2Mesh = new THREE.Mesh(t2Geo, skinMat);
  t2Mesh.position.set(-2.1, -0.2, 0);
  addInkShell(t2Mesh, inkMat, 1.03, 1.05, 1.05);
  tail2.add(t2Mesh);

  const tail3 = new THREE.Group();
  tail3.position.set(-4.1, -0.3, 0);
  tail2.add(tail3);

  const t3Geo = new THREE.CapsuleGeometry(0.68, 3.1, 6, 10);
  t3Geo.rotateZ(Math.PI * 0.5);
  const t3Mesh = new THREE.Mesh(t3Geo, mossMat);
  t3Mesh.position.set(-1.7, 0.0, 0);
  addInkShell(t3Mesh, inkMat, 1.04, 1.07, 1.07);
  tail3.add(t3Mesh);

  // Leafy mossy tail-tip tuft
  const tuftGeo = new THREE.SphereGeometry(1.05, 10, 8);
  tuftGeo.scale(1.45, 0.82, 0.95);
  const tuftMesh = new THREE.Mesh(tuftGeo, vineMat);
  tuftMesh.position.set(-3.4, 0.15, 0);
  tail3.add(tuftMesh);

  // 6. Muscular Arched Neck & Expressive Dragon/Megasaur Head
  const neckPivot = new THREE.Group();
  neckPivot.position.set(12.2, BACK_BASE_Y - 1.9, 0);
  bodyGroup.add(neckPivot);

  const neckCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.6, -0.4, 0),
    new THREE.Vector3(2.2, 0.7, 0),
    new THREE.Vector3(5.2, 2.3, 0),
    new THREE.Vector3(7.6, 3.2, 0),
  ]);
  const neckGeo = new THREE.TubeGeometry(neckCurve, 14, 2.15, 12, false);
  const neckMesh = new THREE.Mesh(neckGeo, skinMat);
  addInkShell(neckMesh, inkMat, 1.025, 1.045, 1.045);
  neckPivot.add(neckMesh);

  // Mossy mane plates along top of neck (merged)
  const maneGeos = [];
  for (let i = 0; i < 5; i++) {
    const pt = neckCurve.getPoint(0.18 + i * 0.17);
    const mg = new THREE.SphereGeometry(0.95 - i * 0.08, 8, 6);
    mg.scale(1.3, 0.65, 1.0);
    mg.translate(pt.x, pt.y + 1.85, 0);
    maneGeos.push(mg);
  }
  neckPivot.add(new THREE.Mesh(mergeGeometries(maneGeos, false), mossMat));

  // Head pivot at tip of neck
  const headPivot = new THREE.Group();
  headPivot.position.set(7.8, 3.25, 0);
  neckPivot.add(headPivot);

  // Cranium + Gentle Snout
  const craniumGeo = new THREE.SphereGeometry(2.35, 16, 12);
  craniumGeo.scale(1.25, 0.95, 1.04);
  const craniumMesh = new THREE.Mesh(craniumGeo, skinMat);
  craniumMesh.position.set(0.8, 0.2, 0);
  addInkShell(craniumMesh, inkMat, 1.035, 1.04, 1.04);
  headPivot.add(craniumMesh);

  const snoutGeo = new THREE.CapsuleGeometry(1.45, 2.1, 8, 12);
  snoutGeo.rotateZ(Math.PI * 0.5);
  snoutGeo.scale(1.0, 0.78, 0.92);
  const snoutMesh = new THREE.Mesh(snoutGeo, bellyMat);
  snoutMesh.position.set(3.2, -0.15, 0);
  addInkShell(snoutMesh, inkMat, 1.035, 1.045, 1.045);
  headPivot.add(snoutMesh);

  // Lower jaw (animates for eating & happy rumble)
  const jawPivot = new THREE.Group();
  jawPivot.position.set(1.2, -0.95, 0);
  headPivot.add(jawPivot);

  const jawGeo = new THREE.CapsuleGeometry(1.05, 1.85, 6, 10);
  jawGeo.rotateZ(Math.PI * 0.5);
  jawGeo.scale(1.0, 0.62, 0.86);
  const jawMesh = new THREE.Mesh(jawGeo, bellyMat);
  jawMesh.position.set(1.6, -0.2, 0);
  jawPivot.add(jawMesh);

  // Hanging beard vines under chin (merged)
  const beardGeos = [];
  for (let i = -2; i <= 2; i++) {
    const bCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(1.5 + Math.abs(i) * 0.25, -0.55, i * 0.42),
      new THREE.Vector3(1.35 + Math.abs(i) * 0.2, -1.65 - (2 - Math.abs(i)) * 0.28, i * 0.48),
      new THREE.Vector3(1.15, -2.55 - (2 - Math.abs(i)) * 0.45, i * 0.42),
    ]);
    beardGeos.push(new THREE.TubeGeometry(bCurve, 6, 0.11, 5, false));
  }
  const beardMesh = new THREE.Mesh(mergeGeometries(beardGeos, false), vineMat);
  jawPivot.add(beardMesh);

  // Sweeping Curved Horns (Left & Right merged into 1 draw call + ink shell!)
  const hornGeos = [];
  for (const side of [-1, 1]) {
    const hCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.2, 1.45, side * 1.25),
      new THREE.Vector3(-1.7, 2.55, side * 2.15),
      new THREE.Vector3(-3.6, 3.25, side * 2.45),
      new THREE.Vector3(-5.1, 4.1, side * 1.95),
    ]);
    // Tapered horn segments via TubeGeometry
    const hTube = new THREE.TubeGeometry(hCurve, 12, 0.46, 8, false);
    const posAttr = hTube.attributes.position;
    for (let vi = 0; vi < posAttr.count; vi++) {
      const vx = posAttr.getX(vi);
      // Taper radius smoothly toward horn tip (vx goes from -0.2 down to -5.1)
      const u = THREE.MathUtils.clamp((-vx - 0.2) / 5.0, 0, 1);
      const center = hCurve.getPoint(u);
      const shrink = 1 - u * 0.78;
      posAttr.setXYZ(
        vi,
        center.x + (posAttr.getX(vi) - center.x) * shrink,
        center.y + (posAttr.getY(vi) - center.y) * shrink,
        center.z + (posAttr.getZ(vi) - center.z) * shrink
      );
    }
    hTube.computeVertexNormals();
    hornGeos.push(hTube);
  }
  const hornsMesh = new THREE.Mesh(mergeGeometries(hornGeos, false), hornMat);
  addInkShell(hornsMesh, inkMat, 1.03, 1.04, 1.03);
  headPivot.add(hornsMesh);

  // Expressive Eyes + Animated Eyelids
  const eyeAmberMat = new THREE.MeshBasicMaterial({ color: '#f2b84b' });
  const pupilMat = new THREE.MeshBasicMaterial({ color: '#221810' });
  const eyeGlintMat = new THREE.MeshBasicMaterial({ color: '#fffdf2' });
  const eyelids = [];

  for (const side of [-1, 1]) {
    const eyeGroup = new THREE.Group();
    eyeGroup.position.set(1.95, 0.55, side * 1.92);
    headPivot.add(eyeGroup);

    const iris = new THREE.Mesh(new THREE.SphereGeometry(0.54, 10, 8), eyeAmberMat);
    iris.scale.set(0.92, 1.0, 0.55);
    eyeGroup.add(iris);

    const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.29, 8, 6), pupilMat);
    pupil.position.set(0.16, 0.0, side * 0.22);
    pupil.scale.set(0.85, 1.05, 0.55);
    eyeGroup.add(pupil);

    const glint = new THREE.Mesh(new THREE.SphereGeometry(0.11, 6, 6), eyeGlintMat);
    glint.position.set(0.26, 0.17, side * 0.28);
    eyeGroup.add(glint);

    // Upper eyelid dome that scales/rotates closed during blink & sleep
    const lidGeo = new THREE.SphereGeometry(0.6, 10, 6, 0, Math.PI * 2, 0, Math.PI * 0.55);
    const lid = new THREE.Mesh(lidGeo, skinMat);
    lid.scale.set(1.0, 1.05, 0.65);
    lid.rotation.x = side * 0.05;
    eyeGroup.add(lid);
    eyelids.push(lid);
  }

  // Generous invisible raycast target for clicking head to pet the giant!
  const headHitMesh = new THREE.Mesh(
    new THREE.SphereGeometry(4.6, 10, 8),
    new THREE.MeshBasicMaterial({ visible: false })
  );
  headHitMesh.position.set(1.6, 0.4, 0);
  headHitMesh.name = 'GiantHeadHit';
  headPivot.add(headHitMesh);

  // 7. Ground Dust Puffs on Footfalls (1 InstancedMesh draw call!)
  const MAX_DUST = 24;
  const dustGeo = new THREE.SphereGeometry(0.75, 8, 6);
  const dustMat = new THREE.MeshToonMaterial({
    color: '#e6d8bd',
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
        scale: (0.7 + Math.random() * 0.45) * strength,
      };
    }
  }

  // Animation state
  let sleepBlend = 0;
  let eatBlend = 0;
  let sprintBlend = 0;
  let poisonBlend = 0;
  let blinkTimer = 2.4;
  let blinkAmount = 0;

  function setBackTexture(tex) {
    if (!tex) return;
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(3.2, 2.0);
    tex.anisotropy = 4;
    backMat.map = tex;
    backMat.needsUpdate = true;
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

    // Smooth pose blends
    const blendK = Math.min(1, safeDt * 3.2);
    sleepBlend += ((isLying ? 1 : 0) - sleepBlend) * blendK;
    eatBlend += ((isEating ? 1 : 0) - eatBlend) * blendK;
    sprintBlend += ((isSprinting ? 1 : 0) - sprintBlend) * blendK;
    const targetPoison = Math.min(1, Math.max(0, ((g.poison || 0) - 8) / 82));
    poisonBlend += (targetPoison - poisonBlend) * Math.min(1, safeDt * 2.5);

    // Poison purple tint across skin, moss, belly, back
    skinMat.color.copy(baseColors.skin).lerp(poisonTint, poisonBlend * 0.62);
    bellyMat.color.copy(baseColors.belly).lerp(poisonTint, poisonBlend * 0.42);
    mossMat.color.copy(baseColors.moss).lerp(poisonTint, poisonBlend * 0.55);
    backMat.color.set('#ffffff').lerp(tmpColor.set('#c498d8'), poisonBlend * 0.35);

    // Body bob, breathing, sleep drop, angry shake
    const strideBob = Math.sin(walkPhase * 2) * (0.28 + sprintBlend * 0.18) * (1 - sleepBlend);
    const breathBob = Math.sin(nowSec * 1.45) * 0.12;
    const shakeRoll = (g.shakeTimer || 0) > 0 ? Math.sin(nowSec * 38) * 0.085 * Math.min(1, g.shakeTimer) : 0;

    bodyGroup.position.y = strideBob + breathBob - sleepBlend * 3.85;
    bodyGroup.rotation.z = Math.sin(walkPhase) * 0.018 * (1 - sleepBlend) - sprintBlend * 0.045;
    bodyGroup.rotation.x = Math.cos(walkPhase) * 0.015 * (1 - sleepBlend) + shakeRoll;

    // Belly vines gentle sway
    const vineSway = Math.sin(nowSec * 2.1 + walkPhase * 0.5) * 0.08;
    nearVines.rotation.z = vineSway;
    farVines.rotation.z = -vineSway * 0.85;

    // 4 Articulated Legs + Footfall Dust Puffs
    const strideAmp = (0.34 + sprintBlend * 0.18) * (1 - sleepBlend);
    for (const leg of legs) {
      const p = walkPhase + leg.def.phase;
      const sinP = Math.sin(p);
      const cosP = Math.cos(p);

      // Walking swing + sleep fold-out
      const hipSwing = sinP * strideAmp;
      const kneeBend = Math.max(0, -cosP) * (0.42 + sprintBlend * 0.2) * (1 - sleepBlend);

      leg.hipPivot.rotation.z = hipSwing + sleepBlend * (leg.def.front > 0 ? 0.85 : -0.78);
      leg.hipPivot.rotation.x = sleepBlend * leg.def.side * 0.52;
      leg.kneePivot.rotation.z = -kneeBend - sleepBlend * (leg.def.front > 0 ? 0.72 : -0.62);

      // Detect footfall (cosP crosses upward past 0.7 while moving)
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
      tmpDummy.scale.set(s * 1.2, s * 0.75, s);
      tmpDummy.rotation.set(0, u * 1.2, 0);
      tmpDummy.updateMatrix();
      dustInstanced.setMatrixAt(activeDust++, tmpDummy.matrix);
    }
    dustInstanced.count = activeDust;
    if (activeDust > 0) dustInstanced.instanceMatrix.needsUpdate = true;

    // Long swaying tail (traveling wave)
    const tailAmp = 0.14 * (1 - sleepBlend * 0.7);
    tail1.rotation.y = Math.sin(nowSec * 1.45) * tailAmp;
    tail1.rotation.z = -0.06 - sleepBlend * 0.18 + Math.sin(walkPhase) * 0.04;
    tail2.rotation.y = Math.sin(nowSec * 1.45 - 0.85) * tailAmp * 1.35;
    tail2.rotation.z = -0.05 + Math.cos(nowSec * 1.2) * 0.04;
    tail3.rotation.y = Math.sin(nowSec * 1.45 - 1.7) * tailAmp * 1.7;

    // Muscular neck & expressive head poses
    const petHappy = (state.petHearts || 0) > 0 ? Math.sin(nowSec * 10) * 0.08 : 0;
    const eatDip = eatBlend * (-0.52 + Math.sin(nowSec * 6.5) * 0.1);
    const sleepNeck = sleepBlend * -0.44;
    neckPivot.rotation.z =
      Math.sin(walkPhase) * 0.055 * (1 - sleepBlend) +
      Math.sin(nowSec * 1.1) * 0.03 +
      eatDip +
      sleepNeck +
      sprintBlend * -0.14;
    neckPivot.rotation.y = Math.sin(nowSec * 0.65) * 0.06 * (1 - sleepBlend);

    headPivot.rotation.z =
      -neckPivot.rotation.z * 0.42 +
      petHappy +
      eatBlend * Math.sin(nowSec * 8.0) * 0.08;
    headPivot.rotation.x = petHappy * 0.6;

    // Jaw chewing when eating, happy sigh when petted
    jawPivot.rotation.z =
      eatBlend * (-0.18 - Math.abs(Math.sin(nowSec * 7.5)) * 0.24) +
      ((state.petHearts || 0) > 0 ? -0.12 : 0);

    // Blinking & sleepy eyelids
    blinkTimer -= safeDt;
    if (blinkTimer <= 0) {
      blinkTimer = 3.2 + Math.random() * 3.5;
    }
    const isBlinking = blinkTimer < 0.16;
    const targetLid = Math.max(sleepBlend, isBlinking ? 1 : 0, (state.petHearts || 0) > 0 ? 0.55 : 0);
    blinkAmount += (targetLid - blinkAmount) * Math.min(1, safeDt * 18);
    for (const lid of eyelids) {
      // Scale Y from thin rim (0.18 = eyes open) to full cover (1.08 = eyes closed)
      lid.scale.y = 0.18 + blinkAmount * 0.92;
      lid.position.y = 0.24 * (1 - blinkAmount);
    }
  }

  return {
    root,
    bodyGroup,
    villageAnchor,
    headHitMesh,
    backHitMesh,
    setBackTexture,
    getHeadWorldPos,
    update,
  };
}
