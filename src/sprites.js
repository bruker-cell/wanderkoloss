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
  'giant_head',
  'giant_body',
  'giant_dino_body',
  'giant_leg',
  'giant_leg_upper',
  'giant_leg_lower',
  'giant_foot',
  'giant_tail',
  'bg_vista',
  'bg_ground',
  'bg_mountains_far',
  'bg_hills_mid',
  'bg_cloud_1',
  'bg_cloud_2',
  'prop_pine',
  'prop_boulder',
  'prop_ruin',
  'prop_grass',
]);

export const SPRITE_DIMENSIONS = Object.freeze({
  back_terrain: [512, 512],
  giant_head: [512, 512],
  giant_body: [512, 256],
  giant_dino_body: [1024, 512],
  giant_leg: [256, 256],
  giant_leg_upper: [256, 256],
  giant_leg_lower: [256, 256],
  giant_foot: [256, 256],
  giant_tail: [512, 256],
  bg_vista: [1024, 512],
  bg_ground: [512, 512],
  bg_mountains_far: [1024, 512],
  bg_hills_mid: [1024, 512],
  bg_cloud_1: [512, 256],
  bg_cloud_2: [512, 256],
});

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
  giant_head: ['#8f9e52', '#e8dec2', '#64823d'],
  giant_body: ['#88964e', '#a3895a', '#64823d'],
  giant_dino_body: ['#939e52', '#b3955c', '#698a3f'],
  giant_leg: ['#8c9952', '#a89468', '#62803c'],
  giant_leg_upper: ['#969c5a', '#b0a26c', '#6a8642'],
  giant_leg_lower: ['#9a9660', '#b2a36e', '#6f7e48'],
  giant_foot: ['#9c9460', '#e8dec2', '#6e6a46'],
  giant_tail: ['#8b9950', '#a68d5e', '#62803c'],
  bg_vista: ['#5fc0c8', '#fbe5b8', '#c87e5c'],
  bg_ground: ['#9bb86b', '#d9b56c', '#cf8d63'],
  bg_mountains_far: ['#cf8656', '#d9ad6f', '#6b9491'],
  bg_hills_mid: ['#85ab5c', '#c9a65d', '#61824a'],
  bg_cloud_1: ['#fff8e6', '#d9e0e3', '#c8d6dc'],
  bg_cloud_2: ['#fff6de', '#d5dde0', '#c0cfd6'],
  prop_pine: ['#5c8c42', '#82ad52', '#6e4c2e'],
  prop_boulder: ['#8f938a', '#7c9952', '#5f635c'],
  prop_ruin: ['#b6b29f', '#7c9952', '#625646'],
  prop_grass: ['#6c9c48', '#f2d988', '#4f7a38'],
};

