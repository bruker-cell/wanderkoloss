import assert from 'node:assert/strict';
import {
  createInitialState,
  interactTile,
  stepSimulation,
  adjustWorkers,
  setFarmCrop,
  petGiant,
  startResearch,
  upgradeBuilding,
  getActiveAlerts,
  getTile,
} from '../../src/sim.js';

// 1. Initial state & 28x16 organic back
const state = createInitialState();
assert.equal(state.tiles.length, 28 * 16);
assert.equal(state.villagers.length, 8);
assert.ok(state.worldMap.nodes.length >= 10, 'World map should have nodes');

// 2. Building creates construction site, then finishes via stepSimulation
state.selectedTool = 'farm';
const placeRes = interactTile(state, 14, 9);
assert.equal(placeRes.ok, true, 'Should place farm construction site');
const farmTile = getTile(state, 14, 9);
assert.equal(farmTile.building.built, false, 'Starts as construction site');

for (let i = 0; i < 200; i++) stepSimulation(state, 0.1);
assert.equal(farmTile.building.built, true, 'Farm finishes building');

// 3. Worker assignment & crop selection
assert.equal(adjustWorkers(state, 14, 9, 1), true, 'Should assign extra worker');
assert.equal(setFarmCrop(state, 14, 9, 'mushrooms'), true, 'Should switch crop to mushrooms');
assert.equal(farmTile.building.crop, 'mushrooms');

// 4. Petting increases trust
const trustBefore = state.giant.trust;
const petRes = petGiant(state);
assert.equal(petRes.ok, true);
assert.ok(state.giant.trust > trustBefore, 'Petting should raise trust');

// 5. Research unlocks technology
state.resources.knowledge = 20;
assert.equal(startResearch(state, 'extraction'), true, 'Should start extraction research');
for (let i = 0; i < 550; i++) stepSimulation(state, 0.05);
assert.ok(state.unlockedTech.includes('extraction'), 'Extraction tech unlocked');

// 6. Parasite building lowers trust on placement
const trustPreParasite = state.giant.trust;
state.resources.planks = 20;
state.resources.stone = 20;
state.selectedTool = 'blood_extractor';
const paraRes = interactTile(state, 16, 9);
assert.equal(paraRes.ok, true);
assert.ok(state.giant.trust < trustPreParasite, 'Blood extractor should reduce trust');

// 7. Harvest order marking: 1st click marks, villager walks over & harvests; 2nd click overrides
state.selectedTool = 'inspect';
const featTiles = state.tiles.filter((t) => !t.blocked && !t.building && (t.feature === 'tree' || t.feature === 'rock' || t.feature === 'berry'));
assert.ok(featTiles.length >= 2, 'Should have at least 2 natural feature tiles');
const featA = featTiles[0];
const featB = featTiles[1];
const markA = interactTile(state, featA.c, featA.r);
assert.equal(markA.ok, true);
assert.equal(featA.markedHarvest, true, 'First click marks feature for villagers');
assert.ok(featA.feature !== null, 'First click does not remove feature immediately');

// Place a healthy villager nearby so walking + harvesting completes reliably
state.villagers[0].sick = false;
state.villagers[0].x = featA.c;
state.villagers[0].y = featA.r;
state.villagers[0].wait = 0;
for (let i = 0; i < 120 && featA.feature !== null; i++) stepSimulation(state, 0.05);
assert.equal(featA.feature, null, 'Villager should harvest marked feature');
assert.equal(featA.markedHarvest, false, 'Harvest clears marker');

// Second click on marked tile harvests immediately
interactTile(state, featB.c, featB.r);
assert.equal(featB.markedHarvest, true);
const instantRes = interactTile(state, featB.c, featB.r);
assert.equal(instantRes.ok, true);
assert.equal(featB.feature, null, 'Second click harvests immediately');

// 8. In-place upgrade: built tent -> hut construction site
const tentTile = state.tiles.find((t) => t.building && t.building.built && t.building.id === 'tent');
assert.ok(tentTile, 'Starter village should contain a tent');
state.unlockedTech.push('huts');
state.resources.planks = 20;
state.resources.slabs = 20;
const upRes = upgradeBuilding(state, tentTile.c, tentTile.r);
assert.equal(upRes.ok, true, 'Tent should upgrade to hut');
assert.equal(upRes.sound, 'upgrade');
assert.equal(tentTile.building.id, 'hut');
assert.equal(tentTile.building.built, false, 'Upgraded hut starts as construction site');

// 9. Active alerts detect parasite & spore hazards
const alertTile = state.tiles.find((t) => !t.blocked && !t.building && !t.feature);
assert.ok(alertTile, 'Should find open tile for parasite alert test');
alertTile.feature = 'parasite';
const alerts = getActiveAlerts(state);
assert.ok(alerts.some((a) => a.type === 'parasite' && a.severity === 'bad'), 'Alert pill reports parasite');
alertTile.feature = 'spore';
const sporeAlerts = getActiveAlerts(state);
assert.ok(sporeAlerts.some((a) => a.type === 'spore'), 'Alert pill reports spore');
alertTile.feature = null;

// 10. 4x speed stability (no NaN, advances time properly)
const distBefore4x = state.distance;
state.speed = 4;
for (let i = 0; i < 60; i++) stepSimulation(state, 0.05);
assert.ok(Number.isFinite(state.distance) && state.distance > distBefore4x, '4x speed advances distance cleanly');
assert.ok(Number.isFinite(state.giant.hp) && Number.isFinite(state.giant.trust), '4x speed keeps vitals finite');

console.log('ALL_SIM_TESTS_PASSED');
