import { loadState, saveState, todayKey } from './storage.js';
import { SoundEngine } from './audio.js';
import { THEMES } from './puzzles.js';
import { BoltSortGame } from './game.js';
import { MONETIZATION_CONFIG } from './monetization-config.js';
import { PlatformManager } from './platform.js';
import {
  SUPPORTED_LANGS,
  detectBestLanguage,
  setActiveLanguage,
  getActiveLanguage,
  t,
  tStage,
  tTheme,
  tProduct,
} from './i18n.js';

const EXTRA_MOVES_COST = 15;
const DAILY_REWARD = 25;

const state = loadState();
setActiveLanguage(detectBestLanguage({ savedLang: state.lang }));

const sound = new SoundEngine(state.muted);

let lastHud = {
  level: state.level,
  stageKey: 'first_step',
  name: '',
  remaining: 3,
  movesLeft: 18,
  undosLeft: 3,
  canUndo: false,
  hintActive: false,
  magnetActive: false,
};
let lastWin = null;
let lastFail = { reason: 'moves', remaining: 0 };

// DOM refs
const appShell = document.getElementById('app-shell');
const bgSky = document.getElementById('bg-sky');
const canvas = document.getElementById('game-canvas');
const fxLayer = document.getElementById('fx-layer');

// HUD
const hud = document.getElementById('hud');
const hudGems = document.getElementById('hud-gems');
const hudLevelLabel = document.getElementById('hud-level-label');
const hudShape = document.getElementById('hud-shape');
const hudRemaining = document.getElementById('hud-remaining');
const hudMoves = document.getElementById('hud-moves');
const movesPill = document.getElementById('moves-pill');
const hintBanner = document.getElementById('hint-banner');
const magnetBanner = document.getElementById('magnet-banner');

const btnHome = document.getElementById('btn-home');
const btnHudGems = document.getElementById('btn-hud-gems');
const btnSound = document.getElementById('btn-sound');
const btnHomeSound = document.getElementById('btn-home-sound');
const btnRestart = document.getElementById('btn-restart');

const dock = document.getElementById('dock');
const btnUndo = document.getElementById('btn-undo');
const undoChip = document.getElementById('undo-chip');
const btnHint = document.getElementById('btn-hint');
const btnMagnet = document.getElementById('btn-magnet');
const btnTheme = document.getElementById('btn-theme');

// Home
const overlayHome = document.getElementById('overlay-home');
const btnHomeGems = document.getElementById('btn-home-gems');
const homeGems = document.getElementById('home-gems');
const homeStreak = document.getElementById('home-streak');
const homeStageLabel = document.getElementById('home-stage-label');
const platformBadge = document.getElementById('platform-badge');
const playBtnLabel = document.getElementById('play-btn-label');
const btnDaily = document.getElementById('btn-daily');
const dailyDot = document.getElementById('daily-dot');
const dailyLabel = document.getElementById('daily-label');
const btnPlay = document.getElementById('btn-play');
const btnStore = document.getElementById('btn-store');
const btnHomeTheme = document.getElementById('btn-home-theme');
const btnStats = document.getElementById('btn-stats');
const btnLang = document.getElementById('btn-lang');
const langCodeBadge = document.getElementById('lang-code-badge');

// Modals
const overlayLang = document.getElementById('overlay-lang');
const btnLangAuto = document.getElementById('btn-lang-auto');
const langGrid = document.getElementById('lang-grid');
const btnLangClose = document.getElementById('btn-lang-close');

const overlayStore = document.getElementById('overlay-store');
const storeGems = document.getElementById('store-gems');
const storeList = document.getElementById('store-list');
const btnRestore = document.getElementById('btn-restore');
const btnStoreClose = document.getElementById('btn-store-close');

const overlayStats = document.getElementById('overlay-stats');
const statCurLevel = document.getElementById('stat-cur-level');
const statWins = document.getElementById('stat-wins');
const statBolts = document.getElementById('stat-bolts');
const statStreak = document.getElementById('stat-streak');
const btnStatsClose = document.getElementById('btn-stats-close');

