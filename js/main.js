import { SoundEngine } from './audio.js';
import { GameEngine, MIN_STRING_LEN } from './engine.js';
import { GameRenderer } from './renderer.js';
import { LEVELS } from './levels.js';

const STORAGE_KEY = 'chord_orbit_save_v1';

// --- Modern Web Guidance: Dialog light-dismiss & top-layer exit animation fallbacks ---
let supportsDisplayTransition;
function canTransitionDisplay() {
  if (supportsDisplayTransition !== undefined) return supportsDisplayTransition;
  if (!window.CSS?.supports?.('transition-behavior', 'allow-discrete') || !document.body) {
    return false;
  }
  const probe = document.createElement('div');
  probe.style.cssText = 'transition: display 1s allow-discrete !important; display: block;';
  document.body.appendChild(probe);
  getComputedStyle(probe).display;
  probe.style.display = 'none';
  supportsDisplayTransition = getComputedStyle(probe).display === 'block';
  probe.remove();
  return supportsDisplayTransition;
}

function supportsTopLayerExit() {
  return Boolean(window.CSS?.supports?.('overlay', 'auto') && canTransitionDisplay());
}

async function closeDialogSmooth(dialog) {
  if (!dialog || !dialog.open) return;
  if (!supportsTopLayerExit()) {
    dialog.setAttribute('data-closing', '');
    const animations = dialog.getAnimations({ subtree: true });
    if (animations.length > 0) {
      await Promise.race([
        Promise.allSettled(animations.map((a) => a.finished)),
        new Promise((r) => setTimeout(r, 400)),
      ]);
    }
    if (!dialog.hasAttribute('data-closing')) return;
    dialog.removeAttribute('data-closing');
  }
  dialog.close();
}

function setupModernDialog(dialog) {
  if (!dialog) return;
  // Route cancel (Esc / closedby light-dismiss) through smooth exit fallback
  dialog.addEventListener('cancel', (event) => {
    if (!supportsTopLayerExit()) {
      event.preventDefault();
      closeDialogSmooth(dialog);
    }
  });

  // Fallback for browsers without closedby="any"
  if (!('closedBy' in HTMLDialogElement.prototype)) {
    dialog.addEventListener('click', (event) => {
      if (event.target !== dialog) return;
      const rect = dialog.getBoundingClientRect();
      const inside =
        rect.top <= event.clientY &&
        event.clientY <= rect.top + rect.height &&
        rect.left <= event.clientX &&
        event.clientX <= rect.left + rect.width;
      if (!inside) {
        closeDialogSmooth(dialog);
      }
    });
  }
}

// --- Persistence ---
function loadSave() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return { stars: {}, endlessBest: 0, lastLevel: 0 };
    const parsed = JSON.parse(raw);
    return {
      stars: parsed.stars || {},
      endlessBest: Number(parsed.endlessBest) || 0,
      lastLevel: Number(parsed.lastLevel) || 0,
    };
  } catch {
    return { stars: {}, endlessBest: 0, lastLevel: 0 };
  }
}

function persistSave(save) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(save));
  } catch {
    // Ignore private-mode storage errors
  }
}

// --- App Bootstrap ---
const canvas = document.getElementById('gameCanvas');
const sound = new SoundEngine();
const renderer = new GameRenderer(canvas);
const save = loadSave();

// DOM references
const els = {
  titleOverlay: document.getElementById('titleOverlay'),
  campaignProgressTag: document.getElementById('campaignProgressTag'),
  endlessBestTag: document.getElementById('endlessBestTag'),
  modeBadge: document.getElementById('modeBadge'),
  levelName: document.getElementById('levelName'),
  progressLabel: document.getElementById('progressLabel'),
  progressFill: document.getElementById('progressFill'),
  progressText: document.getElementById('progressText'),
  stringSlotsDots: document.getElementById('stringSlotsDots'),
  scorePill: document.getElementById('scorePill'),
  scoreLabel: document.getElementById('scoreLabel'),
  scoreValue: document.getElementById('scoreValue'),
  endlessLives: document.getElementById('endlessLives'),
  livesDots: document.getElementById('livesDots'),
  hintBanner: document.getElementById('hintBanner'),
  btnHome: document.getElementById('btnHome'),
  btnStartCampaign: document.getElementById('btnStartCampaign'),
  btnStartEndless: document.getElementById('btnStartEndless'),
  btnClear: document.getElementById('btnClear'),
  btnRestart: document.getElementById('btnRestart'),
  btnPause: document.getElementById('btnPause'),
  iconPause: document.getElementById('iconPause'),
  iconPlay: document.getElementById('iconPlay'),
  btnSound: document.getElementById('btnSound'),
  iconSoundOn: document.getElementById('iconSoundOn'),
  iconSoundOff: document.getElementById('iconSoundOff'),
  btnLevels: document.getElementById('btnLevels'),
  btnHelp: document.getElementById('btnHelp'),
  btnSwitchEndless: document.getElementById('btnSwitchEndless'),
  levelsDialog: document.getElementById('levelsDialog'),
  levelsGrid: document.getElementById('levelsGrid'),
  starsSummary: document.getElementById('starsSummary'),
  helpDialog: document.getElementById('helpDialog'),
  victoryDialog: document.getElementById('victoryDialog'),
  victoryTitle: document.getElementById('victoryTitle'),
  victorySub: document.getElementById('victorySub'),
  victoryStars: document.getElementById('victoryStars'),
  statStrings: document.getElementById('statStrings'),
  statTime: document.getElementById('statTime'),
  statCombo: document.getElementById('statCombo'),
  btnVictoryReplay: document.getElementById('btnVictoryReplay'),
  btnVictoryNext: document.getElementById('btnVictoryNext'),
  endlessOverDialog: document.getElementById('endlessOverDialog'),
  endlessScoreStat: document.getElementById('endlessScoreStat'),
  endlessBestStat: document.getElementById('endlessBestStat'),
  endlessRingsStat: document.getElementById('endlessRingsStat'),
  btnEndlessHome: document.getElementById('btnEndlessHome'),
  btnEndlessRetry: document.getElementById('btnEndlessRetry'),
};

