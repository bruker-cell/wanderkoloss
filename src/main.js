import {
  RESOURCES,
  HUD_RESOURCES,
  BUILDINGS,
  BUILDING_CATEGORIES,
  BIOMES,
  CROPS,
  RESEARCH,
  TARGET_DAYS,
  getTrustLevel,
} from './config.js';
import {
  createInitialState,
  stepSimulation,
  interactTile,
  issueGiantCommand,
  petGiant,
  adjustWorkers,
  setFarmCrop,
  repairBuilding,
  demolishTile,
  startResearch,
  selectMapBranch,
  launchScoutExpedition,
  getTile,
  getHousingCap,
  getFreeWorkers,
  hasTech,
  saveGame,
  loadGame,
  pushToast,
  WEATHER_TYPES,
  getJourneyProgress,
} from './sim.js';
import { Camera } from './camera.js';
import { Renderer3D } from './render3d.js';
import { MapRenderer } from './map-render.js';
import { sfx } from './audio.js';
import { renderIcon } from './icons.js';

const gameCanvas = document.getElementById('game-canvas');
const mapCanvas = document.getElementById('map-canvas');
const camera = new Camera();
const renderer = new Renderer3D(gameCanvas, camera);
const mapRenderer = new MapRenderer(mapCanvas);

window.__WANDERKOLOSS_STATS__ = () => renderer.getRenderStats();

let state = createInitialState();
let started = false;
let activeCat = 'housing';

// UI refs
const resBar = document.getElementById('res-bar');
const popBadge = document.getElementById('pop-badge');
const happyBadge = document.getElementById('happy-badge');
const dayBadge = document.getElementById('day-badge');
const biomeBadge = document.getElementById('biome-badge');
const climateBadge = document.getElementById('climate-badge');
const weatherBadge = document.getElementById('weather-badge');
const journeyBar = document.getElementById('journey-bar');
const journeyFill = document.getElementById('journey-fill');
const journeyLabel = document.getElementById('journey-label');
const giantPanel = document.getElementById('giant-panel');
const btnGiantToggle = document.getElementById('btn-giant-toggle');
const giantStateBadge = document.getElementById('giant-state-badge');
const trustLabel = document.getElementById('trust-label');
const expeditionList = document.getElementById('expedition-list');
const catTabsEl = document.getElementById('cat-tabs');
const buildButtonsEl = document.getElementById('build-buttons');
const toolHintEl = document.getElementById('tool-hint');
const toastBox = document.getElementById('toast-box');

const inspectorPanel = document.getElementById('inspector-panel');
const inspTitle = document.getElementById('insp-title');
const inspDesc = document.getElementById('insp-desc');
const inspWorkers = document.getElementById('insp-workers');
const inspWorkerCount = document.getElementById('insp-worker-count');
const inspCrops = document.getElementById('insp-crops');
const inspCropButtons = document.getElementById('insp-crop-buttons');
const btnInspRepair = document.getElementById('btn-insp-repair');
const btnInspDemolish = document.getElementById('btn-insp-demolish');
const inspClose = document.getElementById('insp-close');

const startModal = document.getElementById('start-modal');
const btnStartNew = document.getElementById('btn-start-new');
const btnStartLoad = document.getElementById('btn-start-load');

const researchModal = document.getElementById('research-modal');
const researchStatus = document.getElementById('research-status');
const researchGrid = document.getElementById('research-grid');
const btnCloseResearch = document.getElementById('btn-close-research');

const endModal = document.getElementById('end-modal');
const endTitle = document.getElementById('end-title');
const endDesc = document.getElementById('end-desc');
const btnEndless = document.getElementById('btn-endless');
const btnRestart = document.getElementById('btn-restart');

const barHp = document.getElementById('bar-hp');
const barHunger = document.getElementById('bar-hunger');
const barFatigue = document.getElementById('bar-fatigue');
const barPoison = document.getElementById('bar-poison');
const barTrust = document.getElementById('bar-trust');

