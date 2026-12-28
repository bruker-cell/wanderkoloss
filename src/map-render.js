import { BIOMES } from './config.js';
import { getMapNode, getCurrentGiantMapPos } from './worldmap.js';

export class MapRenderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.width = 1280;
    this.height = 720;
    this.hitTargets = []; // { type: 'node' | 'poi', x, y, r, nodeId, poiId }
  }

  resize(w, h) {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.width = w;
    this.height = h;
    this.canvas.width = Math.floor(w * dpr);
    this.canvas.height = Math.floor(h * dpr);
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  hitTest(sx, sy) {
    for (const t of this.hitTargets) {
      if (Math.hypot(sx - t.x, sy - t.y) <= t.r) return t;
    }
    return null;
  }

  render(state, nowSec) {
    const ctx = this.ctx;
    const w = this.width;
    const h = this.height;
    const wm = state.worldMap;
    this.hitTargets = [];

    // Warm parchment background
    const bg = ctx.createRadialGradient(w * 0.5, h * 0.5, 40, w * 0.5, h * 0.5, Math.max(w, h) * 0.7);
    bg.addColorStop(0, '#e8dcc0');
    bg.addColorStop(1, '#c7b38b');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    // Subtle map grid lines
    ctx.strokeStyle = 'rgba(92, 74, 48, 0.12)';
    ctx.lineWidth = 1;
    for (let x = 0; x < w; x += 64) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, h);
      ctx.stroke();
    }
    for (let y = 0; y < h; y += 64) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(w, y);
      ctx.stroke();
    }

    const padX = w * 0.06;
    const padY = h * 0.16;
    const mapW = w - padX * 2;
    const mapH = h - padY * 2;
    const toPx = (nx, ny) => ({ x: padX + nx * mapW, y: padY + ny * mapH });

    const curNode = getMapNode(wm, wm.currentNodeId);
    const gPos = getCurrentGiantMapPos(wm);
    const gPx = toPx(gPos.x, gPos.y);

    // Scout range circle around Giant
    ctx.strokeStyle = 'rgba(54, 128, 148, 0.32)';
    ctx.setLineDash([6, 6]);
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(gPx.x, gPx.y, 0.28 * Math.min(mapW, mapH), 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);

    // Draw edges
    for (const node of wm.nodes) {
      const a = toPx(node.x, node.y);
      for (const nextId of node.next) {
        const nb = getMapNode(wm, nextId);
        if (!nb) continue;
        const b = toPx(nb.x, nb.y);
        const isActiveEdge = node.id === wm.currentNodeId && nextId === wm.targetNodeId;
        ctx.strokeStyle = isActiveEdge ? '#b85b2c' : 'rgba(94, 74, 48, 0.42)';
        ctx.lineWidth = isActiveEdge ? 4.5 : 2.5;
        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(b.x, b.y);
        ctx.stroke();
      }
    }

    // Draw nodes & POIs
    for (const node of wm.nodes) {
      const p = toPx(node.x, node.y);
      const b = BIOMES[node.biome] || BIOMES.grassland;
      const isNextOption = curNode && curNode.next.includes(node.id);
      const isTarget = node.id === wm.targetNodeId;
      const radius = node.isSanctuary ? 26 : 20;

      // Highlight selectable fork options
      if (isNextOption) {
        const pulse = 1 + Math.sin(nowSec * 4) * 0.1;
        ctx.strokeStyle = isTarget ? '#b85b2c' : '#2f7a56';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(p.x, p.y, (radius + 6) * pulse, 0, Math.PI * 2);
        ctx.stroke();
      }

      ctx.fillStyle = b.mapColor;
      ctx.beginPath();
      ctx.arc(p.x, p.y, radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#3d3121';
      ctx.lineWidth = 2;
      ctx.stroke();

      ctx.font = '16px system-ui';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(node.isSanctuary ? '🌿' : b.icon, p.x, p.y);

      ctx.font = 'bold 11px system-ui';
      ctx.fillStyle = '#33281a';
      ctx.fillText(node.isSanctuary ? 'Zuflucht' : b.name, p.x, p.y + radius + 11);

      if (isNextOption) {
        this.hitTargets.push({ type: 'node', x: p.x, y: p.y, r: radius + 10, nodeId: node.id });
      }

      // Draw scavenge POIs
      for (const poi of node.pois) {
        const pp = toPx(node.x + poi.ox, node.y + poi.oy);
        const inRange = Math.hypot(node.x + poi.ox - gPos.x, node.y + poi.oy - gPos.y) <= 0.28;
        ctx.fillStyle = poi.looted ? 'rgba(90,80,68,0.4)' : poi.scouting ? '#d99a3b' : '#2c6c78';
        ctx.beginPath();
        ctx.arc(pp.x, pp.y, 13, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = inRange && !poi.looted ? '#ffe891' : '#3d3121';
        ctx.lineWidth = inRange && !poi.looted ? 2.5 : 1.5;
        ctx.stroke();

        ctx.font = '13px system-ui';
        ctx.fillText(poi.looted ? '✓' : poi.icon, pp.x, pp.y);

        if (!poi.looted && !poi.scouting) {
          this.hitTargets.push({ type: 'poi', x: pp.x, y: pp.y, r: 17, nodeId: node.id, poiId: poi.id });
        }
      }
    }

    // Giant Marker
    ctx.fillStyle = '#2d4731';
    ctx.beginPath();
    ctx.arc(gPx.x, gPx.y, 16, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#ffe58f';
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.font = '17px system-ui';
    ctx.fillText('🦕', gPx.x, gPx.y);

    // Map Legend Banner
    ctx.fillStyle = 'rgba(42, 34, 24, 0.86)';
    ctx.fillRect(w * 0.5 - 230, h - 54, 460, 38);
    ctx.fillStyle = '#f5ebd6';
    ctx.font = '12px system-ui';
    ctx.textAlign = 'center';
    ctx.fillText(
      'Klicke auf einen nächsten Knoten (mit Hornbläser) oder einen Ort im Kreis (mit Spähturm).',
      w * 0.5,
      h - 35
    );
  }
}
