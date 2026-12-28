import assert from 'node:assert/strict';
import {
  createInitialState,
  interactTile,
  stepSimulation,
  adjustWorkers,
  setFarmCrop,
  petGiant,
  startResearch,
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
for (let i = 0; i < 250; i++) stepSimulation(state, 0.1);
assert.ok(state.unlockedTech.includes('extraction'), 'Extraction tech unlocked');

// 6. Parasite building lowers trust on placement
const trustPreParasite = state.giant.trust;
state.resources.planks = 20;
state.resources.stone = 20;
state.selectedTool = 'blood_extractor';
const paraRes = interactTile(state, 16, 9);
assert.equal(paraRes.ok, true);
assert.ok(state.giant.trust < trustPreParasite, 'Blood extractor should reduce trust');

console.log('ALL_SIM_TESTS_PASSED');
