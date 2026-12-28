const BIOME_POOL = ['grassland', 'mountains', 'desert', 'jungle', 'ruins'];

const POI_TEMPLATES = [
  {
    type: 'survivors',
    name: 'Verlassenes Lager',
    icon: '⛺',
    duration: 18,
    desc: 'Überlebende suchen Schutz auf dem Giganten.',
    reward: { villagers: 2, berries: 10 },
  },
  {
    type: 'oasis',
    name: 'Verborgene Oase',
    icon: '🌴',
    duration: 16,
    desc: 'Klares Wasser und Heilkräuter.',
    reward: { water: 24, herbs: 8 },
  },
  {
    type: 'shrine',
    name: 'Alter Schrein',
    icon: '📜',
    duration: 20,
    desc: 'Aufzeichnungen der alten Welt (+Wissen).',
    reward: { knowledge: 10, slabs: 6 },
  },
  {
    type: 'ruins',
    name: 'Überwucherte Ruine',
    icon: '🏛️',
    duration: 22,
    desc: 'Wertvolle Bretter, Steinplatten und Wissen.',
    reward: { planks: 12, slabs: 12, knowledge: 6 },
  },
  {
    type: 'grove',
    name: 'Pilz-Hain',
    icon: '🍄',
    duration: 15,
    desc: 'Frisches Futter für den Giganten & Holz.',
    reward: { onbuFood: 14, wood: 14 },
  },
  {
    type: 'quarry_site',
    name: 'Geröllfeld',
    icon: '🪨',
    duration: 16,
    desc: 'Reichlich Stein und Bauholz.',
    reward: { stone: 20, wood: 12 },
  },
];

export function createWorldMap() {
  const cols = 8;
  const nodes = [];
  let idCounter = 1;

  // Build layered graph (col 0 = start, col 7 = sanctuary)
  const layers = [];
  for (let col = 0; col < cols; col++) {
    const count = col === 0 || col === cols - 1 ? 1 : col % 2 === 1 ? 2 : 3;
    const layer = [];
    for (let i = 0; i < count; i++) {
      const yFrac = count === 1 ? 0.5 : 0.22 + (i / (count - 1)) * 0.56;
      const xFrac = 0.08 + (col / (cols - 1)) * 0.84;
      let biome = 'grassland';
      if (col === 0) biome = 'grassland';
      else if (col === cols - 1) biome = 'grassland';
      else if (col === 1) biome = i === 0 ? 'mountains' : 'desert';
      else biome = BIOME_POOL[(col * 2 + i + Math.floor(Math.random() * 2)) % BIOME_POOL.length];

      const node = {
        id: `n${idCounter++}`,
        col,
        x: xFrac,
        y: yFrac + (col > 0 && col < cols - 1 ? (Math.random() - 0.5) * 0.07 : 0),
        biome,
        isSanctuary: col === cols - 1,
        next: [],
        pois: [],
      };

      // Attach 1-2 scavenge POIs near non-start nodes
      if (col > 0 && col < cols - 1) {
        const poiCount = Math.random() < 0.55 ? 2 : 1;
        for (let p = 0; p < poiCount; p++) {
          const tpl = POI_TEMPLATES[Math.floor(Math.random() * POI_TEMPLATES.length)];
          node.pois.push({
            id: `p${node.id}_${p}`,
            ...tpl,
            ox: (p === 0 ? -0.025 : 0.028) + (Math.random() - 0.5) * 0.015,
            oy: p === 0 ? -0.095 : 0.095,
            looted: false,
            scouting: false,
            timer: 0,
          });
        }
      }

      nodes.push(node);
      layer.push(node);
    }
    layers.push(layer);
  }

  // Connect layers forward
  for (let col = 0; col < cols - 1; col++) {
    const cur = layers[col];
    const nxt = layers[col + 1];
    for (let i = 0; i < cur.length; i++) {
      const a = cur[i];
      // Connect to closest 1-2 nodes in next layer
      const sorted = [...nxt].sort((u, v) => Math.abs(u.y - a.y) - Math.abs(v.y - a.y));
      a.next.push(sorted[0].id);
      if (sorted[1] && (cur.length <= nxt.length || Math.random() < 0.65)) {
        a.next.push(sorted[1].id);
      }
    }
    // Ensure every node in nxt has at least one parent
    for (const b of nxt) {
      const hasParent = cur.some((a) => a.next.includes(b.id));
      if (!hasParent) {
        const closest = [...cur].sort((u, v) => Math.abs(u.y - b.y) - Math.abs(v.y - b.y))[0];
        closest.next.push(b.id);
      }
    }
  }

  return {
    nodes,
    currentNodeId: nodes[0].id,
    targetNodeId: nodes[0].next[0] || null,
    chosenNextId: null, // set by player via Hornblower at forks
    segmentProgress: 0, // 0..1 between currentNodeId and targetNodeId
    activeExpeditions: [], // { poiId, nodeId, name, icon, remaining, total, reward }
  };
}

export function getMapNode(worldMap, id) {
  return worldMap.nodes.find((n) => n.id === id) || null;
}

export function getCurrentGiantMapPos(worldMap) {
  const cur = getMapNode(worldMap, worldMap.currentNodeId);
  const tgt = getMapNode(worldMap, worldMap.targetNodeId);
  if (!cur) return { x: 0.1, y: 0.5 };
  if (!tgt) return { x: cur.x, y: cur.y };
  const t = Math.max(0, Math.min(1, worldMap.segmentProgress || 0));
  return {
    x: cur.x + (tgt.x - cur.x) * t,
    y: cur.y + (tgt.y - cur.y) * t,
  };
}