[els.levelsDialog, els.helpDialog, els.victoryDialog, els.endlessOverDialog].forEach(setupModernDialog);

const engine = new GameEngine(sound, {
  onHudUpdate: () => updateHud(),
  onLevelClear: (summary) => handleLevelClear(summary),
  onEndlessOver: (summary) => handleEndlessOver(summary),
});

function totalEarnedStars() {
  return Object.values(save.stars).reduce((acc, v) => acc + (Number(v) || 0), 0);
}

function updateTitleTags() {
  const earned = totalEarnedStars();
  els.campaignProgressTag.textContent = earned > 0 ? `已获 ${earned}/${LEVELS.length * 3} ★` : '12 关递增机制';
  els.endlessBestTag.textContent = `最高分 ${save.endlessBest}`;
}

function updateHud() {
  if (engine.mode === 'campaign') {
    const idx = engine.levelIndex + 1;
    els.modeBadge.textContent = `星图 ${String(idx).padStart(2, '0')}/${LEVELS.length}`;
    els.levelName.textContent = engine.level.name;

    const { cur, total } = engine.getCampaignProgress();
    els.progressLabel.textContent = '共鸣';
    els.progressFill.style.width = `${Math.round((cur / total) * 100)}%`;
    els.progressText.textContent = `${cur}/${total}`;

    els.scoreLabel.textContent = engine.fever ? '狂热' : '连击';
    els.scoreValue.textContent = `x${engine.combo}`;
    els.scorePill.classList.toggle('fever', engine.fever);
    els.endlessLives.hidden = true;
    els.hintBanner.textContent = engine.level.hint || engine.level.subtitle;
    els.hintBanner.classList.remove('hidden');
  } else if (engine.mode === 'endless') {
    els.modeBadge.textContent = '无尽交响';
    els.levelName.textContent = engine.fever ? 'FEVER ×2' : `已点亮 ${engine.ringsCleared} 环`;

    const comboRatio = Math.min(1, engine.combo / 8);
    els.progressLabel.textContent = engine.fever ? '狂热中' : '狂热槽';
    els.progressFill.style.width = `${Math.round(comboRatio * 100)}%`;
    els.progressText.textContent = `x${engine.combo}`;

    els.scoreLabel.textContent = '得分';
    els.scoreValue.textContent = String(engine.score);
    els.scorePill.classList.toggle('fever', engine.fever);

    els.endlessLives.hidden = false;
    els.livesDots.innerHTML = '';
    for (let i = 0; i < engine.maxLives; i++) {
      const dot = document.createElement('span');
      dot.className = `life-dot${i >= engine.lives ? ' lost' : ''}`;
      els.livesDots.appendChild(dot);
    }

    els.hintBanner.textContent = '连续多弦折射得分翻倍 · 在倒计时归零前点亮星环！';
    els.hintBanner.classList.remove('hidden');
  } else {
    els.modeBadge.textContent = '深空弦域';
    els.levelName.textContent = '待演奏';
    els.progressFill.style.width = '0%';
    els.progressText.textContent = '0/0';
    els.scoreValue.textContent = 'x0';
    els.endlessLives.hidden = true;
    els.hintBanner.classList.add('hidden');
  }

  // String slot dots
  els.stringSlotsDots.innerHTML = '';
  for (let i = 0; i < engine.maxStrings; i++) {
    const dot = document.createElement('span');
    dot.className = `slot-dot${i < engine.strings.length ? ' used' : ''}`;
    els.stringSlotsDots.appendChild(dot);
  }

  // Pause icon sync
  els.iconPause.hidden = engine.paused;
  els.iconPlay.hidden = !engine.paused;
  els.btnPause.setAttribute('aria-label', engine.paused ? '继续游戏' : '暂停游戏');
}