const overlayWin = document.getElementById('overlay-win');
const winSubtitle = document.getElementById('win-subtitle');
const winStreak = document.getElementById('win-streak');
const winBonus = document.getElementById('win-bonus');
const btnNextLevel = document.getElementById('btn-next-level');
const btnWinHome = document.getElementById('btn-win-home');

const overlayFail = document.getElementById('overlay-fail');
const failIcon = document.getElementById('fail-icon');
const failTitle = document.getElementById('fail-title');
const failSubtitle = document.getElementById('fail-subtitle');
const btnFailAdMoves = document.getElementById('btn-fail-ad-moves');
const btnExtraMoves = document.getElementById('btn-extra-moves');
const btnFailRetry = document.getElementById('btn-fail-retry');
const btnFailHome = document.getElementById('btn-fail-home');

const overlayShop = document.getElementById('overlay-shop');
const shopGems = document.getElementById('shop-gems');
const themeGrid = document.getElementById('theme-grid');
const btnShopClose = document.getElementById('btn-shop-close');

const overlaySim = document.getElementById('overlay-sim');
const simBadge = document.getElementById('sim-badge');
const simIcon = document.getElementById('sim-icon');
const simTitle = document.getElementById('sim-title');
const simDesc = document.getElementById('sim-desc');
const simProgressWrap = document.getElementById('sim-progress-wrap');
const simProgressBar = document.getElementById('sim-progress-bar');
const simCountdown = document.getElementById('sim-countdown');
const simActions = document.getElementById('sim-actions');
const btnSimConfirm = document.getElementById('btn-sim-confirm');
const btnSimCancel = document.getElementById('btn-sim-cancel');
const btnSimSkip = document.getElementById('btn-sim-skip');

function persist() {
  saveState(state);
}

function isDailyAvailable() {
  return state.lastDailyClaim !== todayKey();
}

function spawnFloat(textOrSpec, kind = '') {
  const el = document.createElement('div');
  el.className = `float-pop ${kind}`;
  if (typeof textOrSpec === 'object' && textOrSpec?.key) {
    el.textContent = t(textOrSpec.key, textOrSpec.vars || {});
  } else {
    el.textContent = String(textOrSpec);
  }
  fxLayer.appendChild(el);
  el.addEventListener('animationend', () => el.remove());
}

function runSimulatedRewardedAd({ title }) {
  return new Promise((resolve) => {
    simBadge.textContent = t('adSimBadge');
    simIcon.textContent = '🎬';
    simTitle.textContent = title || t('adTitleReward');
    simDesc.textContent = t('adSimDesc');
    simProgressWrap.classList.remove('hidden');
    simCountdown.classList.remove('hidden');
    simActions.classList.add('hidden');
    btnSimSkip.classList.add('hidden');
    simProgressBar.style.width = '0%';
    overlaySim.classList.remove('hidden');

    const totalMs = 3000;
    const start = performance.now();
    const tick = () => {
      const elapsed = performance.now() - start;
      const pct = Math.min(100, (elapsed / totalMs) * 100);
      simProgressBar.style.width = `${pct}%`;
      const left = Math.max(0, Math.ceil((totalMs - elapsed) / 1000));
      simCountdown.textContent = left > 0 ? String(left) : '✓';

      if (elapsed >= totalMs) {
        setTimeout(() => {
          overlaySim.classList.add('hidden');
          resolve(true);
        }, 200);
      } else {
        requestAnimationFrame(tick);
      }
    };
    requestAnimationFrame(tick);
  });
}

function runSimulatedInterstitialAd() {
  return new Promise((resolve) => {
    simBadge.textContent = t('intSimBadge');
    simIcon.textContent = '📺';
    simTitle.textContent = t('intSimTitle');
    simDesc.textContent = t('intSimDesc');
    simProgressWrap.classList.add('hidden');
    simCountdown.classList.add('hidden');
    simActions.classList.add('hidden');
    btnSimSkip.classList.remove('hidden');
    overlaySim.classList.remove('hidden');

    const finish = () => {
      btnSimSkip.removeEventListener('click', finish);
      overlaySim.classList.add('hidden');
      resolve(true);
    };
    btnSimSkip.addEventListener('click', finish);
  });
}

