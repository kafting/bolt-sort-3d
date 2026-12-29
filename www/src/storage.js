const STORAGE_KEY = 'bolt_sort_3d_v1';

const DEFAULT_STATE = {
  level: 1,
  gems: 35,
  bestStreak: 0,
  totalBoltsCleared: 0,
  totalLevelsWon: 0,
  lastDailyClaim: '',
  muted: false,
  selectedTheme: 'pastel',
  unlockedThemes: ['pastel'],
  themeAdProgress: {},
  removeAds: false,
  lang: 'auto',
};

let memoryFallback = { ...DEFAULT_STATE, themeAdProgress: {} };

export function todayKey() {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function loadState() {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return { ...DEFAULT_STATE, unlockedThemes: ['pastel'], themeAdProgress: {} };
    const parsed = JSON.parse(raw);
    const level = Number.isFinite(parsed.level) && parsed.level >= 1 ? Math.floor(parsed.level) : 1;
    const progressObj = parsed.themeAdProgress && typeof parsed.themeAdProgress === 'object'
      ? { ...parsed.themeAdProgress }
      : {};
    return {
      level,
      gems: Number.isFinite(parsed.gems) && parsed.gems >= 0 ? Math.floor(parsed.gems) : 35,
      bestStreak: Number.isFinite(parsed.bestStreak) && parsed.bestStreak >= 0 ? Math.floor(parsed.bestStreak) : 0,
      totalBoltsCleared: Number.isFinite(parsed.totalBoltsCleared) && parsed.totalBoltsCleared >= 0
        ? Math.floor(parsed.totalBoltsCleared)
        : 0,
      totalLevelsWon: Number.isFinite(parsed.totalLevelsWon) && parsed.totalLevelsWon >= 0
        ? Math.floor(parsed.totalLevelsWon)
        : 0,
      lastDailyClaim: typeof parsed.lastDailyClaim === 'string' ? parsed.lastDailyClaim : '',
      muted: Boolean(parsed.muted),
      selectedTheme: typeof parsed.selectedTheme === 'string' ? parsed.selectedTheme : 'pastel',
      unlockedThemes: Array.isArray(parsed.unlockedThemes) && parsed.unlockedThemes.length > 0
        ? Array.from(new Set(['pastel', ...parsed.unlockedThemes]))
        : ['pastel'],
      themeAdProgress: progressObj,
      removeAds: Boolean(parsed.removeAds),
      lang: typeof parsed.lang === 'string' ? parsed.lang : 'auto',
    };
  } catch {
    return { ...memoryFallback, unlockedThemes: [...memoryFallback.unlockedThemes], themeAdProgress: { ...memoryFallback.themeAdProgress } };
  }
}

export function saveState(state) {
  const safe = {
    level: Math.max(1, Math.floor(state.level || 1)),
    gems: Math.max(0, Math.floor(state.gems || 0)),
    bestStreak: Math.max(0, Math.floor(state.bestStreak || 0)),
    totalBoltsCleared: Math.max(0, Math.floor(state.totalBoltsCleared || 0)),
    totalLevelsWon: Math.max(0, Math.floor(state.totalLevelsWon || 0)),
    lastDailyClaim: typeof state.lastDailyClaim === 'string' ? state.lastDailyClaim : '',
    muted: Boolean(state.muted),
    selectedTheme: state.selectedTheme || 'pastel',
    unlockedThemes: Array.from(new Set(['pastel', ...(state.unlockedThemes || [])])),
    themeAdProgress: state.themeAdProgress && typeof state.themeAdProgress === 'object'
      ? { ...state.themeAdProgress }
      : {},
    removeAds: Boolean(state.removeAds),
    lang: typeof state.lang === 'string' ? state.lang : 'auto',
  };
  memoryFallback = safe;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(safe));
  } catch {
    // Ignore storage errors in restricted webviews
  }
  return safe;
}
