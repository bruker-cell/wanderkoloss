import {
  GRID_COLS,
  GRID_ROWS,
  TARGET_DAYS,
  DAY_DURATION_SEC,
  BUILDINGS,
  BIOMES,
  CROPS,
  RESEARCH,
  getTrustLevel,
} from './config.js';
import { createWorldMap, getMapNode, getCurrentGiantMapPos } from './worldmap.js';

export const SAVE_KEY = 'wanderkoloss_save_v2';

export const WEATHER_TYPES = {
  clear: { type: 'clear', label: 'Klar', icon: '☀️', desc: 'Ruhiges Reisewetter.' },
  rain: { type: 'rain', label: 'Regen', icon: '🌧️', desc: 'Regenwasser füllt Vorräte & beschleunigt Felder.' },
  heatwave: { type: 'heatwave', label: 'Hitzewelle', icon: '🔥', desc: 'Trockene Luft: weniger Feuchte, mehr Durst beim Koloss.' },
  pollen_storm: { type: 'pollen_storm', label: 'Sporensturm', icon: '🟣', desc: 'Violetter Nebel: mehr Giftsporen auf dem Rücken!' },
};

function clamp(v, min, max) {
  return Math.max(min, Math.min(max, v));
}

function isTileOnBack(c, r) {
  // Organic oval-spine silhouette on a 28x16 grid
  const nx = (c - (GRID_COLS - 1) * 0.5) / (GRID_COLS * 0.5);
  const ny = (r - (GRID_ROWS - 1) * 0.5) / (GRID_ROWS * 0.5);
  // Slightly wider in the middle, tapered near tail (left) and neck (right)
  const taper = 1 - 0.14 * nx;
  return nx * nx + (ny / taper) * (ny / taper) <= 0.96;
}

export function createInitialState() {
  const tiles = [];
  for (let r = 0; r < GRID_ROWS; r++) {
    for (let c = 0; c < GRID_COLS; c++) {
      const valid = isTileOnBack(c, r);
      // Organic soil patches: mostly grass, dirt near spine/sides, rocky edges
      const noise = Math.sin(c * 0.62 + r * 0.41) + Math.cos(c * 0.31 - r * 0.77);
      let soil = 'grass';
      if (noise > 0.72) soil = 'dirt';
      else if (noise < -1.15) soil = 'rock';

      tiles.push({
        c,
        r,
        blocked: !valid,
        soil, // 'grass' | 'dirt' | 'rock'
        road: null, // null | 'road' | 'stone_road'
        feature: null, // null | 'tree' | 'rock' | 'berry' | 'mushroom' | 'spore'
        building: null, // { id, built, buildProgress, workers, prodTimer, crop, damaged }
      });
    }
  }

  // Natural features across the giant's back
  for (const t of tiles) {
    if (t.blocked) continue;
    const distCenter = Math.hypot(t.c - 14, t.r - 8);
    if (distCenter < 3.6) continue; // keep village center open
    const rnd = Math.abs(Math.sin(t.c * 12.9898 + t.r * 78.233) * 43758.5453) % 1;
    if (t.soil === 'rock' && rnd < 0.42) t.feature = 'rock';
    else if (t.soil === 'dirt' && rnd < 0.25) t.feature = 'mushroom';
    else if (t.soil === 'grass') {
      if (rnd < 0.17) t.feature = 'tree';
      else if (rnd < 0.25) t.feature = 'berry';
      else if (rnd < 0.31) t.feature = 'rock';
    }
  }

  // Starter Settlement in the heart of Onbu's back
  const placeBuilt = (c, r, id, workers = 0, crop = null) => {
    const t = tiles[r * GRID_COLS + c];
    if (!t || t.blocked) return;
    t.feature = null;
    t.soil = 'grass';
    t.building = {
      id,
      built: true,
      buildProgress: 1,
      workers,
      prodTimer: 0,
      crop: crop || BUILDINGS[id]?.defaultCrop || null,
      damaged: false,
    };
  };

  placeBuilt(13, 7, 'tent', 0);
  placeBuilt(14, 7, 'tent', 0);
  placeBuilt(15, 7, 'tent', 0);
  placeBuilt(12, 8, 'berry_gatherer', 2);
  placeBuilt(15, 8, 'airwell', 1);
  placeBuilt(13, 9, 'research', 1);

  // Small starter dirt road
  for (let c = 12; c <= 16; c++) {
    const t = tiles[8 * GRID_COLS + c];
    if (t && !t.blocked && !t.building) t.road = 'road';
  }

  const villagers = [];
  const starterCarry = ['wood', 'berries', 'water'];
  for (let i = 0; i < 8; i++) {
    const v = createVillager(13 + (i % 4) * 0.7, 7 + Math.floor(i / 4) * 0.8);
    if (i < starterCarry.length) {
      v.carrying = starterCarry[i];
      v.tx = 13 + ((i + 2) % 3);
      v.ty = 8;
      v.wait = 0;
    }
    villagers.push(v);
  }

  return {
    day: 1,
    timeOfDay: 0.26,
    biome: 'grassland',
    weather: { type: 'clear', label: WEATHER_TYPES.clear.label, timer: 34 },
    rainTick: 0,
    eventTimer: 48,
    distance: 0,
    speed: 1,
    status: 'playing', // 'playing' | 'won' | 'lost'
    endless: false,
    lossReason: '',
    view: 'village', // 'village' | 'map'
    resources: {
      wood: 36,
      planks: 6,
      stone: 26,
      slabs: 4,
      berries: 28,
      crops: 8,
      meals: 10,
      water: 32,
      herbs: 8,
      onbuFood: 6,
      medicine: 2,
      bile: 0,
      knowledge: 4,
    },
    unlockedTech: [],
    activeResearch: null, // { id, progress, total }
    happiness: 72,
    giant: {
      hp: 100,
      hunger: 84,
      fatigue: 88,
      poison: 0,
      trust: 62,
      state: 'walking', // 'walking' | 'sleeping' | 'lying' | 'sprinting' | 'eating'
      stateTimer: 0,
      walkPhase: 0,
      petCooldown: 0,
      shakeTimer: 0,
    },
    worldMap: createWorldMap(),
    tiles,
    villagers,
    floaters: [],
    toasts: [],
    sporeTimer: 0,
    sporeSpreadTimer: 0,
    parasiteTimer: 75,
    consumeTimer: 0,
    hornWave: 0,
    petHearts: 0,
    selectedTool: 'inspect',
    selectedTile: null, // { c, r } for inspector panel
  };
}

export function createVillager(x, y) {
  return {
    x: x || 14,
    y: y || 8,
    tx: x || 14,
    ty: y || 8,
    speed: 1.5 + Math.random() * 0.35,
    sick: false,
    hungry: false,
    carrying: null,
    wait: Math.random() * 1.2,
    bob: Math.random() * Math.PI * 2,
  };
}

