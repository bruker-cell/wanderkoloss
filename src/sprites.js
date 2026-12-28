// Ghibli / The Wandering Village 2D sprite pack loader with procedural CanvasTexture fallback.
// Owns: assets/sprites/*.png and THREE.Texture setup.

export const SPRITE_KEYS = Object.freeze([
  'back_terrain',
  'tent',
  'hut',
  'farm',
  'airwell',
  'workshop',
  'horn_tower',
  'scout_tower',
  'research',
  'herb_doctor',
  'decontaminator',
  'blood_extractor',
  'kitchen',
  'feeder',
  'tree',
  'rock',
  'berry',
  'mushroom',
  'spore',
  'villager',
]);

export const BUILDING_SPRITE_MAP = Object.freeze({
  road: null,
  stone_road: null,
  tent: 'tent',
  hut: 'hut',
  berry_gatherer: 'tent',
  farm: 'farm',
  airwell: 'airwell',
  kitchen: 'kitchen',
  carpenter: 'workshop',
  stonecutter: 'workshop',
  forester: 'workshop',
  quarry: 'workshop',
  research: 'research',
  herb_doctor: 'herb_doctor',
  decontaminator: 'decontaminator',
  scout_tower: 'scout_tower',
  onbu_kitchen: 'kitchen',
  feeder: 'feeder',
  onbu_doctor: 'herb_doctor',
  horn_tower: 'horn_tower',
  blood_extractor: 'blood_extractor',
});

/**
 * Maps any building ID from src/config.js to its sprite key in SPRITE_KEYS.
 * Returns null for flat ground roads ('road', 'stone_road').
 * @param {string} buildingId
 * @returns {string | null}
 */
export function getBuildingSpriteKey(buildingId) {
  if (Object.prototype.hasOwnProperty.call(BUILDING_SPRITE_MAP, buildingId)) {
    return BUILDING_SPRITE_MAP[buildingId];
  }
  return 'hut';
}

const FALLBACK_PALETTE = {
  back_terrain: ['#6e8f48', '#8cab56', '#9e7c4c'],
  tent: ['#ede0c2', '#8c613b', '#f2bd52'],
  hut: ['#c98752', '#d8c39e', '#6f4b2c'],
  farm: ['#7e9e4c', '#a87b48', '#e6833c'],
  airwell: ['#a97f51', '#efe4cc', '#5aaad0'],
  workshop: ['#b37c47', '#865b33', '#d9b583'],
  horn_tower: ['#9a6c3e', '#d6a444', '#6b4728'],
  scout_tower: ['#986c42', '#d9693b', '#6d4b2b'],
  research: ['#a4794a', '#98c2c7', '#6c4d2e'],
  herb_doctor: ['#9cb058', '#68c46f', '#735032'],
  decontaminator: ['#b86b3a', '#6e6b66', '#f29238'],
  blood_extractor: ['#6e4835', '#c93838', '#44352e'],
  kitchen: ['#b8834d', '#b8b0a0', '#694a30'],
  feeder: ['#9e7142', '#d9a452', '#6b4928'],
  tree: ['#5c8c42', '#82ad52', '#6e4c2e'],
  rock: ['#8f938a', '#7c9952', '#5f635c'],
  berry: ['#4f853e', '#d64550', '#4260a8'],
  mushroom: ['#cf9246', '#e8d7b2', '#875b2c'],
  spore: ['#8a46b8', '#c66ef0', '#4d2273'],
  villager: ['#d9b86c', '#6c9658', '#6b4b32'],
};