const btnMap = document.getElementById('btn-map');
const btnResearch = document.getElementById('btn-research');
const btnPause = document.getElementById('btn-pause');
const btn1x = document.getElementById('btn-1x');
const btn2x = document.getElementById('btn-2x');
const btnMute = document.getElementById('btn-mute');
const btnSave = document.getElementById('btn-save');

const params = new URLSearchParams(window.location.search);
if (params.get('demo') === '1') {
  started = true;
  startModal.hidden = true;
}
if (params.get('map') === '1') {
  started = true;
  startModal.hidden = true;
  state.view = 'map';
  mapCanvas.hidden = false;
}

if (loadGame()) {
  btnStartLoad.hidden = false;
}

function handleResize() {
  const w = window.innerWidth;
  const h = window.innerHeight;
  renderer.resize(w, h);
  mapRenderer.resize(w, h);
}
window.addEventListener('resize', handleResize);
handleResize();
camera.reset(window.innerHeight > window.innerWidth);

// Category tabs & Build buttons
function renderCategoryTabs() {
  catTabsEl.innerHTML = '';
  for (const c of BUILDING_CATEGORIES) {
    const btn = document.createElement('button');
    btn.className = `cat-tab ${activeCat === c.id ? 'active' : ''}`;
    btn.textContent = `${c.icon} ${c.label}`;
    btn.addEventListener('click', () => {
      activeCat = c.id;
      renderCategoryTabs();
      renderBuildButtons();
    });
    catTabsEl.appendChild(btn);
  }
}

function renderBuildButtons() {
  buildButtonsEl.innerHTML = '';

  if (activeCat === 'tools') {
    const tools = [
      { id: 'inspect', icon: renderIcon('inspect') || '🖐️', name: 'Auswahl/Ernte', cost: 'Klick' },
      { id: 'harvest', icon: renderIcon('harvest') || '🪓', name: 'Abbau/Abriss', cost: '50% Rück' },
    ];
    for (const t of tools) {
      const btn = document.createElement('button');
      btn.className = `build-btn ${state.selectedTool === t.id ? 'active' : ''}`;
      btn.innerHTML = `<span class="b-icon">${t.icon}</span><span>${t.name}</span><span class="b-cost">${t.cost}</span>`;
      btn.addEventListener('click', () => selectTool(t.id));
      buildButtonsEl.appendChild(btn);
    }
    return;
  }

  for (const b of Object.values(BUILDINGS)) {
    if (b.cat !== activeCat) continue;
    const unlocked = hasTech(state, b.tech);
    const costStr = Object.entries(b.cost || {})
      .map(([k, v]) => `<span class="cost-item">${renderIcon(k, 'cost-icon') || RESOURCES[k]?.icon || ''}${v}</span>`)
      .join(' ');
    const btn = document.createElement('button');
    btn.className = `build-btn ${state.selectedTool === b.id ? 'active' : ''} ${unlocked ? '' : 'locked'}`;
    btn.title = unlocked ? b.desc : `Forschung nötig: ${b.name}`;
    btn.innerHTML = `
      <span class="b-icon">${unlocked ? b.icon : renderIcon('lock') || '🔒'}</span>
      <span>${b.name}</span>
      <span class="b-cost">${unlocked ? costStr : 'Forschung'}</span>
    `;
    btn.addEventListener('click', () => {
      if (!unlocked) {
        openResearchModal();
        return;
      }
      selectTool(b.id);
    });
    buildButtonsEl.appendChild(btn);
  }
}

function selectTool(id) {
  state.selectedTool = id;
  renderBuildButtons();
  if (id === 'inspect') {
    toolHintEl.textContent = 'Klicke Gebäude für Arbeiter/Kulturen, Natur zum Sammeln, Kopf zum Streicheln.';
  } else if (id === 'harvest') {
    toolHintEl.textContent = 'Abbau-Modus: Klicke auf Bäume, Sporen, Straßen oder Gebäude.';
  } else if (BUILDINGS[id]) {
    toolHintEl.textContent = `${BUILDINGS[id].icon} ${BUILDINGS[id].name}: ${BUILDINGS[id].desc}`;
  }
}