function runSimulatedPurchase(rawProduct) {
  const product = tProduct(rawProduct);
  return new Promise((resolve) => {
    simBadge.textContent = t('iapSimBadge');
    simIcon.textContent = product.icon || '💎';
    simTitle.textContent = product.title;
    simDesc.textContent = `${product.subtitle} — ${product.priceDisplay}`;
    simProgressWrap.classList.add('hidden');
    simCountdown.classList.add('hidden');
    btnSimSkip.classList.add('hidden');
    simActions.classList.remove('hidden');
    btnSimConfirm.textContent = t('iapBuyBtn', { price: product.priceDisplay });
    overlaySim.classList.remove('hidden');

    const cleanup = (ok) => {
      btnSimConfirm.removeEventListener('click', onConfirm);
      btnSimCancel.removeEventListener('click', onCancel);
      overlaySim.classList.add('hidden');
      resolve(ok);
    };
    const onConfirm = () => cleanup(true);
    const onCancel = () => cleanup(false);
    btnSimConfirm.addEventListener('click', onConfirm);
    btnSimCancel.addEventListener('click', onCancel);
  });
}

const platform = new PlatformManager({
  onAdStart: () => sound.setAdPaused(true),
  onAdEnd: () => sound.setAdPaused(false),
  onSimRewarded: runSimulatedRewardedAd,
  onSimInterstitial: runSimulatedInterstitialAd,
  onSimPurchase: runSimulatedPurchase,
});

function updateSoundIcons() {
  document.querySelectorAll('.icon-sound-on').forEach((el) => el.classList.toggle('hidden', state.muted));
  document.querySelectorAll('.icon-sound-off').forEach((el) => el.classList.toggle('hidden', !state.muted));
}

function updateUndoBadge() {
  if (lastHud.undosLeft > 0) {
    undoChip.textContent = String(lastHud.undosLeft);
    undoChip.classList.remove('is-ad');
  } else {
    undoChip.textContent = t('adBadge');
    undoChip.classList.add('is-ad');
  }
}

function applyThemeCSS(theme) {
  appShell.style.setProperty('--sky-top', theme.skyTop);
  appShell.style.setProperty('--sky-bottom', theme.skyBottom);
  appShell.style.setProperty('--accent', theme.accent);
  bgSky.style.background = `linear-gradient(175deg, ${theme.skyTop} 0%, ${theme.skyBottom} 100%)`;
}

function applyLanguage() {
  document.querySelectorAll('[data-i18n]').forEach((el) => {
    const key = el.getAttribute('data-i18n');
    el.textContent = t(key);
  });
  langCodeBadge.textContent = getActiveLanguage().toUpperCase();
  updateMetaUI();
  updateUndoBadge();

  const stageName = tStage(lastHud.stageKey, lastHud.name);
  hudLevelLabel.textContent = t('levelNum', { level: lastHud.level });
  hudShape.textContent = stageName;
  homeStageLabel.textContent = t('stageLabel', { level: lastHud.level, name: stageName });

  if (lastWin) {
    winSubtitle.textContent = t('winSubtitle', {
      level: lastWin.level,
      name: tStage(lastWin.stageKey, lastWin.name),
    });
  }

  failTitle.textContent = lastFail.reason === 'stuck' ? t('stuckTitle') : t('failTitle');
  failSubtitle.textContent = lastFail.reason === 'stuck'
    ? t('stuckSubtitle')
    : t('failSubtitle', { count: lastFail.remaining });

  if (!overlayStore.classList.contains('hidden')) renderStore();
  if (!overlayShop.classList.contains('hidden')) renderShop();
  if (!overlayLang.classList.contains('hidden')) renderLangPicker();
}

function updateMetaUI() {
  hudGems.textContent = String(state.gems);
  homeGems.textContent = String(state.gems);
  shopGems.textContent = String(state.gems);
  storeGems.textContent = String(state.gems);
  homeStreak.textContent = String(state.bestStreak);

  const avail = isDailyAvailable();
  dailyDot.classList.toggle('hidden', !avail);
  btnDaily.classList.toggle('claimed', !avail);
  dailyLabel.textContent = avail
    ? t('dailyReady', { gems: DAILY_REWARD })
    : t('dailyClaimed');

  playBtnLabel.textContent = t('continueBtn', { level: state.level });
  platformBadge.textContent = platform.mode === 'web' ? t('platformTestBadge') : platform.getPlatformBadge();
  updateSoundIcons();
}