function renderLevelsGrid() {
  els.starsSummary.textContent = `已获得 ${totalEarnedStars()} / ${LEVELS.length * 3} ★`;
  els.levelsGrid.innerHTML = '';

  LEVELS.forEach((lvl, idx) => {
    const earned = save.stars[lvl.id] || 0;
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `level-tile${engine.mode === 'campaign' && engine.levelIndex === idx ? ' active' : ''}`;
    btn.innerHTML = `
      <span class="lvl-num">星图 ${String(lvl.id).padStart(2, '0')}</span>
      <span class="lvl-name">${lvl.name}</span>
      <span class="lvl-stars" aria-label="${earned}星">${'★'.repeat(earned)}${'☆'.repeat(3 - earned)}</span>
    `;
    btn.addEventListener('click', () => {
      sound.unlock();
      startCampaignLevel(idx);
      closeDialogSmooth(els.levelsDialog);
    });
    els.levelsGrid.appendChild(btn);
  });
}

function startCampaignLevel(idx) {
  els.titleOverlay.hidden = true;
  save.lastLevel = idx;
  persistSave(save);
  engine.loadLevel(idx);
  updateHud();
}

function startEndlessMode() {
  els.titleOverlay.hidden = true;
  engine.loadEndless();
  updateHud();
}

function showTitle() {
  updateTitleTags();
  engine.loadDemo();
  updateHud();
  els.titleOverlay.hidden = false;
}

function handleLevelClear({ levelIndex, level, stars, stringsUsed, elapsed, maxCombo }) {
  const prev = save.stars[level.id] || 0;
  if (stars > prev) {
    save.stars[level.id] = stars;
    persistSave(save);
  }
  updateTitleTags();

  const isLast = levelIndex >= LEVELS.length - 1;
  els.victoryTitle.textContent = isLast ? '星海终章共鸣达成！' : `星图 ${String(level.id).padStart(2, '0')} · ${level.name} 通关`;
  els.victorySub.textContent = isLast
    ? '你已点亮全部 12 座星图！试试在无尽交响中刷新最高分吧。'
    : `标准三星用弦数：≤ ${level.parStrings} 根`;

  els.victoryStars.innerHTML = '';
  for (let i = 1; i <= 3; i++) {
    const span = document.createElement('span');
    span.className = `star-icon${i <= stars ? ' lit' : ''}`;
    span.textContent = '★';
    els.victoryStars.appendChild(span);
  }

  els.statStrings.textContent = String(stringsUsed);
  els.statTime.textContent = `${elapsed.toFixed(1)}s`;
  els.statCombo.textContent = `x${maxCombo}`;
  els.btnVictoryNext.textContent = isLast ? '进入无尽交响 →' : '下一星图 →';

  setTimeout(() => {
    if (!els.victoryDialog.open) els.victoryDialog.showModal();
  }, 420);
}

function handleEndlessOver({ score, ringsCleared }) {
  if (score > save.endlessBest) {
    save.endlessBest = score;
    persistSave(save);
  }
  updateTitleTags();
  els.endlessScoreStat.textContent = String(score);
  els.endlessBestStat.textContent = String(save.endlessBest);
  els.endlessRingsStat.textContent = String(ringsCleared);

  setTimeout(() => {
    if (!els.endlessOverDialog.open) els.endlessOverDialog.showModal();
  }, 360);
}

// --- Pointer Interaction (Mouse + Touch unified) ---
const dragState = {
  active: false,
  pointerId: null,
  x1: 0,
  y1: 0,
  x2: 0,
  y2: 0,
};

canvas.addEventListener('contextmenu', (e) => {
  e.preventDefault();
  if (engine.mode === 'demo' || engine.paused) return;
  const pt = renderer.screenToWorld(e.clientX, e.clientY);
  engine.removeStringNear(pt.x, pt.y, 22);
});

canvas.addEventListener('pointerdown', (e) => {
  sound.unlock();
  if (engine.mode === 'demo' || engine.paused || engine.finished) return;
  if (e.button === 2) return; // handled by contextmenu

  canvas.setPointerCapture(e.pointerId);
  const pt = renderer.screenToWorld(e.clientX, e.clientY);
  dragState.active = true;
  dragState.pointerId = e.pointerId;
  dragState.x1 = pt.x;
  dragState.y1 = pt.y;
  dragState.x2 = pt.x;
  dragState.y2 = pt.y;
});

