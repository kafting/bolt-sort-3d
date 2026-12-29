import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  BOLT_CAPACITY,
  getThemeById,
  getTopGroup,
  isBoltComplete,
  canMoveBolt,
  hasAnyValidMove,
  solveBoltPuzzle,
  generateBoltLevel,
} from './puzzles.js';

const BASE_Y = 0.22;
const NUT_HEIGHT = 0.33;
const NUT_STEP = 0.35;
const SHAFT_HEIGHT = 1.98;
const SHAFT_RADIUS = 0.142;
const HOVER_Y = BASE_Y + SHAFT_HEIGHT + 0.56;
const HOVER_GAP = 0.42;

function easeOutCubic(t) {
  return 1 - Math.pow(1 - t, 3);
}

function easeInOutCubic(t) {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

function easeOutBack(t) {
  const c1 = 1.70158;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
}

function buildRoundedHexShape(outerR, cornerR, holeR) {
  const shape = new THREE.Shape();
  const verts = [];
  for (let i = 0; i < 6; i++) {
    const a = (i * Math.PI) / 3 + Math.PI / 6;
    verts.push(new THREE.Vector2(Math.cos(a) * outerR, Math.sin(a) * outerR));
  }

  for (let i = 0; i < 6; i++) {
    const prev = verts[(i + 5) % 6];
    const curr = verts[i];
    const next = verts[(i + 1) % 6];

    const v1 = new THREE.Vector2().subVectors(prev, curr).normalize().multiplyScalar(cornerR);
    const v2 = new THREE.Vector2().subVectors(next, curr).normalize().multiplyScalar(cornerR);
    const p1 = new THREE.Vector2().addVectors(curr, v1);
    const p2 = new THREE.Vector2().addVectors(curr, v2);

    if (i === 0) shape.moveTo(p1.x, p1.y);
    else shape.lineTo(p1.x, p1.y);
    shape.quadraticCurveTo(curr.x, curr.y, p2.x, p2.y);
  }
  shape.closePath();

  if (holeR > 0) {
    const hole = new THREE.Path();
    hole.absarc(0, 0, holeR, 0, Math.PI * 2, true);
    shape.holes.push(hole);
  }
  return shape;
}

function createHexNutGeometry() {
  const shape = buildRoundedHexShape(0.44, 0.065, 0.165);
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.24,
    bevelEnabled: true,
    bevelThickness: 0.045,
    bevelSize: 0.036,
    bevelSegments: 3,
    curveSegments: 16,
  });
  geo.center();
  geo.rotateX(Math.PI / 2);
  geo.computeVertexNormals();
  return geo;
}

function createLockCapGeometry() {
  const shape = buildRoundedHexShape(0.37, 0.055, 0);
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.16,
    bevelEnabled: true,
    bevelThickness: 0.045,
    bevelSize: 0.032,
    bevelSegments: 3,
    curveSegments: 14,
  });
  geo.center();
  geo.rotateX(Math.PI / 2);
  geo.computeVertexNormals();
  return geo;
}

function createThreadTextures() {
  const w = 256;
  const h = 512;

  const colCanvas = document.createElement('canvas');
  colCanvas.width = w;
  colCanvas.height = h;
  const cCtx = colCanvas.getContext('2d');

  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = w;
  bumpCanvas.height = h;
  const bCtx = bumpCanvas.getContext('2d');

  cCtx.fillStyle = '#c8d3df';
  cCtx.fillRect(0, 0, w, h);
  bCtx.fillStyle = '#808080';
  bCtx.fillRect(0, 0, w, h);

  const pitch = 22;
  for (let y = -h; y < h * 2; y += pitch) {
    // Thread ridge (light)
    const cg = cCtx.createLinearGradient(0, y, 0, y + pitch);
    cg.addColorStop(0.0, '#788799');
    cg.addColorStop(0.32, '#eaf1f8');
    cg.addColorStop(0.55, '#ffffff');
    cg.addColorStop(0.82, '#8b9aaf');
    cg.addColorStop(1.0, '#5a687a');

    cCtx.save();
    cCtx.beginPath();
    cCtx.moveTo(0, y);
    cCtx.lineTo(w, y + pitch);
    cCtx.lineTo(w, y + pitch * 2);
    cCtx.lineTo(0, y + pitch);
    cCtx.closePath();
    cCtx.fillStyle = cg;
    cCtx.fill();
    cCtx.restore();

    const bg = bCtx.createLinearGradient(0, y, 0, y + pitch);
    bg.addColorStop(0.0, '#181818');
    bg.addColorStop(0.5, '#f5f5f5');
    bg.addColorStop(1.0, '#181818');

    bCtx.save();
    bCtx.beginPath();
    bCtx.moveTo(0, y);
    bCtx.lineTo(w, y + pitch);
    bCtx.lineTo(w, y + pitch * 2);
    bCtx.lineTo(0, y + pitch);
    bCtx.closePath();
    bCtx.fillStyle = bg;
    bCtx.fill();
    bCtx.restore();
  }

  const map = new THREE.CanvasTexture(colCanvas);
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.colorSpace = THREE.SRGBColorSpace;

  const bumpMap = new THREE.CanvasTexture(bumpCanvas);
  bumpMap.wrapS = THREE.RepeatWrapping;
  bumpMap.wrapT = THREE.RepeatWrapping;

  return { map, bumpMap };
}