function showHome() {
  overlayHome.classList.remove('hidden');
  hud.classList.add('hidden');
  dock.classList.add('hidden');
  overlayWin.classList.add('hidden');
  overlayFail.classList.add('hidden');
  overlayShop.classList.add('hidden');
  overlayStore.classList.add('hidden');
  overlayStats.classList.add('hidden');
  overlayLang.classList.add('hidden');
  game.goHome();
  updateMetaUI();
}

function enterGameplay() {
  overlayHome.classList.add('hidden');
  overlayWin.classList.add('hidden');
  overlayFail.classList.add('hidden');
  overlayShop.classList.add('hidden');
  overlayStore.classList.add('hidden');
  overlayStats.classList.add('hidden');
  overlayLang.classList.add('hidden');
  hud.classList.remove('hidden');
  dock.classList.remove('hidden');
  game.startGame();
  platform.gameplayStart();
}

function renderLangPicker() {
  btnLangAuto.classList.toggle('active', state.lang === 'auto');
  langGrid.innerHTML = '';
  for (const lang of SUPPORTED_LANGS) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `lang-item ${state.lang === lang.code ? 'active' : ''}`;
    btn.textContent = `${lang.flag} ${lang.label}`;
    btn.addEventListener('click', () => {
      sound.playClick();
      state.lang = lang.code;
      persist();
      setActiveLanguage(lang.code);
      applyLanguage();
      overlayLang.classList.add('hidden');
    });
    langGrid.appendChild(btn);
  }
}

function renderStore() {
  storeGems.textContent = String(state.gems);
  storeList.innerHTML = '';

  for (const rawProduct of MONETIZATION_CONFIG.iapProducts) {
    const product = tProduct(rawProduct);
    const isOwned = product.removeAds && state.removeAds;

    const row = document.createElement('div');
    row.className = `store-row ${product.badge === 'POPÜLER' || rawProduct.id.includes('500') ? 'featured' : ''} ${isOwned ? 'owned' : ''}`;

    if (product.badge) {
      const badge = document.createElement('div');
      badge.className = 'store-badge';
      badge.textContent = product.badge;
      row.appendChild(badge);
    }

    const ico = document.createElement('div');
    ico.className = 'store-ico';
    ico.textContent = product.icon;

    const info = document.createElement('div');
    info.className = 'store-info';
    info.innerHTML = `<div class="store-title">${product.title}</div><div class="store-sub">${product.subtitle}</div>`;

    const buyBtn = document.createElement('button');
    buyBtn.type = 'button';
    buyBtn.className = 'store-buy-btn';
    const livePrice = platform.getLivePrice(rawProduct.id);
    buyBtn.textContent = isOwned ? t('activeOwned') : (livePrice || product.priceDisplay);
    buyBtn.disabled = isOwned;

    buyBtn.addEventListener('click', async () => {
      if (isOwned) return;
      sound.playClick();
      const res = await platform.purchaseProduct(rawProduct.id);
      if (res.ok) {
        sound.playPurchase();
        if (rawProduct.gems > 0) state.gems += rawProduct.gems;
        if (rawProduct.removeAds) {
          state.removeAds = true;
          platform.setRemoveAds(true);
          spawnFloat({ key: 'removedAdsToast' }, 'reward');
        } else {
          spawnFloat({ key: 'addedGems', vars: { gems: rawProduct.gems } }, 'reward');
        }
        persist();
        updateMetaUI();
        renderStore();
      }
    });

    row.appendChild(ico);
    row.appendChild(info);
    row.appendChild(buyBtn);
    storeList.appendChild(row);
  }
}

