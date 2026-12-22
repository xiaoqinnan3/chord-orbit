import { WORLD_W, WORLD_H, LEVELS, COLORS } from './levels.js';

export const MIN_STRING_LEN = 38;
export const MAX_STRING_LEN = 360;
const SUBSTEPS = 4;
const PHOTON_RADIUS = 5.5;
const MIN_SPEED = 165;
const MAX_SPEED = 620;

const NOTE_NAMES = ['G3', 'A3', 'C4', 'D4', 'E4', 'G4', 'A4', 'C5', 'D5', 'E5', 'G5', 'A5', 'C6', 'D6'];

function clamp(v, lo, hi) {
  return Math.max(lo, Math.min(hi, v));
}

function distToSegment(px, py, x1, y1, x2, y2) {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const lenSq = dx * dx + dy * dy;
  if (lenSq < 1e-6) {
    return { dist: Math.hypot(px - x1, py - y1), t: 0, cx: x1, cy: y1 };
  }
  const t = clamp(((px - x1) * dx + (py - y1) * dy) / lenSq, 0, 1);
  const cx = x1 + t * dx;
  const cy = y1 + t * dy;
  return { dist: Math.hypot(px - cx, py - cy), t, cx, cy };
}

export function getStringMetrics(x1, y1, x2, y2) {
  const length = Math.hypot(x2 - x1, y2 - y1);
  const lengthRatio = clamp((length - MIN_STRING_LEN) / (MAX_STRING_LEN - MIN_STRING_LEN), 0, 1);
  let tier = 'mid';
  let boost = 1.05;
  let color = '#4df4ff';
  let label = '平衡弦';

  if (lengthRatio < 0.32) {
    tier = 'short';
    boost = 1.24;
    color = '#ffcb52';
    label = '高音加速弦';
  } else if (lengthRatio > 0.68) {
    tier = 'long';
    boost = 0.88;
    color = '#a78bfa';
    label = '低音缓震弦';
  }

  const noteIndex = Math.round((1 - lengthRatio) * (NOTE_NAMES.length - 1));
  const noteName = NOTE_NAMES[noteIndex];

  return { length, lengthRatio, tier, boost, color, label, noteName };
}

export class GameEngine {
  constructor(sound, callbacks = {}) {
    this.sound = sound;
    this.callbacks = callbacks;

    this.mode = 'demo'; // 'demo' | 'campaign' | 'endless'
    this.levelIndex = 0;
    this.level = LEVELS[0];
    this.paused = false;
    this.finished = false;
    this.elapsed = 0;

    this.maxStrings = 3;
    this.stringsDrawnCount = 0;

    this.emitters = [];
    this.targets = [];
    this.walls = [];
    this.wells = [];
    this.prisms = [];
    this.portals = [];

    this.strings = [];
    this.photons = [];
    this.particles = [];
    this.shockwaves = [];
    this.floaters = [];

    // Scoring / combo / juice
    this.combo = 0;
    this.maxCombo = 0;
    this.comboTimer = 0;
    this.fever = false;
    this.shakeTime = 0;
    this.shakeIntensity = 0;
    this.hitStop = 0;
    this.reducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches ?? false;

    // Endless specific state
    this.score = 0;
    this.ringsCleared = 0;
    this.lives = 4;
    this.maxLives = 4;
    this.endlessSpawnTimer = 0;
    this.nextId = 1;

    this.loadDemo();
  }

  _resetEntities() {
    this.strings = [];
    this.photons = [];
    this.particles = [];
    this.shockwaves = [];
    this.floaters = [];
    this.emitters = [];
    this.targets = [];
    this.walls = [];
    this.wells = [];
    this.prisms = [];
    this.portals = [];

    this.elapsed = 0;
    this.finished = false;
    this.paused = false;
    this.stringsDrawnCount = 0;
    this.combo = 0;
    this.maxCombo = 0;
    this.comboTimer = 0;
    this.fever = false;
    this.shakeTime = 0;
    this.hitStop = 0;
  }