function syncViewOverlays() {
  const isMap = state.view === 'map';
  mapCanvas.hidden = !isMap;
  btnMap.classList.toggle('active', isMap);
  document.getElementById('giant-panel').hidden = isMap;
  document.getElementById('zoom-controls').hidden = isMap;
  document.getElementById('build-bar').hidden = isMap;
  if (isMap) inspectorPanel.hidden = true;
}

function toggleMapView() {
  state.view = state.view === 'map' ? 'village' : 'map';
  syncViewOverlays();
  sfx.play('click');
}

function openResearchModal() {
  renderResearchModal();
  researchModal.hidden = false;
  sfx.play('click');
}

function renderResearchModal() {
  const active = state.activeResearch;
  const kIcon = renderIcon('knowledge') || '📜';
  if (active) {
    const t = RESEARCH.find((r) => r.id === active.id);
    const pct = Math.round((active.progress / active.total) * 100);
    researchStatus.innerHTML = `Aktiv: ${t?.icon || ''} ${t?.name || ''} (${pct}%) – Wissen verfügbar: ${kIcon} ${Math.floor(state.resources.knowledge || 0)}`;
  } else {
    researchStatus.innerHTML = `Wissen verfügbar: ${kIcon} ${Math.floor(state.resources.knowledge || 0)} – Wähle eine Technologie (benötigt Arbeiter in der Forschungsstation).`;
  }

  researchGrid.innerHTML = '';
  for (const tech of RESEARCH) {
    const done = hasTech(state, tech.id);
    const isAct = active && active.id === tech.id;
    const card = document.createElement('div');
    card.className = `tech-card ${done ? 'done' : isAct ? 'active' : ''}`;
    card.innerHTML = `
      <div class="tech-head">
        <span>${tech.icon} ${tech.name}</span>
        <span>${done ? renderIcon('check') || '✅' : `${kIcon} ${tech.cost}`}</span>
      </div>
      <div class="tech-desc">${tech.desc}</div>
    `;
    if (!done && !isAct) {
      const btn = document.createElement('button');
      btn.className = 'secondary-btn';
      btn.innerHTML = `Erforschen (${kIcon} ${tech.cost})`;
      btn.addEventListener('click', () => {
        if (startResearch(state, tech.id)) {
          sfx.play('research');
          renderResearchModal();
        }
      });
      card.appendChild(btn);
    }
    researchGrid.appendChild(card);
  }
}

// Speed & Controls
function setSpeed(s) {
  state.speed = s;
  btnPause.classList.toggle('active', s === 0);
  btn1x.classList.toggle('active', s === 1);
  btn2x.classList.toggle('active', s === 2);
}

btnMap.addEventListener('click', toggleMapView);
btnResearch.addEventListener('click', openResearchModal);
btnCloseResearch.addEventListener('click', () => (researchModal.hidden = true));
btnPause.addEventListener('click', () => setSpeed(0));
btn1x.addEventListener('click', () => setSpeed(1));
btn2x.addEventListener('click', () => setSpeed(2));

btnMute.innerHTML = renderIcon('soundOn') || '🔊';
btnMute.addEventListener('click', () => {
  sfx.muted = !sfx.muted;
  btnMute.innerHTML = renderIcon(sfx.muted ? 'soundOff' : 'soundOn') || (sfx.muted ? '🔇' : '🔊');
});

btnSave.addEventListener('click', () => {
  if (saveGame(state)) pushToast(state, 'Spielstand gespeichert!', 'good');
});

document.getElementById('btn-zoom-in').addEventListener('click', () => camera.zoomBy(1.22));
document.getElementById('btn-zoom-out').addEventListener('click', () => camera.zoomBy(0.82));
document.getElementById('btn-zoom-reset').addEventListener('click', () =>
  camera.reset(window.innerHeight > window.innerWidth)
);

if (btnGiantToggle && giantPanel) {
  btnGiantToggle.addEventListener('click', () => {
    const collapsed = giantPanel.classList.toggle('collapsed');
    btnGiantToggle.setAttribute('aria-expanded', String(!collapsed));
    btnGiantToggle.textContent = collapsed ? '▸' : '▾';
    sfx.play('click');
  });
}