function renderShop() {
  shopGems.textContent = String(state.gems);
  themeGrid.innerHTML = '';

  for (const theme of THEMES) {
    const unlocked = state.unlockedThemes.includes(theme.id);
    const active = state.selectedTheme === theme.id;
    const watched = state.themeAdProgress[theme.id] || 0;
    const req = theme.adsRequired || 1;
    const themeName = tTheme(theme.id, theme.name);

    const card = document.createElement('div');
    card.className = `theme-item ${active ? 'active' : ''}`;

    const swatch = document.createElement('div');
    swatch.className = 'theme-swatch';
    swatch.style.background = theme.swatch;

    const nameEl = document.createElement('div');
    nameEl.className = 'theme-name';
    nameEl.textContent = themeName;

    const row = document.createElement('div');
    row.className = 'theme-btn-row';

    if (active) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'mini-btn mini-btn-active';
      btn.textContent = t('selected');
      btn.disabled = true;
      row.appendChild(btn);
    } else if (unlocked) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'mini-btn mini-btn-equip';
      btn.textContent = t('choose');
      btn.addEventListener('click', () => {
        sound.playClick();
        state.selectedTheme = theme.id;
        persist();
        game.setTheme(theme.id);
        renderShop();
      });
      row.appendChild(btn);
    } else {
      const adBtn = document.createElement('button');
      adBtn.type = 'button';
      adBtn.className = 'mini-btn mini-btn-ad';
      adBtn.textContent = t('watchProgress', { watched, req });
      adBtn.addEventListener('click', async () => {
        sound.playClick();
        const ok = await platform.showRewardedAd('theme_unlock', {
          title: t('adThemeTitle', { name: themeName }),
        });
        if (!ok) return;
        const nextWatched = (state.themeAdProgress[theme.id] || 0) + 1;
        state.themeAdProgress[theme.id] = nextWatched;
        if (nextWatched >= req) {
          state.unlockedThemes.push(theme.id);
          state.selectedTheme = theme.id;
          game.setTheme(theme.id);
          sound.playPurchase();
          spawnFloat({ key: 'themeUnlocked', vars: { name: themeName } }, 'reward');
        } else {
          sound.playHint();
          spawnFloat({ key: 'progressToast', vars: { watched: nextWatched, req } }, 'hint');
        }
        persist();
        updateMetaUI();
        renderShop();
      });
      row.appendChild(adBtn);

      const gemBtn = document.createElement('button');
      gemBtn.type = 'button';
      gemBtn.className = 'mini-btn mini-btn-gem';
      gemBtn.textContent = `${theme.price} 💎`;
      gemBtn.addEventListener('click', () => {
        if (state.gems < theme.price) {
          spawnFloat({ key: 'notEnoughGems' }, 'blocked');
          overlayShop.classList.add('hidden');
          openStore();
          return;
        }
        sound.playPurchase();
        state.gems -= theme.price;
        state.unlockedThemes.push(theme.id);
        state.selectedTheme = theme.id;
        persist();
        game.setTheme(theme.id);
        spawnFloat({ key: 'themeUnlocked', vars: { name: themeName } }, 'reward');
        updateMetaUI();
        renderShop();
      });
      row.appendChild(gemBtn);
    }

    card.appendChild(swatch);
    card.appendChild(nameEl);
    card.appendChild(row);
    themeGrid.appendChild(card);
  }
}

function openStore() {
  sound.playClick();
  renderStore();
  overlayStore.classList.remove('hidden');
}

function openShop() {
  sound.playClick();
  renderShop();
  overlayShop.classList.remove('hidden');
}

function openStats() {
  sound.playClick();
  statCurLevel.textContent = String(state.level);
  statWins.textContent = String(state.totalLevelsWon);
  statBolts.textContent = String(state.totalBoltsCleared);
  statStreak.textContent = String(state.bestStreak);
  overlayStats.classList.remove('hidden');
}

function openLangPicker() {
  sound.playClick();
  renderLangPicker();
  overlayLang.classList.remove('hidden');
}