canvas.addEventListener('pointermove', (e) => {
  if (!dragState.active || e.pointerId !== dragState.pointerId) return;
  const pt = renderer.screenToWorld(e.clientX, e.clientY);
  dragState.x2 = pt.x;
  dragState.y2 = pt.y;
});

function finishDrag(e) {
  if (!dragState.active || e.pointerId !== dragState.pointerId) return;
  const pt = renderer.screenToWorld(e.clientX, e.clientY);
  dragState.x2 = pt.x;
  dragState.y2 = pt.y;

  const len = Math.hypot(dragState.x2 - dragState.x1, dragState.y2 - dragState.y1);
  if (len >= MIN_STRING_LEN) {
    engine.addString(dragState.x1, dragState.y1, dragState.x2, dragState.y2);
  } else if (len < 12) {
    // Quick tap on an existing string removes that single string
    engine.removeStringNear(pt.x, pt.y, 18);
  }

  dragState.active = false;
  dragState.pointerId = null;
}

canvas.addEventListener('pointerup', finishDrag);
canvas.addEventListener('pointercancel', () => {
  dragState.active = false;
  dragState.pointerId = null;
});

// --- Button & Keyboard Wiring ---
els.btnStartCampaign.addEventListener('click', () => {
  sound.unlock();
  startCampaignLevel(save.lastLevel || 0);
});

els.btnStartEndless.addEventListener('click', () => {
  sound.unlock();
  startEndlessMode();
});

els.btnHome.addEventListener('click', () => {
  showTitle();
});

els.btnClear.addEventListener('click', () => {
  sound.unlock();
  engine.clearStrings();
});

els.btnRestart.addEventListener('click', () => {
  sound.unlock();
  if (engine.mode === 'campaign') engine.loadLevel(engine.levelIndex);
  else if (engine.mode === 'endless') engine.loadEndless();
});

els.btnPause.addEventListener('click', () => {
  if (engine.mode === 'demo' || engine.finished) return;
  engine.paused = !engine.paused;
  updateHud();
});

els.btnSound.addEventListener('click', () => {
  sound.unlock();
  sound.setMuted(!sound.muted);
  els.iconSoundOn.hidden = sound.muted;
  els.iconSoundOff.hidden = !sound.muted;
  els.btnSound.setAttribute('aria-label', sound.muted ? '开启音效' : '关闭音效');
});

els.btnLevels.addEventListener('click', () => {
  sound.unlock();
  renderLevelsGrid();
  els.levelsDialog.showModal();
});

els.btnSwitchEndless.addEventListener('click', () => {
  sound.unlock();
  closeDialogSmooth(els.levelsDialog);
  startEndlessMode();
});

els.btnHelp.addEventListener('click', () => {
  els.helpDialog.showModal();
});

document.querySelectorAll('[data-close-dialog]').forEach((btn) => {
  btn.addEventListener('click', () => {
    const id = btn.getAttribute('data-close-dialog');
    closeDialogSmooth(document.getElementById(id));
  });
});

els.btnVictoryReplay.addEventListener('click', () => {
  closeDialogSmooth(els.victoryDialog);
  engine.loadLevel(engine.levelIndex);
});

els.btnVictoryNext.addEventListener('click', () => {
  closeDialogSmooth(els.victoryDialog);
  if (engine.levelIndex < LEVELS.length - 1) {
    startCampaignLevel(engine.levelIndex + 1);
  } else {
    startEndlessMode();
  }
});

els.btnEndlessRetry.addEventListener('click', () => {
  closeDialogSmooth(els.endlessOverDialog);
  startEndlessMode();
});

els.btnEndlessHome.addEventListener('click', () => {
  closeDialogSmooth(els.endlessOverDialog);
  renderLevelsGrid();
  els.levelsDialog.showModal();
});

window.addEventListener('keydown', (e) => {
  if (document.querySelector('dialog[open]')) return;
  if (!els.titleOverlay.hidden) return;

  if (e.code === 'KeyC') {
    engine.clearStrings();
  } else if (e.code === 'KeyR') {
    if (engine.mode === 'campaign') engine.loadLevel(engine.levelIndex);
    else if (engine.mode === 'endless') engine.loadEndless();
  } else if (e.code === 'Space') {
    e.preventDefault();
    if (!engine.finished) {
      engine.paused = !engine.paused;
      updateHud();
    }
  } else if (e.code === 'KeyM') {
    els.btnSound.click();
  }
});

window.addEventListener('resize', () => renderer.resize());

// --- Main Animation Loop ---
updateTitleTags();
updateHud();

let lastTime = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - lastTime) / 1000);
  lastTime = now;

  engine.step(dt);
  renderer.render(engine, dragState);
  requestAnimationFrame(frame);
}

requestAnimationFrame(frame);