// Keyboard shortcuts
window.addEventListener('keydown', (e) => {
  if (!started) return;
  if (e.key === 'm' || e.key === 'M') toggleMapView();
  else if (e.key === 't' || e.key === 'T') {
    if (researchModal.hidden) openResearchModal();
    else researchModal.hidden = true;
  } else if (e.key === 'Escape') {
    researchModal.hidden = true;
    state.selectedTile = null;
    selectTool('inspect');
  } else if (e.key === ' ') {
    e.preventDefault();
    setSpeed(state.speed === 0 ? 1 : 0);
  }
});

// Start / End buttons
btnStartNew.addEventListener('click', () => {
  state = createInitialState();
  started = true;
  startModal.hidden = true;
  selectTool('inspect');
  sfx.play('horn');
});

btnStartLoad.addEventListener('click', () => {
  const loaded = loadGame();
  if (loaded) state = loaded;
  started = true;
  startModal.hidden = true;
  selectTool('inspect');
  setSpeed(state.speed || 1);
});

btnEndless.addEventListener('click', () => {
  state.endless = true;
  state.status = 'playing';
  endModal.hidden = true;
  pushToast(state, 'Endlos-Modus aktiviert!', 'good');
});

btnRestart.addEventListener('click', () => {
  state = createInitialState();
  endModal.hidden = true;
  state.view = 'village';
  mapCanvas.hidden = true;
  selectTool('inspect');
  setSpeed(1);
});

// Giant commands
for (const btn of document.querySelectorAll('.cmd-btn')) {
  btn.addEventListener('click', () => {
    const res = issueGiantCommand(state, btn.dataset.cmd);
    if (res.ok && res.sound) sfx.play(res.sound);
  });
}

// Inspector buttons
inspClose.addEventListener('click', () => (state.selectedTile = null));
document.getElementById('btn-worker-minus').addEventListener('click', () => {
  if (state.selectedTile) adjustWorkers(state, state.selectedTile.c, state.selectedTile.r, -1);
});
document.getElementById('btn-worker-plus').addEventListener('click', () => {
  if (state.selectedTile) adjustWorkers(state, state.selectedTile.c, state.selectedTile.r, 1);
});
btnInspRepair.addEventListener('click', () => {
  if (state.selectedTile && repairBuilding(state, state.selectedTile.c, state.selectedTile.r)) {
    sfx.play('build');
  }
});
btnInspDemolish.addEventListener('click', () => {
  if (state.selectedTile && demolishTile(state, state.selectedTile.c, state.selectedTile.r)) {
    sfx.play('harvest');
  }
});

// Pointer drag / pan / click on Village Canvas
let isDragging = false;
let dragMoved = false;
let lastPtr = { x: 0, y: 0 };

gameCanvas.addEventListener('wheel', (e) => {
  e.preventDefault();
  camera.zoomBy(e.deltaY < 0 ? 1.12 : 0.89);
}, { passive: false });

gameCanvas.addEventListener('pointerdown', (e) => {
  isDragging = true;
  dragMoved = false;
  lastPtr = { x: e.clientX, y: e.clientY };
});

gameCanvas.addEventListener('pointermove', (e) => {
  const rect = gameCanvas.getBoundingClientRect();
  renderer.hoverTile = renderer.screenToTile(e.clientX - rect.left, e.clientY - rect.top);

  if (isDragging) {
    const dx = e.clientX - lastPtr.x;
    const dy = e.clientY - lastPtr.y;
    if (Math.hypot(dx, dy) > 4) dragMoved = true;
    if (dragMoved) camera.panBy(dx, dy);
    lastPtr = { x: e.clientX, y: e.clientY };
  }
});