export function getJourneyProgress(state) {
  const wm = state?.worldMap;
  if (!wm || !Array.isArray(wm.nodes) || wm.nodes.length === 0) return 0;
  let maxCol = 1;
  for (const n of wm.nodes) {
    if ((n.col || 0) > maxCol) maxCol = n.col;
  }
  const cur = getMapNode(wm, wm.currentNodeId);
  if (!cur) return 0;
  if (cur.isSanctuary || (cur.col || 0) >= maxCol) return 1;
  const seg = wm.targetNodeId ? clamp(wm.segmentProgress || 0, 0, 1) : 0;
  return clamp(((cur.col || 0) + seg) / maxCol, 0, 1);
}

export function getTile(state, c, r) {
  if (c < 0 || c >= GRID_COLS || r < 0 || r >= GRID_ROWS) return null;
  return state.tiles[r * GRID_COLS + c] || null;
}

export function getHousingCap(state) {
  let cap = 2; // base camp
  for (const t of state.tiles) {
    if (t.building && t.building.built && BUILDINGS[t.building.id]?.housing) {
      cap += BUILDINGS[t.building.id].housing;
    }
  }
  return cap;
}

export function getAssignedWorkers(state) {
  let sum = 0;
  for (const t of state.tiles) {
    if (t.building && t.building.built) sum += t.building.workers || 0;
  }
  return sum;
}

export function getFreeWorkers(state) {
  const healthy = state.villagers.filter((v) => !v.sick).length;
  return Math.max(0, healthy - getAssignedWorkers(state));
}

export function hasBuiltBuilding(state, id) {
  return state.tiles.some((t) => t.building && t.building.built && t.building.id === id);
}

export function hasTech(state, techId) {
  if (!techId) return true;
  return state.unlockedTech.includes(techId);
}

export function canAfford(state, cost) {
  if (!cost) return true;
  for (const [k, v] of Object.entries(cost)) {
    if ((state.resources[k] || 0) < v) return false;
  }
  return true;
}

export function spend(state, cost) {
  if (!cost) return;
  for (const [k, v] of Object.entries(cost)) {
    state.resources[k] = Math.max(0, (state.resources[k] || 0) - v);
  }
}

export function addFloater(state, c, r, text, color = '#fff7e6') {
  if (state.floaters.length > 22) state.floaters.shift();
  state.floaters.push({ c, r, text, color, life: 1.5, maxLife: 1.5 });
}

export function pushToast(state, text, type = 'info') {
  state.toasts.push({ text, type, id: Math.random(), ttl: 5.5 });
  if (state.toasts.length > 4) state.toasts.shift();
}

export function adjustWorkers(state, c, r, delta) {
  const tile = getTile(state, c, r);
  if (!tile || !tile.building || !tile.building.built) return false;
  const def = BUILDINGS[tile.building.id];
  if (!def || !def.maxWorkers) return false;

  if (delta > 0) {
    if (tile.building.workers >= def.maxWorkers) return false;
    if (getFreeWorkers(state) <= 0) {
      pushToast(state, 'Keine freien Arbeiter verfügbar.', 'warn');
      return false;
    }
    tile.building.workers += 1;
    return true;
  }
  if (delta < 0) {
    if (tile.building.workers <= 0) return false;
    tile.building.workers -= 1;
    return true;
  }
  return false;
}

export function setFarmCrop(state, c, r, cropId) {
  const tile = getTile(state, c, r);
  if (!tile || !tile.building || tile.building.id !== 'farm') return false;
  const crop = CROPS[cropId];
  if (!crop) return false;
  if (crop.tech && !hasTech(state, crop.tech)) {
    pushToast(state, 'Diese Kultur muss erst erforscht werden!', 'warn');
    return false;
  }
  tile.building.crop = cropId;
  tile.building.prodTimer = 0;
  addFloater(state, c, r, `${crop.icon} ${crop.name}`, '#d9f2a3');
  return true;
}

export function repairBuilding(state, c, r) {
  const tile = getTile(state, c, r);
  if (!tile || !tile.building || !tile.building.damaged) return false;
  if ((state.resources.wood || 0) < 3) {
    pushToast(state, 'Reparatur braucht 3 Holz.', 'warn');
    return false;
  }
  state.resources.wood -= 3;
  tile.building.damaged = false;
  addFloater(state, c, r, 'Repariert!', '#9be58b');
  return true;
}

export function demolishTile(state, c, r) {
  const tile = getTile(state, c, r);
  if (!tile) return false;
  if (tile.building) {
    const def = BUILDINGS[tile.building.id];
    if (def?.cost) {
      for (const [k, v] of Object.entries(def.cost)) {
        state.resources[k] = (state.resources[k] || 0) + Math.floor(v * 0.5);
      }
    }
    tile.building = null;
    if (state.selectedTile && state.selectedTile.c === c && state.selectedTile.r === r) {
      state.selectedTile = null;
    }
    addFloater(state, c, r, 'Abgerissen', '#e0c097');
    return true;
  }
  if (tile.road) {
    tile.road = null;
    return true;
  }
  return false;
}

export function upgradeBuilding(state, c, r) {
  if (state.status !== 'playing') return { ok: false };
  const tile = getTile(state, c, r);
  if (!tile || !tile.building || !tile.building.built) return { ok: false };
  if (tile.building.id !== 'tent') {
    pushToast(state, 'Nur Zelte können zur Holzhütte ausgebaut werden.', 'info');
    return { ok: false };
  }
  if (!hasTech(state, 'huts')) {
    pushToast(state, 'Erforsche zuerst „Holzhütten“!', 'warn');
    return { ok: false };
  }
  const hutDef = BUILDINGS.hut;
  if (!canAfford(state, hutDef.cost)) {
    pushToast(state, 'Braucht 8 Bretter & 6 Steinplatten für den Ausbau.', 'warn');
    return { ok: false };
  }
  spend(state, hutDef.cost);
  tile.building = {
    id: 'hut',
    built: false,
    buildProgress: 0,
    workers: 0,
    prodTimer: 0,
    crop: null,
    damaged: false,
  };
  state.selectedTile = { c, r };
  addFloater(state, c, r, '⬆️ Ausbau: Holzhütte', '#ffe7a3');
  pushToast(state, 'Zelt wird zur Holzhütte ausgebaut!', 'good');
  return { ok: true, sound: 'upgrade' };
}

