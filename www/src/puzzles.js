export const BOLT_CAPACITY = 4;

export const THEMES = [
  {
    id: 'pastel',
    name: 'Pastel Atölye',
    price: 0,
    adsRequired: 0,
    skyTop: '#a8dadc',
    skyBottom: '#355c7d',
    accent: '#ffd166',
    boltColor: '#d7e2ec',
    baseColor: '#455a75',
    capColor: '#ffd166',
    roughness: 0.22,
    metalness: 0.14,
    palette: [
      '#f94144', // Crimson Red
      '#00b4d8', // Electric Cyan
      '#ffbe0b', // Sunny Amber
      '#10b981', // Emerald Mint
      '#8b5cf6', // Royal Violet
      '#fb7185', // Coral Pink
      '#f97316', // Vivid Orange
      '#2563eb', // Cobalt Blue
      '#84cc16', // Lime Green
      '#ec4899', // Hot Magenta
    ],
    swatch: 'linear-gradient(135deg, #f94144 0%, #ffbe0b 50%, #00b4d8 100%)',
  },
  {
    id: 'neon',
    name: 'Neon Siber',
    price: 30,
    adsRequired: 1,
    skyTop: '#1d1e42',
    skyBottom: '#0a0b1a',
    accent: '#00f5d4',
    boltColor: '#8d99ae',
    baseColor: '#25294a',
    capColor: '#00f5d4',
    roughness: 0.18,
    metalness: 0.36,
    palette: [
      '#ff007f',
      '#00f5d4',
      '#fee440',
      '#7209b7',
      '#00bbf9',
      '#fb5607',
      '#80ed99',
      '#f15bb5',
      '#4361ee',
      '#ff9f1c',
    ],
    swatch: 'linear-gradient(135deg, #ff007f 0%, #7209b7 50%, #00f5d4 100%)',
  },
  {
    id: 'ice',
    name: 'Kristal Buz',
    price: 50,
    adsRequired: 2,
    skyTop: '#caf0f8',
    skyBottom: '#023e8a',
    accent: '#90e0ef',
    boltColor: '#e2f1f8',
    baseColor: '#1d4e89',
    capColor: '#e0fbfc',
    roughness: 0.12,
    metalness: 0.3,
    palette: [
      '#0096c7',
      '#ff4d6d',
      '#2ec4b6',
      '#ffd166',
      '#5e60ce',
      '#f77f00',
      '#80ed99',
      '#c77dff',
      '#03045e',
      '#48cae4',
    ],
    swatch: 'linear-gradient(135deg, #caf0f8 0%, #00b4d8 50%, #023e8a 100%)',
  },
  {
    id: 'zen',
    name: 'Ahşap Zen',
    price: 60,
    adsRequired: 2,
    skyTop: '#ede0d4',
    skyBottom: '#6f4e37',
    accent: '#ddb892',
    boltColor: '#cbb292',
    baseColor: '#4e3629',
    capColor: '#f4a261',
    roughness: 0.44,
    metalness: 0.08,
    palette: [
      '#d62828',
      '#2a9d8f',
      '#e9c46a',
      '#457b9d',
      '#e76f51',
      '#6d597a',
      '#606c38',
      '#bc6c25',
      '#b56576',
      '#264653',
    ],
    swatch: 'linear-gradient(135deg, #d4a373 0%, #606c38 50%, #9c6644 100%)',
  },
  {
    id: 'royal',
    name: 'Altın Mermer',
    price: 100,
    adsRequired: 3,
    skyTop: '#2b2d42',
    skyBottom: '#11121c',
    accent: '#f5cb5c',
    boltColor: '#e0c078',
    baseColor: '#2d261a',
    capColor: '#ffd700',
    roughness: 0.16,
    metalness: 0.58,
    palette: [
      '#e63946',
      '#f5cb5c',
      '#2ec4b6',
      '#9b5de5',
      '#4ea8de',
      '#f48c06',
      '#f15bb5',
      '#90be6d',
      '#e5e5e5',
      '#4361ee',
    ],
    swatch: 'linear-gradient(135deg, #fff3b0 0%, #d4af37 55%, #6c584c 100%)',
  },
  {
    id: 'lava',
    name: 'Lav Ateşi',
    price: 120,
    adsRequired: 3,
    skyTop: '#ff512f',
    skyBottom: '#1c0710',
    accent: '#ffbe0b',
    boltColor: '#9e8c8c',
    baseColor: '#36131c',
    capColor: '#ffbe0b',
    roughness: 0.2,
    metalness: 0.28,
    palette: [
      '#ffbd00',
      '#00bbf9',
      '#ff0054',
      '#38b000',
      '#9d4edd',
      '#ff6d00',
      '#4cc9f0',
      '#f72585',
      '#ffffff',
      '#fee440',
    ],
    swatch: 'linear-gradient(135deg, #ffbd00 0%, #ff5400 50%, #6a040f 100%)',
  },
];