function createFallbackCanvas(key) {
  const size = key === 'back_terrain' ? 512 : 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return canvas;

  const [c1, c2, c3] = FALLBACK_PALETTE[key] || ['#9c8462', '#c8b38f', '#523b28'];

  if (key === 'back_terrain') {
    ctx.fillStyle = c1;
    ctx.fillRect(0, 0, size, size);
    for (let i = 0; i < 40; i++) {
      ctx.fillStyle = i % 3 === 0 ? c3 : c2;
      ctx.globalAlpha = i % 3 === 0 ? 0.3 : 0.38;
      const x = ((i * 149) % size);
      const y = ((i * 211) % size);
      ctx.beginPath();
      ctx.arc(x, y, 24 + (i % 28), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    return canvas;
  }

  ctx.clearRect(0, 0, size, size);
  ctx.strokeStyle = '#3f2a1d';
  ctx.lineWidth = 6;
  ctx.lineJoin = 'round';

  if (key === 'tree' || key === 'berry') {
    ctx.fillStyle = c3;
    ctx.fillRect(size * 0.43, size * 0.56, size * 0.14, size * 0.34);
    ctx.fillStyle = c1;
    ctx.beginPath();
    ctx.arc(size * 0.5, size * 0.42, size * 0.3, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = c2;
    ctx.beginPath();
    ctx.arc(size * 0.42, size * 0.34, size * 0.14, 0, Math.PI * 2);
    ctx.fill();
  } else if (key === 'rock') {
    ctx.fillStyle = c1;
    ctx.beginPath();
    ctx.moveTo(size * 0.16, size * 0.84);
    ctx.lineTo(size * 0.34, size * 0.36);
    ctx.lineTo(size * 0.68, size * 0.32);
    ctx.lineTo(size * 0.86, size * 0.84);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (key === 'mushroom' || key === 'spore') {
    ctx.fillStyle = c2;
    ctx.fillRect(size * 0.42, size * 0.5, size * 0.16, size * 0.36);
    ctx.strokeRect(size * 0.42, size * 0.5, size * 0.16, size * 0.36);
    ctx.fillStyle = c1;
    ctx.beginPath();
    ctx.ellipse(size * 0.5, size * 0.48, size * 0.34, size * 0.22, 0, Math.PI, 0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (key === 'villager') {
    ctx.fillStyle = c2;
    ctx.fillRect(size * 0.36, size * 0.52, size * 0.28, size * 0.34);
    ctx.strokeRect(size * 0.36, size * 0.52, size * 0.28, size * 0.34);
    ctx.fillStyle = '#f2cfa8';
    ctx.beginPath();
    ctx.arc(size * 0.5, size * 0.38, size * 0.14, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = c1;
    ctx.beginPath();
    ctx.ellipse(size * 0.5, size * 0.28, size * 0.28, size * 0.08, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  } else {
    // Cozy cottage/building silhouette fallback
    ctx.fillStyle = c2;
    ctx.fillRect(size * 0.22, size * 0.46, size * 0.56, size * 0.4);
    ctx.strokeRect(size * 0.22, size * 0.46, size * 0.56, size * 0.4);
    ctx.fillStyle = c1;
    ctx.beginPath();
    ctx.moveTo(size * 0.14, size * 0.5);
    ctx.lineTo(size * 0.5, size * 0.18);
    ctx.lineTo(size * 0.86, size * 0.5);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = c3;
    ctx.fillRect(size * 0.43, size * 0.62, size * 0.14, size * 0.24);
  }

  return canvas;
}

/**
 * Loads back_terrain.png and all building/nature/villager sprites as THREE.Texture.
 * Returns a pack object immediately with procedural CanvasTexture fallbacks that
 * upgrade in-place (drawing onto the same-sized canvas for WebGL2 compatibility)
 * as soon as each PNG loads, so materials never need rebinding.
 *
 * @param {typeof import('three')} THREE
 * @param {string} [basePath='./assets/sprites']
 * @returns {Record<string, any> & { ready: Promise<void>, get: (key: string) => any }}
 */
export function loadSpritePack(THREE, basePath = './assets/sprites') {
  const cleanBase = basePath.replace(/\/+$/, '');
  const pack = {};
  const promises = [];

  for (const key of SPRITE_KEYS) {
    const fallback = createFallbackCanvas(key);
    const tex = new THREE.CanvasTexture(fallback);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.generateMipmaps = true;
    tex.magFilter = THREE.LinearFilter;
    tex.minFilter = THREE.LinearMipmapLinearFilter;

    if (key === 'back_terrain') {
      tex.wrapS = THREE.RepeatWrapping;
      tex.wrapT = THREE.RepeatWrapping;
      tex.anisotropy = 4;
    } else {
      tex.wrapS = THREE.ClampToEdgeWrapping;
      tex.wrapT = THREE.ClampToEdgeWrapping;
    }
    tex.needsUpdate = true;
    pack[key] = tex;

    const p = new Promise((resolve) => {
      if (typeof Image === 'undefined') {
        resolve();
        return;
      }
      const img = new Image();
      img.decoding = 'async';
      img.onload = () => {
        const ctx = fallback.getContext('2d');
        if (ctx) {
          ctx.clearRect(0, 0, fallback.width, fallback.height);
          ctx.drawImage(img, 0, 0, fallback.width, fallback.height);
        }
        tex.needsUpdate = true;
        resolve();
      };
      img.onerror = () => {
        // Keep procedural CanvasTexture fallback seamlessly
        resolve();
      };
      img.src = `${cleanBase}/${key}.png`;
    });
    promises.push(p);
  }

  pack.ready = Promise.all(promises).then(() => undefined);
  pack.get = (key) => pack[key] || pack.hut;
  return pack;
}
