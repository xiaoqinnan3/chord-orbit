import { WORLD_W, WORLD_H, COLORS } from './levels.js';
import { getStringMetrics, MIN_STRING_LEN, MAX_STRING_LEN } from './engine.js';

export class GameRenderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.width = 1280;
    this.height = 720;

    // World -> Screen viewport transform
    this.scale = 1;
    this.offsetX = 0;
    this.offsetY = 0;

    // Pre-rendered nebula + procedural starfield
    this.bgCanvas = document.createElement('canvas');
    this.stars = [];
    this._initStars();
    this.resize();
  }

  _initStars() {
    this.stars = [];
    for (let i = 0; i < 150; i++) {
      this.stars.push({
        x: Math.random(),
        y: Math.random(),
        r: 0.6 + Math.random() * 1.6,
        alpha: 0.25 + Math.random() * 0.65,
        twinkle: 0.8 + Math.random() * 2.4,
        phase: Math.random() * Math.PI * 2,
        tint: i % 5 === 0 ? '#7df9ff' : i % 7 === 0 ? '#ffd88a' : '#dbeafe',
      });
    }
  }

  resize() {
    const rect = this.canvas.getBoundingClientRect();
    this.width = Math.max(320, rect.width);
    this.height = Math.max(240, rect.height);
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);

    this.canvas.width = Math.round(this.width * this.dpr);
    this.canvas.height = Math.round(this.height * this.dpr);

    // Reserve clean padding for top/bottom HUD so arena never collides with controls
    const padX = Math.max(18, this.width * 0.03);
    const padTop = this.width < 860 ? 96 : 68;
    const padBottom = 56;
    const availW = Math.max(200, this.width - padX * 2);
    const availH = Math.max(160, this.height - padTop - padBottom);

    this.scale = Math.min(availW / WORLD_W, availH / WORLD_H);
    this.offsetX = (this.width - WORLD_W * this.scale) * 0.5;
    this.offsetY = padTop + (availH - WORLD_H * this.scale) * 0.5;

    this._renderBackdropCache();
  }

  _renderBackdropCache() {
    this.bgCanvas.width = Math.round(this.width);
    this.bgCanvas.height = Math.round(this.height);
    const bctx = this.bgCanvas.getContext('2d');

    const grad = bctx.createRadialGradient(
      this.width * 0.25,
      this.height * 0.2,
      20,
      this.width * 0.5,
      this.height * 0.5,
      Math.max(this.width, this.height) * 0.85
    );
    grad.addColorStop(0, '#121e4a');
    grad.addColorStop(0.48, '#070b1e');
    grad.addColorStop(1, '#030510');
    bctx.fillStyle = grad;
    bctx.fillRect(0, 0, this.width, this.height);

    // Soft nebula clouds
    const blobs = [
      { x: 0.18, y: 0.72, r: 0.36, color: 'rgba(77, 244, 255, 0.075)' },
      { x: 0.82, y: 0.28, r: 0.38, color: 'rgba(167, 139, 250, 0.085)' },
      { x: 0.56, y: 0.82, r: 0.32, color: 'rgba(255, 92, 184, 0.06)' },
    ];
    for (const b of blobs) {
      const rg = bctx.createRadialGradient(
        this.width * b.x,
        this.height * b.y,
        0,
        this.width * b.x,
        this.height * b.y,
        Math.max(this.width, this.height) * b.r
      );
      rg.addColorStop(0, b.color);
      rg.addColorStop(1, 'rgba(0,0,0,0)');
      bctx.fillStyle = rg;
      bctx.fillRect(0, 0, this.width, this.height);
    }
  }

  screenToWorld(clientX, clientY) {
    const rect = this.canvas.getBoundingClientRect();
    const sx = clientX - rect.left;
    const sy = clientY - rect.top;
    return {
      x: (sx - this.offsetX) / this.scale,
      y: (sy - this.offsetY) / this.scale,
    };
  }

  render(engine, dragState) {
    const ctx = this.ctx;
    ctx.save();
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);

    // 1. Cached deep nebula background
    ctx.drawImage(this.bgCanvas, 0, 0, this.width, this.height);

    // Fever aurora wash
    if (engine.fever) {
      const pulse = 0.09 + Math.sin(engine.elapsed * 3.5) * 0.03;
      const fg = ctx.createRadialGradient(
        this.width * 0.5,
        this.height * 0.5,
        30,
        this.width * 0.5,
        this.height * 0.5,
        Math.max(this.width, this.height) * 0.65
      );
      fg.addColorStop(0, `rgba(255, 203, 82, ${pulse})`);
      fg.addColorStop(0.55, `rgba(255, 92, 184, ${pulse * 0.7})`);
      fg.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = fg;
      ctx.fillRect(0, 0, this.width, this.height);
    }

    // 2. Twinkling stars
    const t = engine.elapsed;
    for (const s of this.stars) {
      const a = engine.reducedMotion
        ? s.alpha * 0.75
        : s.alpha * (0.55 + 0.45 * Math.sin(t * s.twinkle + s.phase));
      ctx.globalAlpha = a;
      ctx.fillStyle = s.tint;
      ctx.beginPath();
      ctx.arc(s.x * this.width, s.y * this.height, s.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    // 3. Transform into virtual world space (+ subtle micro-shake)
    let shakeX = 0;
    let shakeY = 0;
    if (engine.shakeTime > 0 && !engine.reducedMotion) {
      shakeX = (Math.random() - 0.5) * engine.shakeIntensity * 2;
      shakeY = (Math.random() - 0.5) * engine.shakeIntensity * 2;
    }

    ctx.translate(this.offsetX + shakeX, this.offsetY + shakeY);
    ctx.scale(this.scale, this.scale);

    // Subtle constellation arena frame
    this._drawArenaFrame(ctx, engine.fever);

    // Level 1 ghost guide line (fades out once player draws first string)
    if (engine.mode === 'campaign' && engine.level?.guideLine && engine.strings.length === 0) {
      this._drawGuideLine(ctx, engine.level.guideLine, t);
    }

    // Gravity wells
    for (const well of engine.wells) {
      this._drawGravityWell(ctx, well, t);
    }

    // Portals + subtle tether
    this._drawPortalTethers(ctx, engine.portals);
    for (const portal of engine.portals) {
      this._drawPortal(ctx, portal);
    }

    // Walls (obsidian & crystal mirrors)
    for (const wall of engine.walls) {
      this._drawWall(ctx, wall);
    }

    // Prisms
    for (const prism of engine.prisms) {
      this._drawPrism(ctx, prism);
    }

    // Targets
    for (const target of engine.targets) {
      this._drawTarget(ctx, target, t);
    }

    // Emitters
    for (const emitter of engine.emitters) {
      this._drawEmitter(ctx, emitter, t);
    }

    // Shockwaves
    for (const sw of engine.shockwaves) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, sw.alpha);
      ctx.strokeStyle = sw.color;
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.arc(sw.x, sw.y, sw.radius, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // User-drawn vibrating chord strings
    for (const str of engine.strings) {
      this._drawChordString(ctx, str);
    }

    // Live drag preview string
    if (dragState?.active) {
      this._drawPreviewString(ctx, dragState);
    }

    // Photons & neon comet tails
    for (const photon of engine.photons) {
      this._drawPhoton(ctx, photon);
    }

    // Particles
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (const pt of engine.particles) {
      const a = Math.max(0, pt.life / pt.maxLife);
      ctx.globalAlpha = a;
      ctx.fillStyle = pt.color;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, pt.size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    // Floating score / status callouts
    for (const fl of engine.floaters) {
      const a = Math.max(0, Math.min(1, fl.life / fl.maxLife));
      ctx.save();
      ctx.globalAlpha = a;
      ctx.font = '700 15px "Inter", "PingFang SC", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#040817';
      ctx.fillText(fl.text, fl.x + 1, fl.y + 1);
      ctx.fillStyle = fl.color;
      ctx.fillText(fl.text, fl.x, fl.y);
      ctx.restore();
    }

    // Paused veil inside stage
    if (engine.paused && engine.mode !== 'demo') {
      ctx.save();
      ctx.fillStyle = 'rgba(4, 7, 20, 0.45)';
      ctx.fillRect(0, 0, WORLD_W, WORLD_H);
      ctx.font = '700 28px "Inter", "PingFang SC", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#eef4ff';
      ctx.fillText('已暂停 · 按 Space 继续', WORLD_W / 2, WORLD_H / 2);
      ctx.restore();
    }

    ctx.restore();
  }

  _drawArenaFrame(ctx, fever) {
    ctx.save();
    ctx.strokeStyle = fever ? 'rgba(255, 203, 82, 0.25)' : 'rgba(130, 175, 255, 0.14)';
    ctx.lineWidth = 1.25;
    ctx.beginPath();
    ctx.roundRect(14, 14, WORLD_W - 28, WORLD_H - 28, 22);
    ctx.stroke();

    // Subtle faint star-grid dots
    ctx.fillStyle = 'rgba(160, 195, 255, 0.08)';
    for (let x = 80; x <= WORLD_W - 80; x += 80) {
      for (let y = 80; y <= WORLD_H - 80; y += 80) {
        ctx.fillRect(x - 1, y - 1, 2, 2);
      }
    }
    ctx.restore();
  }

  _drawGuideLine(ctx, g, t) {
    ctx.save();
    const pulse = 0.45 + 0.35 * Math.sin(t * 3.5);
    ctx.strokeStyle = `rgba(77, 244, 255, ${pulse})`;
    ctx.lineWidth = 2.5;
    ctx.setLineDash([10, 8]);
    ctx.lineDashOffset = -t * 28;
    ctx.beginPath();
    ctx.moveTo(g.x1, g.y1);
    ctx.lineTo(g.x2, g.y2);
    ctx.stroke();
    ctx.setLineDash([]);

    // Moving hand/orb hint along the dotted line
    const prog = (t * 0.55) % 1;
    const hx = g.x1 + (g.x2 - g.x1) * prog;
    const hy = g.y1 + (g.y2 - g.y1) * prog;
    ctx.fillStyle = '#ffcb52';
    ctx.beginPath();
    ctx.arc(hx, hy, 5.5, 0, Math.PI * 2);
    ctx.fill();

    ctx.font = '600 13px "Inter", "PingFang SC", sans-serif';
    ctx.fillStyle = 'rgba(220, 240, 255, 0.9)';
    ctx.textAlign = 'center';
    ctx.fillText('沿着虚线拖拽拉出光弦', (g.x1 + g.x2) / 2, Math.max(g.y1, g.y2) + 32);
    ctx.restore();
  }

  _drawGravityWell(ctx, well, t) {
    ctx.save();
    // Influence field halo
    const rg = ctx.createRadialGradient(well.x, well.y, well.killRadius * 0.6, well.x, well.y, well.range);
    rg.addColorStop(0, 'rgba(139, 92, 246, 0.35)');
    rg.addColorStop(0.35, 'rgba(99, 102, 241, 0.12)');
    rg.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = rg;
    ctx.beginPath();
    ctx.arc(well.x, well.y, well.range, 0, Math.PI * 2);
    ctx.fill();

    // Swirling accretion arcs
    ctx.strokeStyle = 'rgba(167, 139, 250, 0.42)';
    ctx.lineWidth = 1.6;
    for (let i = 0; i < 3; i++) {
      const r = well.killRadius + 14 + i * 20;
      const start = t * (1.2 - i * 0.22) + i * 2.1;
      ctx.beginPath();
      ctx.arc(well.x, well.y, r, start, start + Math.PI * 0.9);
      ctx.stroke();
    }

    // Event horizon core
    ctx.fillStyle = '#05040d';
    ctx.strokeStyle = '#c4b5fd';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.arc(well.x, well.y, well.killRadius, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  _drawPortalTethers(ctx, portals) {
    if (portals.length < 2) return;
    ctx.save();
    ctx.setLineDash([5, 9]);
    ctx.lineWidth = 1.2;
    for (let i = 0; i < portals.length; i++) {
      for (let j = i + 1; j < portals.length; j++) {
        if (portals[i].pairId === portals[j].pairId) {
          ctx.strokeStyle = 'rgba(52, 211, 153, 0.24)';
          ctx.beginPath();
          ctx.moveTo(portals[i].x, portals[i].y);
          ctx.lineTo(portals[j].x, portals[j].y);
          ctx.stroke();
        }
      }
    }
    ctx.restore();
  }

  _drawPortal(ctx, portal) {
    ctx.save();
    ctx.translate(portal.x, portal.y);
    const glow = ctx.createRadialGradient(0, 0, 4, 0, 0, portal.radius * 1.6);
    glow.addColorStop(0, 'rgba(52, 211, 153, 0.45)');
    glow.addColorStop(1, 'rgba(52, 211, 153, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(0, 0, portal.radius * 1.6, 0, Math.PI * 2);
    ctx.fill();

    // Rotating spiral rings
    ctx.rotate(portal.angle);
    ctx.strokeStyle = portal.color || '#34d399';
    ctx.lineWidth = 2.4 + portal.flash * 2;
    for (let i = 0; i < 3; i++) {
      const a = (i * Math.PI * 2) / 3;
      ctx.beginPath();
      ctx.arc(0, 0, portal.radius, a, a + 1.25);
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.arc(0, 0, portal.radius * 0.55, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(209, 250, 229, 0.65)';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    // Exit direction arrow indicator
    if (portal.exitAngle !== undefined) {
      ctx.rotate(-portal.angle + portal.exitAngle);
      ctx.fillStyle = '#d1fae5';
      ctx.beginPath();
      ctx.moveTo(portal.radius + 9, 0);
      ctx.lineTo(portal.radius + 2, -4.5);
      ctx.lineTo(portal.radius + 2, 4.5);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }

  _drawWall(ctx, wall) {
    ctx.save();
    ctx.lineCap = 'round';
    if (wall.type === 'mirror') {
      // Crystal reflective mirror
      ctx.shadowColor = '#93c5fd';
      ctx.shadowBlur = 12 + wall.flash * 14;
      ctx.strokeStyle = '#93c5fd';
      ctx.lineWidth = 8;
      ctx.beginPath();
      ctx.moveTo(wall.x1, wall.y1);
      ctx.lineTo(wall.x2, wall.y2);
      ctx.stroke();

      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2.8;
      ctx.beginPath();
      ctx.moveTo(wall.x1, wall.y1);
      ctx.lineTo(wall.x2, wall.y2);
      ctx.stroke();
    } else {
      // Dark obsidian absorb barrier
      ctx.shadowColor = wall.flash > 0 ? '#fb7185' : 'rgba(244, 63, 94, 0.45)';
      ctx.shadowBlur = 10 + wall.flash * 14;
      ctx.strokeStyle = wall.flash > 0 ? '#fda4af' : '#4c1d3d';
      ctx.lineWidth = 10;
      ctx.beginPath();
      ctx.moveTo(wall.x1, wall.y1);
      ctx.lineTo(wall.x2, wall.y2);
      ctx.stroke();

      ctx.strokeStyle = wall.flash > 0 ? '#ffffff' : '#f43f5e';
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(wall.x1, wall.y1);
      ctx.lineTo(wall.x2, wall.y2);
      ctx.stroke();
    }
    ctx.restore();
  }

  _drawPrism(ctx, prism) {
    const col = COLORS[prism.targetColor]?.hex || '#ffcb52';
    ctx.save();
    ctx.translate(prism.x, prism.y);

    const glow = ctx.createRadialGradient(0, 0, 2, 0, 0, prism.radius * 1.7);
    glow.addColorStop(0, `${col}55`);
    glow.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(0, 0, prism.radius * 1.7, 0, Math.PI * 2);
    ctx.fill();

    ctx.rotate(prism.angle);
    ctx.beginPath();
    for (let i = 0; i < 3; i++) {
      const a = (i * Math.PI * 2) / 3 - Math.PI / 2;
      const px = Math.cos(a) * prism.radius;
      const py = Math.sin(a) * prism.radius;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fillStyle = `${col}26`;
    ctx.fill();
    ctx.lineWidth = 2.4 + prism.flash * 2;
    ctx.strokeStyle = prism.flash > 0.3 ? '#ffffff' : col;
    ctx.stroke();

    // Inner core triangle
    ctx.scale(0.45, 0.45);
    ctx.fillStyle = col;
    ctx.fill();
    ctx.restore();
  }

  _drawTarget(ctx, target, t) {
    const colObj = COLORS[target.color] || COLORS.cyan;
    const hex = target.completed ? '#ffcb52' : colObj.hex;
    const progress = Math.min(1, target.charge / target.required);

    ctx.save();
    ctx.translate(target.x, target.y);

    // Outer ambient glow
    const glowR = target.radius * (target.completed ? 2.1 : 1.7 + target.pulse * 0.35);
    const rg = ctx.createRadialGradient(0, 0, 4, 0, 0, glowR);
    rg.addColorStop(0, `${hex}${target.completed ? '55' : '30'}`);
    rg.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = rg;
    ctx.beginPath();
    ctx.arc(0, 0, glowR, 0, Math.PI * 2);
    ctx.fill();

    // Endless countdown outer ring
    if (target.maxLife) {
      const lifeRatio = Math.max(0, target.life / target.maxLife);
      ctx.strokeStyle = lifeRatio < 0.28 ? '#ff6b81' : 'rgba(255, 255, 255, 0.25)';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(0, 0, target.radius + 9, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * lifeRatio);
      ctx.stroke();
    }

    // Base dashed orbit ring
    ctx.save();
    ctx.rotate(target.angle);
    ctx.strokeStyle = `${hex}66`;
    ctx.lineWidth = 2;
    ctx.setLineDash([7, 6]);
    ctx.beginPath();
    ctx.arc(0, 0, target.radius, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();

    // Progress arc
    if (progress > 0) {
      ctx.strokeStyle = hex;
      ctx.shadowColor = hex;
      ctx.shadowBlur = 12;
      ctx.lineWidth = 4.2;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(0, 0, target.radius, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * progress);
      ctx.stroke();
      ctx.shadowBlur = 0;
    }

    // Center star core
    const coreR = target.completed ? 10 + Math.sin(t * 4) * 1.5 : 6 + progress * 5 + target.pulse * 4;
    ctx.fillStyle = target.completed ? '#fff7d6' : hex;
    ctx.beginPath();
    ctx.arc(0, 0, coreR, 0, Math.PI * 2);
    ctx.fill();

    // Remaining count inside ring
    if (!target.completed) {
      ctx.font = '700 12px "Inter", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = '#050816';
      ctx.fillText(String(target.required - target.charge), 0, 0.5);
    }

    ctx.restore();
  }

  _drawEmitter(ctx, e, t) {
    const hex = COLORS[e.color]?.hex || '#4df4ff';
    ctx.save();
    ctx.translate(e.x, e.y);

    // Subtle aim dotted ray
    ctx.save();
    ctx.rotate(e.angle);
    const rayGrad = ctx.createLinearGradient(18, 0, 120, 0);
    rayGrad.addColorStop(0, `${hex}66`);
    rayGrad.addColorStop(1, `${hex}00`);
    ctx.strokeStyle = rayGrad;
    ctx.lineWidth = 1.6;
    ctx.setLineDash([4, 6]);
    ctx.beginPath();
    ctx.moveTo(20, 0);
    ctx.lineTo(120, 0);
    ctx.stroke();
    ctx.restore();

    // Rotating astrolabe outer ring
    ctx.save();
    ctx.rotate(t * 0.9);
    ctx.strokeStyle = `${hex}99`;
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.arc(0, 0, 20 + e.pulse * 4, 0, Math.PI * 1.5);
    ctx.stroke();
    ctx.restore();

    // Directional nozzle
    ctx.rotate(e.angle);
    ctx.fillStyle = '#0d1636';
    ctx.strokeStyle = hex;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(22, 0);
    ctx.lineTo(-12, -13);
    ctx.lineTo(-7, 0);
    ctx.lineTo(-12, 13);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Core glow
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(0, 0, 4.5 + e.pulse * 2, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  _drawChordString(ctx, str) {
    const fadeStart = str.maxAge - 2.5;
    const lifeAlpha = str.age > fadeStart ? Math.max(0.18, (str.maxAge - str.age) / 2.5) : 1;

    const dx = str.x2 - str.x1;
    const dy = str.y2 - str.y1;
    const len = Math.hypot(dx, dy) || 1;
    const nx = -dy / len;
    const ny = dx / len;

    ctx.save();
    ctx.globalAlpha = lifeAlpha;

    // Vibrating harp wave curve (multi-sample sine envelope)
    const drawWavePath = () => {
      const segs = 22;
      ctx.beginPath();
      for (let i = 0; i <= segs; i++) {
        const u = i / segs;
        const env = Math.sin(u * Math.PI);
        const disp = str.vibAmp * env * Math.sin(str.vibPhase + u * Math.PI * 2);
        const x = str.x1 + dx * u + nx * disp;
        const y = str.y1 + dy * u + ny * disp;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
    };

    // Outer neon bloom
    ctx.shadowColor = str.color;
    ctx.shadowBlur = 14 + str.flash * 16;
    ctx.strokeStyle = str.color;
    ctx.lineWidth = 4.6 + str.flash * 2;
    ctx.lineCap = 'round';
    drawWavePath();
    ctx.stroke();

    // Crisp bright filament core
    ctx.shadowBlur = 0;
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1.65;
    drawWavePath();
    ctx.stroke();

    // Glowing anchor pegs
    for (const [ax, ay] of [[str.x1, str.y1], [str.x2, str.y2]]) {
      ctx.fillStyle = str.color;
      ctx.beginPath();
      ctx.arc(ax, ay, 4.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(ax, ay, 2, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();
  }

  _drawPreviewString(ctx, drag) {
    let { x1, y1, x2, y2 } = drag;
    const dx = x2 - x1;
    const dy = y2 - y1;
    const rawLen = Math.hypot(dx, dy);

    if (rawLen > MAX_STRING_LEN) {
      const s = MAX_STRING_LEN / rawLen;
      x2 = x1 + dx * s;
      y2 = y1 + dy * s;
    }

    const valid = rawLen >= MIN_STRING_LEN;
    const metrics = getStringMetrics(x1, y1, x2, y2);

    ctx.save();
    ctx.strokeStyle = valid ? metrics.color : 'rgba(255, 255, 255, 0.35)';
    ctx.lineWidth = valid ? 3 : 2;
    ctx.setLineDash([7, 6]);
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
    ctx.setLineDash([]);

    // Normal reflection tick at midpoint
    if (valid) {
      const mx = (x1 + x2) * 0.5;
      const my = (y1 + y2) * 0.5;
      const len = Math.hypot(x2 - x1, y2 - y1) || 1;
      const nx = -(y2 - y1) / len;
      const ny = (x2 - x1) / len;
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.35)';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(mx - nx * 16, my - ny * 16);
      ctx.lineTo(mx + nx * 16, my + ny * 16);
      ctx.stroke();

      // Tension & pitch badge
      const badgeText = `${metrics.noteName} · ${metrics.label}`;
      ctx.font = '700 12px "Inter", "PingFang SC", sans-serif';
      const w = ctx.measureText(badgeText).width + 16;
      ctx.fillStyle = 'rgba(7, 11, 28, 0.85)';
      ctx.strokeStyle = metrics.color;
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.roundRect(mx - w / 2, my - 34, w, 22, 11);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = metrics.color;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(badgeText, mx, my - 23);
    }

    // Endpoints
    ctx.fillStyle = valid ? metrics.color : 'rgba(255,255,255,0.45)';
    ctx.beginPath();
    ctx.arc(x1, y1, 4.5, 0, Math.PI * 2);
    ctx.arc(x2, y2, 4.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  _drawPhoton(ctx, p) {
    const colObj = COLORS[p.color] || COLORS.cyan;

    // Tapered neon tail
    if (p.trail.length > 1) {
      ctx.save();
      ctx.lineCap = 'round';
      for (let i = 1; i < p.trail.length; i++) {
        const a = p.trail[i - 1];
        const b = p.trail[i];
        const frac = i / p.trail.length;
        ctx.strokeStyle = `rgba(${colObj.rgb}, ${frac * 0.72})`;
        ctx.lineWidth = frac * 6.5;
        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(b.x, b.y);
        ctx.stroke();
      }
      ctx.restore();
    }

    // Glowing head
    ctx.save();
    const glow = ctx.createRadialGradient(p.x, p.y, 1, p.x, p.y, 15);
    glow.addColorStop(0, '#ffffff');
    glow.addColorStop(0.35, colObj.hex);
    glow.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(p.x, p.y, 15, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(p.x, p.y, 3.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}