  loadDemo() {
    this.mode = 'demo';
    this._resetEntities();
    this.maxStrings = 3;
    this.emitters = [
      { id: 'e1', x: 160, y: 200, angle: 0.42, speed: 270, interval: 1.35, timer: 0.2, color: 'cyan', pulse: 0 },
      { id: 'e2', x: 840, y: 450, angle: Math.PI + 0.35, speed: 260, interval: 1.65, timer: 0.8, color: 'magenta', pulse: 0 },
    ];
    this.addString(355, 445, 535, 345, true);
    this.addString(540, 170, 735, 240, true);
    this.wells = [{ id: 'w1', x: 500, y: 310, strength: 6500000, range: 210, killRadius: 16 }];
  }

  loadLevel(index) {
    const safeIdx = clamp(index, 0, LEVELS.length - 1);
    this.mode = 'campaign';
    this.levelIndex = safeIdx;
    this.level = LEVELS[safeIdx];
    this._resetEntities();

    this.maxStrings = this.level.maxStrings ?? 3;
    this.emitters = (this.level.emitters || []).map((e, i) => ({
      ...e,
      id: `emitter-${i}`,
      timer: e.delay ?? 0.25,
      pulse: 0,
    }));
    this.targets = (this.level.targets || []).map((t, i) => ({
      ...t,
      id: `target-${i}`,
      charge: 0,
      completed: false,
      pulse: 0,
      angle: i * 1.1,
    }));
    this.walls = (this.level.walls || []).map((w, i) => ({
      ...w,
      id: `wall-${i}`,
      baseX1: w.x1,
      baseY1: w.y1,
      baseX2: w.x2,
      baseY2: w.y2,
      flash: 0,
    }));
    this.wells = (this.level.wells || []).map((w, i) => ({
      ...w,
      id: `well-${i}`,
    }));
    this.prisms = (this.level.prisms || []).map((p, i) => ({
      ...p,
      id: `prism-${i}`,
      angle: 0,
      flash: 0,
    }));
    this.portals = (this.level.portals || []).map((p, i) => ({
      ...p,
      id: `portal-${i}`,
      angle: i * 1.5,
      flash: 0,
    }));

    this.callbacks.onHudUpdate?.();
  }

  loadEndless() {
    this.mode = 'endless';
    this._resetEntities();
    this.maxStrings = 4;
    this.score = 0;
    this.ringsCleared = 0;
    this.lives = this.maxLives;
    this.endlessSpawnTimer = 0.6;

    this.emitters = [
      { id: 'ee-0', x: 115, y: WORLD_H / 2, angle: -0.18, speed: 305, interval: 0.92, timer: 0.25, color: 'cyan', pulse: 0, sweep: { base: 0, amp: 0.42, speed: 0.48 } },
    ];

    this._spawnEndlessTarget();
    this._spawnEndlessTarget();
    this.callbacks.onHudUpdate?.();
  }

  _spawnEndlessTarget() {
    const activeCount = this.targets.length;
    if (activeCount >= 3) return;

    const palette = ['cyan', 'any'];
    if (this.ringsCleared >= 4) palette.push('gold');
    const color = this.prisms.length > 0 && Math.random() < 0.35 ? 'gold' : palette[0];

    let x = 680;
    let y = 310;
    for (let attempt = 0; attempt < 25; attempt++) {
      const cx = 330 + Math.random() * 560;
      const cy = 105 + Math.random() * (WORLD_H - 210);
      const tooCloseTarget = this.targets.some((t) => Math.hypot(t.x - cx, t.y - cy) < 135);
      const tooCloseWell = this.wells.some((w) => Math.hypot(w.x - cx, w.y - cy) < 120);
      const tooCloseEmitter = this.emitters.some((e) => Math.hypot(e.x - cx, e.y - cy) < 180);
      if (!tooCloseTarget && !tooCloseWell && !tooCloseEmitter) {
        x = cx;
        y = cy;
        break;
      }
    }

    const isGoldenBonus = Math.random() < 0.18 && this.ringsCleared >= 2;
    const required = isGoldenBonus ? 3 : clamp(3 + Math.floor(this.ringsCleared / 6), 3, 6);
    const maxLife = Math.max(13, 19 - this.ringsCleared * 0.22);

    this.targets.push({
      id: `etarget-${this.nextId++}`,
      x,
      y,
      radius: isGoldenBonus ? 28 : 33,
      required,
      charge: 0,
      color: isGoldenBonus ? 'any' : color,
      bonus: isGoldenBonus,
      completed: false,
      pulse: 1,
      angle: Math.random() * Math.PI * 2,
      life: maxLife,
      maxLife,
    });

    this.spawnShockwave(x, y, isGoldenBonus ? '#ffcb52' : '#4df4ff', 44);
  }