// Create Game Engine
const game = new BoltSortGame({
  canvas,
  container: appShell,
  sound,
  initialLevel: state.level,
  themeId: state.selectedTheme,
  callbacks: {
    onThemeChange: (theme) => applyThemeCSS(theme),
    onHaptic: (style) => platform.haptic(style),
    onHudUpdate: (info) => {
      lastHud = { ...info };
      const stageName = tStage(info.stageKey, info.name);
      hudLevelLabel.textContent = t('levelNum', { level: info.level });
      hudShape.textContent = stageName;
      homeStageLabel.textContent = t('stageLabel', { level: info.level, name: stageName });
      hudRemaining.textContent = String(info.remaining);
      hudMoves.textContent = String(info.movesLeft);
      movesPill.classList.toggle('low', info.movesLeft <= 4);
      hintBanner.classList.toggle('hidden', !info.hintActive);
      magnetBanner.classList.toggle('hidden', !info.magnetActive);
      btnMagnet.classList.toggle('active', info.magnetActive);
      updateUndoBadge();
      updateMetaUI();
    },
    onCombo: (n) => spawnFloat({ key: 'combo', vars: { n } }, 'combo'),
    onBlocked: () => spawnFloat({ key: 'blocked' }, 'blocked'),
    onReveal: () => spawnFloat({ key: 'revealed' }, 'hint'),
    onBoltComplete: () => {
      state.totalBoltsCleared += 1;
      persist();
      spawnFloat({ key: 'boltComplete' }, 'complete');
    },
    onBonusBolt: () => spawnFloat({ key: 'bonusBolt' }, 'reward'),
    onMagnetDone: () => spawnFloat({ key: 'magnetBlast' }, 'magnet'),
    onWin: ({ level, stageKey, name, bestStreak, colorCount }) => {
      lastWin = { level, stageKey, name, bestStreak, colorCount };
      const bonus = 12 + colorCount * 2;
      state.gems += bonus;
      state.totalLevelsWon += 1;
      if (bestStreak > state.bestStreak) state.bestStreak = bestStreak;
      state.level = Math.max(state.level, level + 1);
      persist();
      updateMetaUI();

      winSubtitle.textContent = t('winSubtitle', {
        level,
        name: tStage(stageKey, name),
      });
      winStreak.textContent = String(bestStreak);
      winBonus.textContent = `+${bonus} 💎`;
      setTimeout(() => overlayWin.classList.remove('hidden'), 520);
    },
    onFail: ({ reason, remaining }) => {
      lastFail = { reason, remaining };
      failIcon.textContent = reason === 'stuck' ? '🧲' : '🔩';
      failTitle.textContent = reason === 'stuck' ? t('stuckTitle') : t('failTitle');
      failSubtitle.textContent = reason === 'stuck'
        ? t('stuckSubtitle')
        : t('failSubtitle', { count: remaining });
      btnExtraMoves.classList.toggle('hidden', state.gems < EXTRA_MOVES_COST);
      overlayFail.classList.remove('hidden');
    },
  },
});

// Wire controls
const toggleSound = () => {
  state.muted = !state.muted;
  sound.setMuted(state.muted);
  if (!state.muted) {
    sound.unlock();
    sound.playClick();
  }
  persist();
  updateSoundIcons();
};

btnSound.addEventListener('click', toggleSound);
btnHomeSound.addEventListener('click', toggleSound);

btnPlay.addEventListener('click', () => {
  sound.unlock();
  sound.playClick();
  enterGameplay();
});

btnHome.addEventListener('click', () => {
  sound.playClick();
  showHome();
});

btnRestart.addEventListener('click', () => {
  sound.playClick();
  game.restartLevel();
});

btnDaily.addEventListener('click', () => {
  sound.unlock();
  if (!isDailyAvailable()) {
    spawnFloat({ key: 'dailyTomorrow' }, 'hint');
    return;
  }
  sound.playPurchase();
  state.gems += DAILY_REWARD;
  state.lastDailyClaim = todayKey();
  persist();
  updateMetaUI();
  spawnFloat({ key: 'dailyToast', vars: { gems: DAILY_REWARD } }, 'reward');
});

btnLang.addEventListener('click', openLangPicker);
btnLangAuto.addEventListener('click', () => {
  sound.playClick();
  state.lang = 'auto';
  persist();
  setActiveLanguage(detectBestLanguage({ savedLang: 'auto', yandexLang: platform.getYandexLang() }));
  applyLanguage();
  overlayLang.classList.add('hidden');
});
btnLangClose.addEventListener('click', () => {
  sound.playClick();
  overlayLang.classList.add('hidden');
});