window.addEventListener('pointerup', (e) => {
  if (!isDragging) return;
  isDragging = false;
  if (dragMoved || !started || state.view !== 'village' || state.status !== 'playing') return;

  const rect = gameCanvas.getBoundingClientRect();
  const sx = e.clientX - rect.left;
  const sy = e.clientY - rect.top;

  // Direct click on giant's head pets him!
  if (renderer.isClickOnGiantHead(sx, sy)) {
    const res = petGiant(state);
    if (res.ok && res.sound) sfx.play(res.sound);
    return;
  }

  const hit = renderer.screenToTile(sx, sy);
  if (hit) {
    const res = interactTile(state, hit.c, hit.r);
    if (res.ok && res.sound) sfx.play(res.sound);
  }
});

// Map Canvas click
mapCanvas.addEventListener('pointerdown', (e) => {
  if (!started || state.view !== 'map') return;
  const rect = mapCanvas.getBoundingClientRect();
  const hit = mapRenderer.hitTest(e.clientX - rect.left, e.clientY - rect.top);
  if (!hit) return;
  if (hit.type === 'node') {
    if (selectMapBranch(state, hit.nodeId)) sfx.play('horn');
  } else if (hit.type === 'poi') {
    if (launchScoutExpedition(state, hit.nodeId, hit.poiId)) sfx.play('build');
  }
});

let lastEndShown = null;
let lastUnlockedCount = 0;

function syncInspector() {
  if (!state.selectedTile || state.view !== 'village') {
    inspectorPanel.hidden = true;
    return;
  }
  const tile = getTile(state, state.selectedTile.c, state.selectedTile.r);
  if (!tile || !tile.building) {
    inspectorPanel.hidden = true;
    return;
  }
  const b = tile.building;
  const def = BUILDINGS[b.id];
  if (!def) {
    inspectorPanel.hidden = true;
    return;
  }

  inspectorPanel.hidden = false;
  inspTitle.textContent = `${def.icon} ${def.name}${b.built ? '' : ' (Bau)'}`;
  inspDesc.textContent = b.damaged
    ? '⚠️ Durch Giganten-Wut beschädigt! Repariere das Gebäude.'
    : def.desc;

  if (b.built && def.maxWorkers > 0) {
    inspWorkers.hidden = false;
    inspWorkerCount.textContent = `${b.workers}/${def.maxWorkers} (Frei: ${getFreeWorkers(state)})`;
  } else {
    inspWorkers.hidden = true;
  }

  if (b.built && def.isFarm) {
    inspCrops.hidden = false;
    inspCropButtons.innerHTML = '';
    for (const crop of Object.values(CROPS)) {
      const unlocked = hasTech(state, crop.tech);
      const btn = document.createElement('button');
      btn.className = `crop-btn ${b.crop === crop.id ? 'active' : ''}`;
      btn.textContent = `${unlocked ? crop.icon : '🔒'} ${crop.name}`;
      btn.disabled = !unlocked;
      btn.addEventListener('click', () => {
        setFarmCrop(state, tile.c, tile.r, crop.id);
        sfx.play('click');
      });
      inspCropButtons.appendChild(btn);
    }
  } else {
    inspCrops.hidden = true;
  }

  btnInspRepair.hidden = !b.damaged;
}