  addString(x1, y1, x2, y2, silent = false) {
    let dx = x2 - x1;
    let dy = y2 - y1;
    const rawLen = Math.hypot(dx, dy);
    if (rawLen < MIN_STRING_LEN) return null;

    if (rawLen > MAX_STRING_LEN) {
      const scale = MAX_STRING_LEN / rawLen;
      x2 = x1 + dx * scale;
      y2 = y1 + dy * scale;
    }

    const metrics = getStringMetrics(x1, y1, x2, y2);
    const str = {
      id: `str-${this.nextId++}`,
      x1,
      y1,
      x2,
      y2,
      ...metrics,
      age: 0,
      maxAge: this.mode === 'endless' ? 14 : 35,
      vibAmp: 10,
      vibPhase: 0,
      vibHitT: 0.5,
      flash: 1,
      bounces: 0,
    };

    if (this.strings.length >= this.maxStrings) {
      const removed = this.strings.shift();
      if (removed) this._dissolveStringVfx(removed);
    }

    this.strings.push(str);
    this.stringsDrawnCount += 1;

    if (!silent) {
      const midX = (x1 + x2) * 0.5;
      this.sound.playStringDraw(metrics.lengthRatio, midX / WORLD_W);
      this.spawnParticles(x1, y1, metrics.color, 6, 70);
      this.spawnParticles(x2, y2, metrics.color, 6, 70);
      this.callbacks.onHudUpdate?.();
    }
    return str;
  }

  removeStringNear(wx, wy, threshold = 18) {
    let bestIdx = -1;
    let bestDist = threshold;
    for (let i = 0; i < this.strings.length; i++) {
      const s = this.strings[i];
      const { dist } = distToSegment(wx, wy, s.x1, s.y1, s.x2, s.y2);
      if (dist < bestDist) {
        bestDist = dist;
        bestIdx = i;
      }
    }
    if (bestIdx >= 0) {
      const [removed] = this.strings.splice(bestIdx, 1);
      this._dissolveStringVfx(removed);
      this.callbacks.onHudUpdate?.();
      return true;
    }
    return false;
  }

  clearStrings() {
    for (const s of this.strings) {
      this._dissolveStringVfx(s);
    }
    this.strings = [];
    this.callbacks.onHudUpdate?.();
  }