export function getActiveAlerts(state) {
  const alerts = [];
  const parasite = state.tiles.find((t) => t.feature === 'parasite');
  if (parasite) {
    alerts.push({ type: 'parasite', label: 'Parasit auf dem Rücken!', tile: { c: parasite.c, r: parasite.r }, severity: 'bad' });
  }
  const spores = state.tiles.filter((t) => t.feature === 'spore');
  if (spores.length > 0) {
    alerts.push({
      type: 'spore',
      label: spores.length === 1 ? '1 Giftspore' : `${spores.length} Giftsporen`,
      tile: { c: spores[0].c, r: spores[0].r },
      severity: 'bad',
    });
  }
  if ((state.giant?.hp || 100) < 40) {
    alerts.push({ type: 'giant_hp', label: 'Koloss verletzt!', tile: null, severity: 'bad' });
  } else if ((state.giant?.hunger || 100) < 35) {
    alerts.push({ type: 'giant_hunger', label: 'Koloss hat Hunger', tile: null, severity: 'warn' });
  }
  const sickCount = (state.villagers || []).filter((v) => v.sick).length;
  if (sickCount > 0) {
    alerts.push({ type: 'sick', label: `${sickCount} krank`, tile: null, severity: 'warn' });
  }
  const curNode = state.worldMap ? getMapNode(state.worldMap, state.worldMap.currentNodeId) : null;
  if (curNode && curNode.next && curNode.next.length > 1 && !state.worldMap.chosenNextId) {
    alerts.push({ type: 'fork', label: 'Weggabelung voraus', tile: null, severity: 'info' });
  }
  return alerts;
}

export function interactTile(state, c, r) {
  if (state.status !== 'playing') return { ok: false };
  const tile = getTile(state, c, r);
  if (!tile || tile.blocked) return { ok: false };

  const tool = state.selectedTool;

  const markOrHarvest = (t) => {
    if (t.markedHarvest) {
      return harvestFeature(state, t);
    }
    t.markedHarvest = true;
    t.harvestProgress = 0;
    const isHazard = t.feature === 'spore' || t.feature === 'parasite';
    addFloater(state, t.c, t.r, isHazard ? '🧹 Reinigung markiert' : '🪓 Zum Abbau markiert', isHazard ? '#ff9db0' : '#ffe38f');
    return { ok: true, sound: 'click' };
  };

  // Inspect mode: select building or mark/harvest natural feature/spore/parasite
  if (tool === 'inspect') {
    if (tile.building) {
      state.selectedTile = { c, r };
      return { ok: true, sound: 'click' };
    }
    state.selectedTile = null;
    if (tile.feature) {
      return markOrHarvest(tile);
    }
    return { ok: false };
  }

  // Harvest / Demolish tool
  if (tool === 'harvest') {
    if (tile.feature) return markOrHarvest(tile);
    if (tile.building || tile.road) {
      demolishTile(state, c, r);
      return { ok: true, sound: 'harvest' };
    }
    return { ok: false };
  }

  // Build selected building or road
  const def = BUILDINGS[tool];
  if (!def) return { ok: false };

  if (def.tech && !hasTech(state, def.tech)) {
    pushToast(state, `Erst in der Forschungsstation freischalten!`, 'warn');
    return { ok: false };
  }

  if (def.isRoad) {
    if (tile.building) {
      pushToast(state, 'Auf Gebäuden kann keine Straße liegen.', 'warn');
      return { ok: false };
    }
    if (tile.road === def.id) return { ok: false };
    if (!canAfford(state, def.cost)) {
      pushToast(state, 'Nicht genug Material für die Straße.', 'warn');
      return { ok: false };
    }
    spend(state, def.cost);
    tile.feature = null;
    tile.markedHarvest = false;
    tile.road = def.id;
    return { ok: true, sound: 'build' };
  }

  if (tile.building) {
    state.selectedTile = { c, r };
    return { ok: true, sound: 'click' };
  }
  if (tile.feature === 'spore' || tile.feature === 'parasite') {
    pushToast(state, 'Erst Giftspore / Parasit entfernen!', 'warn');
    return { ok: false };
  }
  if (def.unique && state.tiles.some((t) => t.building && t.building.id === def.id)) {
    pushToast(state, `${def.name} kann nur einmal gebaut werden.`, 'warn');
    return { ok: false };
  }
  if (!canAfford(state, def.cost)) {
    pushToast(state, 'Nicht genug Ressourcen.', 'warn');
    return { ok: false };
  }

  spend(state, def.cost);
  tile.feature = null;
  tile.markedHarvest = false;
  tile.road = null;
  tile.building = {
    id: def.id,
    built: false,
    buildProgress: 0,
    workers: 0,
    prodTimer: 0,
    crop: def.defaultCrop || null,
    damaged: false,
  };
  state.selectedTile = { c, r };
  addFloater(state, c, r, `Baustelle: ${def.name}`, '#ffe7a3');

  // Parasite warning immediately on placement
  if (def.isParasite) {
    state.giant.trust = clamp(state.giant.trust - 8, 0, 100);
    pushToast(state, 'Der Gigant zuckt zusammen – dein Vertrauen sinkt!', 'bad');
  }

  return { ok: true, sound: 'build' };
}

function harvestFeature(state, tile) {
  const { c, r, feature } = tile;
  let carried = null;
  if (feature === 'parasite') {
    tile.feature = null;
    state.giant.trust = clamp(state.giant.trust + 3, 0, 100);
    addFloater(state, c, r, 'Parasit entfernt! +3 Band', '#8ef2a8');
    pushToast(state, 'Blutsauger-Parasit entfernt! Der Gigant wirkt erleichtert.', 'good');
  } else if (feature === 'spore') {
    tile.feature = null;
    state.giant.poison = Math.max(0, state.giant.poison - 3);
    addFloater(state, c, r, 'Spore beseitigt!', '#9be58b');
  } else if (feature === 'tree') {
    tile.feature = null;
    state.resources.wood += 6;
    carried = 'wood';
    addFloater(state, c, r, '+6 Holz', '#e3b074');
  } else if (feature === 'rock') {
    tile.feature = null;
    state.resources.stone += 6;
    carried = 'stone';
    addFloater(state, c, r, '+6 Stein', '#c4cdd6');
  } else if (feature === 'berry') {
    tile.feature = null;
    state.resources.berries += 7;
    carried = 'berries';
    addFloater(state, c, r, '+7 Beeren', '#f28b73');
  } else if (feature === 'mushroom') {
    tile.feature = null;
    state.resources.onbuFood += 4;
    carried = 'onbuFood';
    addFloater(state, c, r, '+4 Giganten-Futter', '#e8c48e');
  }
  tile.markedHarvest = false;
  tile.harvestProgress = 0;
  return { ok: true, sound: 'harvest', carried };
}

export function startResearch(state, techId) {
  if (!hasBuiltBuilding(state, 'research')) {
    pushToast(state, 'Baue zuerst eine Forschungsstation!', 'warn');
    return false;
  }
  if (hasTech(state, techId)) return false;
  if (state.activeResearch) {
    pushToast(state, 'Es läuft bereits eine Forschung.', 'warn');
    return false;
  }
  const tech = RESEARCH.find((t) => t.id === techId);
  if (!tech) return false;
  if ((state.resources.knowledge || 0) < tech.cost) {
    pushToast(state, `Braucht ${tech.cost} Wissen (Forschungsstation & Späher).`, 'warn');
    return false;
  }
  state.resources.knowledge -= tech.cost;
  state.activeResearch = { id: tech.id, progress: 0, total: tech.time };
  pushToast(state, `Forschung gestartet: ${tech.name}`, 'good');
  return true;
}