btnStore.addEventListener('click', openStore);
btnHomeGems.addEventListener('click', openStore);
btnHudGems.addEventListener('click', openStore);
btnStoreClose.addEventListener('click', () => {
  sound.playClick();
  overlayStore.classList.add('hidden');
});

btnRestore.addEventListener('click', async () => {
  sound.playClick();
  const res = await platform.restorePurchases();
  if (res.ok && res.removeAds) {
    state.removeAds = true;
    platform.setRemoveAds(true);
    persist();
    renderStore();
    spawnFloat({ key: 'restoredOk' }, 'reward');
  } else {
    spawnFloat({ key: 'restoreNone' }, 'hint');
  }
});

btnTheme.addEventListener('click', openShop);
btnHomeTheme.addEventListener('click', openShop);
btnShopClose.addEventListener('click', () => {
  sound.playClick();
  overlayShop.classList.add('hidden');
});

btnStats.addEventListener('click', openStats);
btnStatsClose.addEventListener('click', () => {
  sound.playClick();
  overlayStats.classList.add('hidden');
});

// Power-up Dock Actions
btnUndo.addEventListener('click', async () => {
  sound.unlock();
  const res = game.undo();
  if (res.ok) return;
  if (res.reason === 'empty') {
    spawnFloat({ key: 'undoEmpty' }, 'hint');
    return;
  }
  if (res.reason === 'need_ad') {
    sound.playClick();
    const ok = await platform.showRewardedAd('undo_refill', { title: t('adUndoTitle') });
    if (ok) {
      game.grantUndos(3);
      sound.playHint();
      spawnFloat({ key: 'undoRefilled' }, 'reward');
    }
  }
});

btnHint.addEventListener('click', async () => {
  sound.unlock();
  sound.playClick();
  const ok = await platform.showRewardedAd('hint', { title: t('adHintTitle') });
  if (!ok) return;
  const res = game.showHint();
  if (res.ok && !res.bonusSpawned) {
    spawnFloat({ key: 'hintReady' }, 'hint');
  }
});

btnMagnet.addEventListener('click', async () => {
  sound.unlock();
  sound.playClick();
  const ok = await platform.showRewardedAd('magnet', { title: t('adMagnetTitle') });
  if (!ok) return;
  game.activateMagnet();
});

// Win / Fail actions
btnNextLevel.addEventListener('click', async () => {
  sound.playClick();
  overlayWin.classList.add('hidden');
  if (state.totalLevelsWon % MONETIZATION_CONFIG.interstitialEveryNLevels === 0) {
    await platform.showInterstitialAd('next_level');
  }
  game.loadLevel(state.level, { keepMode: false });
  enterGameplay();
});

btnWinHome.addEventListener('click', () => {
  sound.playClick();
  overlayWin.classList.add('hidden');
  game.loadLevel(state.level, { keepMode: true });
  showHome();
});

btnFailAdMoves.addEventListener('click', async () => {
  sound.playClick();
  const ok = await platform.showRewardedAd('extra_moves', { title: t('adMovesTitle') });
  if (ok) {
    overlayFail.classList.add('hidden');
    game.grantMoves(5, { spawnBonusIfStuck: true });
    spawnFloat('+5', 'reward');
  }
});

btnExtraMoves.addEventListener('click', () => {
  if (state.gems < EXTRA_MOVES_COST) {
    overlayFail.classList.add('hidden');
    openStore();
    return;
  }
  sound.playPurchase();
  state.gems -= EXTRA_MOVES_COST;
  persist();
  overlayFail.classList.add('hidden');
  game.grantMoves(5, { spawnBonusIfStuck: true });
  updateMetaUI();
});

btnFailRetry.addEventListener('click', () => {
  sound.playClick();
  overlayFail.classList.add('hidden');
  game.restartLevel();
});

btnFailHome.addEventListener('click', () => {
  sound.playClick();
  showHome();
});

// Boot
applyThemeCSS(game.theme);
applyLanguage();
platform.setRemoveAds(state.removeAds);
platform.init().then(() => {
  if (state.lang === 'auto') {
    const yl = platform.getYandexLang();
    if (yl) setActiveLanguage(detectBestLanguage({ savedLang: 'auto', yandexLang: yl }));
  }
  applyLanguage();
});