function createFallbackCanvas(key) {
  const [width, height] = SPRITE_DIMENSIONS[key] || [256, 256];
  const size = Math.min(width, height);
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return canvas;

  const [c1, c2, c3] = FALLBACK_PALETTE[key] || ['#9c8462', '#c8b38f', '#523b28'];

  if (key === 'back_terrain' || key === 'bg_ground') {
    ctx.fillStyle = c1;
    ctx.fillRect(0, 0, width, height);
    for (let i = 0; i < 40; i++) {
      ctx.fillStyle = i % 3 === 0 ? c3 : c2;
      ctx.globalAlpha = i % 3 === 0 ? 0.3 : 0.38;
      const x = ((i * 149) % width);
      const y = ((i * 211) % height);
      ctx.beginPath();
      ctx.arc(x, y, 24 + (i % 28), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    return canvas;
  }

  if (key === 'bg_vista') {
    const grad = ctx.createLinearGradient(0, 0, 0, height);
    grad.addColorStop(0, c1);
    grad.addColorStop(0.68, c2);
    grad.addColorStop(1, c3);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, width, height);
    ctx.fillStyle = 'rgba(255, 250, 238, 0.72)';
    for (let i = 0; i < 6; i++) {
      ctx.beginPath();
      ctx.arc(width * (0.14 + i * 0.15), height * (0.32 + (i % 2) * 0.1), height * 0.14, 0, Math.PI * 2);
      ctx.fill();
    }
    return canvas;
  }

  ctx.clearRect(0, 0, width, height);
  ctx.strokeStyle = '#3f2a1d';
  ctx.lineWidth = Math.max(4, Math.round(size * 0.02));
  ctx.lineJoin = 'round';

  if (key === 'giant_head') {
    ctx.fillStyle = c1;
    ctx.beginPath();
    ctx.ellipse(width * 0.56, height * 0.54, width * 0.3, height * 0.24, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = c2;
    ctx.beginPath();
    ctx.moveTo(width * 0.42, height * 0.34);
    ctx.quadraticCurveTo(width * 0.22, height * 0.24, width * 0.18, height * 0.14);
    ctx.quadraticCurveTo(width * 0.34, height * 0.24, width * 0.5, height * 0.32);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#2d241b';
    ctx.beginPath();
    ctx.arc(width * 0.62, height * 0.48, size * 0.04, 0, Math.PI * 2);
    ctx.fill();
  } else if (key === 'giant_body' || key === 'giant_dino_body') {
    ctx.fillStyle = c1;
    ctx.beginPath();
    ctx.ellipse(width * 0.5, height * 0.54, width * 0.34, height * 0.28, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    if (key === 'giant_dino_body') {
      ctx.beginPath();
      ctx.moveTo(width * 0.22, height * 0.5);
      ctx.quadraticCurveTo(width * 0.06, height * 0.62, width * 0.08, height * 0.78);
      ctx.quadraticCurveTo(width * 0.16, height * 0.7, width * 0.28, height * 0.64);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(width * 0.72, height * 0.44);
      ctx.quadraticCurveTo(width * 0.86, height * 0.28, width * 0.94, height * 0.18);
      ctx.lineTo(width * 0.96, height * 0.28);
      ctx.quadraticCurveTo(width * 0.86, height * 0.48, width * 0.74, height * 0.62);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
    ctx.fillStyle = c3;
    ctx.beginPath();
    ctx.ellipse(width * 0.5, height * 0.34, width * 0.28, height * 0.12, 0, 0, Math.PI * 2);
    ctx.fill();
  } else if (key === 'giant_leg' || key === 'giant_leg_upper' || key === 'giant_leg_lower' || key === 'giant_foot') {
    ctx.fillStyle = c1;
    if (key === 'giant_foot') {
      ctx.beginPath();
      ctx.ellipse(width * 0.52, height * 0.58, width * 0.22, height * 0.14, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    } else if (key === 'giant_leg_upper') {
      ctx.fillRect(width * 0.34, height * 0.2, width * 0.32, height * 0.38);
    } else if (key === 'giant_leg_lower') {
      ctx.fillRect(width * 0.38, height * 0.24, width * 0.24, height * 0.42);
    } else {
      ctx.fillRect(width * 0.32, height * 0.14, width * 0.34, height * 0.62);
      ctx.strokeRect(width * 0.32, height * 0.14, width * 0.34, height * 0.62);
      ctx.fillStyle = c2;
      ctx.beginPath();
      ctx.ellipse(width * 0.52, height * 0.8, width * 0.24, height * 0.1, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
  } else if (key === 'bg_mountains_far' || key === 'bg_hills_mid') {
    ctx.fillStyle = c1;
    ctx.beginPath();
    ctx.moveTo(0, height);
    for (let x = 0; x <= width; x += 32) {
      const y = height * 0.58 - Math.abs(Math.sin(x * 0.008)) * height * 0.26;
      ctx.lineTo(x, y);
    }
    ctx.lineTo(width, height);
    ctx.closePath();
    ctx.fill();
  } else if (key === 'bg_cloud_1' || key === 'bg_cloud_2') {
    ctx.fillStyle = c1;
    ctx.beginPath();
    ctx.ellipse(width * 0.5, height * 0.58, width * 0.34, height * 0.24, 0, 0, Math.PI * 2);
    ctx.ellipse(width * 0.36, height * 0.64, width * 0.2, height * 0.18, 0, 0, Math.PI * 2);
    ctx.ellipse(width * 0.66, height * 0.64, width * 0.22, height * 0.17, 0, 0, Math.PI * 2);
    ctx.fill();
  } else if (key === 'giant_tail') {
    ctx.fillStyle = c1;
    ctx.beginPath();
    ctx.moveTo(width * 0.9, height * 0.45);
    ctx.quadraticCurveTo(width * 0.45, height * 0.22, width * 0.1, height * 0.56);
    ctx.quadraticCurveTo(width * 0.48, height * 0.5, width * 0.9, height * 0.68);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (key === 'tree' || key === 'berry' || key === 'prop_pine' || key === 'prop_grass') {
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
  } else if (key === 'rock' || key === 'prop_boulder' || key === 'prop_ruin') {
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

    if (key === 'back_terrain' || key === 'bg_ground') {
      tex.wrapS = THREE.RepeatWrapping;
      tex.wrapT = THREE.RepeatWrapping;
      tex.anisotropy = 4;
    } else if (key === 'bg_mountains_far' || key === 'bg_hills_mid') {
      tex.wrapS = THREE.RepeatWrapping;
      tex.wrapT = THREE.ClampToEdgeWrapping;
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