export function petGiant(state) {
  if (state.giant.petCooldown > 0) {
    pushToast(state, `Streicheln bald wieder möglich (${Math.ceil(state.giant.petCooldown)}s).`, 'info');
    return { ok: false };
  }
  state.giant.trust = clamp(state.giant.trust + 9, 0, 100);
  state.giant.petCooldown = 35;
  state.petHearts = 1.0;
  addFloater(state, 25, 7, '💚 +9 Vertrauen!', '#8ef2a8');
  pushToast(state, 'Der Gigant brummt zufrieden!', 'good');
  return { ok: true, sound: 'pet' };
}

export function issueGiantCommand(state, cmd) {
  if (state.status !== 'playing') return { ok: false };

  if (cmd === 'pet') return petGiant(state);

  if (cmd === 'feed') {
    if (!hasBuiltBuilding(state, 'feeder')) {
      pushToast(state, 'Baue zuerst einen Futterwerfer!', 'warn');
      return { ok: false };
    }
    if ((state.resources.onbuFood || 0) < 4) {
      pushToast(state, 'Braucht 4 Giganten-Futter (Pilze / Onbu-Küche).', 'warn');
      return { ok: false };
    }
    state.resources.onbuFood -= 4;
    state.giant.hunger = clamp(state.giant.hunger + 26, 0, 100);
    state.giant.hp = clamp(state.giant.hp + 8, 0, 100);
    state.giant.trust = clamp(state.giant.trust + 8, 0, 100);
    state.giant.state = 'eating';
    state.giant.stateTimer = 4.5;
    addFloater(state, 24, 7, '+26 Hunger • +8 Vertrauen', '#9be58b');
    return { ok: true, sound: 'horn' };
  }

  if (cmd === 'heal') {
    if (!hasBuiltBuilding(state, 'onbu_doctor')) {
      pushToast(state, 'Baue zuerst den Onbu-Doktor!', 'warn');
      return { ok: false };
    }
    if ((state.resources.medicine || 0) < 2) {
      pushToast(state, 'Braucht 2 Gegengift (Kräuterdoktor).', 'warn');
      return { ok: false };
    }
    state.resources.medicine -= 2;
    state.giant.poison = clamp(state.giant.poison - 42, 0, 100);
    state.giant.hp = clamp(state.giant.hp + 18, 0, 100);
    state.giant.trust = clamp(state.giant.trust + 9, 0, 100);
    addFloater(state, 18, 7, 'Geheilt! -42 Gift', '#7ee0a8');
    return { ok: true, sound: 'horn' };
  }

  if (!hasBuiltBuilding(state, 'horn_tower')) {
    pushToast(state, 'Erforsche & baue den Hornbläser-Turm für Befehle!', 'warn');
    return { ok: false };
  }

  state.hornWave = 1.0;
  const trustInfo = getTrustLevel(state.giant.trust);
  if (Math.random() > trustInfo.obeyChance) {
    pushToast(state, `Der Gigant ignoriert das Horn (${trustInfo.label}). Streichle oder füttere ihn!`, 'warn');
    return { ok: true, sound: 'horn' };
  }

  if (cmd === 'sleep') {
    state.giant.state = 'sleeping';
    state.giant.stateTimer = 18;
    state.giant.trust = clamp(state.giant.trust + 3, 0, 100);
    pushToast(state, 'Der Gigant legt sich schlafen.', 'good');
  } else if (cmd === 'walk') {
    state.giant.state = 'walking';
    state.giant.stateTimer = 0;
    pushToast(state, 'Der Gigant setzt seine Wanderung fort.', 'info');
  } else if (cmd === 'sprint') {
    state.giant.state = 'sprinting';
    state.giant.stateTimer = 14;
    state.giant.trust = clamp(state.giant.trust - 4, 0, 100);
    pushToast(state, 'Eilmarsch! Schneller durch die Gefahrenzone.', 'warn');
  }
  return { ok: true, sound: 'horn' };
}

export function selectMapBranch(state, nextNodeId) {
  const wm = state.worldMap;
  const cur = getMapNode(wm, wm.currentNodeId);
  if (!cur || !cur.next.includes(nextNodeId)) return false;

  if (!hasBuiltBuilding(state, 'horn_tower')) {
    pushToast(state, 'Für Weggabelungen brauchst du den Hornbläser-Turm!', 'warn');
    return false;
  }

  const trustInfo = getTrustLevel(state.giant.trust);
  if (state.giant.trust < 30 && Math.random() > trustInfo.obeyChance) {
    pushToast(state, 'Der Gigant vertraut dir nicht genug, um abzubiegen!', 'warn');
    return false;
  }

  wm.targetNodeId = nextNodeId;
  wm.chosenNextId = nextNodeId;
  state.hornWave = 1.0;
  const node = getMapNode(wm, nextNodeId);
  pushToast(state, `Kurs gesetzt: ${BIOMES[node.biome].icon} ${BIOMES[node.biome].name}`, 'good');
  return true;
}

export function launchScoutExpedition(state, nodeId, poiId) {
  if (!hasBuiltBuilding(state, 'scout_tower')) {
    pushToast(state, 'Baue zuerst einen Spähturm!', 'warn');
    return false;
  }
  const wm = state.worldMap;
  if (wm.activeExpeditions.length >= 2) {
    pushToast(state, 'Maximal 2 Spähtrupps gleichzeitig unterwegs.', 'warn');
    return false;
  }
  const node = getMapNode(wm, nodeId);
  if (!node) return false;
  const poi = node.pois.find((p) => p.id === poiId);
  if (!poi || poi.looted || poi.scouting) return false;

  // Check distance on map
  const gPos = getCurrentGiantMapPos(wm);
  const px = node.x + poi.ox;
  const py = node.y + poi.oy;
  if (Math.hypot(px - gPos.x, py - gPos.y) > 0.28) {
    pushToast(state, 'Zu weit entfernt! Warte, bis der Gigant näher ist.', 'warn');
    return false;
  }

  poi.scouting = true;
  wm.activeExpeditions.push({
    poiId: poi.id,
    nodeId: node.id,
    name: poi.name,
    icon: poi.icon,
    remaining: poi.duration,
    total: poi.duration,
    reward: poi.reward,
  });
  pushToast(state, `Spähtrupp entsandt: ${poi.icon} ${poi.name}`, 'good');
  return true;
}