  _dissolveStringVfx(str) {
    const steps = 6;
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const x = str.x1 + (str.x2 - str.x1) * t;
      const y = str.y1 + (str.y2 - str.y1) * t;
      this.spawnParticles(x, y, str.color, 2, 55);
    }
  }

  spawnParticles(x, y, color, count = 12, speed = 130) {
    const cap = this.reducedMotion ? Math.ceil(count * 0.45) : count;
    for (let i = 0; i < cap; i++) {
      const a = Math.random() * Math.PI * 2;
      const sp = speed * (0.28 + Math.random() * 0.9);
      this.particles.push({
        x,
        y,
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp,
        life: 0.35 + Math.random() * 0.45,
        maxLife: 0.8,
        size: 1.4 + Math.random() * 2.4,
        color,
      });
    }
  }

  spawnShockwave(x, y, color, maxRadius = 60) {
    this.shockwaves.push({
      x,
      y,
      radius: 6,
      maxRadius,
      color,
      alpha: 0.95,
    });
  }

  spawnFloater(x, y, text, color = '#ffffff') {
    this.floaters.push({
      x,
      y,
      vy: -36,
      text,
      color,
      life: 1.05,
      maxLife: 1.05,
    });
  }

  triggerShake(intensity = 5, duration = 0.16) {
    if (this.reducedMotion) return;
    this.shakeIntensity = Math.max(this.shakeIntensity, intensity);
    this.shakeTime = Math.max(this.shakeTime, duration);
  }

  step(dt) {
    if (this.paused) return;

    const safeDt = Math.min(dt, 0.05);

    if (this.hitStop > 0) {
      this.hitStop = Math.max(0, this.hitStop - safeDt);
      this._updateVisualsOnly(safeDt * 0.35);
      return;
    }

    this.elapsed += safeDt;

    if (this.shakeTime > 0) {
      this.shakeTime = Math.max(0, this.shakeTime - safeDt);
      if (this.shakeTime === 0) this.shakeIntensity = 0;
    }

    // Combo decay timer
    if (this.combo > 0) {
      this.comboTimer -= safeDt;
      if (this.comboTimer <= 0) {
        this.combo = 0;
        if (this.fever) {
          this.fever = false;
          this.callbacks.onHudUpdate?.();
        } else {
          this.callbacks.onHudUpdate?.();
        }
      }
    }

    // Update moving walls
    for (const w of this.walls) {
      if (w.move) {
        const offset = Math.sin(this.elapsed * w.move.speed + (w.move.phase || 0));
        w.x1 = w.baseX1 + (w.move.dx || 0) * offset;
        w.y1 = w.baseY1 + (w.move.dy || 0) * offset;
        w.x2 = w.baseX2 + (w.move.dx || 0) * offset;
        w.y2 = w.baseY2 + (w.move.dy || 0) * offset;
      }
      if (w.flash > 0) w.flash = Math.max(0, w.flash - safeDt * 3.2);
    }

    // Update strings age & vibration
    for (let i = this.strings.length - 1; i >= 0; i--) {
      const s = this.strings[i];
      if (this.mode !== 'demo') {
        s.age += safeDt;
        if (s.age >= s.maxAge) {
          this._dissolveStringVfx(s);
          this.strings.splice(i, 1);
          this.callbacks.onHudUpdate?.();
          continue;
        }
      }
      if (s.vibAmp > 0.08) {
        s.vibPhase += safeDt * (38 + (1 - s.lengthRatio) * 28);
        s.vibAmp *= Math.pow(0.03, safeDt);
      } else {
        s.vibAmp = 0;
      }
      if (s.flash > 0) s.flash = Math.max(0, s.flash - safeDt * 2.8);
    }

    // Update emitters & spawn photons
    if (!this.finished) {
      for (const e of this.emitters) {
        if (e.sweep) {
          e.angle = e.sweep.base + Math.sin(this.elapsed * e.sweep.speed) * e.sweep.amp;
        }
        e.timer -= safeDt;
        e.pulse = Math.max(0, e.pulse - safeDt * 3);
        if (e.timer <= 0) {
          e.timer = e.interval;
          e.pulse = 1;
          this._emitPhoton(e);
        }
      }
    }

    // Update targets, prisms, portals
    for (let i = this.targets.length - 1; i >= 0; i--) {
      const t = this.targets[i];
      t.angle += safeDt * (t.completed ? 1.8 : 0.75);
      if (t.pulse > 0) t.pulse = Math.max(0, t.pulse - safeDt * 2.6);

      if (this.mode === 'endless' && !this.finished) {
        t.life -= safeDt;
        if (t.life <= 0) {
          // Missed ring!
          this.spawnParticles(t.x, t.y, '#ff6b81', 18, 150);
          this.spawnFloater(t.x, t.y, '星环消逝 -1', '#ff6b81');
          this.sound.playHazardHit(t.x / WORLD_W);
          this.triggerShake(7, 0.22);
          this.targets.splice(i, 1);
          this.lives -= 1;
          this.combo = 0;
          this.fever = false;
          this.callbacks.onHudUpdate?.();

          if (this.lives <= 0) {
            this.finished = true;
            this.callbacks.onEndlessOver?.({
              score: this.score,
              ringsCleared: this.ringsCleared,
              maxCombo: this.maxCombo,
            });
          } else {
            this._spawnEndlessTarget();
          }
        }
      }
    }

    if (this.mode === 'endless' && !this.finished) {
      this.endlessSpawnTimer -= safeDt;
      const desiredTargets = this.ringsCleared >= 6 ? 3 : 2;
      if (this.endlessSpawnTimer <= 0 && this.targets.length < desiredTargets) {
        this._spawnEndlessTarget();
        this.endlessSpawnTimer = 2.0;
      }
    }

    for (const p of this.prisms) {
      p.angle += safeDt * 0.6;
      if (p.flash > 0) p.flash = Math.max(0, p.flash - safeDt * 3);
    }

    for (const portal of this.portals) {
      portal.angle += safeDt * 2.2;
      if (portal.flash > 0) portal.flash = Math.max(0, portal.flash - safeDt * 3);
    }

    // Sub-stepped photon physics
    const subDt = safeDt / SUBSTEPS;
    for (let stepIdx = 0; stepIdx < SUBSTEPS; stepIdx++) {
      this._stepPhotons(subDt, stepIdx === SUBSTEPS - 1);
    }

    this._updateVisualsOnly(safeDt);
  }

  _updateVisualsOnly(dt) {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const pt = this.particles[i];
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      pt.vx *= Math.pow(0.18, dt);
      pt.vy *= Math.pow(0.18, dt);
      pt.life -= dt;
      if (pt.life <= 0) this.particles.splice(i, 1);
    }

    for (let i = this.shockwaves.length - 1; i >= 0; i--) {
      const sw = this.shockwaves[i];
      sw.radius += (sw.maxRadius - sw.radius) * Math.min(1, dt * 8.5) + 45 * dt;
      sw.alpha -= dt * 1.9;
      if (sw.alpha <= 0 || sw.radius >= sw.maxRadius) {
        this.shockwaves.splice(i, 1);
      }
    }

    for (let i = this.floaters.length - 1; i >= 0; i--) {
      const fl = this.floaters[i];
      fl.y += fl.vy * dt;
      fl.life -= dt;
      if (fl.life <= 0) this.floaters.splice(i, 1);
    }
  }

  _emitPhoton(emitter) {
    if (this.photons.length > 36) return;
    const vx = Math.cos(emitter.angle) * emitter.speed;
    const vy = Math.sin(emitter.angle) * emitter.speed;
    this.photons.push({
      id: this.nextId++,
      x: emitter.x + Math.cos(emitter.angle) * 20,
      y: emitter.y + Math.sin(emitter.angle) * 20,
      vx,
      vy,
      color: emitter.color,
      bounces: 0,
      age: 0,
      trail: [],
      lastHitId: null,
      lastHitCooldown: 0,
      portalCooldown: 0,
      prismCooldown: 0,
    });
  }

  _stepPhotons(dt, recordTrail) {
    for (let i = this.photons.length - 1; i >= 0; i--) {
      const p = this.photons[i];
      p.age += dt;
      if (p.lastHitCooldown > 0) p.lastHitCooldown -= dt;
      if (p.portalCooldown > 0) p.portalCooldown -= dt;
      if (p.prismCooldown > 0) p.prismCooldown -= dt;

      // Gravity wells
      let absorbedByWell = false;
      for (const well of this.wells) {
        const dx = well.x - p.x;
        const dy = well.y - p.y;
        const distSq = dx * dx + dy * dy;
        const dist = Math.sqrt(distSq);
        if (dist < well.killRadius) {
          this.spawnParticles(p.x, p.y, '#a78bfa', 12, 110);
          if (this.mode !== 'demo') this.sound.playHazardHit(p.x / WORLD_W);
          this.photons.splice(i, 1);
          absorbedByWell = true;
          break;
        }
        if (dist < well.range) {
          const pull = well.strength / (distSq + 2200);
          p.vx += (dx / dist) * pull * dt;
          p.vy += (dy / dist) * pull * dt;
        }
      }
      if (absorbedByWell) continue;

      // Gentle magnetic capture assist near matching target rings
      for (const target of this.targets) {
        if (target.completed) continue;
        const colorMatch = target.color === 'any' || target.color === p.color;
        if (!colorMatch) continue;
        const dx = target.x - p.x;
        const dy = target.y - p.y;
        const dist = Math.hypot(dx, dy);
        if (dist < target.radius * 1.9 && dist > 1) {
          const assist = 140 * dt;
          p.vx += (dx / dist) * assist;
          p.vy += (dy / dist) * assist;
        }
      }

      // Clamp speed
      const sp = Math.hypot(p.vx, p.vy);
      if (sp > MAX_SPEED) {
        p.vx = (p.vx / sp) * MAX_SPEED;
        p.vy = (p.vy / sp) * MAX_SPEED;
      } else if (sp < MIN_SPEED && sp > 1) {
        p.vx = (p.vx / sp) * MIN_SPEED;
        p.vy = (p.vy / sp) * MIN_SPEED;
      }

      p.x += p.vx * dt;
      p.y += p.vy * dt;

      if (recordTrail) {
        p.trail.push({ x: p.x, y: p.y, color: p.color });
        if (p.trail.length > 20) p.trail.shift();
      }

      // Remove out-of-bounds or expired photons
      if (p.x < -70 || p.x > WORLD_W + 70 || p.y < -70 || p.y > WORLD_H + 70 || p.age > 14) {
        this.photons.splice(i, 1);
        continue;
      }

      // Check prisms
      if (p.prismCooldown <= 0) {
        for (const prism of this.prisms) {
          if (Math.hypot(p.x - prism.x, p.y - prism.y) < prism.radius + PHOTON_RADIUS) {
            p.color = prism.targetColor;
            p.prismCooldown = 0.25;
            prism.flash = 1;
            const hex = COLORS[prism.targetColor].hex;
            this.spawnParticles(p.x, p.y, hex, 10, 120);
            this.spawnShockwave(prism.x, prism.y, hex, prism.radius * 1.9);
            if (this.mode !== 'demo') this.sound.playPrismPass(prism.x / WORLD_W);
            break;
          }
        }
      }

      // Check portals
      if (p.portalCooldown <= 0 && this.portals.length >= 2) {
        for (const portal of this.portals) {
          if (Math.hypot(p.x - portal.x, p.y - portal.y) < portal.radius + 2) {
            const twin = this.portals.find((other) => other.id !== portal.id && other.pairId === portal.pairId);
            if (twin) {
              const curSpeed = Math.hypot(p.vx, p.vy);
              const outAngle = twin.exitAngle !== undefined ? twin.exitAngle : Math.atan2(p.vy, p.vx);
              p.x = twin.x + Math.cos(outAngle) * (twin.radius + 8);
              p.y = twin.y + Math.sin(outAngle) * (twin.radius + 8);
              p.vx = Math.cos(outAngle) * curSpeed;
              p.vy = Math.sin(outAngle) * curSpeed;
              p.portalCooldown = 0.3;
              p.trail = [{ x: p.x, y: p.y, color: p.color }];
              portal.flash = 1;
              twin.flash = 1;
              this.spawnShockwave(portal.x, portal.y, portal.color, 42);
              this.spawnShockwave(twin.x, twin.y, twin.color, 52);
              this.spawnParticles(twin.x, twin.y, twin.color, 12, 130);
              if (this.mode !== 'demo') this.sound.playPortalWarp(twin.x / WORLD_W);
              break;
            }
          }
        }
      }

      // Check target rings
      let captured = false;
      for (let ti = this.targets.length - 1; ti >= 0; ti--) {
        const target = this.targets[ti];
        if (target.completed) continue;
        if (Math.hypot(p.x - target.x, p.y - target.y) < target.radius + PHOTON_RADIUS * 0.7) {
          const match = target.color === 'any' || target.color === p.color;
          if (match) {
            this._onTargetHit(target, ti, p);
            this.photons.splice(i, 1);
            captured = true;
            break;
          } else {
            // Wrong color bounces gently with visual feedback
            const nx = (p.x - target.x) / Math.max(1, Math.hypot(p.x - target.x, p.y - target.y));
            const ny = (p.y - target.y) / Math.max(1, Math.hypot(p.x - target.x, p.y - target.y));
            const dot = p.vx * nx + p.vy * ny;
            if (dot < 0) {
              p.vx -= 2 * dot * nx;
              p.vy -= 2 * dot * ny;
              p.x = target.x + nx * (target.radius + PHOTON_RADIUS + 2);
              p.y = target.y + ny * (target.radius + PHOTON_RADIUS + 2);
              this.spawnFloater(target.x, target.y - target.radius - 10, `需要${COLORS[target.color].label}`, COLORS[target.color].hex);
              this.sound.playHazardHit(target.x / WORLD_W);
            }
          }
        }
      }
      if (captured) continue;

      // Check walls (absorb or mirror)
      let destroyedByWall = false;
      for (const wall of this.walls) {
        if (p.lastHitId === wall.id && p.lastHitCooldown > 0) continue;
        const hit = distToSegment(p.x, p.y, wall.x1, wall.y1, wall.x2, wall.y2);
        if (hit.dist < PHOTON_RADIUS + 4.5) {
          if (wall.type === 'absorb') {
            wall.flash = 1;
            this.spawnParticles(hit.cx, hit.cy, '#f43f5e', 10, 110);
            if (this.mode !== 'demo') this.sound.playHazardHit(hit.cx / WORLD_W);
            this.photons.splice(i, 1);
            destroyedByWall = true;
            break;
          } else {
            // Mirror reflection
            this._reflectPhotonOffSegment(p, wall.x1, wall.y1, wall.x2, wall.y2, hit, 1.03, wall.id);
            wall.flash = 1;
            p.bounces += 1;
            this.spawnParticles(hit.cx, hit.cy, '#dbeafe', 8, 120);
            if (this.mode !== 'demo') this.sound.playMirrorBounce(hit.cx / WORLD_W);
            break;
          }
        }
      }
      if (destroyedByWall) continue;

      // Check user-drawn elastic chord strings
      for (const str of this.strings) {
        if (p.lastHitId === str.id && p.lastHitCooldown > 0) continue;
        const hit = distToSegment(p.x, p.y, str.x1, str.y1, str.x2, str.y2);
        if (hit.dist < PHOTON_RADIUS + 5.5) {
          const oldSpeed = Math.hypot(p.vx, p.vy);
          this._reflectPhotonOffSegment(p, str.x1, str.y1, str.x2, str.y2, hit, str.boost, str.id);
          p.bounces += 1;
          str.bounces += 1;
          str.vibAmp = Math.min(22, 11 + oldSpeed * 0.025);
          str.vibPhase = 0;
          str.vibHitT = hit.t;
          str.flash = 1;

          this.spawnParticles(hit.cx, hit.cy, str.color, 11, 135);
          this.spawnShockwave(hit.cx, hit.cy, str.color, 34);

          if (this.mode !== 'demo') {
            this.sound.playStringPluck(str.lengthRatio, oldSpeed / 500, hit.cx / WORLD_W, this.combo);
          }
          break;
        }
      }
    }
  }

  _reflectPhotonOffSegment(p, x1, y1, x2, y2, hit, boost, segId) {
    const sx = x2 - x1;
    const sy = y2 - y1;
    const sLen = Math.hypot(sx, sy) || 1;
    let nx = -sy / sLen;
    let ny = sx / sLen;

    // Ensure normal faces incoming velocity
    const dot = p.vx * nx + p.vy * ny;
    if (dot > 0) {
      nx = -nx;
      ny = -ny;
    }

    const vDotN = p.vx * nx + p.vy * ny;
    p.vx = (p.vx - 2 * vDotN * nx) * boost;
    p.vy = (p.vy - 2 * vDotN * ny) * boost;

    // Clamp post-bounce speed
    const sp = Math.hypot(p.vx, p.vy);
    if (sp > MAX_SPEED) {
      p.vx = (p.vx / sp) * MAX_SPEED;
      p.vy = (p.vy / sp) * MAX_SPEED;
    } else if (sp < MIN_SPEED) {
      p.vx = (p.vx / sp) * MIN_SPEED;
      p.vy = (p.vy / sp) * MIN_SPEED;
    }

    p.x = hit.cx + nx * (PHOTON_RADIUS + 6.2);
    p.y = hit.cy + ny * (PHOTON_RADIUS + 6.2);
    p.lastHitId = segId;
    p.lastHitCooldown = 0.045;
  }

  _onTargetHit(target, targetIndex, photon) {
    target.charge += 1;
    target.pulse = 1;

    this.combo += 1;
    this.maxCombo = Math.max(this.maxCombo, this.combo);
    this.comboTimer = 3.8;

    const wasFever = this.fever;
    if (this.combo >= 8 && !this.fever) {
      this.fever = true;
      this.sound.playFeverStart();
      this.spawnFloater(WORLD_W / 2, 110, '✦ 交响狂热 FEVER ×2 ✦', '#ffcb52');
    } else if (!wasFever && this.fever) {
      this.sound.playFeverStart();
    }

    const colorHex = COLORS[photon.color]?.hex || '#4df4ff';
    const ratio = target.charge / target.required;
    this.sound.playGoalHit(ratio, target.x / WORLD_W, this.combo);
    this.spawnParticles(target.x, target.y, colorHex, 16, 155);
    this.spawnShockwave(target.x, target.y, colorHex, target.radius * 2.1);

    if (this.mode === 'endless') {
      const bounceMult = Math.max(1, photon.bounces);
      const feverMult = this.fever ? 2 : 1;
      const bonusMult = target.bonus ? 2 : 1;
      const pts = Math.round(50 * bounceMult * feverMult * bonusMult);
      this.score += pts;
      const tag = bounceMult >= 2 ? `+${pts} (${bounceMult}弦折射!)` : `+${pts}`;
      this.spawnFloater(target.x, target.y - target.radius - 8, tag, target.bonus ? '#ffcb52' : colorHex);
    } else if (photon.bounces >= 2) {
      this.spawnFloater(target.x, target.y - target.radius - 8, `${photon.bounces}弦精准折射!`, '#ffcb52');
    }

    if (target.charge >= target.required) {
      this._onTargetCompleted(target, targetIndex);
    }

    this.callbacks.onHudUpdate?.();
  }

  _onTargetCompleted(target, targetIndex) {
    target.completed = true;
    const hex = COLORS[target.color]?.hex || '#ffcb52';
    this.spawnParticles(target.x, target.y, '#ffcb52', 32, 220);
    this.spawnShockwave(target.x, target.y, '#ffcb52', target.radius * 3.4);
    this.triggerShake(5.5, 0.18);

    if (this.mode === 'campaign') {
      this.spawnFloater(target.x, target.y - 16, '★ 星环点亮!', '#ffcb52');
      const allDone = this.targets.every((t) => t.completed);
      if (allDone && !this.finished) {
        this.finished = true;
        this.hitStop = 0.08;
        this.sound.playLevelClear();
        const stars = this._computeLevelStars();
        this.callbacks.onLevelClear?.({
          levelIndex: this.levelIndex,
          level: this.level,
          stars,
          stringsUsed: this.stringsDrawnCount,
          elapsed: this.elapsed,
          maxCombo: this.maxCombo,
        });
      }
    } else if (this.mode === 'endless') {
      this.ringsCleared += 1;
      const clearBonus = (target.bonus ? 400 : 200) * (this.fever ? 2 : 1);
      this.score += clearBonus;
      this.spawnFloater(target.x, target.y - 14, `★ 共鸣爆发 +${clearBonus}`, '#ffcb52');
      this.targets.splice(targetIndex, 1);

      // Progressive endless twists
      if (this.ringsCleared === 4 && this.wells.length === 0) {
        this.wells.push({ id: 'ew-1', x: 520, y: 310, strength: 8800000, range: 210, killRadius: 20 });
        this.spawnFloater(520, 260, '引力奇点浮现!', '#a78bfa');
      }
      if (this.ringsCleared === 8 && this.emitters.length < 2) {
        this.emitters.push({
          id: 'ee-1',
          x: WORLD_W - 115,
          y: 160,
          angle: Math.PI - 0.3,
          speed: 300,
          interval: 1.25,
          timer: 0.4,
          color: 'magenta',
          pulse: 0,
          sweep: { base: Math.PI - 0.35, amp: 0.36, speed: 0.55 },
        });
        this.spawnFloater(WORLD_W - 180, 120, '双星核启动!', '#ff5cb8');
      }
      if (this.ringsCleared === 12 && this.prisms.length === 0) {
        this.prisms.push({ id: 'ep-1', x: 460, y: 170, radius: 28, targetColor: 'gold', angle: 0, flash: 1 });
        this.spawnFloater(460, 130, '金色棱镜出现!', '#ffcb52');
      }

      this._spawnEndlessTarget();
    }
  }

  _computeLevelStars() {
    const par = this.level.parStrings ?? 2;
    if (this.stringsDrawnCount <= par) return 3;
    if (this.stringsDrawnCount <= par + 2) return 2;
    return 1;
  }

  getCampaignProgress() {
    let cur = 0;
    let total = 0;
    for (const t of this.targets) {
      cur += Math.min(t.charge, t.required);
      total += t.required;
    }
    return { cur, total: Math.max(1, total) };
  }
}