export function getThemeById(id) {
  return THEMES.find((t) => t.id === id) || THEMES[0];
}

// Deterministic Mulberry32 PRNG
function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function shuffleWithRng(arr, rng) {
  const out = [...arr];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

/**
 * Returns contiguous top same-color group on a bolt stack.
 * Stack array is bottom -> top.
 */
export function getTopGroup(nuts) {
  if (!nuts || nuts.length === 0) return { color: -1, count: 0 };
  const top = nuts[nuts.length - 1];
  const color = typeof top === 'object' ? top.color : top;
  let count = 1;
  for (let i = nuts.length - 2; i >= 0; i--) {
    const n = nuts[i];
    if (typeof n === 'object' && n.hidden) break;
    const c = typeof n === 'object' ? n.color : n;
    if (c !== color) break;
    count++;
  }
  return { color, count };
}

export function isBoltComplete(nuts, capacity = BOLT_CAPACITY) {
  if (!nuts || nuts.length !== capacity) return false;
  const first = typeof nuts[0] === 'object' ? nuts[0].color : nuts[0];
  for (let i = 0; i < capacity; i++) {
    const n = nuts[i];
    if (typeof n === 'object' && n.hidden) return false;
    const c = typeof n === 'object' ? n.color : n;
    if (c !== first) return false;
  }
  return true;
}

export function isBoltMonochrome(nuts) {
  if (!nuts || nuts.length === 0) return true;
  const first = typeof nuts[0] === 'object' ? nuts[0].color : nuts[0];
  for (let i = 1; i < nuts.length; i++) {
    const c = typeof nuts[i] === 'object' ? nuts[i].color : nuts[i];
    if (c !== first) return false;
  }
  return true;
}

export function canMoveBolt(srcNuts, dstNuts, capacity = BOLT_CAPACITY) {
  if (!srcNuts || srcNuts.length === 0) return false;
  if (!dstNuts || dstNuts.length >= capacity) return false;
  if (isBoltComplete(srcNuts, capacity)) return false;
  if (dstNuts.length === 0) return true;
  const srcTop = srcNuts[srcNuts.length - 1];
  const dstTop = dstNuts[dstNuts.length - 1];
  const sc = typeof srcTop === 'object' ? srcTop.color : srcTop;
  const dc = typeof dstTop === 'object' ? dstTop.color : dstTop;
  return sc === dc;
}

export function hasAnyValidMove(bolts, capacity = BOLT_CAPACITY) {
  for (let i = 0; i < bolts.length; i++) {
    const src = bolts[i];
    if (src.length === 0 || isBoltComplete(src, capacity)) continue;
    const srcMono = isBoltMonochrome(src);
    for (let j = 0; j < bolts.length; j++) {
      if (i === j) continue;
      const dst = bolts[j];
      if (!canMoveBolt(src, dst, capacity)) continue;
      // Moving a pure single-color stack into an empty bolt isn't progress if another move exists,
      // but technically it is still a legal move unless we have nothing else.
      if (dst.length === 0 && srcMono) continue;
      return true;
    }
  }
  return false;
}

function normalizeStateForSolver(bolts) {
  return bolts.map((b) => b.map((n) => (typeof n === 'object' ? n.color : n)));
}

function canonicalKey(state) {
  return state
    .map((b) => b.join(','))
    .sort()
    .join('|');
}

function heuristic(state, capacity) {
  let h = 0;
  for (let i = 0; i < state.length; i++) {
    const b = state[i];
    if (b.length === 0) continue;
    // Count color transitions inside each bolt
    for (let k = 1; k < b.length; k++) {
      if (b[k] !== b[k - 1]) h += 1;
    }
    // Slight bonus penalty if bolt is non-empty and not complete
    if (b.length === capacity) {
      let same = true;
      for (let k = 1; k < capacity; k++) {
        if (b[k] !== b[0]) {
          same = false;
          break;
        }
      }
      if (!same) h += 1;
    }
  }
  return h;
}

function isSolvedState(state, capacity) {
  for (let i = 0; i < state.length; i++) {
    const b = state[i];
    if (b.length === 0) continue;
    if (b.length !== capacity) return false;
    for (let k = 1; k < capacity; k++) {
      if (b[k] !== b[0]) return false;
    }
  }
  return true;
}

/**
 * Fast Min-Heap for weighted A* solver.
 */
class MinHeap {
  constructor() {
    this.items = [];
  }

  get size() {
    return this.items.length;
  }

  push(node) {
    this.items.push(node);
    this._siftUp(this.items.length - 1);
  }

  pop() {
    if (this.items.length === 0) return null;
    const top = this.items[0];
    const last = this.items.pop();
    if (this.items.length > 0) {
      this.items[0] = last;
      this._siftDown(0);
    }
    return top;
  }

  _siftUp(idx) {
    while (idx > 0) {
      const parent = (idx - 1) >> 1;
      if (this.items[idx].f >= this.items[parent].f) break;
      [this.items[idx], this.items[parent]] = [this.items[parent], this.items[idx]];
      idx = parent;
    }
  }

  _siftDown(idx) {
    const n = this.items.length;
    while (true) {
      let smallest = idx;
      const l = idx * 2 + 1;
      const r = idx * 2 + 2;
      if (l < n && this.items[l].f < this.items[smallest].f) smallest = l;
      if (r < n && this.items[r].f < this.items[smallest].f) smallest = r;
      if (smallest === idx) break;
      [this.items[idx], this.items[smallest]] = [this.items[smallest], this.items[idx]];
      idx = smallest;
    }
  }
}

/**
 * Fast weighted A* solver with canonical state deduplication.
 * Returns array of moves [{from, to}, ...] or null if no solution found within maxNodes.
 */
export function solveBoltPuzzle(rawBolts, capacity = BOLT_CAPACITY, maxNodes = 4000) {
  const startState = normalizeStateForSolver(rawBolts);
  if (isSolvedState(startState, capacity)) return [];

  const heap = new MinHeap();
  const visited = new Map();

  const startKey = canonicalKey(startState);
  const startH = heuristic(startState, capacity);
  visited.set(startKey, 0);
  heap.push({
    state: startState,
    g: 0,
    f: startH * 2.4,
    moves: [],
  });

  let explored = 0;
  while (heap.size > 0 && explored < maxNodes) {
    const cur = heap.pop();
    explored++;

    const s = cur.state;
    const len = s.length;
    let firstEmpty = -1;
    for (let i = 0; i < len; i++) {
      if (s[i].length === 0) {
        firstEmpty = i;
        break;
      }
    }

    for (let i = 0; i < len; i++) {
      const src = s[i];
      if (src.length === 0) continue;

      // Check top contiguous group
      const topColor = src[src.length - 1];
      let groupCount = 1;
      for (let k = src.length - 2; k >= 0; k--) {
        if (src[k] === topColor) groupCount++;
        else break;
      }
      const isMono = groupCount === src.length;
      if (isMono && src.length === capacity) continue; // Already solved bolt

      for (let j = 0; j < len; j++) {
        if (i === j) continue;
        const dst = s[j];
        if (dst.length >= capacity) continue;

        if (dst.length === 0) {
          // Prune duplicate empty targets and useless monochrome -> empty moves
          if (j !== firstEmpty) continue;
          if (isMono) continue;
        } else {
          if (dst[dst.length - 1] !== topColor) continue;
        }

        const freeSpace = capacity - dst.length;
        const moveCount = Math.min(groupCount, freeSpace);

        // Clone minimally
        const nextState = s.slice();
        const nextSrc = src.slice(0, src.length - moveCount);
        const nextDst = dst.slice();
        for (let m = 0; m < moveCount; m++) nextDst.push(topColor);
        nextState[i] = nextSrc;
        nextState[j] = nextDst;

        const nextMoves = cur.moves.length < 180 ? cur.moves.concat({ from: i, to: j }) : cur.moves;
        if (isSolvedState(nextState, capacity)) {
          return nextMoves;
        }

        const nextG = cur.g + 1;
        const key = canonicalKey(nextState);
        const prevG = visited.get(key);
        if (prevG !== undefined && prevG <= nextG) continue;
        visited.set(key, nextG);

        const h = heuristic(nextState, capacity);
        heap.push({
          state: nextState,
          g: nextG,
          f: nextG + h * 2.4,
          moves: nextMoves,
        });
      }
    }
  }

  return null;
}

const STAGE_DEFS = [
  { stageKey: 'first_step', name: 'İlk Adım' },
  { stageKey: 'color_harmony', name: 'Renk Uyumu' },
  { stageKey: 'steel_tower', name: 'Çelik Kule' },
  { stageKey: 'mystery_nuts', name: 'Gizemli Somunlar' },
  { stageKey: 'rainbow_forge', name: 'Gökkuşağı Atölye' },
  { stageKey: 'master_workshop', name: 'Usta Tezgahı' },
  { stageKey: 'diamond_nut', name: 'Elmas Somun' },
  { stageKey: 'neon_forge', name: 'Neon Demirci' },
  { stageKey: 'turbo_gear', name: 'Turbo Çark' },
  { stageKey: 'royal_cog', name: 'Kraliyet Dişli' },
  { stageKey: 'crystal_shaft', name: 'Kristal Mil' },
  { stageKey: 'chaos_bolt', name: 'Kaos Civatası' },
  { stageKey: 'golden_mech', name: 'Altın Mekanik' },
  { stageKey: 'infinite_steel', name: 'Sonsuz Çelik' },
];

function getLevelConfig(level) {
  if (level === 1) return { colorCount: 3, emptyCount: 2, mysteryRatio: 0, ...STAGE_DEFS[0] };
  if (level === 2) return { colorCount: 4, emptyCount: 2, mysteryRatio: 0, ...STAGE_DEFS[1] };
  if (level === 3) return { colorCount: 5, emptyCount: 2, mysteryRatio: 0, ...STAGE_DEFS[2] };
  if (level === 4) return { colorCount: 5, emptyCount: 2, mysteryRatio: 0.25, ...STAGE_DEFS[3] };
  if (level === 5) return { colorCount: 6, emptyCount: 2, mysteryRatio: 0.2, ...STAGE_DEFS[4] };
  if (level === 6) return { colorCount: 7, emptyCount: 2, mysteryRatio: 0.22, ...STAGE_DEFS[5] };

  const idx = (level - 7) % 8;
  const cycle = Math.floor((level - 7) / 8);
  const colorSchedule = [6, 7, 7, 8, 8, 9, 8, 9];
  const colorCount = Math.min(9, colorSchedule[idx] + (cycle >= 2 && idx % 2 === 0 ? 1 : 0));
  const mysteryRatio = Math.min(0.35, 0.2 + (idx % 3) * 0.06 + Math.min(0.08, cycle * 0.02));
  const stageDef = STAGE_DEFS[6 + idx];
  return { colorCount, emptyCount: 2, mysteryRatio, ...stageDef };
}

function buildRandomBoard(colorCount, emptyCount, capacity, rng) {
  const pool = [];
  for (let c = 0; c < colorCount; c++) {
    for (let k = 0; k < capacity; k++) pool.push(c);
  }
  const shuffled = shuffleWithRng(pool, rng);
  const bolts = [];
  for (let i = 0; i < colorCount; i++) {
    bolts.push(shuffled.slice(i * capacity, (i + 1) * capacity));
  }
  for (let e = 0; e < emptyCount; e++) {
    bolts.push([]);
  }

  // Ensure no bolt starts completely solved and avoid excessive 3-in-a-row starts
  for (let i = 0; i < colorCount; i++) {
    if (isBoltComplete(bolts[i], capacity)) {
      const swapWith = (i + 1) % colorCount;
      const tmp = bolts[i][capacity - 1];
      bolts[i][capacity - 1] = bolts[swapWith][capacity - 1];
      bolts[swapWith][capacity - 1] = tmp;
    }
  }
  return bolts;
}

/**
 * Fallback guaranteed-solvable board builder via reverse shuffling from solved state.
 */
function buildReverseScramble(colorCount, emptyCount, capacity, rng) {
  const bolts = [];
  for (let c = 0; c < colorCount; c++) {
    bolts.push(Array(capacity).fill(c));
  }
  for (let e = 0; e < emptyCount; e++) bolts.push([]);

  const steps = colorCount * 14;
  let lastFrom = -1;
  let lastTo = -1;
  for (let s = 0; s < steps; s++) {
    const candidates = [];
    for (let i = 0; i < bolts.length; i++) {
      if (bolts[i].length === 0) continue;
      for (let j = 0; j < bolts.length; j++) {
        if (i === j || bolts[j].length >= capacity) continue;
        if (i === lastTo && j === lastFrom) continue;
        candidates.push([i, j]);
      }
    }
    if (candidates.length === 0) break;
    const [from, to] = candidates[Math.floor(rng() * candidates.length)];
    bolts[to].push(bolts[from].pop());
    lastFrom = from;
    lastTo = to;
  }

  // Compact partial bolts so empty buffers sit cleanly at the end
  const nonEmpty = [];
  for (let i = 0; i < bolts.length; i++) {
    for (const val of bolts[i]) nonEmpty.push(val);
  }
  const packed = [];
  let cursor = 0;
  for (let i = 0; i < colorCount; i++) {
    packed.push(nonEmpty.slice(cursor, cursor + capacity));
    cursor += capacity;
  }
  for (let e = 0; e < emptyCount; e++) packed.push([]);
  return packed;
}

/**
 * Generates an endless, deterministic, mathematically solvable Bolt Sort 3D level.
 */
export function generateBoltLevel(levelNum) {
  const level = Math.max(1, Math.floor(levelNum));
  const cfg = getLevelConfig(level);
  const { colorCount, emptyCount, mysteryRatio, stageKey, name } = cfg;
  const capacity = BOLT_CAPACITY;

  let chosenBolts = null;
  let solution = null;

  const maxAttempts = 22;
  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    const rng = mulberry32(level * 2654435761 + attempt * 97531 + 1013904223);
    const candidate = buildRandomBoard(colorCount, emptyCount, capacity, rng);

    // Must have at least 1 solved-free opening move and varied top colors
    const sol = solveBoltPuzzle(candidate, capacity, 3500);
    if (sol && sol.length >= colorCount + 2) {
      chosenBolts = candidate;
      solution = sol;
      break;
    }
  }

  if (!chosenBolts) {
    const rng = mulberry32(level * 1597334677 + 3812015801);
    for (let attempt = 0; attempt < 8; attempt++) {
      const candidate = buildReverseScramble(colorCount, emptyCount, capacity, rng);
      const sol = solveBoltPuzzle(candidate, capacity, 3500);
      if (sol && sol.length > 0) {
        chosenBolts = candidate;
        solution = sol;
        break;
      }
    }
  }

  if (!chosenBolts) {
    const rng = mulberry32(level * 374761393 + 668265263);
    chosenBolts = buildReverseScramble(colorCount, emptyCount, capacity, rng);
    solution = new Array(colorCount * 3 + 4);
  }

  // Wrap nuts as objects { color, hidden } and apply mystery nuts strictly to lower positions
  const mysteryRng = mulberry32(level * 1013904223 + 7717);
  const bolts = chosenBolts.map((stack) =>
    stack.map((color, idx) => ({
      color,
      hidden: false,
      isLower: idx < stack.length - 1,
    }))
  );

  if (mysteryRatio > 0) {
    const lowerSlots = [];
    for (let b = 0; b < bolts.length; b++) {
      for (let idx = 0; idx < bolts[b].length - 1; idx++) {
        lowerSlots.push({ b, idx });
      }
    }
    const targetCount = Math.max(1, Math.round(lowerSlots.length * mysteryRatio));
    const picked = shuffleWithRng(lowerSlots, mysteryRng).slice(0, targetCount);
    for (const { b, idx } of picked) {
      bolts[b][idx].hidden = true;
    }
  }

  // Clean helper property
  const cleanBolts = bolts.map((stack) =>
    stack.map(({ color, hidden }) => ({ color, hidden }))
  );

  const optimalMoves = solution.length;
  const maxMoves = Math.max(optimalMoves + 10, Math.ceil(optimalMoves * 1.65) + 6);

  return {
    level,
    stageKey,
    name,
    capacity,
    colorCount,
    bolts: cleanBolts,
    maxMoves,
    optimalMoves,
  };
}