function pickNextWeather(biomeId, currentType) {
  let pool;
  if (biomeId === 'desert') {
    pool = ['clear', 'heatwave', 'heatwave', 'pollen_storm'];
  } else if (biomeId === 'jungle' || biomeId === 'ruins') {
    pool = ['clear', 'rain', 'pollen_storm', 'pollen_storm'];
  } else if (biomeId === 'mountains') {
    pool = ['clear', 'clear', 'rain', 'pollen_storm'];
  } else {
    pool = ['clear', 'rain', 'rain', 'heatwave', 'pollen_storm'];
  }
  const filtered = pool.filter((w) => w !== currentType);
  const pick = filtered[Math.floor(Math.random() * filtered.length)] || 'clear';
  return WEATHER_TYPES[pick] || WEATHER_TYPES.clear;
}

function getTileCarryResource(tile) {
  if (!tile) return null;
  if (tile.feature === 'tree') return 'wood';
  if (tile.feature === 'rock') return 'stone';
  if (tile.feature === 'berry') return 'berries';
  const bid = tile.building?.built ? tile.building.id : null;
  if (!bid) return null;
  if (bid === 'airwell' || bid === 'water_tank') return 'water';
  if (bid === 'berry_gatherer' || bid === 'farm' || bid === 'kitchen') return 'berries';
  if (bid === 'lumberjack' || bid === 'sawmill') return 'wood';
  if (bid === 'quarry' || bid === 'stonecutter') return 'stone';
  return null;
}