function syncHud() {
  resBar.innerHTML = HUD_RESOURCES.map(
    (k) =>
      `<span class="res-chip" title="${RESOURCES[k].label}">${renderIcon(k) || RESOURCES[k].icon}<span>${Math.floor(state.resources[k] || 0)}</span></span>`
  ).join('');

  const sick = state.villagers.filter((v) => v.sick).length;
  const free = getFreeWorkers(state);
  popBadge.innerHTML = `${renderIcon('villagers') || '👥'}<span>${state.villagers.length}/${getHousingCap(state)} (Frei:${free}${sick ? ` 🤒${sick}` : ''})</span>`;
  const happyKey = state.happiness >= 65 ? 'happiness' : state.happiness >= 40 ? 'happinessMid' : 'happinessLow';
  happyBadge.innerHTML = `${renderIcon(happyKey) || '😊'}<span>${state.happiness}%</span>`;
  dayBadge.innerHTML = `${renderIcon('day') || ''}<span>${state.endless ? `Tag ${state.day}` : `Tag ${state.day}/${TARGET_DAYS}`}</span>`;

  const b = BIOMES[state.biome] || BIOMES.grassland;
  biomeBadge.innerHTML = `${renderIcon(state.biome) || b.icon}<span>${b.name}</span>`;
  biomeBadge.title = b.desc;
  climateBadge.textContent = `${b.tempLabel} • Feuchte ${Math.round(b.humidityMult * 100)}%`;

  if (weatherBadge) {
    const wType = state.weather?.type || 'clear';
    const wMeta = WEATHER_TYPES[wType] || WEATHER_TYPES.clear;
    weatherBadge.dataset.weather = wType;
    weatherBadge.textContent = `${wMeta.icon} ${state.weather?.label || wMeta.label}`;
    weatherBadge.title = wMeta.desc;
  }

  if (journeyBar && journeyFill && journeyLabel) {
    const pct = Math.round(Math.max(0, Math.min(1, getJourneyProgress(state))) * 100);
    journeyFill.style.width = `${pct}%`;
    journeyBar.setAttribute('aria-valuenow', String(pct));
    journeyLabel.textContent = `Zuflucht ${pct}%`;
  }

  // Giant status
  const g = state.giant;
  const stateLabels = {
    walking: 'Läuft',
    sleeping: 'Schläft',
    lying: 'Liegt',
    eating: 'Frisst',
    sprinting: 'Rennt',
  };
  giantStateBadge.textContent = stateLabels[g.state] || 'Läuft';

  const tInfo = getTrustLevel(g.trust);
  trustLabel.textContent = `${tInfo.label} (${Math.round(g.trust)}%)`;
  trustLabel.style.color = tInfo.color;

  barHp.style.width = `${Math.round(g.hp)}%`;
  barHunger.style.width = `${Math.round(g.hunger)}%`;
  barFatigue.style.width = `${Math.round(g.fatigue)}%`;
  barPoison.style.width = `${Math.round(g.poison)}%`;
  barTrust.style.width = `${Math.round(g.trust)}%`;

  // Expeditions
  const exps = state.worldMap.activeExpeditions || [];
  expeditionList.innerHTML = exps
    .map((e) => `<div class="exp-item"><span>${e.icon} ${e.name}</span><span>${Math.ceil(e.remaining)}s</span></div>`)
    .join('');

  // Toasts
  toastBox.innerHTML = state.toasts
    .map((t) => `<div class="toast ${t.type}">${t.text}</div>`)
    .join('');

  // Refresh build buttons if new tech unlocked
  if (state.unlockedTech.length !== lastUnlockedCount) {
    lastUnlockedCount = state.unlockedTech.length;
    renderBuildButtons();
    if (!researchModal.hidden) renderResearchModal();
  } else if (!researchModal.hidden && state.activeResearch) {
    renderResearchModal();
  }

  syncInspector();

  // Win / Loss
  if (state.status !== 'playing' && lastEndShown !== state.status) {
    lastEndShown = state.status;
    if (state.status === 'won') {
      endTitle.textContent = '🌿 Grüne Zuflucht erreicht!';
      endDesc.textContent = `Dein Dorf und der Wanderkoloss haben die Reise überstanden!`;
      btnEndless.hidden = false;
    } else {
      endTitle.textContent = '💀 Reise gescheitert';
      endDesc.textContent = state.lossReason || 'Dein Dorf hat nicht überlebt.';
      btnEndless.hidden = true;
    }
    endModal.hidden = false;
  } else if (state.status === 'playing') {
    lastEndShown = null;
  }
}

renderCategoryTabs();
renderBuildButtons();
syncViewOverlays();

let lastTime = performance.now();
let hudTimer = 0;

function loop(now) {
  const dt = Math.min(0.05, (now - lastTime) / 1000);
  lastTime = now;

  camera.update(dt);
  if (started) {
    stepSimulation(state, dt);
  }

  if (state.view === 'map') {
    mapRenderer.render(state, now / 1000);
  } else {
    renderer.render(state, now / 1000);
  }

  hudTimer += dt;
  if (hudTimer >= 0.16) {
    hudTimer = 0;
    syncHud();
  }

  requestAnimationFrame(loop);
}

syncHud();
requestAnimationFrame(loop);