function createQuestionMarkTexture() {
  const size = 128;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');

  ctx.clearRect(0, 0, size, size);

  ctx.save();
  ctx.shadowColor = 'rgba(255, 220, 110, 0.85)';
  ctx.shadowBlur = 12;
  ctx.font = '900 92px system-ui, -apple-system, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffe58f';
  ctx.fillText('?', size / 2, size / 2 + 4);
  ctx.restore();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createFloorAOTexture() {
  const size = 256;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(size * 0.5, size * 0.5, 12, size * 0.5, size * 0.5, size * 0.48);
  g.addColorStop(0, 'rgba(7, 12, 28, 0.58)');
  g.addColorStop(0.5, 'rgba(7, 12, 28, 0.25)');
  g.addColorStop(0.8, 'rgba(7, 12, 28, 0.08)');
  g.addColorStop(1, 'rgba(7, 12, 28, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function getRowCounts(boltCount) {
  switch (boltCount) {
    case 1: return [1];
    case 2: return [2];
    case 3: return [3];
    case 4: return [2, 2];
    case 5: return [3, 2];
    case 6: return [3, 3];
    case 7: return [4, 3];
    case 8: return [4, 4];
    case 9: return [3, 3, 3];
    case 10: return [4, 3, 3];
    case 11: return [4, 4, 3];
    case 12: return [4, 4, 4];
    default: {
      const rows = [];
      let rem = boltCount;
      while (rem > 0) {
        const take = Math.min(4, rem);
        rows.push(take);
        rem -= take;
      }
      return rows;
    }
  }
}

export class BoltSortGame {
  constructor({ canvas, container, sound, initialLevel = 1, themeId = 'pastel', callbacks = {} }) {
    this.canvas = canvas;
    this.container = container;
    this.sound = sound;
    this.callbacks = callbacks;

    this.mode = 'menu'; // 'menu' | 'playing' | 'win' | 'fail'
    this.level = Math.max(1, initialLevel);
    this.theme = getThemeById(themeId);
    this.capacity = BOLT_CAPACITY;

    this.levelData = null;
    this.bolts = []; // Array of bolt objects { index, group, nuts: [...], ringMat, capMesh, isBonus, completed, basePos, targetBasePos, shakeTimer }
    this.history = [];
    this.selectedBolt = -1;
    this.liftedNuts = []; // [{ nutObj, origY, hoverY }]
    this.undosLeft = 3;
    this.movesLeft = 0;
    this.combo = 0;
    this.bestStreak = 0;
    this.busy = false;
    this.bonusAdded = false;

    this.hintState = null; // { from, to, group, bead, t }
    this.magnetVisual = null;
    this.animations = [];
    this.particles = [];
    this.shockwaves = [];
    this.confetti = [];
    this.ambientOrbs = [];

    this.yaw = 0;
    this.pitch = 0.42;
    this.targetYaw = 0;
    this.targetPitch = 0.42;
    this.camDist = 11;
    this.targetDist = 11;
    this.shakeTime = 0;
    this.shakeMag = 0;

    this.activePointers = new Map();
    this.dragState = null;
    this.raycaster = new THREE.Raycaster();
    this.pointerNDC = new THREE.Vector2();

    this._lastTime = 0;
    this._rafId = null;

    this._initScene();
    this._initSharedAssets();
    this._initAmbientBackdrop();
    this._bindEvents();
    this.loadLevel(this.level, { keepMode: true });

    this._lastTime = performance.now();
    this._loop(this._lastTime);
  }

  _initScene() {
    this.renderer = new THREE.WebGLRenderer({
      canvas: this.canvas,
      antialias: true,
      alpha: true,
      powerPreference: 'high-performance',
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.1;

    this.scene = new THREE.Scene();

    this.pmrem = new THREE.PMREMGenerator(this.renderer);
    this.envRT = this.pmrem.fromScene(new RoomEnvironment(), 0.045);
    this.scene.environment = this.envRT.texture;
    this.scene.environmentIntensity = 0.48;

    this.camera = new THREE.PerspectiveCamera(40, 9 / 16, 0.1, 100);
    this.camera.position.set(0, 4.2, this.camDist);

    // 3-point studio lighting + 2048x2048 soft shadows
    this.hemiLight = new THREE.HemisphereLight(0xffffff, 0x1c2540, 0.68);
    this.scene.add(this.hemiLight);

    this.keyLight = new THREE.DirectionalLight(0xffffff, 1.72);
    this.keyLight.position.set(4.8, 12.5, 6.2);
    this.keyLight.castShadow = true;
    this.keyLight.shadow.mapSize.set(2048, 2048);
    this.keyLight.shadow.camera.near = 2;
    this.keyLight.shadow.camera.far = 40;
    const sh = 7.5;
    this.keyLight.shadow.camera.left = -sh;
    this.keyLight.shadow.camera.right = sh;
    this.keyLight.shadow.camera.top = sh;
    this.keyLight.shadow.camera.bottom = -sh;
    this.keyLight.shadow.bias = -0.0003;
    this.keyLight.shadow.normalBias = 0.025;
    this.keyLight.shadow.radius = 4;
    this.scene.add(this.keyLight);
    this.scene.add(this.keyLight.target);

    this.fillLight = new THREE.DirectionalLight(0xcfe8ff, 0.36);
    this.fillLight.position.set(-7, 2, 7);
    this.scene.add(this.fillLight);

    this.rimLight = new THREE.DirectionalLight(0xffe5a8, 0.78);
    this.rimLight.position.set(-3, 7, -9);
    this.scene.add(this.rimLight);

    this.stageGroup = new THREE.Group();
    this.stageGroup.rotation.order = 'YXZ';
    this.scene.add(this.stageGroup);

    this.boltRoot = new THREE.Group();
    this.stageGroup.add(this.boltRoot);

    this.fxGroup = new THREE.Group();
    this.stageGroup.add(this.fxGroup);

    this._handleResize();
  }

  _initSharedAssets() {
    this.nutGeo = createHexNutGeometry();
    this.lockCapGeo = createLockCapGeometry();
    this.innerCollarGeo = new THREE.TorusGeometry(0.205, 0.013, 8, 24);
    this.innerCollarGeo.rotateX(Math.PI / 2);

    this.threadTex = createThreadTextures();
    this.shaftGeo = new THREE.CylinderGeometry(SHAFT_RADIUS, SHAFT_RADIUS, SHAFT_HEIGHT, 24);
    this.domeGeo = new THREE.SphereGeometry(SHAFT_RADIUS, 18, 12);
    this.baseGeo = new THREE.CylinderGeometry(0.49, 0.56, 0.2, 24);
    this.baseLipGeo = new THREE.CylinderGeometry(0.24, 0.3, 0.08, 20);
    this.ringGeo = new THREE.TorusGeometry(0.555, 0.036, 12, 36);
    this.ringGeo.rotateX(Math.PI / 2);
    this.hitboxGeo = new THREE.CylinderGeometry(0.56, 0.56, 2.48, 12);

    this.mysteryTex = createQuestionMarkTexture();
    this.mysteryDecalGeo = new THREE.PlaneGeometry(0.32, 0.32);

    this.particleGeo = new RoundedBoxGeometry(0.14, 0.14, 0.14, 1, 0.03);
    this.confettiGeo = new THREE.PlaneGeometry(0.18, 0.34);
    this.shockwaveGeo = new THREE.RingGeometry(0.35, 0.48, 32);

    this.collarHighlightMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.2,
      metalness: 0.65,
      transparent: true,
      opacity: 0.55,
    });

    this.mysteryMat = new THREE.MeshPhysicalMaterial({
      color: 0x3b445b,
      roughness: 0.52,
      metalness: 0.38,
      clearcoat: 0.2,
    });

    this.mysteryDecalMat = new THREE.MeshBasicMaterial({
      map: this.mysteryTex,
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
    });

    this.hitboxMat = new THREE.MeshBasicMaterial({
      transparent: true,
      opacity: 0,
      depthWrite: false,
    });

    this.floorMat = new THREE.ShadowMaterial({
      color: 0x091024,
      opacity: 0.34,
      transparent: true,
    });
    const floorGeo = new THREE.PlaneGeometry(24, 24);
    floorGeo.rotateX(-Math.PI / 2);
    this.shadowFloor = new THREE.Mesh(floorGeo, this.floorMat);
    this.shadowFloor.receiveShadow = true;
    this.stageGroup.add(this.shadowFloor);

    this.floorAOTex = createFloorAOTexture();
    this.floorAOMat = new THREE.MeshBasicMaterial({
      map: this.floorAOTex,
      transparent: true,
      opacity: 0.32,
      depthWrite: false,
    });
    const aoGeo = new THREE.PlaneGeometry(7.2, 6.2);
    aoGeo.rotateX(-Math.PI / 2);
    this.floorAOMesh = new THREE.Mesh(aoGeo, this.floorAOMat);
    this.stageGroup.add(this.floorAOMesh);

    const haloGeo = new THREE.RingGeometry(3.05, 3.16, 64);
    haloGeo.rotateX(-Math.PI / 2);
    this.haloMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.08,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    this.haloRing = new THREE.Mesh(haloGeo, this.haloMat);
    this.stageGroup.add(this.haloRing);

    this._rebuildThemeMaterials();
  }

  _rebuildThemeMaterials() {
    if (this.shaftMat) this.shaftMat.dispose();
    if (this.baseMat) this.baseMat.dispose();
    if (this.capMat) this.capMat.dispose();
    if (this.bonusBaseMat) this.bonusBaseMat.dispose();

    const th = this.theme;
    this.shaftMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(th.boltColor),
      map: this.threadTex.map,
      bumpMap: this.threadTex.bumpMap,
      bumpScale: 0.03,
      roughness: 0.28,
      metalness: 0.72,
    });

    this.baseMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(th.baseColor),
      roughness: 0.34,
      metalness: 0.56,
    });

    this.bonusBaseMat = new THREE.MeshStandardMaterial({
      color: 0xd99b26,
      emissive: 0x5c3c00,
      emissiveIntensity: 0.3,
      roughness: 0.22,
      metalness: 0.78,
    });

    this.capMat = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color(th.capColor),
      emissive: new THREE.Color(th.capColor),
      emissiveIntensity: 0.18,
      roughness: 0.16,
      metalness: 0.85,
      clearcoat: 0.8,
      clearcoatRoughness: 0.12,
    });

    this.nutMaterials = th.palette.map((hex) =>
      new THREE.MeshPhysicalMaterial({
        color: new THREE.Color(hex),
        roughness: th.roughness,
        metalness: th.metalness,
        clearcoat: 0.65,
        clearcoatRoughness: 0.16,
      })
    );

    const isDark = ['neon', 'royal', 'lava'].includes(th.id);
    if (this.floorMat) this.floorMat.opacity = isDark ? 0.48 : 0.34;
    if (this.haloMat) {
      this.haloMat.color.set(th.accent);
      this.haloMat.opacity = isDark ? 0.14 : 0.08;
    }
    if (this.floorAOMat) this.floorAOMat.opacity = isDark ? 0.44 : 0.3;
  }

  _initAmbientBackdrop() {
    this.bgGroup = new THREE.Group();
    this.scene.add(this.bgGroup);
    const orbGeo = new THREE.CylinderGeometry(0.18, 0.18, 0.08, 6);
    for (let i = 0; i < 16; i++) {
      const mat = new THREE.MeshBasicMaterial({
        color: 0xffffff,
        transparent: true,
        opacity: 0.09 + Math.random() * 0.11,
      });
      const mesh = new THREE.Mesh(orbGeo, mat);
      mesh.position.set(
        (Math.random() - 0.5) * 14,
        (Math.random() - 0.5) * 14,
        -5.5 - Math.random() * 7
      );
      const s = 0.6 + Math.random() * 1.3;
      mesh.scale.set(s, s, s);
      mesh.rotation.set(Math.random() * Math.PI, Math.random() * Math.PI, Math.random() * Math.PI);
      this.bgGroup.add(mesh);
      this.ambientOrbs.push({
        mesh,
        baseY: mesh.position.y,
        speed: 0.4 + Math.random() * 0.6,
        phase: Math.random() * Math.PI * 2,
      });
    }
  }

  setTheme(themeId) {
    this.theme = getThemeById(themeId);
    this._rebuildThemeMaterials();
    for (const bolt of this.bolts) {
      bolt.shaftMesh.material = this.shaftMat;
      bolt.domeMesh.material = this.shaftMat;
      bolt.baseMesh.material = bolt.isBonus ? this.bonusBaseMat : this.baseMat;
      bolt.lipMesh.material = bolt.isBonus ? this.bonusBaseMat : this.baseMat;
      if (bolt.capMesh) bolt.capMesh.material = this.capMat;
      for (const nut of bolt.nuts) {
        if (!nut.hidden) {
          nut.bodyMesh.material = this.nutMaterials[nut.color % this.nutMaterials.length];
        }
      }
    }
    this.callbacks.onThemeChange?.(this.theme);
  }

  _clearStageObjects() {
    while (this.boltRoot.children.length > 0) {
      this.boltRoot.remove(this.boltRoot.children[0]);
    }
    while (this.fxGroup.children.length > 0) {
      this.fxGroup.remove(this.fxGroup.children[0]);
    }
    this.bolts = [];
    this.history = [];
    this.selectedBolt = -1;
    this.liftedNuts = [];
    this.animations = [];
    this.particles = [];
    this.shockwaves = [];
    this.confetti = [];
    this._clearHint();
    this._clearMagnetVisual();
  }

  loadLevel(levelNum, { keepMode = false } = {}) {
    this.level = Math.max(1, Math.floor(levelNum));
    this.levelData = generateBoltLevel(this.level);
    this.capacity = this.levelData.capacity;
    this.movesLeft = this.levelData.maxMoves;
    this.undosLeft = 3;
    this.combo = 0;
    this.bestStreak = 0;
    this.busy = false;
    this.bonusAdded = false;

    this._clearStageObjects();

    const layout = this._computeLayout(this.levelData.bolts.length);
    for (let i = 0; i < this.levelData.bolts.length; i++) {
      const boltObj = this._createBoltObject(i, layout.positions[i], false);
      const stack = this.levelData.bolts[i];
      for (let s = 0; s < stack.length; s++) {
        const nutSpec = stack[s];
        const nutObj = this._createNutObject(nutSpec.color, nutSpec.hidden);
        nutObj.mesh.position.set(0, BASE_Y + s * NUT_STEP + NUT_HEIGHT * 0.5, 0);
        boltObj.group.add(nutObj.mesh);
        boltObj.nuts.push(nutObj);
      }
      this.bolts.push(boltObj);
    }

    this._applyLayoutMetrics(layout);
    if (!keepMode) {
      this.mode = 'playing';
    }
    this.targetYaw = 0;
    this.targetPitch = 0.42;
    this._emitHud();
  }

  startGame() {
    this.mode = 'playing';
    this.targetYaw = 0;
    this.targetPitch = 0.42;
    this._emitHud();
  }

  goHome() {
    this.mode = 'menu';
    this._clearHint();
    if (this.selectedBolt >= 0) {
      this._returnSelectedNutsImmediate();
    }
    this._emitHud();
  }

  restartLevel() {
    this.loadLevel(this.level, { keepMode: false });
  }

  nextLevel() {
    this.loadLevel(this.level + 1, { keepMode: false });
  }

  grantUndos(amount = 3) {
    this.undosLeft += amount;
    this._emitHud();
  }

  grantMoves(amount = 5, { spawnBonusIfStuck = false } = {}) {
    this.movesLeft += amount;
    if (this.mode === 'fail') this.mode = 'playing';
    if (spawnBonusIfStuck && !this.bonusAdded && !this._hasAnyMove()) {
      this.addBonusBolt();
    }
    this._emitHud();
  }

  addBonusBolt() {
    if (this.bonusAdded || this.bolts.length >= 12) return false;
    this.bonusAdded = true;
    const newIndex = this.bolts.length;
    const newLayout = this._computeLayout(newIndex + 1);
    const boltObj = this._createBoltObject(newIndex, newLayout.positions[newIndex], true);
    boltObj.group.scale.set(0.01, 0.01, 0.01);
    this.bolts.push(boltObj);

    for (let i = 0; i < this.bolts.length; i++) {
      this.bolts[i].targetBasePos.copy(newLayout.positions[i]);
    }
    this._applyLayoutMetrics(newLayout);

    this.animations.push({
      type: 'spawnBolt',
      bolt: boltObj,
      t: 0,
      dur: 0.42,
    });

    this._spawnShockwave(newLayout.positions[newIndex].clone().add(new THREE.Vector3(0, 0.35, 0)), 0xffd166, 2.2);
    this.sound.playReveal();
    this.callbacks.onBonusBolt?.();
    this._emitHud();
    return true;
  }

  _computeLayout(boltCount) {
    const rows = getRowCounts(boltCount);
    const rowCount = rows.length;
    const colSpacing = boltCount >= 10 ? 1.38 : 1.48;
    const rowVerticalStep = rowCount >= 3 ? 2.68 : 2.95;
    const rowDepthStep = 0.58;

    const positions = [];
    let maxRowWidth = 0;
    const topY = ((rowCount - 1) * rowVerticalStep) / 2;

    for (let r = 0; r < rowCount; r++) {
      const count = rows[r];
      const width = (count - 1) * colSpacing;
      if (width > maxRowWidth) maxRowWidth = width;
      const y = topY - r * rowVerticalStep - 0.82;
      const z = -((rowCount - 1) * rowDepthStep) / 2 + r * rowDepthStep;
      for (let c = 0; c < count; c++) {
        const x = -width / 2 + c * colSpacing;
        positions.push(new THREE.Vector3(x, y, z));
      }
    }

    const bottomY = topY - (rowCount - 1) * rowVerticalStep - 0.82;
    const totalHeight = rowCount * rowVerticalStep + 2.35;
    const totalWidth = maxRowWidth + 1.85;

    return {
      positions,
      bottomY,
      totalWidth,
      totalHeight,
      rowCount,
    };
  }

  _applyLayoutMetrics(layout) {
    const floorY = layout.bottomY - 0.04;
    this.shadowFloor.position.y = floorY;
    this.floorAOMesh.position.y = floorY - 0.01;
    this.floorAOMesh.scale.set(Math.max(1, layout.totalWidth / 6), 1, Math.max(0.85, layout.rowCount * 0.65));
    this.haloRing.position.y = floorY + 0.01;
    const haloScale = Math.max(0.95, layout.totalWidth / 5.4);
    this.haloRing.scale.set(haloScale, 1, haloScale);

    // Compute comfortable framing distance for both width & height in portrait viewport
    const aspect = this.camera.aspect || 9 / 16;
    const vFov = THREE.MathUtils.degToRad(this.camera.fov);
    const hFov = 2 * Math.atan(Math.tan(vFov / 2) * aspect);

    const distForH = (layout.totalHeight * 0.58) / Math.tan(vFov / 2) * 1.56;
    const distForW = (layout.totalWidth * 0.54) / Math.tan(hFov / 2) * 1.24;
    this.targetDist = Math.max(9.6, distForH, distForW);

    if (this.camDist < 1 || Math.abs(this.camDist - this.targetDist) > 6) {
      this.camDist = this.targetDist;
    }

    // Center shadow camera frustum over layout
    const sh = Math.max(6.5, layout.totalWidth * 0.9, layout.totalHeight * 0.72);
    this.keyLight.shadow.camera.left = -sh;
    this.keyLight.shadow.camera.right = sh;
    this.keyLight.shadow.camera.top = sh;
    this.keyLight.shadow.camera.bottom = -sh;
    this.keyLight.shadow.camera.updateProjectionMatrix();
  }

  _createBoltObject(index, pos, isBonus = false) {
    const group = new THREE.Group();
    group.position.copy(pos);

    const shaftMesh = new THREE.Mesh(this.shaftGeo, this.shaftMat);
    shaftMesh.position.y = BASE_Y + SHAFT_HEIGHT * 0.5 - 0.06;
    shaftMesh.castShadow = true;
    shaftMesh.receiveShadow = true;
    group.add(shaftMesh);

    const domeMesh = new THREE.Mesh(this.domeGeo, this.shaftMat);
    domeMesh.position.y = BASE_Y + SHAFT_HEIGHT - 0.07;
    domeMesh.scale.set(1, 0.72, 1);
    domeMesh.castShadow = true;
    group.add(domeMesh);

    const baseMat = isBonus ? this.bonusBaseMat : this.baseMat;
    const baseMesh = new THREE.Mesh(this.baseGeo, baseMat);
    baseMesh.position.y = 0.08;
    baseMesh.castShadow = true;
    baseMesh.receiveShadow = true;
    group.add(baseMesh);

    const lipMesh = new THREE.Mesh(this.baseLipGeo, baseMat);
    lipMesh.position.y = 0.2;
    lipMesh.castShadow = true;
    group.add(lipMesh);

    const ringMat = new THREE.MeshStandardMaterial({
      color: isBonus ? 0xffd166 : 0xffffff,
      emissive: isBonus ? 0xffb703 : 0x000000,
      emissiveIntensity: isBonus ? 0.85 : 0,
      roughness: 0.22,
      metalness: 0.45,
      transparent: true,
      opacity: isBonus ? 0.95 : 0.25,
    });
    const ringMesh = new THREE.Mesh(this.ringGeo, ringMat);
    ringMesh.position.y = 0.045;
    group.add(ringMesh);

    const hitbox = new THREE.Mesh(this.hitboxGeo, this.hitboxMat);
    hitbox.position.y = 1.22;
    hitbox.userData.boltIndex = index;
    group.add(hitbox);

    this.boltRoot.add(group);

    return {
      index,
      group,
      shaftMesh,
      domeMesh,
      baseMesh,
      lipMesh,
      ringMesh,
      ringMat,
      hitbox,
      capMesh: null,
      nuts: [],
      isBonus,
      completed: false,
      basePos: pos.clone(),
      targetBasePos: pos.clone(),
      shakeTimer: 0,
      flashColor: null,
      flashTimer: 0,
    };
  }

  _createNutObject(color, hidden = false) {
    const mesh = new THREE.Group();
    const mat = hidden ? this.mysteryMat : this.nutMaterials[color % this.nutMaterials.length];

    const bodyMesh = new THREE.Mesh(this.nutGeo, mat);
    bodyMesh.castShadow = true;
    bodyMesh.receiveShadow = true;
    mesh.add(bodyMesh);

    const innerCollar = new THREE.Mesh(this.innerCollarGeo, this.collarHighlightMat);
    innerCollar.position.y = 0.16;
    mesh.add(innerCollar);

    const decalGroup = new THREE.Group();
    const apothem = 0.44 * Math.cos(Math.PI / 6) + 0.038;
    for (let i = 0; i < 6; i++) {
      const a = (i * Math.PI) / 3;
      const d = new THREE.Mesh(this.mysteryDecalGeo, this.mysteryDecalMat);
      d.position.set(Math.sin(a) * apothem, 0, Math.cos(a) * apothem);
      d.rotation.y = a;
      decalGroup.add(d);
    }
    decalGroup.visible = hidden;
    mesh.add(decalGroup);

    return {
      color,
      hidden: Boolean(hidden),
      mesh,
      bodyMesh,
      decalGroup,
      innerCollar,
    };
  }

  _setNutHidden(nutObj, hidden) {
    nutObj.hidden = Boolean(hidden);
    nutObj.decalGroup.visible = nutObj.hidden;
    nutObj.bodyMesh.material = nutObj.hidden
      ? this.mysteryMat
      : this.nutMaterials[nutObj.color % this.nutMaterials.length];
  }

  _getRemainingColorsCount() {
    const locked = this.bolts.filter((b) => b.completed).length;
    return Math.max(0, (this.levelData?.colorCount || 0) - locked);
  }

  _hasAnyMove() {
    const raw = this.bolts.map((b) => b.nuts);
    return hasAnyValidMove(raw, this.capacity);
  }

  _emitHud() {
    const remaining = this._getRemainingColorsCount();
    this.callbacks.onHudUpdate?.({
      level: this.level,
      stageKey: this.levelData?.stageKey || 'first_step',
      name: this.levelData?.name || '',
      remaining,
      movesLeft: this.movesLeft,
      undosLeft: this.undosLeft,
      canUndo: this.history.length > 0 && !this.busy,
      hintActive: Boolean(this.hintState),
      magnetActive: Boolean(this.magnetVisual),
    });
  }

  _bindEvents() {
    this._onResize = () => this._handleResize();
    window.addEventListener('resize', this._onResize);

    this._onPointerDown = (e) => {
      if (this.mode !== 'playing' && this.mode !== 'menu') return;
      this.sound.unlock();
      this.activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (this.activePointers.size === 1) {
        this.dragState = {
          startX: e.clientX,
          startY: e.clientY,
          lastX: e.clientX,
          lastY: e.clientY,
          moved: false,
        };
      }
      this.canvas.setPointerCapture?.(e.pointerId);
    };

    this._onPointerMove = (e) => {
      if (!this.activePointers.has(e.pointerId)) return;
      this.activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (!this.dragState || this.activePointers.size > 1) return;

      const dx = e.clientX - this.dragState.lastX;
      const dy = e.clientY - this.dragState.lastY;
      const totalDist = Math.hypot(e.clientX - this.dragState.startX, e.clientY - this.dragState.startY);
      if (totalDist > 14) {
        this.dragState.moved = true;
      }

      if (this.dragState.moved) {
        this.targetYaw = THREE.MathUtils.clamp(this.targetYaw + dx * 0.0085, -0.68, 0.68);
        this.targetPitch = THREE.MathUtils.clamp(this.targetPitch + dy * 0.0055, 0.24, 0.68);
      }

      this.dragState.lastX = e.clientX;
      this.dragState.lastY = e.clientY;
    };

    this._onPointerUp = (e) => {
      const wasTap = this.dragState && !this.dragState.moved && this.activePointers.size === 1;
      const tapX = e.clientX;
      const tapY = e.clientY;
      this.activePointers.delete(e.pointerId);
      if (this.activePointers.size === 0) this.dragState = null;

      if (wasTap && this.mode === 'playing') {
        this._handleTap(tapX, tapY);
      }
    };

    this.canvas.addEventListener('pointerdown', this._onPointerDown);
    window.addEventListener('pointermove', this._onPointerMove);
    window.addEventListener('pointerup', this._onPointerUp);
    window.addEventListener('pointercancel', this._onPointerUp);
  }

  _handleResize() {
    const w = this.container.clientWidth || 390;
    const h = this.container.clientHeight || 844;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h, false);
    if (this.levelData) {
      const layout = this._computeLayout(this.bolts.length || this.levelData.bolts.length);
      this._applyLayoutMetrics(layout);
    }
  }

  _handleTap(clientX, clientY) {
    if (this.busy || this.mode !== 'playing') return;

    const rect = this.canvas.getBoundingClientRect();
    this.pointerNDC.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    this.pointerNDC.y = -((clientY - rect.top) / rect.height) * 2 + 1;
    this.raycaster.setFromCamera(this.pointerNDC, this.camera);

    const hitboxes = this.bolts.map((b) => b.hitbox);
    const hits = this.raycaster.intersectObjects(hitboxes, false);
    if (hits.length === 0) return;

    const boltIndex = hits[0].object.userData.boltIndex;
    this._onBoltTapped(boltIndex);
  }

  _onBoltTapped(boltIndex) {
    const bolt = this.bolts[boltIndex];
    if (!bolt) return;

    // If no bolt selected yet -> try selecting/lifting
    if (this.selectedBolt === -1) {
      if (bolt.nuts.length === 0 || bolt.completed) {
        this._shakeBolt(bolt);
        return;
      }
      this._selectBolt(boltIndex);
      return;
    }

    // Tapping same bolt -> return nuts gently
    if (this.selectedBolt === boltIndex) {
      this._deselectAndLower();
      return;
    }

    const src = this.bolts[this.selectedBolt];
    const dst = bolt;

    if (!canMoveBolt(src.nuts, dst.nuts, this.capacity)) {
      this.sound.playBlocked();
      this._shakeBolt(dst);
      this._deselectAndLower();
      this.callbacks.onBlocked?.();
      return;
    }

    this._performTransfer(this.selectedBolt, boltIndex);
  }

  _selectBolt(boltIndex) {
    const bolt = this.bolts[boltIndex];
    const { count } = getTopGroup(bolt.nuts);
    if (count <= 0) return;

    this.selectedBolt = boltIndex;
    this.liftedNuts = [];
    this.sound.playLift();
    this.callbacks.onHaptic?.('light');

    const startIdx = bolt.nuts.length - count;
    for (let i = 0; i < count; i++) {
      const nut = bolt.nuts[startIdx + i];
      const origY = BASE_Y + (startIdx + i) * NUT_STEP + NUT_HEIGHT * 0.5;
      const hoverY = HOVER_Y + i * HOVER_GAP;
      this.liftedNuts.push({ nut, origY, hoverY });
      this.animations.push({
        type: 'lift',
        nut,
        fromY: nut.mesh.position.y,
        toY: hoverY,
        t: -i * 0.04,
        dur: 0.22,
      });
    }
  }

  _returnSelectedNutsImmediate() {
    if (this.selectedBolt < 0) return;
    const bolt = this.bolts[this.selectedBolt];
    if (bolt) {
      for (let i = 0; i < bolt.nuts.length; i++) {
        bolt.nuts[i].mesh.position.set(0, BASE_Y + i * NUT_STEP + NUT_HEIGHT * 0.5, 0);
        bolt.nuts[i].mesh.rotation.y = 0;
      }
    }
    this.selectedBolt = -1;
    this.liftedNuts = [];
  }

  _deselectAndLower() {
    if (this.selectedBolt < 0) return;
    const items = [...this.liftedNuts];
    this.selectedBolt = -1;
    this.liftedNuts = [];

    items.forEach((item, idx) => {
      this.animations.push({
        type: 'lower',
        nut: item.nut,
        fromY: item.nut.mesh.position.y,
        toY: item.origY,
        t: -idx * 0.025,
        dur: 0.18,
      });
    });
  }

  _shakeBolt(bolt) {
    bolt.shakeTimer = 0.28;
    bolt.flashColor = new THREE.Color(0xff4d6d);
    bolt.flashTimer = 0.3;
    this.callbacks.onHaptic?.('medium');
  }

  _performTransfer(fromIdx, toIdx) {
    const src = this.bolts[fromIdx];
    const dst = this.bolts[toIdx];
    const { color, count: groupCount } = getTopGroup(src.nuts);
    const freeSpace = this.capacity - dst.nuts.length;
    const moveCount = Math.min(groupCount, freeSpace);
    if (moveCount <= 0) return;

    this._clearHint();
    this.busy = true;

    const prevMovesLeft = this.movesLeft;
    const prevCombo = this.combo;
    this.movesLeft = Math.max(0, this.movesLeft - 1);

    // Lower any leftover lifted nuts back onto source bolt
    const leftoverCount = this.liftedNuts.length - moveCount;
    const leftoverItems = this.liftedNuts.slice(0, leftoverCount);
    const movingItems = this.liftedNuts.slice(leftoverCount);
    this.selectedBolt = -1;
    this.liftedNuts = [];

    leftoverItems.forEach((item, idx) => {
      this.animations.push({
        type: 'lower',
        nut: item.nut,
        fromY: item.nut.mesh.position.y,
        toY: item.origY,
        t: -idx * 0.02,
        dur: 0.16,
      });
    });

    // Transfer nuts logically right away (bottom -> top order preserved!)
    const movedNuts = src.nuts.splice(src.nuts.length - moveCount, moveCount);
    const dstStartIdx = dst.nuts.length;
    for (let i = 0; i < movedNuts.length; i++) {
      dst.nuts.push(movedNuts[i]);
    }

    // Track if a mystery nut gets uncovered on src
    const revealedKeys = [];
    if (src.nuts.length > 0) {
      const newTop = src.nuts[src.nuts.length - 1];
      if (newTop.hidden) {
        revealedKeys.push({ boltIndex: fromIdx, nutIndex: src.nuts.length - 1 });
      }
    }

    // Move meshes into fxGroup for smooth world-space parabolic arc
    const srcWorldBase = src.group.position.clone();
    const dstWorldBase = dst.group.position.clone();
    let maxEndDelay = 0;

    // Order top-most lifted nut first so it drops cleanly to lowest destination slot
    const orderedMoved = movedNuts.slice().reverse();
    orderedMoved.forEach((nut, i) => {
      const startWorld = new THREE.Vector3();
      nut.mesh.getWorldPosition(startWorld);
      this.stageGroup.worldToLocal(startWorld);
      this.fxGroup.add(nut.mesh);
      nut.mesh.position.copy(startWorld);

      const targetSlot = dstStartIdx + i;
      const targetWorldY = dstWorldBase.y + BASE_Y + targetSlot * NUT_STEP + NUT_HEIGHT * 0.5;
      const targetWorld = new THREE.Vector3(dstWorldBase.x, targetWorldY, dstWorldBase.z);
      const delay = i * 0.07;
      const dur = 0.34;
      maxEndDelay = Math.max(maxEndDelay, delay + dur);

      this.animations.push({
        type: 'transfer',
        nut,
        dstBolt: dst,
        targetSlot,
        startPos: startWorld,
        apexY: Math.max(startWorld.y, dstWorldBase.y + HOVER_Y + 0.55) + 0.65,
        endHoverPos: new THREE.Vector3(dstWorldBase.x, dstWorldBase.y + HOVER_Y + 0.12, dstWorldBase.z),
        endPos: targetWorld,
        t: -delay,
        dur,
        playedLand: false,
      });
    });

    // Determine combo & completion
    const willComplete = isBoltComplete(dst.nuts, this.capacity);
    if (willComplete) {
      this.combo++;
      if (this.combo > this.bestStreak) this.bestStreak = this.combo;
    } else if (dstStartIdx > 0) {
      this.combo++;
      if (this.combo > this.bestStreak) this.bestStreak = this.combo;
    } else {
      this.combo = 0;
    }

    this.history.push({
      from: fromIdx,
      to: toIdx,
      count: moveCount,
      revealedKeys,
      prevMovesLeft,
      prevCombo,
      completedBolt: willComplete ? toIdx : -1,
    });

    // Schedule post-transfer checks
    this.animations.push({
      type: 'callback',
      t: -maxEndDelay - 0.02,
      dur: 0.01,
      fn: () => {
        // Reveal newly exposed mystery nut(s)
        for (const rk of revealedKeys) {
          const b = this.bolts[rk.boltIndex];
          const n = b?.nuts[rk.nutIndex];
          if (n && n.hidden) {
            this._animateReveal(b, n);
          }
        }

        if (willComplete) {
          this._lockBolt(dst);
        }

        this.busy = false;
        this._emitHud();
        this._checkEndState();
      },
    });

    this.sound.playScrewDown(Math.max(1, this.combo));
    if (this.combo >= 2) {
      this.callbacks.onCombo?.(this.combo);
    }
    this._emitHud();
  }

  _animateReveal(bolt, nutObj) {
    this._setNutHidden(nutObj, false);
    this.sound.playReveal();
    this.callbacks.onReveal?.();

    const pos = new THREE.Vector3();
    nutObj.mesh.getWorldPosition(pos);
    this.stageGroup.worldToLocal(pos);
    this._spawnParticles(pos, 0xffe58f, 10, 2.8);

    this.animations.push({
      type: 'reveal',
      nut: nutObj,
      t: 0,
      dur: 0.36,
    });
  }

  _lockBolt(bolt) {
    if (bolt.completed) return;
    bolt.completed = true;
    bolt.flashColor = new THREE.Color(0xffd166);
    bolt.flashTimer = 0.65;

    const cap = new THREE.Mesh(this.lockCapGeo, this.capMat);
    const tipY = BASE_Y + SHAFT_HEIGHT + 0.02;
    cap.position.set(0, tipY + 1.35, 0);
    cap.castShadow = true;
    bolt.group.add(cap);
    bolt.capMesh = cap;

    this.animations.push({
      type: 'cap',
      mesh: cap,
      fromY: tipY + 1.35,
      toY: tipY,
      t: 0,
      dur: 0.34,
      bolt,
    });

    const worldTip = bolt.group.position.clone().add(new THREE.Vector3(0, tipY - 0.1, 0));
    const nutColor = this.theme.palette[bolt.nuts[0]?.color % this.theme.palette.length] || '#ffd166';
    this._spawnShockwave(worldTip, new THREE.Color(nutColor), 2.5);
    this._spawnParticles(worldTip, new THREE.Color(nutColor), 18, 4.2);
    this.shakeTime = 0.18;
    this.shakeMag = 0.1;

    this.sound.playBoltComplete();
    this.callbacks.onHaptic?.('medium');
    this.callbacks.onBoltComplete?.();
  }

  undo() {
    if (this.busy || this.mode !== 'playing') return { ok: false, reason: 'busy' };
    if (this.history.length === 0) return { ok: false, reason: 'empty' };
    if (this.undosLeft <= 0) return { ok: false, reason: 'need_ad' };

    this._clearHint();
    if (this.selectedBolt >= 0) this._returnSelectedNutsImmediate();

    const rec = this.history.pop();
    this.undosLeft = Math.max(0, this.undosLeft - 1);
    this.movesLeft = rec.prevMovesLeft;
    this.combo = rec.prevCombo;

    const src = this.bolts[rec.from];
    const dst = this.bolts[rec.to];

    if (rec.completedBolt === rec.to && dst.completed) {
      dst.completed = false;
      if (dst.capMesh) {
        dst.group.remove(dst.capMesh);
        dst.capMesh = null;
      }
    }

    const returned = dst.nuts.splice(dst.nuts.length - rec.count, rec.count);
    for (let i = 0; i < returned.length; i++) {
      src.nuts.push(returned[i]);
      src.group.add(returned[i].mesh);
    }

    // Re-position all nuts cleanly on both bolts
    [src, dst].forEach((b) => {
      for (let i = 0; i < b.nuts.length; i++) {
        b.nuts[i].mesh.position.set(0, BASE_Y + i * NUT_STEP + NUT_HEIGHT * 0.5, 0);
        b.nuts[i].mesh.rotation.set(0, 0, 0);
        b.nuts[i].mesh.scale.set(1, 1, 1);
      }
    });

    // Re-hide mystery nuts that were revealed by that move
    for (const rk of rec.revealedKeys) {
      const b = this.bolts[rk.boltIndex];
      const n = b?.nuts[rk.nutIndex];
      if (n) this._setNutHidden(n, true);
    }

    this.sound.playUndo();
    this._emitHud();
    return { ok: true };
  }

  showHint() {
    if (this.busy || this.mode !== 'playing') return { ok: false };
    if (this.selectedBolt >= 0) this._returnSelectedNutsImmediate();
    this._clearHint();

    const raw = this.bolts.map((b) => b.nuts);
    const sol = solveBoltPuzzle(raw, this.capacity, 4200);
    if (!sol || sol.length === 0) {
      // Board stuck or needs extra space -> spawn a free Golden Buffer Bolt!
      if (!this.bonusAdded) {
        this.addBonusBolt();
        return { ok: true, bonusSpawned: true };
      }
      return { ok: false, stuck: true };
    }

    const { from, to } = sol[0];
    this._buildHintVisual(from, to);
    this.sound.playHint();
    this._emitHud();
    return { ok: true, from, to };
  }

  _buildHintVisual(fromIdx, toIdx) {
    const src = this.bolts[fromIdx];
    const dst = this.bolts[toIdx];
    if (!src || !dst) return;

    const p0 = src.group.position.clone().add(new THREE.Vector3(0, BASE_Y + SHAFT_HEIGHT + 0.35, 0));
    const p2 = dst.group.position.clone().add(new THREE.Vector3(0, BASE_Y + SHAFT_HEIGHT + 0.35, 0));
    const mid = p0.clone().lerp(p2, 0.5);
    mid.y += 1.65;

    const curve = new THREE.QuadraticBezierCurve3(p0, mid, p2);
    const tubeGeo = new THREE.TubeGeometry(curve, 28, 0.065, 10, false);
    const tubeMat = new THREE.MeshBasicMaterial({
      color: 0xffd166,
      transparent: true,
      opacity: 0.9,
    });
    const tube = new THREE.Mesh(tubeGeo, tubeMat);

    const beadGeo = new THREE.SphereGeometry(0.16, 14, 14);
    const beadMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    const bead = new THREE.Mesh(beadGeo, beadMat);

    const group = new THREE.Group();
    group.add(tube);
    group.add(bead);
    this.fxGroup.add(group);

    this.hintState = {
      from: fromIdx,
      to: toIdx,
      group,
      tubeGeo,
      tubeMat,
      beadGeo,
      beadMat,
      bead,
      curve,
      t: 0,
    };
  }

  _clearHint() {
    if (!this.hintState) return;
    this.fxGroup.remove(this.hintState.group);
    this.hintState.tubeGeo.dispose();
    this.hintState.tubeMat.dispose();
    this.hintState.beadGeo.dispose();
    this.hintState.beadMat.dispose();
    this.hintState = null;
  }

  /**
   * Signature Mega Magnet Power-Up:
   * Pulls ALL 4 nuts of one unsolved color into a swirling 3D magnetic vortex,
   * slams & screws them onto a target bolt, drops the golden lock cap, and blasts sparks!
   */
  activateMagnet() {
    if (this.busy || this.mode !== 'playing') return false;
    if (this.selectedBolt >= 0) this._returnSelectedNutsImmediate();
    this._clearHint();

    // Find all unsolved colors and count them across bolts
    const colorStats = new Map();
    for (let b = 0; b < this.bolts.length; b++) {
      if (this.bolts[b].completed) continue;
      for (const n of this.bolts[b].nuts) {
        if (!colorStats.has(n.color)) colorStats.set(n.color, { color: n.color, count: 0 });
        colorStats.get(n.color).count++;
      }
    }
    if (colorStats.size === 0) return false;

    // Pick target bolt: prefer empty bolt, otherwise a bolt with the highest count of one single color
    let chosenColor = -1;
    let targetBoltIdx = this.bolts.findIndex((b) => !b.completed && b.nuts.length === 0);

    if (targetBoltIdx !== -1) {
      // Pick the most buried/hardest color to help most (or first unsolved)
      chosenColor = Array.from(colorStats.keys())[0];
    } else {
      // No empty bolt: pick a bolt whose bottom nuts are mostly one color and relocate foreign nuts neatly
      // For guaranteed cleanliness, pick the color with largest count in a single bolt and swap any foreigners out
      let bestScore = -1;
      for (let b = 0; b < this.bolts.length; b++) {
        if (this.bolts[b].completed) continue;
        const counts = {};
        for (const n of this.bolts[b].nuts) {
          counts[n.color] = (counts[n.color] || 0) + 1;
          if (counts[n.color] > bestScore) {
            bestScore = counts[n.color];
            targetBoltIdx = b;
            chosenColor = n.color;
          }
        }
      }
    }

    if (chosenColor === -1 || targetBoltIdx === -1) return false;

    this.busy = true;
    this.history = []; // Magnet reshapes stacks across bolts; reset undo stack cleanly
    const targetBolt = this.bolts[targetBoltIdx];

    const stayingMatches = targetBolt.nuts.filter((n) => n.color === chosenColor);
    const targetForeign = targetBolt.nuts.filter((n) => n.color !== chosenColor);

    const donorSlots = [];
    for (let b = 0; b < this.bolts.length; b++) {
      if (b === targetBoltIdx || this.bolts[b].completed) continue;
      for (let i = 0; i < this.bolts[b].nuts.length; i++) {
        const n = this.bolts[b].nuts[i];
        if (n.color === chosenColor) {
          donorSlots.push({ boltIdx: b, nutIdx: i, nut: n });
        }
      }
    }

    // Collect EVERY chosenColor nut from donor bolts into vortexNuts before modifying donor stacks
    const vortexNuts = donorSlots.map((d) => d.nut);
    const swapMap = new Map();
    for (let k = 0; k < targetForeign.length && k < donorSlots.length; k++) {
      const d = donorSlots[k];
      swapMap.set(`${d.boltIdx}:${d.nutIdx}`, targetForeign[k]);
    }

    // Rebuild each donor bolt: keep non-matching nuts, replace swapped donor slots with evicted foreign nuts
    for (let b = 0; b < this.bolts.length; b++) {
      if (b === targetBoltIdx || this.bolts[b].completed) continue;
      const keep = [];
      for (let i = 0; i < this.bolts[b].nuts.length; i++) {
        const key = `${b}:${i}`;
        if (swapMap.has(key)) {
          const evicted = swapMap.get(key);
          if (evicted.hidden) this._setNutHidden(evicted, false);
          keep.push(evicted);
        } else if (this.bolts[b].nuts[i].color !== chosenColor) {
          keep.push(this.bolts[b].nuts[i]);
        }
      }
      this.bolts[b].nuts = keep;
    }

    // Rebuild targetBolt.nuts with exclusively chosenColor nuts (always conserved!)
    for (const n of stayingMatches) {
      if (n.hidden) this._setNutHidden(n, false);
    }
    targetBolt.nuts = [...stayingMatches, ...vortexNuts].slice(0, this.capacity);

    // Reveal all nuts in vortexNuts
    for (const n of vortexNuts) {
      if (n.hidden) this._setNutHidden(n, false);
    }

    // Re-settle remaining nuts on donor bolts (and reveal exposed tops!)
    const revealedOnDonors = [];
    for (let b = 0; b < this.bolts.length; b++) {
      if (b === targetBoltIdx) continue;
      const bolt = this.bolts[b];
      for (let i = 0; i < bolt.nuts.length; i++) {
        const n = bolt.nuts[i];
        bolt.group.add(n.mesh);
        n.mesh.position.set(0, BASE_Y + i * NUT_STEP + NUT_HEIGHT * 0.5, 0);
        n.mesh.rotation.set(0, 0, 0);
      }
      if (bolt.nuts.length > 0 && bolt.nuts[bolt.nuts.length - 1].hidden) {
        revealedOnDonors.push({ bolt, nut: bolt.nuts[bolt.nuts.length - 1] });
      }
    }

    // Create glowing 3D magnetic vortex ring above the stage
    const vortexCenter = new THREE.Vector3(0, 3.2, 0.3);
    const vRingGeo = new THREE.TorusGeometry(1.45, 0.09, 14, 48);
    const vRingMat = new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.92,
    });
    const vRing = new THREE.Mesh(vRingGeo, vRingMat);
    vRing.rotation.x = Math.PI / 2;
    vRing.position.copy(vortexCenter);
    this.fxGroup.add(vRing);
    this.magnetVisual = { mesh: vRing, geo: vRingGeo, mat: vRingMat, t: 0 };

    // Move vortexNuts to fxGroup and animate spiral orbit -> slam into targetBolt
    const targetWorldBase = targetBolt.group.position.clone();
    const orbitDur = 0.58;
    vortexNuts.forEach((nut, i) => {
      const startPos = new THREE.Vector3();
      nut.mesh.getWorldPosition(startPos);
      this.stageGroup.worldToLocal(startPos);
      this.fxGroup.add(nut.mesh);
      nut.mesh.position.copy(startPos);

      const finalSlot = stayingMatches.length + i;
      const endPos = new THREE.Vector3(
        targetWorldBase.x,
        targetWorldBase.y + BASE_Y + finalSlot * NUT_STEP + NUT_HEIGHT * 0.5,
        targetWorldBase.z
      );

      this.animations.push({
        type: 'magnetNut',
        nut,
        dstBolt: targetBolt,
        targetSlot: finalSlot,
        startPos,
        vortexCenter,
        angleOffset: (i / Math.max(1, vortexNuts.length)) * Math.PI * 2,
        endPos,
        t: 0,
        orbitDur,
        slamDelay: i * 0.055,
        slamDur: 0.24,
      });
    });

    // Keep staying matches cleanly placed
    for (let i = 0; i < stayingMatches.length; i++) {
      targetBolt.group.add(stayingMatches[i].mesh);
      stayingMatches[i].mesh.position.set(0, BASE_Y + i * NUT_STEP + NUT_HEIGHT * 0.5, 0);
    }

    const totalDur = orbitDur + Math.max(0, vortexNuts.length - 1) * 0.055 + 0.28;
    this.animations.push({
      type: 'callback',
      t: -totalDur,
      dur: 0.01,
      fn: () => {
        this._clearMagnetVisual();
        for (const r of revealedOnDonors) {
          this._animateReveal(r.bolt, r.nut);
        }
        this._lockBolt(targetBolt);
        this.shakeTime = 0.34;
        this.shakeMag = 0.2;
        this.busy = false;
        this.callbacks.onMagnetDone?.();
        this._emitHud();
        this._checkEndState();
      },
    });

    this.sound.playMagnet();
    this.callbacks.onHaptic?.('heavy');
    this._emitHud();
    return true;
  }

  _clearMagnetVisual() {
    if (!this.magnetVisual) return;
    this.fxGroup.remove(this.magnetVisual.mesh);
    this.magnetVisual.geo.dispose();
    this.magnetVisual.mat.dispose();
    this.magnetVisual = null;
  }

  _checkEndState() {
    if (this.mode !== 'playing') return;

    const allSolved = this.bolts.every((b) => b.nuts.length === 0 || b.completed);
    if (allSolved) {
      this.mode = 'win';
      this._spawnConfetti();
      this.sound.playWin();
      this.callbacks.onWin?.({
        level: this.level,
        stageKey: this.levelData.stageKey,
        name: this.levelData.name,
        bestStreak: this.bestStreak,
        colorCount: this.levelData.colorCount,
      });
      return;
    }

    if (this.movesLeft <= 0) {
      this.mode = 'fail';
      this.sound.playFail();
      this.callbacks.onFail?.({
        reason: 'moves',
        remaining: this._getRemainingColorsCount(),
      });
      return;
    }

    if (!this._hasAnyMove()) {
      this.mode = 'fail';
      this.sound.playFail();
      this.callbacks.onFail?.({
        reason: 'stuck',
        remaining: this._getRemainingColorsCount(),
      });
    }
  }

  _spawnParticles(pos, color, count = 14, speed = 3.5) {
    const mat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(color),
      roughness: 0.25,
      metalness: 0.3,
    });
    for (let i = 0; i < count; i++) {
      const m = new THREE.Mesh(this.particleGeo, mat);
      m.position.copy(pos);
      const a = Math.random() * Math.PI * 2;
      const spd = speed * (0.4 + Math.random() * 0.75);
      const vel = new THREE.Vector3(Math.cos(a) * spd, 2.2 + Math.random() * 3.8, Math.sin(a) * spd);
      this.fxGroup.add(m);
      this.particles.push({
        mesh: m,
        vel,
        rotVel: new THREE.Vector3(Math.random() * 10, Math.random() * 10, Math.random() * 10),
        life: 0,
        maxLife: 0.5 + Math.random() * 0.35,
      });
    }
  }

  _spawnShockwave(pos, color, maxScale = 2.4) {
    const mat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(color),
      transparent: true,
      opacity: 0.9,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const m = new THREE.Mesh(this.shockwaveGeo, mat);
    m.rotation.x = Math.PI / 2;
    m.position.copy(pos);
    this.fxGroup.add(m);
    this.shockwaves.push({
      mesh: m,
      mat,
      life: 0,
      maxLife: 0.48,
      maxScale,
    });
  }

  _spawnConfetti() {
    const colors = this.theme.palette;
    for (let i = 0; i < 48; i++) {
      const mat = new THREE.MeshBasicMaterial({
        color: new THREE.Color(colors[i % colors.length]),
        side: THREE.DoubleSide,
      });
      const m = new THREE.Mesh(this.confettiGeo, mat);
      m.position.set((Math.random() - 0.5) * 4.5, 2.8 + Math.random() * 2.2, (Math.random() - 0.5) * 2.5);
      this.fxGroup.add(m);
      this.confetti.push({
        mesh: m,
        vel: new THREE.Vector3((Math.random() - 0.5) * 3.6, 2.5 + Math.random() * 3.8, (Math.random() - 0.5) * 2.8),
        rotVel: new THREE.Vector3(Math.random() * 8, Math.random() * 8, Math.random() * 8),
        life: 0,
        maxLife: 2.4 + Math.random() * 1.2,
      });
    }
  }

  _loop(now) {
    this._rafId = requestAnimationFrame((t) => this._loop(t));
    const dt = Math.min(0.05, Math.max(0.001, (now - this._lastTime) / 1000));
    this._lastTime = now;
    const elapsed = now * 0.001;

    this._updateCameraAndStage(dt, elapsed);
    this._updateBolts(dt, elapsed);
    this._updateAnimations(dt);
    this._updateEffects(dt, elapsed);

    this.renderer.render(this.scene, this.camera);
  }

  _updateCameraAndStage(dt, elapsed) {
    if (this.mode === 'menu') {
      this.targetYaw = Math.sin(elapsed * 0.42) * 0.24;
      this.targetPitch = 0.4 + Math.sin(elapsed * 0.28) * 0.035;
    }

    const lerpRate = Math.min(1, dt * 8);
    this.yaw = THREE.MathUtils.lerp(this.yaw, this.targetYaw, lerpRate);
    this.pitch = THREE.MathUtils.lerp(this.pitch, this.targetPitch, lerpRate);
    this.camDist = THREE.MathUtils.lerp(this.camDist, this.targetDist, Math.min(1, dt * 5));

    this.stageGroup.rotation.y = this.yaw;

    let shakeX = 0;
    let shakeY = 0;
    if (this.shakeTime > 0) {
      this.shakeTime = Math.max(0, this.shakeTime - dt);
      const decay = this.shakeTime / 0.34;
      shakeX = (Math.random() - 0.5) * this.shakeMag * decay;
      shakeY = (Math.random() - 0.5) * this.shakeMag * decay;
    }

    const cy = Math.sin(this.pitch) * this.camDist + 0.35;
    const cz = Math.cos(this.pitch) * this.camDist;
    this.camera.position.set(shakeX, cy + shakeY, cz);
    this.camera.lookAt(0, 0.05, 0);

    // Subtle ambient orbs
    for (const orb of this.ambientOrbs) {
      orb.mesh.position.y = orb.baseY + Math.sin(elapsed * orb.speed + orb.phase) * 0.45;
      orb.mesh.rotation.y += dt * 0.35;
      orb.mesh.rotation.x += dt * 0.22;
    }
    this.haloRing.rotation.z += dt * 0.12;
  }

  _updateBolts(dt, elapsed) {
    for (let i = 0; i < this.bolts.length; i++) {
      const bolt = this.bolts[i];
      bolt.basePos.lerp(bolt.targetBasePos, Math.min(1, dt * 8));

      let sx = 0;
      if (bolt.shakeTimer > 0) {
        bolt.shakeTimer = Math.max(0, bolt.shakeTimer - dt);
        sx = Math.sin(bolt.shakeTimer * 48) * 0.12 * (bolt.shakeTimer / 0.28);
      }
      bolt.group.position.set(bolt.basePos.x + sx, bolt.basePos.y, bolt.basePos.z);

      // Update status collar color & glow
      if (bolt.flashTimer > 0) {
        bolt.flashTimer = Math.max(0, bolt.flashTimer - dt);
        bolt.ringMat.color.copy(bolt.flashColor);
        bolt.ringMat.emissive.copy(bolt.flashColor);
        bolt.ringMat.emissiveIntensity = 1.1;
        bolt.ringMat.opacity = 0.95;
      } else if (bolt.completed) {
        bolt.ringMat.color.set(0xffd166);
        bolt.ringMat.emissive.set(0xff9f1c);
        bolt.ringMat.emissiveIntensity = 0.72 + Math.sin(elapsed * 3) * 0.15;
        bolt.ringMat.opacity = 0.95;
      } else if (this.hintState && this.hintState.from === i) {
        bolt.ringMat.color.set(0xffd166);
        bolt.ringMat.emissive.set(0xffbe0b);
        bolt.ringMat.emissiveIntensity = 0.95 + Math.sin(elapsed * 6) * 0.35;
        bolt.ringMat.opacity = 0.95;
      } else if (this.hintState && this.hintState.to === i) {
        bolt.ringMat.color.set(0x34d399);
        bolt.ringMat.emissive.set(0x10b981);
        bolt.ringMat.emissiveIntensity = 0.95 + Math.sin(elapsed * 6) * 0.35;
        bolt.ringMat.opacity = 0.95;
      } else if (this.selectedBolt === i) {
        bolt.ringMat.color.set(0x38bdf8);
        bolt.ringMat.emissive.set(0x0ea5e9);
        bolt.ringMat.emissiveIntensity = 0.95;
        bolt.ringMat.opacity = 0.95;
      } else if (bolt.isBonus) {
        bolt.ringMat.color.set(0xffd166);
        bolt.ringMat.emissive.set(0xffb703);
        bolt.ringMat.emissiveIntensity = 0.6;
        bolt.ringMat.opacity = 0.9;
      } else {
        bolt.ringMat.color.set(0xffffff);
        bolt.ringMat.emissive.set(0x000000);
        bolt.ringMat.emissiveIntensity = 0;
        bolt.ringMat.opacity = 0.22;
      }
    }

    // Gentle hover bob & spin for currently lifted nuts
    if (this.selectedBolt >= 0 && !this.busy) {
      for (let k = 0; k < this.liftedNuts.length; k++) {
        const item = this.liftedNuts[k];
        item.nut.mesh.rotation.y += dt * 1.4;
        const isAnimating = this.animations.some((a) => a.type === 'lift' && a.nut === item.nut);
        if (!isAnimating) {
          item.nut.mesh.position.y = item.hoverY + Math.sin(elapsed * 4.5 + k * 0.5) * 0.055;
        }
      }
    }
  }

  _updateAnimations(dt) {
    const alive = [];
    for (const anim of this.animations) {
      anim.t += dt;
      if (anim.t < 0) {
        alive.push(anim);
        continue;
      }

      if (anim.type === 'callback') {
        anim.fn();
        continue;
      }

      if (anim.type === 'spawnBolt') {
        const p = Math.min(1, anim.t / anim.dur);
        const s = easeOutBack(p);
        anim.bolt.group.scale.set(s, s, s);
        if (p < 1) alive.push(anim);
        continue;
      }

      if (anim.type === 'lift') {
        const p = Math.min(1, anim.t / anim.dur);
        const e = easeOutBack(p);
        anim.nut.mesh.position.y = THREE.MathUtils.lerp(anim.fromY, anim.toY, e);
        anim.nut.mesh.rotation.y = p * Math.PI * 1.25;
        if (p < 1) alive.push(anim);
        continue;
      }

      if (anim.type === 'lower') {
        const p = Math.min(1, anim.t / anim.dur);
        const e = easeInOutCubic(p);
        anim.nut.mesh.position.y = THREE.MathUtils.lerp(anim.fromY, anim.toY, e);
        anim.nut.mesh.rotation.y = (1 - p) * Math.PI * 0.8;
        if (p < 1) {
          alive.push(anim);
        } else {
          anim.nut.mesh.position.y = anim.toY;
          anim.nut.mesh.rotation.y = 0;
        }
        continue;
      }

      if (anim.type === 'transfer') {
        const p = Math.min(1, anim.t / anim.dur);
        if (p < 0.62) {
          const ap = easeInOutCubic(p / 0.62);
          const x = THREE.MathUtils.lerp(anim.startPos.x, anim.endHoverPos.x, ap);
          const z = THREE.MathUtils.lerp(anim.startPos.z, anim.endHoverPos.z, ap);
          const yBase = THREE.MathUtils.lerp(anim.startPos.y, anim.endHoverPos.y, ap);
          const arc = Math.sin(ap * Math.PI) * (anim.apexY - Math.max(anim.startPos.y, anim.endHoverPos.y));
          anim.nut.mesh.position.set(x, yBase + arc, z);
          anim.nut.mesh.rotation.y -= dt * 6;
        } else {
          const dp = easeInOutCubic((p - 0.62) / 0.38);
          anim.nut.mesh.position.lerpVectors(anim.endHoverPos, anim.endPos, dp);
          anim.nut.mesh.rotation.y = (1 - dp) * -Math.PI * 2;
        }

        if (p < 1) {
          alive.push(anim);
        } else {
          anim.dstBolt.group.add(anim.nut.mesh);
          anim.nut.mesh.position.set(0, BASE_Y + anim.targetSlot * NUT_STEP + NUT_HEIGHT * 0.5, 0);
          anim.nut.mesh.rotation.set(0, 0, 0);
          const landPos = anim.dstBolt.group.position.clone().add(new THREE.Vector3(0, BASE_Y + anim.targetSlot * NUT_STEP + NUT_HEIGHT * 0.5, 0));
          const col = this.theme.palette[anim.nut.color % this.theme.palette.length];
          this._spawnParticles(landPos, new THREE.Color(col), 4, 1.8);
        }
        continue;
      }

      if (anim.type === 'magnetNut') {
        const orbitEnd = anim.orbitDur;
        const slamStart = orbitEnd + anim.slamDelay;
        const slamEnd = slamStart + anim.slamDur;

        if (anim.t < orbitEnd) {
          const p = easeInOutCubic(anim.t / orbitEnd);
          const angle = anim.angleOffset + anim.t * 11.5;
          const r = THREE.MathUtils.lerp(1.75, 0.58, p);
          const orbitPos = new THREE.Vector3(
            anim.vortexCenter.x + Math.cos(angle) * r,
            anim.vortexCenter.y + Math.sin(angle * 2) * 0.28,
            anim.vortexCenter.z + Math.sin(angle) * r
          );
          anim.nut.mesh.position.lerpVectors(anim.startPos, orbitPos, Math.min(1, p * 1.4));
          anim.nut.mesh.rotation.y += dt * 15;
          alive.push(anim);
        } else if (anim.t < slamStart) {
          const angle = anim.angleOffset + anim.t * 14;
          anim.nut.mesh.position.set(
            anim.vortexCenter.x + Math.cos(angle) * 0.55,
            anim.vortexCenter.y,
            anim.vortexCenter.z + Math.sin(angle) * 0.55
          );
          anim.nut.mesh.rotation.y += dt * 18;
          alive.push(anim);
        } else if (anim.t < slamEnd) {
          const dp = easeInOutCubic((anim.t - slamStart) / anim.slamDur);
          const fromP = new THREE.Vector3(anim.vortexCenter.x, anim.vortexCenter.y, anim.vortexCenter.z);
          anim.nut.mesh.position.lerpVectors(fromP, anim.endPos, dp);
          anim.nut.mesh.rotation.y = (1 - dp) * Math.PI * 3;
          alive.push(anim);
        } else {
          anim.dstBolt.group.add(anim.nut.mesh);
          anim.nut.mesh.position.set(0, BASE_Y + anim.targetSlot * NUT_STEP + NUT_HEIGHT * 0.5, 0);
          anim.nut.mesh.rotation.set(0, 0, 0);
          const landPos = anim.dstBolt.group.position.clone().add(new THREE.Vector3(0, BASE_Y + anim.targetSlot * NUT_STEP, 0));
          this._spawnParticles(landPos, 0x38bdf8, 8, 3.2);
        }
        continue;
      }

      if (anim.type === 'cap') {
        const p = Math.min(1, anim.t / anim.dur);
        const e = easeOutBack(p);
        anim.mesh.position.y = THREE.MathUtils.lerp(anim.fromY, anim.toY, e);
        anim.mesh.rotation.y = (1 - p) * Math.PI * 3;
        if (p < 1) {
          alive.push(anim);
        } else {
          anim.mesh.position.y = anim.toY;
          anim.mesh.rotation.y = 0;
        }
        continue;
      }

      if (anim.type === 'reveal') {
        const p = Math.min(1, anim.t / anim.dur);
        const s = p < 0.45 ? 1 + (p / 0.45) * 0.3 : 1.3 - ((p - 0.45) / 0.55) * 0.3;
        anim.nut.mesh.scale.set(s, s, s);
        anim.nut.mesh.rotation.y = p * Math.PI * 2;
        if (p < 1) {
          alive.push(anim);
        } else {
          anim.nut.mesh.scale.set(1, 1, 1);
          anim.nut.mesh.rotation.y = 0;
        }
      }
    }
    this.animations = alive;
  }

  _updateEffects(dt, elapsed) {
    // Hint animated traveling bead
    if (this.hintState) {
      this.hintState.t = (this.hintState.t + dt * 0.95) % 1;
      const pos = this.hintState.curve.getPoint(this.hintState.t);
      this.hintState.bead.position.copy(pos);
      this.hintState.tubeMat.opacity = 0.65 + Math.sin(elapsed * 6) * 0.25;
    }

    // Magnet swirling plasma ring
    if (this.magnetVisual) {
      this.magnetVisual.t += dt;
      this.magnetVisual.mesh.rotation.z += dt * 7;
      const s = 0.95 + Math.sin(this.magnetVisual.t * 14) * 0.14;
      this.magnetVisual.mesh.scale.set(s, s, s);
    }

    // Particles
    const aliveP = [];
    for (const p of this.particles) {
      p.life += dt;
      if (p.life >= p.maxLife) {
        this.fxGroup.remove(p.mesh);
        continue;
      }
      p.vel.y -= 11 * dt;
      p.mesh.position.addScaledVector(p.vel, dt);
      p.mesh.rotation.x += p.rotVel.x * dt;
      p.mesh.rotation.y += p.rotVel.y * dt;
      const sc = 1 - p.life / p.maxLife;
      p.mesh.scale.set(sc, sc, sc);
      aliveP.push(p);
    }
    this.particles = aliveP;

    // Shockwaves
    const aliveS = [];
    for (const s of this.shockwaves) {
      s.life += dt;
      if (s.life >= s.maxLife) {
        this.fxGroup.remove(s.mesh);
        s.mat.dispose();
        continue;
      }
      const p = s.life / s.maxLife;
      const sc = 0.3 + easeOutCubic(p) * s.maxScale;
      s.mesh.scale.set(sc, sc, sc);
      s.mat.opacity = 0.9 * (1 - p);
      aliveS.push(s);
    }
    this.shockwaves = aliveS;

    // Win confetti
    const aliveC = [];
    for (const c of this.confetti) {
      c.life += dt;
      if (c.life >= c.maxLife) {
        this.fxGroup.remove(c.mesh);
        c.mesh.material.dispose();
        continue;
      }
      c.vel.y -= 5.8 * dt;
      c.mesh.position.addScaledVector(c.vel, dt);
      c.mesh.rotation.x += c.rotVel.x * dt;
      c.mesh.rotation.y += c.rotVel.y * dt;
      c.mesh.rotation.z += c.rotVel.z * dt;
      aliveC.push(c);
    }
    this.confetti = aliveC;
  }

  dispose() {
    if (this._rafId) cancelAnimationFrame(this._rafId);
    window.removeEventListener('resize', this._onResize);
    this.canvas.removeEventListener('pointerdown', this._onPointerDown);
    window.removeEventListener('pointermove', this._onPointerMove);
    window.removeEventListener('pointerup', this._onPointerUp);
    window.removeEventListener('pointercancel', this._onPointerUp);
    this.renderer.dispose();
  }
}