export function stepSimulation(state, dt) {
  if (state.status !== 'playing') return;

  // Decay UI-only effects even when paused
  for (let i = state.toasts.length - 1; i >= 0; i--) {
    state.toasts[i].ttl = (state.toasts[i].ttl || 4) - dt;
    if (state.toasts[i].ttl <= 0) state.toasts.splice(i, 1);
  }
  for (let i = state.floaters.length - 1; i >= 0; i--) {
    state.floaters[i].life -= dt;
    if (state.floaters[i].life <= 0) state.floaters.splice(i, 1);
  }
  if (state.hornWave > 0) state.hornWave = Math.max(0, state.hornWave - dt * 1.2);
  if (state.petHearts > 0) state.petHearts = Math.max(0, state.petHearts - dt * 0.7);
  if (state.giant.shakeTimer > 0) state.giant.shakeTimer = Math.max(0, state.giant.shakeTimer - dt);

  if (state.speed === 0) return;

  const simDt = Math.min(dt, 0.05) * state.speed;
  const biome = BIOMES[state.biome] || BIOMES.grassland;
  const g = state.giant;

  if (g.petCooldown > 0) g.petCooldown = Math.max(0, g.petCooldown - simDt);

  // 0. Dynamic Weather & World Events
  if (!state.weather) {
    state.weather = { type: 'clear', label: WEATHER_TYPES.clear.label, timer: 34 };
  }
  state.weather.timer = (state.weather.timer ?? 30) - simDt;
  if (state.weather.timer <= 0) {
    const nextW = pickNextWeather(state.biome, state.weather.type);
    state.weather = {
      type: nextW.type,
      label: nextW.label,
      timer: 26 + Math.random() * 16,
    };
    if (nextW.type === 'rain') {
      pushToast(state, `${nextW.icon} Regen setzt ein! Mehr Wasser & schnelleres Wachstum.`, 'good');
    } else if (nextW.type === 'heatwave') {
      pushToast(state, `${nextW.icon} Hitzewelle! Trockene Luft belastet Brunnen & Koloss.`, 'warn');
    } else if (nextW.type === 'pollen_storm') {
      pushToast(state, `${nextW.icon} Sporensturm! Violetter Nebel bringt Giftsporen.`, 'bad');
    } else {
      pushToast(state, `${nextW.icon} Das Wetter klart auf.`, 'info');
    }
  }

  const weatherType = state.weather.type || 'clear';
  if (weatherType === 'rain') {
    state.rainTick = (state.rainTick || 0) + simDt;
    if (state.rainTick >= 6.5) {
      state.rainTick = 0;
      state.resources.water = (state.resources.water || 0) + 1;
    }
  } else {
    state.rainTick = 0;
  }

  // Occasional 'travelers' world event welcoming a new villager if housing allows
  state.eventTimer = (state.eventTimer ?? 48) - simDt;
  if (state.eventTimer <= 0) {
    state.eventTimer = 50 + Math.random() * 25;
    if (state.villagers.length < getHousingCap(state)) {
      const newcomer = createVillager(14 + (Math.random() - 0.5) * 1.2, 8 + (Math.random() - 0.5) * 1.2);
      state.villagers.push(newcomer);
      addFloater(state, 14, 8, '+1 Reisender', '#9be58b');
      pushToast(state, 'Reisende erreichen den Koloss und schließen sich an! (+1 Bewohner)', 'good');
    }
  }

  // 1. Day & Time
  state.timeOfDay += simDt / DAY_DURATION_SEC;
  if (state.timeOfDay >= 1) {
    state.timeOfDay -= 1;
    state.day += 1;

    if (!state.endless && state.day > TARGET_DAYS) {
      state.status = 'won';
      return;
    }

    // Regrow 1-2 natural features per day
    const empty = state.tiles.filter((t) => !t.blocked && !t.building && !t.road && !t.feature);
    for (let k = 0; k < 2 && empty.length > 0; k++) {
      const idx = Math.floor(Math.random() * empty.length);
      const pick = empty.splice(idx, 1)[0];
      pick.feature = pick.soil === 'dirt' ? 'mushroom' : Math.random() < 0.55 ? 'tree' : 'berry';
    }
  }

  // 2. Giant Movement & World Map progression
  if (g.stateTimer > 0) {
    g.stateTimer -= simDt;
    if (g.stateTimer <= 0) {
      g.state = 'walking';
      g.stateTimer = 0;
    }
  }

  const moveMult =
    g.state === 'sleeping' || g.state === 'lying'
      ? 0
      : g.state === 'sprinting'
        ? 1.9
        : g.state === 'eating'
          ? 0.25
          : 1.0;

  g.walkPhase += simDt * 1.85 * moveMult;
  state.distance += simDt * 3.4 * moveMult;

  const wm = state.worldMap;
  if (wm.targetNodeId && moveMult > 0) {
    wm.segmentProgress += simDt * 0.011 * moveMult;
    if (wm.segmentProgress >= 1) {
      wm.segmentProgress = 0;
      wm.currentNodeId = wm.targetNodeId;
      const arrived = getMapNode(wm, wm.currentNodeId);
      if (arrived) {
        state.biome = arrived.biome;
        pushToast(state, `Neues Biom erreicht: ${BIOMES[arrived.biome].icon} ${BIOMES[arrived.biome].name}`, 'info');
        if (arrived.isSanctuary && !state.endless) {
          state.status = 'won';
          return;
        }
        if (arrived.next.length > 0) {
          // Pick random next branch unless player changes it on the map
          wm.targetNodeId = arrived.next[Math.floor(Math.random() * arrived.next.length)];
          wm.chosenNextId = null;
          if (arrived.next.length > 1) {
            pushToast(state, 'Weggabelung voraus! Öffne die Weltkarte (M).', 'good');
          }
        } else {
          wm.targetNodeId = null;
        }
      }
    }
  }

  // 3. Giant Vitals & Symbiosis/Parasite consequences
  const weatherDrainMult = weatherType === 'heatwave' ? 1.22 : 1.0;
  const isLying = g.state === 'sleeping' || g.state === 'lying';
  if (isLying) {
    g.fatigue = clamp(g.fatigue + simDt * 3.6, 0, 100);
    g.hp = clamp(g.hp + simDt * 0.45, 0, 100);
    g.hunger = clamp(g.hunger - simDt * 0.18 * weatherDrainMult, 0, 100);
  } else {
    const fDrain = (g.state === 'sprinting' ? 1.35 : 0.34) * biome.giantDrain * weatherDrainMult;
    g.fatigue = clamp(g.fatigue - simDt * fDrain, 0, 100);
    g.hunger = clamp(g.hunger - simDt * 0.36 * biome.giantDrain * weatherDrainMult, 0, 100);
  }

  if (g.fatigue <= 2 && !isLying) {
    g.state = 'sleeping';
    g.stateTimer = 15;
    pushToast(state, 'Der Gigant ist erschöpft und legt sich hin!', 'warn');
  }

  // Ambient biome toxicity (lying down in poison is dangerous!)
  const stormTox = weatherType === 'pollen_storm' ? 0.45 : 0;
  const envTox = (isLying ? biome.lyingTox : biome.standingTox) + stormTox;
  const sporeTiles = state.tiles.filter((t) => t.feature === 'spore');
  if (envTox > 0 || sporeTiles.length > 0) {
    g.poison = clamp(g.poison + simDt * (envTox * 0.14 + sporeTiles.length * 0.12), 0, 100);
  } else if (g.poison > 0) {
    g.poison = clamp(g.poison - simDt * 0.18, 0, 100);
  }

  if (g.hunger <= 5 || g.poison >= 55) {
    g.hp = clamp(g.hp - simDt * 0.85, 0, 100);
  } else if (g.hunger > 45 && g.poison < 20) {
    g.hp = clamp(g.hp + simDt * 0.16, 0, 100);
  }

  // Angry giant shakes back and damages a random building!
  if (g.trust < 20 && Math.random() < simDt * 0.035) {
    g.shakeTimer = 1.6;
    const targets = state.tiles.filter((t) => t.building && t.building.built && !t.building.damaged);
    if (targets.length > 0) {
      const hit = targets[Math.floor(Math.random() * targets.length)];
      hit.building.damaged = true;
      addFloater(state, hit.c, hit.r, '💥 Beschädigt!', '#ff7070');
      pushToast(state, 'Der Gigant ist wütend und schüttelt seinen Rücken!', 'bad');
    }
  }

  // 4. Construction Sites (Free workers build them!)
  const builders = Math.max(1, getFreeWorkers(state));
  const buildRate = 0.5 + builders * 0.45;
  for (const tile of state.tiles) {
    if (!tile.building || tile.building.built) continue;
    const def = BUILDINGS[tile.building.id];
    const req = def?.buildTime || 6;
    tile.building.buildProgress += (simDt * buildRate) / req;
    if (tile.building.buildProgress >= 1) {
      tile.building.buildProgress = 1;
      tile.building.built = true;
      // Auto-assign 1 worker if free
      if (def?.maxWorkers > 0 && getFreeWorkers(state) > 0) {
        tile.building.workers = 1;
      }
      addFloater(state, tile.c, tile.r, `Fertig: ${def?.name || ''}`, '#ffe7a3');
    }
  }

  // 5. Building Production & Farms
  const tempOrder = { cold: 0, mild: 1, hot: 2 };
  const curTempIdx = clamp(
    (tempOrder[biome.temp] ?? 1) + (weatherType === 'heatwave' ? 1 : 0),
    0,
    2
  );
  const weatherFarmMult = weatherType === 'rain' ? 1.35 : weatherType === 'heatwave' ? 0.85 : 1.0;
  const effectiveHumidity =
    weatherType === 'rain'
      ? biome.humidityMult + 0.35
      : weatherType === 'heatwave'
        ? biome.humidityMult * 0.55
        : biome.humidityMult;

  for (const tile of state.tiles) {
    const b = tile.building;
    if (!b || !b.built || b.damaged) continue;
    const def = BUILDINGS[b.id];
    if (!def) continue;
    if (def.maxWorkers > 0 && (b.workers || 0) <= 0) continue;

    const workerMult = def.maxWorkers > 0 ? 0.6 + (b.workers / def.maxWorkers) * 0.7 : 1;

    // Farm logic
    if (def.isFarm) {
      const crop = CROPS[b.crop] || CROPS.beets;
      const minT = tempOrder[crop.minTemp] ?? 0;
      const maxT = tempOrder[crop.maxTemp] ?? 2;
      const tempOk = curTempIdx >= minT && curTempIdx <= maxT;
      const soilBonus = tile.soil === crop.soil ? 1.2 : 0.85;
      const waterOk =
        crop.waterNeed === 0 || weatherType === 'rain' || (state.resources.water || 0) >= crop.waterNeed;
      const growMult = (tempOk ? 1.0 : 0.25) * soilBonus * (waterOk ? 1.0 : 0.35) * weatherFarmMult;

      b.prodTimer += simDt * workerMult * growMult;
      if (b.prodTimer >= crop.growSec) {
        b.prodTimer = 0;
        if (crop.waterNeed > 0 && weatherType !== 'rain') {
          state.resources.water = Math.max(0, (state.resources.water || 0) - crop.waterNeed);
        }
        state.resources[crop.yieldRes] = (state.resources[crop.yieldRes] || 0) + crop.yieldAmt;
        addFloater(state, tile.c, tile.r, `+${crop.yieldAmt} ${crop.icon}`, '#d9f2a3');
      }
      continue;
    }

    // Standard cycle buildings
    if (!def.cycleSec) continue;
    b.prodTimer += simDt * workerMult;
    if (b.prodTimer < def.cycleSec) continue;
    b.prodTimer = 0;

    if (def.isKitchen) {
      const hasWater = (state.resources.water || 0) >= 1;
      if (hasWater && (state.resources.crops || 0) >= 2) {
        state.resources.crops -= 2;
        state.resources.water -= 1;
        state.resources.meals = (state.resources.meals || 0) + 4;
      } else if (hasWater && (state.resources.berries || 0) >= 2) {
        state.resources.berries -= 2;
        state.resources.water -= 1;
        state.resources.meals = (state.resources.meals || 0) + 3;
      }
      continue;
    }

    if (def.isDoctor) {
      const sickV = state.villagers.find((v) => v.sick);
      if (sickV && (state.resources.herbs || 0) >= 1) {
        state.resources.herbs -= 1;
        sickV.sick = false;
        addFloater(state, tile.c, tile.r, 'Geheilt 💚', '#8ee395');
      } else if ((state.resources.herbs || 0) >= 2) {
        state.resources.herbs -= 2;
        state.resources.medicine = (state.resources.medicine || 0) + 1;
      }
      continue;
    }

    if (def.isDecontaminator) {
      const targetSpore = state.tiles.find((t) => t.feature === 'spore');
      if (targetSpore) {
        targetSpore.feature = null;
        addFloater(state, targetSpore.c, targetSpore.r, '🔥 Spore verbrannt', '#ffb86b');
      }
      continue;
    }

    // Check inputs
    if (def.inputs && !canAfford(state, def.inputs)) continue;
    if (def.inputs) spend(state, def.inputs);

    if (def.outputs) {
      for (const [res, amt] of Object.entries(def.outputs)) {
        let gain = amt;
        if (def.humidityScaled) {
          gain = Math.max(0, Math.round(amt * effectiveHumidity));
        }
        if (gain > 0) {
          state.resources[res] = (state.resources[res] || 0) + gain;
        }
      }
    }

    // Parasite extraction hurts Onbu
    if (def.isParasite) {
      g.hp = clamp(g.hp - 2.5, 0, 100);
      g.hunger = clamp(g.hunger - 3, 0, 100);
      g.trust = clamp(g.trust - 3.5, 0, 100);
      addFloater(state, tile.c, tile.r, '🩸 -Vertrauen', '#e06363');
    }
  }

  // 6. Active Research progress
  if (state.activeResearch) {
    const resBld = state.tiles.find((t) => t.building && t.building.built && t.building.id === 'research');
    const workers = resBld?.building?.workers || 0;
    if (workers > 0) {
      state.activeResearch.progress += simDt * (0.65 + workers * 0.45);
      if (state.activeResearch.progress >= state.activeResearch.total) {
        const tech = RESEARCH.find((t) => t.id === state.activeResearch.id);
        state.unlockedTech.push(state.activeResearch.id);
        state.activeResearch = null;
        if (tech) {
          pushToast(state, `Erforscht: ${tech.icon} ${tech.name}!`, 'good');
        }
      }
    }
  }

  // 7. Active Scout Expeditions
  for (let i = wm.activeExpeditions.length - 1; i >= 0; i--) {
    const exp = wm.activeExpeditions[i];
    exp.remaining -= simDt;
    if (exp.remaining <= 0) {
      wm.activeExpeditions.splice(i, 1);
      const node = getMapNode(wm, exp.nodeId);
      const poi = node?.pois.find((p) => p.id === exp.poiId);
      if (poi) {
        poi.scouting = false;
        poi.looted = true;
      }
      const rewardParts = [];
      for (const [k, v] of Object.entries(exp.reward || {})) {
        if (k === 'villagers') {
          const cap = getHousingCap(state);
          let added = 0;
          for (let j = 0; j < v; j++) {
            if (state.villagers.length < cap) {
              state.villagers.push(createVillager(14 + Math.random(), 8 + Math.random()));
              added++;
            }
          }
          if (added > 0) rewardParts.push(`+${added} Bewohner`);
        } else {
          state.resources[k] = (state.resources[k] || 0) + v;
          rewardParts.push(`+${v} ${k}`);
        }
      }
      pushToast(state, `Spähtrupp zurück (${exp.name}): ${rewardParts.join(', ')}`, 'good');
    }
  }

  // 8. Poison Spores spawn & active spread
  state.sporeTimer += simDt;
  if (state.sporeTimer >= 6.5) {
    state.sporeTimer = 0;
    const sporeChance = biome.sporeChance + (weatherType === 'pollen_storm' ? 0.3 : 0);
    if (Math.random() < sporeChance) {
      const spots = state.tiles.filter((t) => !t.blocked && !t.building && !t.feature);
      if (spots.length > 0) {
        const pick = spots[Math.floor(Math.random() * spots.length)];
        pick.feature = 'spore';
        pick.road = null;
        addFloater(state, pick.c, pick.r, '☠️ Giftspore!', '#d27df2');
      }
    }
  }

  state.sporeSpreadTimer += simDt;
  if (state.sporeSpreadTimer >= 16) {
    state.sporeSpreadTimer = 0;
    const currentSpores = state.tiles.filter((t) => t.feature === 'spore');
    if (currentSpores.length > 0 && currentSpores.length < 18) {
      const src = currentSpores[Math.floor(Math.random() * currentSpores.length)];
      const dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]];
      for (const [dc, dr] of dirs) {
        const nb = getTile(state, src.c + dc, src.r + dr);
        if (nb && !nb.blocked && !nb.building && !nb.feature) {
          nb.feature = 'spore';
          nb.road = null;
          break;
        }
      }
    }
  }

  // 8b. Bloodsucker Parasite Event (day >= 2, faster in jungle/ruins)
  if (state.day >= 2) {
    const pMult = biome.id === 'jungle' || biome.id === 'ruins' ? 1.55 : 1.0;
    state.parasiteTimer = (state.parasiteTimer ?? 75) - simDt * pMult;
    if (state.parasiteTimer <= 0) {
      state.parasiteTimer = 70 + Math.random() * 22;
      const spots = state.tiles.filter((t) => !t.blocked && !t.building && !t.feature);
      if (spots.length > 0) {
        const pick = spots[Math.floor(Math.random() * spots.length)];
        pick.feature = 'parasite';
        pick.road = null;
        addFloater(state, pick.c, pick.r, '🩸 Parasit!', '#ff5c7a');
        pushToast(state, 'Ein Blutsauger-Parasit hat sich auf dem Rücken festgesetzt!', 'bad');
      }
    }
  }
  const activeParasites = state.tiles.filter((t) => t.feature === 'parasite');
  if (activeParasites.length > 0) {
    g.hp = clamp(g.hp - simDt * 0.28 * activeParasites.length, 0, 100);
    g.trust = clamp(g.trust - simDt * 0.12 * activeParasites.length, 0, 100);
  }

  // 9. Villager Needs (Food, Water, Happiness)
  state.consumeTimer += simDt;
  if (state.consumeTimer >= 11) {
    state.consumeTimer = 0;
    const pop = state.villagers.length;
    let mealsNeeded = Math.max(1, Math.ceil(pop * 0.4));
    let wellFed = false;

    if ((state.resources.meals || 0) >= mealsNeeded) {
      state.resources.meals -= mealsNeeded;
      wellFed = true;
    } else if ((state.resources.berries || 0) >= mealsNeeded) {
      state.resources.berries -= mealsNeeded;
    } else if ((state.resources.crops || 0) >= mealsNeeded) {
      state.resources.crops -= mealsNeeded;
    } else {
      const victim = state.villagers.find((v) => !v.sick);
      if (victim) {
        victim.sick = true;
        pushToast(state, 'Hunger im Dorf! Baue Farmen oder Beerensammler.', 'warn');
      } else if (state.villagers.length > 0) {
        state.villagers.pop();
        pushToast(state, 'Ein Dorfbewohner ist verhungert.', 'bad');
      }
    }

    const waterNeed = Math.max(1, Math.ceil(pop * 0.35));
    if ((state.resources.water || 0) >= waterNeed) {
      state.resources.water -= waterNeed;
    } else {
      state.resources.water = 0;
      const victim = state.villagers.find((v) => !v.sick);
      if (victim) {
        victim.sick = true;
        pushToast(state, 'Wassermangel! Luftbrunnen oder Kaktus-Farmen helfen.', 'warn');
      }
    }

    // Spore sickness
    if (sporeTiles.length >= 3 && Math.random() < 0.35) {
      const healthy = state.villagers.find((v) => !v.sick);
      if (healthy) healthy.sick = true;
    }

    // Happiness update
    const housingOk = state.villagers.length <= getHousingCap(state);
    const sickRatio = state.villagers.filter((v) => v.sick).length / Math.max(1, pop);
    const targetHappy = clamp(
      55 + (wellFed ? 22 : 0) + (housingOk ? 15 : -18) - sickRatio * 45,
      10,
      100
    );
    state.happiness = Math.round(state.happiness * 0.7 + targetHappy * 0.3);
  }

  // 10. Villager Movement, Harvest Orders & Resource Hauling (faster on roads!)
  const sites = state.tiles.filter((t) => t.building && !t.building.built);
  const markedTiles = state.tiles.filter((t) => t.markedHarvest && t.feature);
  const activeBlds = state.tiles.filter((t) => t.building && t.building.built);
  const sourceTiles = state.tiles.filter((t) => !t.blocked && getTileCarryResource(t) !== null);
  const dropoffBlds = activeBlds.filter((t) => {
    const id = t.building.id;
    return id === 'tent' || id === 'hut' || id === 'kitchen' || id === 'research' || id === 'sawmill' || id === 'stonecutter';
  });

  for (const v of state.villagers) {
    v.bob += simDt * 7.5;

    // Active harvesting if near a marked harvest tile
    if (!v.sick && markedTiles.length > 0) {
      let nearest = null;
      let nearestD = Infinity;
      for (const mt of markedTiles) {
        if (!mt.markedHarvest || !mt.feature) continue;
        const d = Math.hypot(mt.c - v.x, mt.r - v.y);
        if (d < nearestD) {
          nearestD = d;
          nearest = mt;
        }
      }
      if (nearest) {
        v.tx = nearest.c;
        v.ty = nearest.r;
        if (nearestD < 1.1) {
          nearest.harvestProgress = (nearest.harvestProgress || 0) + simDt / 1.8;
          if (nearest.harvestProgress >= 1) {
            const res = harvestFeature(state, nearest);
            if (res.carried) v.carrying = res.carried;
          }
          continue;
        }
      }
    }

    const dx = v.tx - v.x;
    const dy = v.ty - v.y;
    const dist = Math.hypot(dx, dy);
    if (dist < 0.1) {
      v.wait -= simDt;
      if (v.wait <= 0) {
        const hereTile = getTile(state, Math.round(v.x), Math.round(v.y));
        let target = null;

        if (v.carrying) {
          // Delivered resource! Drop off and head to a new source or task.
          v.carrying = null;
          if (sourceTiles.length > 0 && Math.random() < 0.72) {
            target = sourceTiles[Math.floor(Math.random() * sourceTiles.length)];
          } else if (activeBlds.length > 0) {
            target = activeBlds[Math.floor(Math.random() * activeBlds.length)];
          }
        } else {
          // Empty-handed: pick up from current source tile or fetch materials for construction
          const localRes = getTileCarryResource(hereTile);
          if (localRes) {
            v.carrying = localRes;
            if (sites.length > 0 && (localRes === 'wood' || localRes === 'stone') && Math.random() < 0.75) {
              target = sites[Math.floor(Math.random() * sites.length)];
            } else if (dropoffBlds.length > 0) {
              target = dropoffBlds[Math.floor(Math.random() * dropoffBlds.length)];
            } else if (activeBlds.length > 0) {
              target = activeBlds[Math.floor(Math.random() * activeBlds.length)];
            }
          } else if (sites.length > 0 && Math.random() < 0.7) {
            v.carrying = Math.random() < 0.55 ? 'wood' : 'stone';
            target = sites[Math.floor(Math.random() * sites.length)];
          } else if (sourceTiles.length > 0 && Math.random() < 0.6) {
            target = sourceTiles[Math.floor(Math.random() * sourceTiles.length)];
          } else if (activeBlds.length > 0 && Math.random() < 0.7) {
            target = activeBlds[Math.floor(Math.random() * activeBlds.length)];
          } else {
            const walk = state.tiles.filter((t) => !t.blocked);
            target = walk[Math.floor(Math.random() * walk.length)];
          }
        }

        if (target) {
          v.tx = target.c + (Math.random() - 0.5) * 0.45;
          v.ty = target.r + (Math.random() - 0.5) * 0.45;
        }
        v.wait = 0.6 + Math.random() * 1.4;
      }
    } else {
      const curTile = getTile(state, Math.round(v.x), Math.round(v.y));
      const roadMult = curTile?.road ? BUILDINGS[curTile.road]?.speedMult || 1.3 : 1.0;
      const step = (v.speed || 1.5) * roadMult * (v.sick ? 0.5 : 1) * simDt;
      v.x += (dx / dist) * Math.min(step, dist);
      v.y += (dy / dist) * Math.min(step, dist);
    }
  }

  // 11. Loss conditions
  if (g.hp <= 0) {
    state.status = 'lost';
    state.lossReason = 'Der Wanderkoloss ist zusammengebrochen.';
  } else if (state.villagers.length === 0) {
    state.status = 'lost';
    state.lossReason = 'Alle Dorfbewohner sind verloren gegangen.';
  }
}

export function saveGame(state) {
  try {
    const clean = { ...state, floaters: [], toasts: [] };
    localStorage.setItem(SAVE_KEY, JSON.stringify(clean));
    return true;
  } catch {
    return false;
  }
}

export function loadGame() {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || !Array.isArray(parsed.tiles) || !parsed.worldMap) return null;
    parsed.floaters = [];
    parsed.toasts = [];
    if (!parsed.weather) {
      parsed.weather = { type: 'clear', label: WEATHER_TYPES.clear.label, timer: 34 };
    }
    if (typeof parsed.rainTick !== 'number') parsed.rainTick = 0;
    if (typeof parsed.eventTimer !== 'number') parsed.eventTimer = 48;
    if (Array.isArray(parsed.villagers)) {
      for (const v of parsed.villagers) {
        if (typeof v.carrying === 'undefined') v.carrying = null;
        if (typeof v.speed !== 'number') v.speed = 1.6;
      }
    }
    return parsed;
  } catch {
    return null;
  }
}
