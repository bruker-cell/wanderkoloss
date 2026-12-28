import { GRID_COLS, GRID_ROWS, BIOMES, BUILDINGS, CROPS } from './config.js';

export class Renderer {
  constructor(canvas, camera) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.camera = camera;
    this.width = 1280;
    this.height = 720;
    this.baseTileW = 44;
    this.baseTileH = 22;
    this.bobY = 0;
    this.shakeX = 0;
    this.hoverTile = null;
    this.headScreenPos = { x: 0, y: 0, r: 40 };

    this.particles = [];
    for (let i = 0; i < 48; i++) {
      this.particles.push({
        x: Math.random(),
        y: Math.random(),
        s: 0.4 + Math.random() * 1.3,
        phase: Math.random() * Math.PI * 2,
      });
    }
    this.stars = [];
    for (let i = 0; i < 42; i++) {
      this.stars.push({
        x: Math.random(),
        y: Math.random() * 0.48,
        r: 0.8 + Math.random() * 1.4,
        tw: Math.random() * Math.PI * 2,
      });
    }
  }

  resize(w, h) {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.width = w;
    this.height = h;
    this.canvas.width = Math.floor(w * dpr);
    this.canvas.height = Math.floor(h * dpr);
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  getOrigin() {
    const tw = this.baseTileW * this.camera.zoom;
    const th = this.baseTileH * this.camera.zoom;
    const cx = this.width * 0.5 + this.camera.x * this.camera.zoom + this.shakeX;
    const cy = this.height * 0.47 + this.camera.y * this.camera.zoom + this.bobY;
    // Shift so center of grid (14, 8) sits at (cx, cy)
    const ox = cx - (GRID_COLS * 0.5 - GRID_ROWS * 0.5) * (tw * 0.5);
    const oy = cy - (GRID_COLS * 0.5 + GRID_ROWS * 0.5) * (th * 0.5);
    return { ox, oy, tw, th };
  }

  tileToScreen(c, r) {
    const { ox, oy, tw, th } = this.getOrigin();
    return {
      x: ox + (c - r) * (tw * 0.5),
      y: oy + (c + r) * (th * 0.5),
    };
  }

  screenToTile(sx, sy) {
    const { ox, oy, tw, th } = this.getOrigin();
    const dx = sx - ox;
    const dy = sy - oy;
    const hw = tw * 0.5;
    const hh = th * 0.5;
    const c = Math.floor((dx / hw + dy / hh) * 0.5);
    const r = Math.floor((dy / hh - dx / hw) * 0.5);
    if (c < 0 || c >= GRID_COLS || r < 0 || r >= GRID_ROWS) return null;
    return { c, r };
  }

  isClickOnGiantHead(sx, sy) {
    const h = this.headScreenPos;
    return Math.hypot(sx - h.x, sy - h.y) <= h.r;
  }

  render(state, nowSec) {
    const ctx = this.ctx;
    const w = this.width;
    const h = this.height;
    const biome = BIOMES[state.biome] || BIOMES.grassland;
    const g = state.giant;

    const isLying = g.state === 'sleeping' || g.state === 'lying';
    const sleepDrop = (isLying ? 26 : 0) * this.camera.zoom;
    this.bobY = Math.sin(g.walkPhase * 2) * (isLying ? 1.5 : 5.5) * this.camera.zoom + sleepDrop;
    this.shakeX = g.shakeTimer > 0 ? Math.sin(nowSec * 42) * 10 * g.shakeTimer : 0;

    // 1. Ghibli Sky, Sun/Moon, Stars, Clouds
    this.drawSky(ctx, w, h, biome, state.timeOfDay, nowSec);

    // 2. Layered Parallax Landscape
    this.drawLandscape(ctx, w, h, biome, state.distance, nowSec);

    // 3. Monumental Giant Body (behind/under village)
    this.drawGiant(ctx, state, nowSec);

    // 4. 28x16 Organic Back Plateau, Roads, Features, Buildings, Villagers
    this.drawVillage(ctx, state, nowSec);

    // 5. Weather, Horn Wave & Pet Hearts
    this.drawWeather(ctx, w, h, biome, nowSec);
    if (state.hornWave > 0) this.drawHornWave(ctx, state);
    if (state.petHearts > 0) this.drawPetHearts(ctx, state);

    // 6. Floating Feedback
    this.drawFloaters(ctx, state);
  }

  drawSky(ctx, w, h, biome, tod, nowSec) {
    const grad = ctx.createLinearGradient(0, 0, 0, h * 0.78);
    grad.addColorStop(0, biome.skyTop);
    grad.addColorStop(0.55, biome.skyMid);
    grad.addColorStop(1, biome.skyBottom);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    // Dusk / Sunset golden warmth
    const dusk = Math.max(0, 1 - Math.abs(tod - 0.72) / 0.14);
    if (dusk > 0.01) {
      ctx.fillStyle = `rgba(235, 130, 70, ${(dusk * 0.28).toFixed(3)})`;
      ctx.fillRect(0, 0, w, h);
    }

    // Night overlay
    const night =
      tod > 0.78
        ? Math.sin(((tod - 0.78) / 0.22) * Math.PI) * 0.56
        : tod < 0.12
          ? (1 - tod / 0.12) * 0.42
          : 0;

    if (night > 0.01) {
      ctx.fillStyle = `rgba(14, 20, 42, ${night.toFixed(3)})`;
      ctx.fillRect(0, 0, w, h);

      // Twinkling stars
      ctx.fillStyle = '#fff9e6';
      for (const st of this.stars) {
        const a = Math.max(0, (night - 0.1) * (0.55 + 0.45 * Math.sin(nowSec * 2 + st.tw)));
        ctx.globalAlpha = a;
        ctx.beginPath();
        ctx.arc(st.x * w, st.y * h, st.r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    }

    // Sun / Moon
    const sunX = w * (0.08 + tod * 0.84);
    const sunY = h * (0.3 - Math.sin(tod * Math.PI) * 0.22);
    const sunR = Math.min(w, h) * 0.036;
    const glow = ctx.createRadialGradient(sunX, sunY, sunR * 0.3, sunX, sunY, sunR * 3.2);
    glow.addColorStop(0, night > 0.22 ? 'rgba(225,238,255,0.85)' : 'rgba(255,244,196,0.92)');
    glow.addColorStop(1, 'rgba(255,244,196,0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(sunX, sunY, sunR * 3.2, 0, Math.PI * 2);
    ctx.fill();

    // Painterly layered Ghibli clouds
    ctx.fillStyle = night > 0.25 ? 'rgba(180, 195, 220, 0.14)' : 'rgba(255, 252, 240, 0.36)';
    for (let i = 0; i < 6; i++) {
      const span = w + 380;
      const cx = (((i * 290 - nowSec * (6 + i * 1.4)) % span) + span) % span - 190;
      const cy = h * (0.09 + (i % 3) * 0.085);
      const r = 34 + (i % 3) * 14;
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.arc(cx + r * 0.85, cy + 5, r * 0.78, 0, Math.PI * 2);
      ctx.arc(cx - r * 0.8, cy + 7, r * 0.7, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  drawLandscape(ctx, w, h, biome, distance) {
    const horizonY = h * 0.73;

    // Layer 1: Far peaks
    ctx.fillStyle = biome.hillFar;
    ctx.beginPath();
    ctx.moveTo(0, h);
    for (let x = 0; x <= w + 36; x += 36) {
      const wx = x + distance * 3.5;
      const y = horizonY - 95 - Math.sin(wx * 0.0038) * 52 - Math.cos(wx * 0.0081) * 24;
      ctx.lineTo(x, y);
    }
    ctx.lineTo(w, h);
    ctx.closePath();
    ctx.fill();

    // Layer 2: Mid hills
    ctx.fillStyle = biome.hillMid;
    ctx.beginPath();
    ctx.moveTo(0, h);
    for (let x = 0; x <= w + 32; x += 32) {
      const wx = x + distance * 7.5;
      const y = horizonY - 40 - Math.sin(wx * 0.006 + 1.4) * 32 - Math.cos(wx * 0.012) * 14;
      ctx.lineTo(x, y);
    }
    ctx.lineTo(w, h);
    ctx.closePath();
    ctx.fill();

    // Layer 3: Near ridge
    ctx.fillStyle = biome.hillNear;
    ctx.beginPath();
    ctx.moveTo(0, h);
    for (let x = 0; x <= w + 28; x += 28) {
      const wx = x + distance * 14;
      const y = horizonY + 4 - Math.sin(wx * 0.009 + 2.1) * 16;
      ctx.lineTo(x, y);
    }
    ctx.lineTo(w, h);
    ctx.closePath();
    ctx.fill();

    // Foreground ground
    ctx.fillStyle = biome.ground;
    ctx.fillRect(0, horizonY + 18, w, h - horizonY);
  }

  drawGiant(ctx, state, nowSec) {
    const g = state.giant;
    const z = this.camera.zoom;
    const center = this.tileToScreen(GRID_COLS * 0.5, GRID_ROWS * 0.5);
    const front = this.tileToScreen(GRID_COLS - 1, GRID_ROWS * 0.48);
    const back = this.tileToScreen(1, GRID_ROWS * 0.52);

    const isLying = g.state === 'sleeping' || g.state === 'lying';
    const stride = isLying ? 0 : Math.sin(g.walkPhase) * 32 * z;
    const strideOpp = -stride;
    const groundY = center.y + (isLying ? 175 : 235) * z;

    ctx.save();

    // Soft ground shadow
    ctx.fillStyle = 'rgba(18, 22, 16, 0.3)';
    ctx.beginPath();
    ctx.ellipse(center.x + 15 * z, groundY + 14 * z, 370 * z, 42 * z, 0, 0, Math.PI * 2);
    ctx.fill();

    // Back Legs
    this.drawLeg(ctx, center.x - 165 * z, center.y + 82 * z, strideOpp, groundY, z, '#515638');
    this.drawLeg(ctx, center.x + 135 * z, center.y + 72 * z, stride, groundY, z, '#515638');

    // Swinging mossy tail (left)
    const wag = Math.sin(nowSec * 1.4) * 20 * z;
    ctx.strokeStyle = '#6c7246';
    ctx.lineWidth = 42 * z;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(back.x + 25 * z, back.y + 52 * z);
    ctx.quadraticCurveTo(
      back.x - 105 * z,
      back.y + 92 * z + wag,
      back.x - 195 * z,
      back.y + 18 * z + wag
    );
    ctx.stroke();

    // Massive Giant Torso beneath the 28x16 plateau
    const torsoGrad = ctx.createLinearGradient(center.x, center.y - 10 * z, center.x, center.y + 185 * z);
    torsoGrad.addColorStop(0, '#8d9957');
    torsoGrad.addColorStop(0.55, '#6c7443');
    torsoGrad.addColorStop(1, '#4c5231');
    ctx.fillStyle = torsoGrad;
    ctx.beginPath();
    ctx.ellipse(center.x + 8 * z, center.y + 78 * z, 355 * z, 132 * z, 0.02, 0, Math.PI * 2);
    ctx.fill();

    // Hanging Ghibli vines & moss strands
    ctx.strokeStyle = '#5a6e3f';
    ctx.lineWidth = 4 * z;
    for (let i = -7; i <= 7; i++) {
      const vx = center.x + i * 44 * z;
      const vy = center.y + 132 * z;
      const sway = Math.sin(nowSec * 1.9 + i * 0.8) * 7 * z;
      ctx.beginPath();
      ctx.moveTo(vx, vy);
      ctx.quadraticCurveTo(vx + sway, vy + 28 * z, vx + sway * 1.5, vy + 52 * z);
      ctx.stroke();
    }

    // Front Legs
    this.drawLeg(ctx, center.x - 210 * z, center.y + 96 * z, stride, groundY + 10 * z, z, '#747c4b');
    this.drawLeg(ctx, center.x + 92 * z, center.y + 90 * z, strideOpp, groundY + 10 * z, z, '#747c4b');

    // Neck & Expressive Onbu Head (right)
    const headNod =
      g.state === 'eating'
        ? 38 * z + Math.sin(nowSec * 6) * 10 * z
        : isLying
          ? 34 * z
          : Math.sin(g.walkPhase * 2 - 0.5) * 9 * z;

    const hx = front.x + 125 * z;
    const hy = front.y + 12 * z + headNod;
    this.headScreenPos = { x: hx + 15 * z, y: hy, r: 78 * z };

    // Neck
    ctx.strokeStyle = '#828d50';
    ctx.lineWidth = 76 * z;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(front.x - 25 * z, front.y + 42 * z);
    ctx.quadraticCurveTo(front.x + 54 * z, front.y + 20 * z, hx - 16 * z, hy + 10 * z);
    ctx.stroke();

    // Head
    ctx.save();
    ctx.translate(hx, hy);
    ctx.rotate(g.state === 'eating' ? 0.24 : 0.05);

    // Dual curved horns
    ctx.fillStyle = '#c9b87a';
    ctx.beginPath();
    ctx.moveTo(-26 * z, -24 * z);
    ctx.lineTo(-52 * z, -74 * z);
    ctx.lineTo(-6 * z, -34 * z);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#b09e64';
    ctx.beginPath();
    ctx.moveTo(-8 * z, -28 * z);
    ctx.lineTo(-24 * z, -66 * z);
    ctx.lineTo(10 * z, -32 * z);
    ctx.closePath();
    ctx.fill();

    // Head skull & snout
    const headGrad = ctx.createLinearGradient(-40 * z, -40 * z, 70 * z, 36 * z);
    headGrad.addColorStop(0, '#b9c965');
    headGrad.addColorStop(1, '#859148');
    ctx.fillStyle = headGrad;
    ctx.beginPath();
    ctx.ellipse(18 * z, 0, 76 * z, 42 * z, 0.08, 0, Math.PI * 2);
    ctx.fill();

    // Beard vines under jaw
    ctx.strokeStyle = '#5c693b';
    ctx.lineWidth = 3.2 * z;
    for (let i = -2; i <= 2; i++) {
      ctx.beginPath();
      ctx.moveTo(i * 14 * z, 30 * z);
      ctx.lineTo(i * 14 * z + Math.sin(nowSec * 2 + i) * 4 * z, 52 * z);
      ctx.stroke();
    }

    // Mouth / smile or angry frown
    ctx.strokeStyle = '#474d2a';
    ctx.lineWidth = 3.5 * z;
    ctx.beginPath();
    ctx.moveTo(10 * z, 20 * z);
    if (g.trust < 25) {
      ctx.quadraticCurveTo(44 * z, 12 * z, 82 * z, 18 * z);
    } else {
      ctx.quadraticCurveTo(48 * z, 28 * z, 82 * z, 10 * z);
    }
    ctx.stroke();

    // Eye
    const blinking = Math.sin(nowSec * 0.85) > 0.97 || isLying;
    if (blinking) {
      ctx.strokeStyle = '#2a3019';
      ctx.lineWidth = 4 * z;
      ctx.beginPath();
      ctx.moveTo(18 * z, -9 * z);
      ctx.lineTo(38 * z, -7 * z);
      ctx.stroke();
    } else {
      ctx.fillStyle = '#232815';
      ctx.beginPath();
      ctx.arc(28 * z, -9 * z, 8.5 * z, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#faf6d7';
      ctx.beginPath();
      ctx.arc(31 * z, -12 * z, 3 * z, 0, Math.PI * 2);
      ctx.fill();
    }

    // Poison glow on head
    if (g.poison > 20) {
      ctx.fillStyle = `rgba(165, 76, 209, ${Math.min(0.45, g.poison / 170)})`;
      ctx.beginPath();
      ctx.ellipse(18 * z, 0, 76 * z, 42 * z, 0.08, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();
    ctx.restore();
  }

  drawLeg(ctx, x, y, stride, groundY, z, color) {
    ctx.strokeStyle = color;
    ctx.lineWidth = 48 * z;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.quadraticCurveTo(x + stride * 0.55, (y + groundY) * 0.5, x + stride, groundY);
    ctx.stroke();
  }

  drawVillage(ctx, state, nowSec) {
    const { tw, th } = this.getOrigin();
    const hw = tw * 0.5;
    const hh = th * 0.5;
    const z = this.camera.zoom;
    const cliffDepth = 12 * z;

    for (let r = 0; r < GRID_ROWS; r++) {
      for (let c = 0; c < GRID_COLS; c++) {
        const tile = state.tiles[r * GRID_COLS + c];
        if (!tile || tile.blocked) continue;
        const p = this.tileToScreen(c, r);
        const isHover = this.hoverTile && this.hoverTile.c === c && this.hoverTile.r === r;
        const isSel = state.selectedTile && state.selectedTile.c === c && state.selectedTile.r === r;

        // Cliff edge only on outer rim tiles
        const southBlocked = r + 1 >= GRID_ROWS || state.tiles[(r + 1) * GRID_COLS + c]?.blocked;
        const eastBlocked = c + 1 >= GRID_COLS || state.tiles[r * GRID_COLS + (c + 1)]?.blocked;

        if (southBlocked) {
          ctx.fillStyle = '#6c5a43';
          ctx.beginPath();
          ctx.moveTo(p.x - hw, p.y + hh);
          ctx.lineTo(p.x, p.y + th);
          ctx.lineTo(p.x, p.y + th + cliffDepth);
          ctx.lineTo(p.x - hw, p.y + hh + cliffDepth);
          ctx.closePath();
          ctx.fill();
        }
        if (eastBlocked) {
          ctx.fillStyle = '#534432';
          ctx.beginPath();
          ctx.moveTo(p.x + hw, p.y + hh);
          ctx.lineTo(p.x, p.y + th);
          ctx.lineTo(p.x, p.y + th + cliffDepth);
          ctx.lineTo(p.x + hw, p.y + hh + cliffDepth);
          ctx.closePath();
          ctx.fill();
        }

        // Soil top color
        const alt = (c + r) % 2 === 0;
        let fill = alt ? '#8cb05e' : '#83a855';
        if (tile.soil === 'dirt') fill = alt ? '#9c835d' : '#927954';
        if (tile.soil === 'rock') fill = alt ? '#8b8f8c' : '#808481';
        if (tile.feature === 'spore') fill = '#75508c';

        ctx.fillStyle = fill;
        ctx.beginPath();
        ctx.moveTo(p.x, p.y);
        ctx.lineTo(p.x + hw, p.y + hh);
        ctx.lineTo(p.x, p.y + th);
        ctx.lineTo(p.x - hw, p.y + hh);
        ctx.closePath();
        ctx.fill();

        // Road overlay
        if (tile.road) {
          ctx.fillStyle = tile.road === 'stone_road' ? '#b8bec2' : '#bda175';
          ctx.beginPath();
          ctx.moveTo(p.x, p.y + hh * 0.25);
          ctx.lineTo(p.x + hw * 0.72, p.y + hh);
          ctx.lineTo(p.x, p.y + th - hh * 0.25);
          ctx.lineTo(p.x - hw * 0.72, p.y + hh);
          ctx.closePath();
          ctx.fill();
        }

        if (isHover || isSel) {
          ctx.strokeStyle = isSel ? '#ffe87c' : 'rgba(255, 248, 210, 0.85)';
          ctx.lineWidth = isSel ? 2.4 : 1.6;
          ctx.stroke();
        } else if (z > 0.75) {
          ctx.strokeStyle = 'rgba(42, 56, 28, 0.16)';
          ctx.lineWidth = 0.8;
          ctx.stroke();
        }

        // Natural feature
        if (tile.feature) {
          this.drawFeature(ctx, p.x, p.y + hh, tile.feature, z, nowSec);
        }

        // Building or construction site
        if (tile.building) {
          this.drawBuilding(ctx, p.x, p.y + hh, tile.building, z, nowSec);
        } else if (isHover && BUILDINGS[state.selectedTool] && !BUILDINGS[state.selectedTool].isRoad) {
          ctx.save();
          ctx.globalAlpha = 0.52;
          this.drawBuilding(
            ctx,
            p.x,
            p.y + hh,
            { id: state.selectedTool, built: true, buildProgress: 1, crop: 'beets' },
            z,
            nowSec
          );
          ctx.restore();
        }
      }
    }

    // Villagers (depth sorted)
    const sorted = [...state.villagers].sort((a, b) => a.x + a.y - (b.x + b.y));
    for (const v of sorted) {
      const p = this.tileToScreen(v.x, v.y);
      const hop = Math.abs(Math.sin(v.bob)) * 2.5 * z;
      const vx = p.x;
      const vy = p.y + hh - hop;

      ctx.fillStyle = 'rgba(0,0,0,0.22)';
      ctx.beginPath();
      ctx.ellipse(p.x, p.y + hh + 2 * z, 4.2 * z, 2 * z, 0, 0, Math.PI * 2);
      ctx.fill();

      // Iconic teal nomad cloak
      ctx.fillStyle = v.sick ? '#a35bc4' : '#2d6e73';
      ctx.beginPath();
      ctx.moveTo(vx, vy - 12 * z);
      ctx.lineTo(vx - 5 * z, vy);
      ctx.lineTo(vx + 5 * z, vy);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = v.sick ? '#dfb3f5' : '#f2d3b1';
      ctx.beginPath();
      ctx.arc(vx, vy - 13 * z, 3 * z, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  drawFeature(ctx, cx, cy, type, z, nowSec) {
    if (type === 'tree') {
      ctx.fillStyle = '#6b492c';
      ctx.fillRect(cx - 2.4 * z, cy - 8 * z, 4.8 * z, 10 * z);
      ctx.fillStyle = '#3b6b40';
      ctx.beginPath();
      ctx.moveTo(cx, cy - 27 * z);
      ctx.lineTo(cx - 10 * z, cy - 7 * z);
      ctx.lineTo(cx + 10 * z, cy - 7 * z);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#4e8550';
      ctx.beginPath();
      ctx.moveTo(cx, cy - 29 * z);
      ctx.lineTo(cx - 7 * z, cy - 15 * z);
      ctx.lineTo(cx + 7 * z, cy - 15 * z);
      ctx.closePath();
      ctx.fill();
    } else if (type === 'rock') {
      ctx.fillStyle = '#8c969e';
      ctx.beginPath();
      ctx.moveTo(cx - 9 * z, cy + 2 * z);
      ctx.lineTo(cx - 4 * z, cy - 9 * z);
      ctx.lineTo(cx + 6 * z, cy - 7 * z);
      ctx.lineTo(cx + 10 * z, cy + 2 * z);
      ctx.closePath();
      ctx.fill();
    } else if (type === 'berry') {
      ctx.fillStyle = '#467a3c';
      ctx.beginPath();
      ctx.arc(cx, cy - 4 * z, 8 * z, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#e85866';
      for (const [ox, oy] of [[-3, -6], [3, -7], [1, -2], [-3, -2]]) {
        ctx.beginPath();
        ctx.arc(cx + ox * z, cy + oy * z, 1.8 * z, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (type === 'mushroom') {
      ctx.fillStyle = '#e8dcc5';
      ctx.fillRect(cx - 2 * z, cy - 7 * z, 4 * z, 8 * z);
      ctx.fillStyle = '#c97b4b';
      ctx.beginPath();
      ctx.ellipse(cx, cy - 8 * z, 7.5 * z, 4.5 * z, 0, Math.PI, 0);
      ctx.fill();
    } else if (type === 'spore') {
      const pulse = 1 + Math.sin(nowSec * 4.5) * 0.14;
      ctx.fillStyle = '#9947c4';
      ctx.beginPath();
      ctx.arc(cx, cy - 6 * z, 7.5 * z * pulse, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#e4adff';
      ctx.beginPath();
      ctx.arc(cx - 2.5 * z, cy - 8 * z, 2.5 * z, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  drawBuilding(ctx, cx, cy, b, z, nowSec) {
    // Construction scaffold
    if (!b.built) {
      ctx.fillStyle = 'rgba(181, 137, 84, 0.78)';
      ctx.fillRect(cx - 11 * z, cy - 10 * z, 22 * z, 11 * z);
      ctx.strokeStyle = '#5c3c1e';
      ctx.lineWidth = 1.6 * z;
      ctx.strokeRect(cx - 11 * z, cy - 10 * z, 22 * z, 11 * z);
      // Progress bar
      ctx.fillStyle = '#1e241f';
      ctx.fillRect(cx - 12 * z, cy - 17 * z, 24 * z, 4 * z);
      ctx.fillStyle = '#ffe17a';
      ctx.fillRect(cx - 12 * z, cy - 17 * z, 24 * z * Math.min(1, b.buildProgress || 0), 4 * z);
      return;
    }

    const id = b.id;
    if (id === 'tent') {
      ctx.fillStyle = '#d99152';
      ctx.beginPath();
      ctx.moveTo(cx, cy - 21 * z);
      ctx.lineTo(cx - 13 * z, cy + 2 * z);
      ctx.lineTo(cx + 13 * z, cy + 2 * z);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#59361c';
      ctx.beginPath();
      ctx.moveTo(cx, cy - 8 * z);
      ctx.lineTo(cx - 4 * z, cy + 2 * z);
      ctx.lineTo(cx + 4 * z, cy + 2 * z);
      ctx.closePath();
      ctx.fill();
    } else if (id === 'hut') {
      ctx.fillStyle = '#a87344';
      ctx.fillRect(cx - 13 * z, cy - 13 * z, 26 * z, 15 * z);
      ctx.fillStyle = '#c45b3d';
      ctx.beginPath();
      ctx.moveTo(cx - 16 * z, cy - 13 * z);
      ctx.lineTo(cx, cy - 25 * z);
      ctx.lineTo(cx + 16 * z, cy - 13 * z);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#ffe599';
      ctx.fillRect(cx - 4 * z, cy - 8 * z, 4 * z, 4 * z);
    } else if (id === 'farm') {
      ctx.fillStyle = '#705136';
      ctx.fillRect(cx - 13 * z, cy - 5 * z, 26 * z, 9 * z);
      const crop = CROPS[b.crop] || CROPS.beets;
      ctx.fillStyle =
        crop.id === 'cactus' ? '#589c52' : crop.id === 'mushrooms' ? '#c9885b' : '#6cb54a';
      for (let i = -1; i <= 1; i++) {
        ctx.beginPath();
        ctx.arc(cx + i * 7 * z, cy - 5 * z, 4.2 * z, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (id === 'airwell') {
      ctx.fillStyle = '#4ea8c5';
      ctx.fillRect(cx - 9 * z, cy - 7 * z, 18 * z, 9 * z);
      ctx.strokeStyle = '#d9ccb4';
      ctx.lineWidth = 2.2 * z;
      ctx.beginPath();
      ctx.moveTo(cx, cy - 7 * z);
      ctx.lineTo(cx, cy - 23 * z);
      ctx.stroke();
      ctx.save();
      ctx.translate(cx, cy - 23 * z);
      ctx.rotate(nowSec * 2.4);
      ctx.fillStyle = '#f5f0e4';
      ctx.fillRect(-10 * z, -1.8 * z, 20 * z, 3.6 * z);
      ctx.fillRect(-1.8 * z, -10 * z, 3.6 * z, 20 * z);
      ctx.restore();
    } else if (id === 'horn_tower') {
      ctx.fillStyle = '#996f43';
      ctx.fillRect(cx - 8 * z, cy - 26 * z, 16 * z, 28 * z);
      ctx.fillStyle = '#f0c654';
      ctx.beginPath();
      ctx.moveTo(cx + 2 * z, cy - 22 * z);
      ctx.lineTo(cx + 20 * z, cy - 30 * z);
      ctx.lineTo(cx + 20 * z, cy - 16 * z);
      ctx.closePath();
      ctx.fill();
    } else if (id === 'scout_tower') {
      ctx.fillStyle = '#8c6947';
      ctx.fillRect(cx - 7 * z, cy - 26 * z, 14 * z, 28 * z);
      ctx.fillStyle = '#529eb5';
      ctx.beginPath();
      ctx.arc(cx, cy - 27 * z, 7 * z, 0, Math.PI * 2);
      ctx.fill();
    } else if (id === 'blood_extractor') {
      ctx.fillStyle = '#5e2b33';
      ctx.fillRect(cx - 11 * z, cy - 14 * z, 22 * z, 16 * z);
      ctx.fillStyle = '#d94545';
      ctx.beginPath();
      ctx.arc(cx, cy - 15 * z, 6 * z, 0, Math.PI * 2);
      ctx.fill();
    } else {
      // Distinct roofed workshop for all other buildings
      const colors = {
        berry_gatherer: '#b84b5c',
        kitchen: '#d99843',
        carpenter: '#b57b47',
        stonecutter: '#838e99',
        forester: '#4e8a4e',
        quarry: '#6e7680',
        research: '#5a8ab5',
        herb_doctor: '#52a36e',
        decontaminator: '#d96b38',
        onbu_kitchen: '#c4854d',
        feeder: '#c97836',
        onbu_doctor: '#58b88c',
      };
      ctx.fillStyle = '#8c6848';
      ctx.fillRect(cx - 12 * z, cy - 12 * z, 24 * z, 14 * z);
      ctx.fillStyle = colors[id] || '#b58450';
      ctx.beginPath();
      ctx.moveTo(cx - 15 * z, cy - 12 * z);
      ctx.lineTo(cx, cy - 22 * z);
      ctx.lineTo(cx + 15 * z, cy - 12 * z);
      ctx.closePath();
      ctx.fill();
    }

    // Smoke puff on active kitchen/decontaminator/onbu_kitchen
    if ((id === 'kitchen' || id === 'decontaminator' || id === 'onbu_kitchen') && (b.workers || 0) > 0) {
      const puff = (nowSec * 14) % 16;
      ctx.fillStyle = `rgba(240, 236, 225, ${(0.55 - puff / 32).toFixed(2)})`;
      ctx.beginPath();
      ctx.arc(cx + 4 * z, cy - 22 * z - puff * z, (3 + puff * 0.2) * z, 0, Math.PI * 2);
      ctx.fill();
    }

    // Damaged warning icon
    if (b.damaged) {
      ctx.fillStyle = '#ff5757';
      ctx.font = `bold ${Math.round(13 * z)}px system-ui`;
      ctx.textAlign = 'center';
      ctx.fillText('⚠️', cx, cy - 26 * z);
    }
  }

  drawWeather(ctx, w, h, biome, nowSec) {
    if (biome.id === 'jungle' || biome.id === 'ruins') {
      ctx.fillStyle = 'rgba(205, 118, 242, 0.48)';
      for (const p of this.particles) {
        const x = ((p.x + nowSec * 0.035 * p.s) % 1) * w;
        const y = ((p.y + Math.sin(nowSec + p.phase) * 0.03 + 1) % 1) * h;
        ctx.beginPath();
        ctx.arc(x, y, 2.4 * p.s, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (biome.id === 'desert') {
      ctx.strokeStyle = 'rgba(248, 214, 152, 0.28)';
      ctx.lineWidth = 1.5;
      for (const p of this.particles) {
        const x = (((p.x - nowSec * 0.25 * p.s) % 1) + 1) % 1 * w;
        const y = p.y * h;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x + 24 * p.s, y + 3);
        ctx.stroke();
      }
    }
  }

  drawHornWave(ctx, state) {
    const p = this.tileToScreen(GRID_COLS * 0.65, GRID_ROWS * 0.45);
    const r = (1 - state.hornWave) * 320 * this.camera.zoom;
    ctx.strokeStyle = `rgba(255, 224, 128, ${state.hornWave.toFixed(2)})`;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
    ctx.stroke();
  }

  drawPetHearts(ctx, state) {
    const h = this.headScreenPos;
    ctx.save();
    ctx.globalAlpha = state.petHearts;
    ctx.font = 'bold 22px system-ui';
    ctx.textAlign = 'center';
    const lift = (1 - state.petHearts) * 44;
    ctx.fillText('💚', h.x - 16, h.y - 40 - lift);
    ctx.fillText('💚', h.x + 18, h.y - 54 - lift * 1.2);
    ctx.restore();
  }

  drawFloaters(ctx, state) {
    ctx.font = 'bold 13px system-ui, sans-serif';
    ctx.textAlign = 'center';
    for (const f of state.floaters) {
      const p = this.tileToScreen(f.c, f.r);
      const prog = 1 - f.life / f.maxLife;
      ctx.save();
      ctx.globalAlpha = Math.max(0, 1 - prog);
      ctx.fillStyle = '#141712';
      ctx.fillText(f.text, p.x + 1, p.y - 16 - prog * 34 + 1);
      ctx.fillStyle = f.color;
      ctx.fillText(f.text, p.x, p.y - 16 - prog * 34);
      ctx.restore();
    }
  }
}
