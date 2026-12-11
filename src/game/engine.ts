import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { KopkariAudio } from './audio';
import {
  ARENA_RADIUS_X,
  ARENA_RADIUS_Z,
  MARRA_RADIUS,
  PLAYER_MARRA_Z,
  RIVAL_MARRA_Z,
  createArenaEnvironment,
  createHorseAndRiderModel,
  createUloqModel,
  terrainHeightAt,
  type CrowdSystem,
  type HorseRig,
  type UloqRig,
} from './models';
import { createContactShadowTexture } from './textures';
import {
  CHOPON_STYLES,
  HORSE_BREEDS,
  type CameraMode,
  type CareerStats,
  type ChoponStyleId,
  type Difficulty,
  type GamePhase,
  type HorseBreedId,
  type HudSnapshot,
  type MiniMapDot,
  type RiderConfig,
} from './types';

const STORAGE_CAREER_KEY = 'kopkari_3d_career_v1';
const STORAGE_PREFS_KEY = 'kopkari_3d_prefs_v1';

function loadCareerStats(): CareerStats {
  try {
    const raw = window.localStorage.getItem(STORAGE_CAREER_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<CareerStats>;
      return {
        wins: Number(parsed.wins) || 0,
        matches: Number(parsed.matches) || 0,
        totalGoals: Number(parsed.totalGoals) || 0,
        totalTugsWon: Number(parsed.totalTugsWon) || 0,
      };
    }
  } catch {
    // ignore storage errors
  }
  return { wins: 0, matches: 0, totalGoals: 0, totalTugsWon: 0 };
}

function saveCareerStats(career: CareerStats): void {
  try {
    window.localStorage.setItem(STORAGE_CAREER_KEY, JSON.stringify(career));
  } catch {
    // ignore storage errors
  }
}

function loadSavedPrefs(): { breedId: HorseBreedId; choponId: ChoponStyleId } {
  try {
    const raw = window.localStorage.getItem(STORAGE_PREFS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as { breedId?: HorseBreedId; choponId?: ChoponStyleId };
      const validBreed = HORSE_BREEDS.some((b) => b.id === parsed.breedId)
        ? (parsed.breedId as HorseBreedId)
        : 'qorabayir';
      const validChopon = CHOPON_STYLES.some((c) => c.id === parsed.choponId)
        ? (parsed.choponId as ChoponStyleId)
        : 'qizil';
      return { breedId: validBreed, choponId: validChopon };
    }
  } catch {
    // ignore storage errors
  }
  return { breedId: 'qorabayir', choponId: 'qizil' };
}

function savePrefs(breedId: HorseBreedId, choponId: ChoponStyleId): void {
  try {
    window.localStorage.setItem(STORAGE_PREFS_KEY, JSON.stringify({ breedId, choponId }));
  } catch {
    // ignore storage errors
  }
}

// Pre-allocated math scratch objects (zero GC in render loop)
const _v1 = new THREE.Vector3();
const _v2 = new THREE.Vector3();
const _v3 = new THREE.Vector3();
const _camTarget = new THREE.Vector3();
const _camDesired = new THREE.Vector3();
const _dummy = new THREE.Object3D();

const RIDER_CONFIGS: RiderConfig[] = [
  {
    id: 'player',
    name: 'Siz (Qorabayir)',
    isPlayer: true,
    coatColor: 0x6b2e1b,
    coatAccent: 0x3b170d,
    maneColor: 0x161210,
    choponColor: 0xa11e1e,
    sashColor: 0xf2c14e,
    saddleColor: 0x4c2815,
    role: 'player',
  },
  {
    id: 'temur',
    name: 'Temur',
    isPlayer: false,
    coatColor: 0x1d1c21,
    coatAccent: 0x0c0b0e,
    maneColor: 0x0c0b0e,
    choponColor: 0x1e4d7b,
    sashColor: 0xc0d6df,
    saddleColor: 0x2e211b,
    role: 'striker',
  },
  {
    id: 'sherzod',
    name: 'Sherzod',
    isPlayer: false,
    coatColor: 0xc8ccd0,
    coatAccent: 0x7a8086,
    maneColor: 0x3a3d42,
    choponColor: 0x1f6b56,
    sashColor: 0xe6c15a,
    saddleColor: 0x3d2a1d,
    role: 'puller',
  },
  {
    id: 'alpomish',
    name: 'Alpomish',
    isPlayer: false,
    coatColor: 0xc49547,
    coatAccent: 0x8a6122,
    maneColor: 0x231b14,
    choponColor: 0x32376b,
    sashColor: 0xe08d3c,
    saddleColor: 0x4a2e1a,
    role: 'interceptor',
  },
  {
    id: 'rustam',
    name: 'Rustam',
    isPlayer: false,
    coatColor: 0x8e4022,
    coatAccent: 0x562310,
    maneColor: 0x241712,
    choponColor: 0x3f434a,
    sashColor: 0x5ca4a9,
    saddleColor: 0x3a2416,
    role: 'flanker',
  },
];

interface RiderEntity {
  config: RiderConfig;
  rig: HorseRig;
  x: number;
  z: number;
  vx: number;
  vz: number;
  yaw: number;
  speed: number;
  latSpeed: number;
  turnVel: number;
  stamina: number;
  gaitPhase: number;
  lastStepHalf: number;
  reachTimer: number;
  whipTimer: number;
  tugCooldown: number;
  pickupDelay: number;
  stunTimer: number;
  aiWanderAngle: number;
  aiDecisionTimer: number;
}

interface UloqState {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  rotY: number;
  rotZ: number;
  carrierId: string | null;
}

interface TugState {
  active: boolean;
  holderId: string;
  challengerId: string;
  balance: number; // -1 challenger wins, +1 holder wins
  timer: number;
  rivalSurgeTimer: number;
}

interface DustParticle {
  active: boolean;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  maxLife: number;
  size: number;
}

export interface VirtualInputState {
  forward: boolean;
  backward: boolean;
  left: boolean;
  right: boolean;
  boost: boolean;
}

export class KopkariEngine {
  private container: HTMLElement;
  private onHudUpdate: (snapshot: HudSnapshot) => void;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private pmremGenerator: THREE.PMREMGenerator;
  private envTexture: THREE.Texture;
  private audio = new KopkariAudio();
  private isSoftwareGl: boolean;

  private riders: RiderEntity[] = [];
  private uloqRig!: UloqRig;
  private uloq: UloqState = {
    x: 0,
    y: 0.2,
    z: 0,
    vx: 0,
    vy: 0,
    vz: 0,
    rotY: 0,
    rotZ: 0,
    carrierId: null,
  };

  private tug: TugState | null = null;

  // Dust particle pool
  private dustPool: DustParticle[] = [];
  private dustMesh!: THREE.InstancedMesh;
  private dustCursor = 0;

  // Match & Customization state
  private phase: GamePhase = 'title';
  private difficulty: Difficulty = 'medium';
  private cameraMode: CameraMode = 'chase';
  private breedId: HorseBreedId = 'qorabayir';
  private choponId: ChoponStyleId = 'qizil';
  private career: CareerStats = loadCareerStats();
  private playerScore = 0;
  private rivalScore = 0;
  private targetScore = 3;
  private timeRemaining = 180;
  private roundNumber = 1;
  private roundResetTimer = 0;
  private hitstopTimer = 0;
  private shakeStrength = 0;
  private bannerText: string | null = null;
  private bannerTone: 'gold' | 'crimson' | 'cobalt' | 'neutral' = 'neutral';
  private bannerTimer = 0;
  private tugsWon = 0;
  private maxSpeedKmh = 0;
  private winner: 'player' | 'rival' | 'draw' | null = null;

  // Input state
  private heldKeys = new Set<string>();
  private virtualInput: VirtualInputState = {
    forward: false,
    backward: false,
    left: false,
    right: false,
    boost: false,
  };
  private spaceJustPressed = false;
  private spaceHeld = false;

  // Loop & timing
  private frameId = 0;
  private lastTime = 0;
  private elapsedTitle = 0;
  private elapsedTotal = 0;
  private crowdExcitement = 0.18;
  private crowdSystem!: CrowdSystem;
  private hudEmitAcc = 0;
  private disposed = false;

  // Smooth camera tracking
  private camPos = new THREE.Vector3(0, 8, 16);
  private camLook = new THREE.Vector3(0, 1.5, 0);

  constructor(container: HTMLElement, onHudUpdate: (snapshot: HudSnapshot) => void) {
    this.container = container;
    this.onHudUpdate = onHudUpdate;

    // 1. Software WebGL probe
    this.isSoftwareGl = (() => {
      const probe = document.createElement('canvas').getContext('webgl2');
      if (!probe) return true;
      const ext = probe.getExtension('WEBGL_debug_renderer_info');
      const param = ext ? ext.UNMASKED_RENDERER_WEBGL : probe.RENDERER;
      const gpu = String(probe.getParameter(param));
      probe.getExtension('WEBGL_lose_context')?.loseContext();
      return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    })();

    // 2. Renderer setup
    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    this.renderer.setSize(container.clientWidth || window.innerWidth, container.clientHeight || window.innerHeight);
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    container.appendChild(this.renderer.domElement);

    // 3. Scene, Atmosphere & Studio Environment Map
    this.scene = new THREE.Scene();
    const skyColor = new THREE.Color(0xdcc39b);
    this.scene.background = skyColor;
    this.scene.fog = new THREE.FogExp2(0xdcc39b, 0.0052);

    this.camera = new THREE.PerspectiveCamera(
      54,
      (container.clientWidth || window.innerWidth) / (container.clientHeight || window.innerHeight),
      0.25,
      420,
    );

    this.pmremGenerator = new THREE.PMREMGenerator(this.renderer);
    this.envTexture = this.pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.environment = this.envTexture;

    // 4. Warm/Cool Golden-Hour Steppe Lighting Rig
    const hemi = new THREE.HemisphereLight(0xa3cef1, 0x8b6b42, 0.85);
    hemi.position.set(0, 60, 0);
    this.scene.add(hemi);

    const sunLight = new THREE.DirectionalLight(0xffe1b0, 2.05);
    sunLight.position.set(42, 56, -28);
    sunLight.castShadow = !this.isSoftwareGl;
    sunLight.shadow.mapSize.width = 2048;
    sunLight.shadow.mapSize.height = 2048;
    sunLight.shadow.camera.near = 5;
    sunLight.shadow.camera.far = 175;
    sunLight.shadow.camera.left = -70;
    sunLight.shadow.camera.right = 70;
    sunLight.shadow.camera.top = 75;
    sunLight.shadow.camera.bottom = -75;
    sunLight.shadow.bias = -0.0005;
    sunLight.shadow.normalBias = 0.02;
    this.scene.add(sunLight);

    const rimLight = new THREE.DirectionalLight(0xffcf91, 0.65);
    rimLight.position.set(-45, 22, 48);
    this.scene.add(rimLight);

    // 5. Build Arena, Horses, Riders, Uloq, and Dust Pool
    const anisotropy = this.renderer.capabilities.getMaxAnisotropy();
    this.crowdSystem = createArenaEnvironment(this.scene, anisotropy);

    const prefs = loadSavedPrefs();
    this.breedId = prefs.breedId;
    this.choponId = prefs.choponId;
    const initBreed = HORSE_BREEDS.find((b) => b.id === this.breedId) ?? HORSE_BREEDS[0];
    const initChopon = CHOPON_STYLES.find((c) => c.id === this.choponId) ?? CHOPON_STYLES[0];

    const sharedShadowTex = createContactShadowTexture();
    for (const baseCfg of RIDER_CONFIGS) {
      const cfg: RiderConfig = baseCfg.isPlayer
        ? {
            ...baseCfg,
            name: `Siz (${initBreed.name})`,
            coatColor: initBreed.coatColor,
            coatAccent: initBreed.coatAccent,
            maneColor: initBreed.maneColor,
            dappled: initBreed.dappled,
            hasBlaze: initBreed.hasBlaze,
            hasSocks: initBreed.hasSocks,
            sheen: initBreed.sheen,
            clearcoat: initBreed.clearcoat,
            choponColor: initChopon.choponColor,
            sashColor: initChopon.sashColor,
            saddleColor: initChopon.saddleColor,
          }
        : {
            ...baseCfg,
            dappled: baseCfg.coatColor === 0xc8ccd0,
            hasBlaze: baseCfg.id === 'temur' || baseCfg.id === 'alpomish',
            hasSocks: baseCfg.id === 'rustam',
            sheen: 0.45,
            clearcoat: 0.16,
          };

      const rig = createHorseAndRiderModel(cfg, anisotropy, sharedShadowTex);
      this.scene.add(rig.root);
      this.riders.push({
        config: cfg,
        rig,
        x: 0,
        z: 0,
        vx: 0,
        vz: 0,
        yaw: 0,
        speed: 0,
        latSpeed: 0,
        turnVel: 0,
        stamina: 100,
        gaitPhase: Math.random() * Math.PI * 2,
        lastStepHalf: 0,
        reachTimer: 0,
        whipTimer: 0,
        tugCooldown: 0,
        pickupDelay: 0,
        stunTimer: 0,
        aiWanderAngle: Math.random() * Math.PI * 2,
        aiDecisionTimer: 0,
      });
    }

    this.uloqRig = createUloqModel(anisotropy);
    this.scene.add(this.uloqRig.group);

    this.initDustPool();
    this.resetRoundPositions(true);

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    this.bindEvents();
    this.lastTime = performance.now();
    this.emitHud();
    this.scheduleNextFrame();
  }

  private initDustPool(): void {
    const maxDust = 140;
    const geo = new THREE.DodecahedronGeometry(0.32, 1);
    const mat = new THREE.MeshStandardMaterial({
      color: 0xcab087,
      roughness: 0.98,
      metalness: 0,
      transparent: true,
      opacity: 0.52,
      depthWrite: false,
    });
    this.dustMesh = new THREE.InstancedMesh(geo, mat, maxDust);
    this.dustMesh.frustumCulled = false;
    this.scene.add(this.dustMesh);

    for (let i = 0; i < maxDust; i++) {
      this.dustPool.push({
        active: false,
        x: 0,
        y: -50,
        z: 0,
        vx: 0,
        vy: 0,
        vz: 0,
        life: 0,
        maxLife: 1,
        size: 1,
      });
      _dummy.position.set(0, -50, 0);
      _dummy.scale.setScalar(0.001);
      _dummy.updateMatrix();
      this.dustMesh.setMatrixAt(i, _dummy.matrix);
    }
    this.dustMesh.instanceMatrix.needsUpdate = true;
  }

  private spawnDust(x: number, y: number, z: number, vx: number, vy: number, vz: number, size = 1): void {
    const p = this.dustPool[this.dustCursor];
    this.dustCursor = (this.dustCursor + 1) % this.dustPool.length;
    p.active = true;
    p.x = x + (Math.random() - 0.5) * 0.4;
    p.y = y + 0.15;
    p.z = z + (Math.random() - 0.5) * 0.4;
    p.vx = vx + (Math.random() - 0.5) * 1.4;
    p.vy = vy + 0.8 + Math.random() * 1.1;
    p.vz = vz + (Math.random() - 0.5) * 1.4;
    p.life = 0;
    p.maxLife = 0.45 + Math.random() * 0.4;
    p.size = size * (0.7 + Math.random() * 0.65);
  }

  private bindEvents(): void {
    window.addEventListener('resize', this.handleResize);
    window.addEventListener('keydown', this.handleKeyDown);
    window.addEventListener('keyup', this.handleKeyUp);
    window.addEventListener('blur', this.handleWindowBlur);
    document.addEventListener('visibilitychange', this.handleVisibilityChange);
  }

  private unbindEvents(): void {
    window.removeEventListener('resize', this.handleResize);
    window.removeEventListener('keydown', this.handleKeyDown);
    window.removeEventListener('keyup', this.handleKeyUp);
    window.removeEventListener('blur', this.handleWindowBlur);
    document.removeEventListener('visibilitychange', this.handleVisibilityChange);
  }

  private handleResize = (): void => {
    if (this.disposed) return;
    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
  };

  private handleKeyDown = (e: KeyboardEvent): void => {
    this.audio.unlock();

    if (e.code === 'Escape' || e.code === 'KeyP') {
      if (this.phase === 'playing') {
        this.pauseGame();
      } else if (this.phase === 'paused') {
        this.resumeGame();
      }
      return;
    }

    if (e.code === 'KeyC' && this.phase === 'playing' && !e.repeat) {
      this.cycleCameraMode();
      return;
    }

    if ((e.code === 'Enter' || e.code === 'Space') && this.phase === 'title') {
      e.preventDefault();
      this.startMatch(this.difficulty);
      return;
    }

    if (e.code === 'Space') {
      e.preventDefault();
      if (!e.repeat) {
        this.spaceJustPressed = true;
      }
      this.spaceHeld = true;
    }

    this.heldKeys.add(e.code);
  };

  public setDifficulty(difficulty: Difficulty): void {
    this.difficulty = difficulty;
  }

  public setPlayerCustomization(breedId: HorseBreedId, choponId: ChoponStyleId): void {
    this.breedId = breedId;
    this.choponId = choponId;
    savePrefs(breedId, choponId);

    const breed = HORSE_BREEDS.find((b) => b.id === breedId) ?? HORSE_BREEDS[0];
    const chopon = CHOPON_STYLES.find((c) => c.id === choponId) ?? CHOPON_STYLES[0];
    const player = this.riders[0];
    if (player) {
      player.config.name = `Siz (${breed.name})`;
      player.rig.updateAppearance({
        coatColor: breed.coatColor,
        coatAccent: breed.coatAccent,
        maneColor: breed.maneColor,
        choponColor: chopon.choponColor,
        sashColor: chopon.sashColor,
        saddleColor: chopon.saddleColor,
        dappled: breed.dappled,
        hasBlaze: breed.hasBlaze,
        hasSocks: breed.hasSocks,
        sheen: breed.sheen,
        clearcoat: breed.clearcoat,
      });
    }
    this.emitHud();
  }

  private handleKeyUp = (e: KeyboardEvent): void => {
    this.heldKeys.delete(e.code);
    if (e.code === 'Space') {
      this.spaceHeld = false;
    }
  };

  private handleWindowBlur = (): void => {
    this.heldKeys.clear();
    this.spaceHeld = false;
    this.virtualInput = {
      forward: false,
      backward: false,
      left: false,
      right: false,
      boost: false,
    };
  };

  private handleVisibilityChange = (): void => {
    if (document.hidden) {
      this.handleWindowBlur();
    }
  };

  public setVirtualInput(patch: Partial<VirtualInputState>): void {
    Object.assign(this.virtualInput, patch);
  }

  public triggerAction(): void {
    this.audio.unlock();
    this.spaceJustPressed = true;
    this.spaceHeld = true;
    window.setTimeout(() => {
      this.spaceHeld = false;
    }, 150);
  }

  public startMatch(difficulty: Difficulty): void {
    this.audio.unlock();
    this.difficulty = difficulty;
    this.playerScore = 0;
    this.rivalScore = 0;
    this.timeRemaining = 180;
    this.roundNumber = 1;
    this.tugsWon = 0;
    this.maxSpeedKmh = 0;
    this.winner = null;
    this.phase = 'playing';
    this.resetRoundPositions(false);
    this.showBanner("O'yin boshlandi! Uloqni oling!", 'gold', 2.6);
    this.audio.playKarnayFanfare(true);
    this.emitHud();
  }

  public pauseGame(): void {
    if (this.phase === 'playing') {
      this.phase = 'paused';
      this.heldKeys.clear();
      this.emitHud();
    }
  }

  public resumeGame(): void {
    if (this.phase === 'paused') {
      this.phase = 'playing';
      this.lastTime = performance.now();
      this.emitHud();
    }
  }

  public returnToTitle(): void {
    this.phase = 'title';
    this.resetRoundPositions(true);
    this.emitHud();
  }

  public cycleCameraMode(): void {
    const order: CameraMode[] = ['chase', 'action', 'tactical'];
    const next = order[(order.indexOf(this.cameraMode) + 1) % order.length];
    this.cameraMode = next;
    this.emitHud();
  }

  public toggleMute(): void {
    this.audio.unlock();
    this.audio.toggleMute();
    this.emitHud();
  }

  private showBanner(
    text: string,
    tone: 'gold' | 'crimson' | 'cobalt' | 'neutral',
    duration = 2.0,
  ): void {
    this.bannerText = text;
    this.bannerTone = tone;
    this.bannerTimer = duration;
  }

  private resetRoundPositions(isAttractMode: boolean): void {
    this.tug = null;
    this.roundResetTimer = 0;
    this.uloq = {
      x: 0,
      y: terrainHeightAt(0, 0) + 0.22,
      z: 0,
      vx: 0,
      vy: 0,
      vz: 0,
      rotY: Math.random() * Math.PI * 2,
      rotZ: 0,
      carrierId: null,
    };

    // Place player facing center from south side, rivals facing center in horseshoe formation
    const player = this.riders[0];
    player.x = 0;
    player.z = 18;
    player.yaw = Math.PI; // facing -Z toward center & Qizil Marra
    player.speed = isAttractMode ? 6 : 0;
    player.vx = Math.sin(player.yaw) * player.speed;
    player.vz = Math.cos(player.yaw) * player.speed;
    player.latSpeed = 0;
    player.turnVel = 0;
    player.stamina = 100;
    player.tugCooldown = 0;
    player.reachTimer = 0;
    player.whipTimer = 0;
    player.stunTimer = 0;

    const rivalSlots: [number, number, number][] = [
      [-11, -14, 0.5],
      [11, -14, -0.5],
      [-15, 7, 2.2],
      [15, 7, -2.2],
    ];
    for (let i = 1; i < this.riders.length; i++) {
      const r = this.riders[i];
      const [rx, rz, ryaw] = rivalSlots[i - 1];
      r.x = rx;
      r.z = rz;
      r.yaw = ryaw;
      r.speed = isAttractMode ? 7.5 : 0;
      r.vx = Math.sin(r.yaw) * r.speed;
      r.vz = Math.cos(r.yaw) * r.speed;
      r.latSpeed = 0;
      r.turnVel = 0;
      r.stamina = 100;
      r.tugCooldown = 0;
      r.reachTimer = 0;
      r.whipTimer = 0;
      r.stunTimer = 0;
    }

    this.syncMeshesToEntities(0);
  }

  private scheduleNextFrame(): void {
    if (this.disposed) return;
    if (this.isSoftwareGl) {
      this.afterDraw(() => {
        if (!this.disposed) this.tick();
      });
    } else {
      this.frameId = requestAnimationFrame(() => this.tick());
    }
  }

  private afterDraw(cb: () => void): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) return;
      const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  private tick(): void {
    if (this.disposed) return;

    const now = performance.now();
    const rawDt = (now - this.lastTime) / 1000;
    this.lastTime = now;
    const dt = Math.min(Math.max(rawDt, 0.001), 0.05);
    this.elapsedTotal += dt;
    this.crowdExcitement = Math.max(0.16, this.crowdExcitement - dt * 0.22);

    if (this.phase === 'title') {
      this.elapsedTitle += dt;
      this.updateAttractMode(dt);
      this.updateDust(dt);
      this.crowdSystem.update(this.elapsedTotal, 0.26);
      this.syncMeshesToEntities(dt);
      this.updateTitleCamera(dt);
    } else if (this.phase === 'playing') {
      if (this.hitstopTimer > 0) {
        this.hitstopTimer -= dt;
      } else {
        this.updatePlaying(dt);
      }
      this.updateDust(dt);
      this.crowdSystem.update(this.elapsedTotal, this.crowdExcitement);
      this.syncMeshesToEntities(dt);
      this.updatePlayingCamera(dt);
    } else {
      // Paused or gameover: gentle camera settle
      this.syncMeshesToEntities(0);
    }

    this.renderer.render(this.scene, this.camera);

    this.hudEmitAcc += dt;
    if (this.hudEmitAcc >= 0.05) {
      this.hudEmitAcc = 0;
      this.emitHud();
    }

    this.spaceJustPressed = false;
    this.scheduleNextFrame();
  }

  private updateAttractMode(dt: number): void {
    // AI riders circle and skirmish energetically around the center Uloq on the Title Screen
    for (let i = 0; i < this.riders.length; i++) {
      const r = this.riders[i];
      r.aiDecisionTimer -= dt;
      if (r.aiDecisionTimer <= 0) {
        r.aiDecisionTimer = 0.7 + Math.random() * 0.9;
        r.aiWanderAngle += (Math.random() - 0.5) * 1.1;
      }
      const orbitAngle = this.elapsedTitle * 0.42 + (i * Math.PI * 2) / this.riders.length;
      const targetX = Math.cos(orbitAngle) * (14 + i * 2.5);
      const targetZ = Math.sin(orbitAngle) * (18 + i * 2.5);
      this.steerEntityToward(r, targetX, targetZ, 9.5, dt, false);
    }
    this.resolveRiderCollisions(dt);
  }

  private updatePlaying(dt: number): void {
    // Match clock
    if (this.roundResetTimer > 0) {
      this.roundResetTimer -= dt;
      if (this.roundResetTimer <= 0) {
        this.roundNumber += 1;
        this.resetRoundPositions(false);
        this.showBanner(`${this.roundNumber}-davra! O'rtaga!`, 'gold', 1.8);
        this.audio.playKarnayFanfare(true);
      }
    } else {
      this.timeRemaining = Math.max(0, this.timeRemaining - dt);
      if (this.timeRemaining <= 0) {
        this.finishMatch();
        return;
      }
    }

    if (this.bannerTimer > 0) {
      this.bannerTimer -= dt;
      if (this.bannerTimer <= 0) {
        this.bannerText = null;
      }
    }

    if (this.shakeStrength > 0) {
      this.shakeStrength = Math.max(0, this.shakeStrength - dt * 2.8);
    }

    for (const r of this.riders) {
      if (r.tugCooldown > 0) r.tugCooldown = Math.max(0, r.tugCooldown - dt);
      if (r.reachTimer > 0) r.reachTimer = Math.max(0, r.reachTimer - dt);
      if (r.whipTimer > 0) r.whipTimer = Math.max(0, r.whipTimer - dt);
      if (r.stunTimer > 0) r.stunTimer = Math.max(0, r.stunTimer - dt);
      if (r.pickupDelay > 0) r.pickupDelay = Math.max(0, r.pickupDelay - dt);
    }

    // 1. Update Tug-of-War or Free Riding
    if (this.tug && this.tug.active) {
      const { holderId, challengerId } = this.tug;
      this.updateTugOfWar(dt);
      // Non-tugging riders keep moving normally
      for (const r of this.riders) {
        if (r.config.id !== holderId && r.config.id !== challengerId) {
          if (r.config.isPlayer) {
            this.updatePlayerMovement(dt);
            // Allow player to break into an ongoing rival-vs-rival Tortishuv!
            if (
              this.tug &&
              this.tug.active &&
              this.tug.holderId !== 'player' &&
              this.tug.challengerId !== 'player' &&
              (this.spaceJustPressed || this.spaceHeld) &&
              r.tugCooldown <= 0
            ) {
              const d = Math.hypot(r.x - this.uloq.x, r.z - this.uloq.z);
              if (d < 4.0) {
                const holder = this.riders.find((x) => x.config.id === this.tug!.holderId);
                if (holder) {
                  this.startTugOfWar(holder, r);
                }
              }
            }
          } else {
            this.updateAiRider(r, dt);
          }
        }
      }
    } else {
      this.updatePlayerMovement(dt);
      for (let i = 1; i < this.riders.length; i++) {
        this.updateAiRider(this.riders[i], dt);
      }
      this.resolveRiderCollisions(dt);
      this.updateUloqAndActions(dt);
    }

    // Keep track of max speed
    const player = this.riders[0];
    const kmh = Math.round(Math.abs(player.speed) * 3.6);
    if (kmh > this.maxSpeedKmh) this.maxSpeedKmh = kmh;
  }

  private updatePlayerMovement(dt: number): void {
    const p = this.riders[0];
    const breed = HORSE_BREEDS.find((b) => b.id === this.breedId) ?? HORSE_BREEDS[0];
    const fwd =
      this.heldKeys.has('KeyW') || this.heldKeys.has('ArrowUp') || this.virtualInput.forward;
    const bwd =
      this.heldKeys.has('KeyS') || this.heldKeys.has('ArrowDown') || this.virtualInput.backward;
    const left =
      this.heldKeys.has('KeyA') || this.heldKeys.has('ArrowLeft') || this.virtualInput.left;
    const right =
      this.heldKeys.has('KeyD') || this.heldKeys.has('ArrowRight') || this.virtualInput.right;
    const boosting =
      (this.heldKeys.has('ShiftLeft') ||
        this.heldKeys.has('ShiftRight') ||
        this.virtualInput.boost) &&
      p.stamina > 3 &&
      fwd;

    if (boosting) {
      if (p.whipTimer <= 0) {
        p.whipTimer = 0.42;
        this.audio.playWhipCrack();
      }
      p.stamina = Math.max(0, p.stamina - 28 * breed.staminaDrainMult * dt);
    } else {
      p.stamina = Math.min(100, p.stamina + 14 * dt);
    }

    const carrying = this.uloq.carrierId === p.config.id;
    const maxSpeed = (boosting ? 17.8 : 13.0) * breed.maxSpeedMult * (carrying ? 0.92 : 1.0);
    const accel = boosting ? 19.0 : 12.5;

    let targetSpeed = 0;
    if (fwd) targetSpeed = maxSpeed;
    else if (bwd) targetSpeed = -4.2;

    if (p.stunTimer > 0) targetSpeed *= 0.45;

    if (fwd || bwd) {
      p.speed = THREE.MathUtils.damp(p.speed, targetSpeed, accel * 0.45, dt);
    } else {
      p.speed = THREE.MathUtils.damp(p.speed, 0, 2.8, dt);
    }

    // Realistic horse turning modulated by breed agility
    const steerInput = (left ? 1 : 0) - (right ? 1 : 0);
    const speedFactor = THREE.MathUtils.clamp(0.45 + Math.abs(p.speed) / 14, 0.45, 1.15);
    const desiredTurn = steerInput * 2.35 * breed.turnRateMult * speedFactor;
    p.turnVel = THREE.MathUtils.damp(p.turnVel, desiredTurn, 9.0, dt);
    p.yaw += p.turnVel * dt;

    this.advanceHorsePosition(p, dt, boosting);
  }

  private updateAiRider(r: RiderEntity, dt: number): void {
    const diffMult = this.difficulty === 'easy' ? 0.78 : this.difficulty === 'hard' ? 1.08 : 0.94;
    const carrying = this.uloq.carrierId === r.config.id;
    const carrier = this.uloq.carrierId
      ? this.riders.find((x) => x.config.id === this.uloq.carrierId) ?? null
      : null;
    const player = this.riders[0];

    let targetX = this.uloq.x;
    let targetZ = this.uloq.z;
    let desiredSpeed = 11.4 * diffMult;
    let wantBoost = false;

    if (carrying) {
      // Sprint toward Rival Marra (+Z), weaving dynamically away from nearest pursuer
      const dxP = player.x - r.x;
      const dzP = player.z - r.z;
      const distP = Math.hypot(dxP, dzP);
      targetX =
        distP < 11 ? THREE.MathUtils.clamp(-dxP * 1.45, -24, 24) : Math.sin(r.aiWanderAngle) * 7;
      targetZ = RIVAL_MARRA_Z;
      desiredSpeed = 12.8 * diffMult;
      wantBoost = distP < 13 && r.stamina > 28;
    } else if (carrier && !carrier.config.isPlayer) {
      // Tactical Pack AI when a rival teammate has the Uloq!
      if (r.config.role === 'interceptor' || r.config.role === 'flanker') {
        // Team Defense / Body-Block: ride directly between Player and the Rival Carrier to block pursuit!
        const blockX = player.x * 0.62 + carrier.x * 0.38 + Math.sin(player.yaw) * 2.5;
        const blockZ = player.z * 0.62 + carrier.z * 0.38 + Math.cos(player.yaw) * 2.5;
        targetX = blockX;
        targetZ = blockZ;
        desiredSpeed = 12.5 * diffMult;
        wantBoost = Math.hypot(player.x - r.x, player.z - r.z) < 12 && r.stamina > 35;
      } else {
        // Puller role still competes fiercely with rival carrier (o'zaro uloq talashish!)
        targetX = carrier.x;
        targetZ = carrier.z;
        desiredSpeed = 12.7 * diffMult;
      }
    } else if (carrier && carrier.config.isPlayer) {
      // Player carries the Uloq: coordinated interception & pursuit!
      if (r.config.role === 'interceptor') {
        // Cut off Player's lane toward Qizil Marra (0, -48)
        const toGoalX = 0 - carrier.x;
        const toGoalZ = PLAYER_MARRA_Z - carrier.z;
        const len = Math.max(1, Math.hypot(toGoalX, toGoalZ));
        targetX = carrier.x + (toGoalX / len) * 6.5;
        targetZ = carrier.z + (toGoalZ / len) * 6.5;
        desiredSpeed = 13.4 * diffMult;
      } else {
        // Striker / Puller / Flanker swarm directly to force Tortishuv!
        targetX = carrier.x + Math.sin(carrier.yaw) * 1.2;
        targetZ = carrier.z + Math.cos(carrier.yaw) * 1.2;
        desiredSpeed = 13.1 * diffMult;
      }
      wantBoost = r.stamina > 32 && Math.hypot(carrier.x - r.x, carrier.z - r.z) < 16;
    } else {
      // Uloq is loose on the field — converge & slow into pickup control speed!
      r.aiDecisionTimer -= dt;
      if (r.aiDecisionTimer <= 0) {
        r.aiDecisionTimer = 0.6 + Math.random() * 0.8;
        r.aiWanderAngle = (Math.random() - 0.5) * 1.4;
      }
      const distLoose = Math.hypot(this.uloq.x - r.x, this.uloq.z - r.z);
      if (r.config.role === 'interceptor' && distLoose > 8) {
        // Screen/bump the player away from the loose Uloq
        targetX = (player.x + this.uloq.x) * 0.5;
        targetZ = (player.z + this.uloq.z) * 0.5;
      } else {
        const spread = r.config.role === 'flanker' ? 1.8 : 0.25;
        targetX = this.uloq.x + Math.cos(r.aiWanderAngle) * spread;
        targetZ = this.uloq.z + Math.sin(r.aiWanderAngle) * spread;
      }
      // Realistic speed control when approaching loose Uloq
      desiredSpeed = distLoose < 4.5 ? 8.2 * diffMult : 12.6 * diffMult;
    }

    if (r.stunTimer > 0) desiredSpeed *= 0.45;
    if (wantBoost && r.stamina > 5) {
      desiredSpeed *= 1.22;
      r.stamina = Math.max(0, r.stamina - 25 * dt);
      if (r.whipTimer <= 0) r.whipTimer = 0.35;
    } else {
      r.stamina = Math.min(100, r.stamina + 12 * dt);
    }

    this.steerEntityToward(r, targetX, targetZ, desiredSpeed, dt, wantBoost);
  }

  private steerEntityToward(
    r: RiderEntity,
    tx: number,
    tz: number,
    desiredSpeed: number,
    dt: number,
    boosting: boolean,
  ): void {
    const dx = tx - r.x;
    const dz = tz - r.z;
    const desiredYaw = Math.atan2(dx, dz);
    let diff = desiredYaw - r.yaw;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;

    const maxTurn = 2.45;
    const desiredTurn = THREE.MathUtils.clamp(diff * 2.4, -maxTurn, maxTurn);
    r.turnVel = THREE.MathUtils.damp(r.turnVel, desiredTurn, 7.5, dt);
    r.yaw += r.turnVel * dt;

    // Slow down slightly on sharp turns
    const turnSlow = 1 - Math.min(0.35, Math.abs(diff) * 0.22);
    r.speed = THREE.MathUtils.damp(r.speed, desiredSpeed * turnSlow, 4.5, dt);

    this.advanceHorsePosition(r, dt, boosting);
  }

  private advanceHorsePosition(r: RiderEntity, dt: number, boosting: boolean): void {
    // 2D inertia & lateral drift traction physics
    const fx = Math.sin(r.yaw);
    const fz = Math.cos(r.yaw);
    const rx = Math.cos(r.yaw);
    const rz = -Math.sin(r.yaw);

    // Current lateral velocity from previous heading before damping
    const prevLat = r.vx * rx + r.vz * rz;
    const traction = Math.abs(r.speed) > 13.5 ? 4.2 : 6.8;
    const dampedLat = THREE.MathUtils.damp(prevLat, 0, traction, dt);
    r.latSpeed = dampedLat;

    r.vx = fx * r.speed + rx * dampedLat;
    r.vz = fz * r.speed + rz * dampedLat;

    r.x += r.vx * dt;
    r.z += r.vz * dt;

    // Keep inside oval arena bounds smoothly
    const nx = r.x / (ARENA_RADIUS_X - 1.5);
    const nz = r.z / (ARENA_RADIUS_Z - 1.5);
    const ell = Math.sqrt(nx * nx + nz * nz);
    if (ell > 1) {
      r.x /= ell;
      r.z /= ell;
      r.speed *= 0.85;
      r.vx *= 0.7;
      r.vz *= 0.7;
    }

    // Extra side turf dust when drifting hard in turns
    if (Math.abs(dampedLat) > 2.3 && Math.random() < 0.35) {
      this.spawnDust(
        r.x,
        terrainHeightAt(r.x, r.z),
        r.z,
        -r.vx * 0.2,
        0.5,
        -r.vz * 0.2,
        1.15,
      );
    }

    // Gait phase & hoofbeat dust/sound
    const absSpd = Math.abs(r.speed);
    if (absSpd > 0.6) {
      r.gaitPhase += (1.6 + absSpd * 0.78) * dt;
      const halfStep = Math.floor(r.gaitPhase / Math.PI);
      if (halfStep !== r.lastStepHalf) {
        r.lastStepHalf = halfStep;
        if (r.config.isPlayer) {
          this.audio.playHoofbeat(THREE.MathUtils.clamp(absSpd / 14, 0.25, 1.0));
        }
        if (absSpd > 6.5) {
          const backX = r.x - fx * 0.9;
          const backZ = r.z - fz * 0.9;
          this.spawnDust(
            backX,
            terrainHeightAt(backX, backZ),
            backZ,
            -r.vx * 0.15,
            0.3,
            -r.vz * 0.15,
            boosting ? 1.45 : 0.9,
          );
        }
      }
    }
  }

  private resolveRiderCollisions(dt: number): void {
    const minDist = 1.85;
    for (let i = 0; i < this.riders.length; i++) {
      for (let j = i + 1; j < this.riders.length; j++) {
        const a = this.riders[i];
        const b = this.riders[j];
        const dx = b.x - a.x;
        const dz = b.z - a.z;
        const dist = Math.hypot(dx, dz);
        if (dist > 0.001 && dist < minDist) {
          const nx = dx / dist;
          const nz = dz / dist;
          const overlap = (minDist - dist) * 0.5;
          a.x -= nx * overlap;
          a.z -= nz * overlap;
          b.x += nx * overlap;
          b.z += nz * overlap;

          // Physical shoulder-bump momentum impulse along collision normal
          const rvx = b.vx - a.vx;
          const rvz = b.vz - a.vz;
          const velAlongNormal = rvx * nx + rvz * nz;
          if (velAlongNormal < 0) {
            const impulse = -velAlongNormal * 0.55;
            a.vx -= nx * impulse;
            a.vz -= nz * impulse;
            b.vx += nx * impulse;
            b.vz += nz * impulse;
          }

          const relSpeed = Math.hypot(rvx, rvz);
          if (relSpeed > 3.5 && (a.config.isPlayer || b.config.isPlayer)) {
            this.audio.playCollision(THREE.MathUtils.clamp(relSpeed / 14, 0.3, 1.0));
            this.shakeStrength = Math.max(this.shakeStrength, 0.22);
          }

          a.speed *= 1 - 0.85 * dt;
          b.speed *= 1 - 0.85 * dt;
        }
      }
    }
  }

  private updateUloqAndActions(dt: number): void {
    const player = this.riders[0];
    const PICKUP_MAX_SPEED = 9.8; // ~35 km/h realistic pickup speed threshold

    if (this.uloq.carrierId === null) {
      // Loose Uloq ground physics
      this.uloq.x += this.uloq.vx * dt;
      this.uloq.z += this.uloq.vz * dt;
      this.uloq.vx *= Math.pow(0.08, dt);
      this.uloq.vz *= Math.pow(0.08, dt);
      this.uloq.y = terrainHeightAt(this.uloq.x, this.uloq.z) + 0.22;

      // Speed-gated Player pickup check (must slow down & press Space!)
      const pDist = Math.hypot(player.x - this.uloq.x, player.z - this.uloq.z);
      if (pDist < 3.6 && player.pickupDelay <= 0 && this.spaceJustPressed) {
        if (Math.abs(player.speed) <= PICKUP_MAX_SPEED) {
          this.assignUloqCarrier(player);
          player.reachTimer = 0.45;
          this.crowdExcitement = Math.max(this.crowdExcitement, 0.65);
          this.audio.playCrowdCheer(0.5);
          this.showBanner("Uloq sizda! Qizil Marraga choping!", 'crimson', 2.2);
          return;
        } else {
          // Too fast — rider leans down but misses the Uloq!
          player.reachTimer = 0.26;
          this.audio.playSlipMiss();
          this.spawnDust(this.uloq.x, this.uloq.y, this.uloq.z, 0, 0.9, 0, 1.0);
          this.showBanner("Tezlik juda yuqori! Sekinlashib Space bosing!", 'gold', 1.6);
        }
      }

      // Rival pickup check (rivals also respect speed window)
      for (let i = 1; i < this.riders.length; i++) {
        const r = this.riders[i];
        if (r.pickupDelay > 0 || r.stunTimer > 0) continue;
        const dist = Math.hypot(r.x - this.uloq.x, r.z - this.uloq.z);
        if (dist < 2.5 && Math.abs(r.speed) <= 10.6) {
          this.assignUloqCarrier(r);
          r.reachTimer = 0.42;
          this.crowdExcitement = Math.max(this.crowdExcitement, 0.55);
          this.showBanner(`${r.config.name} uloqni oldi! Tortib oling!`, 'cobalt', 2.0);
          return;
        }
      }
    } else {
      // Someone is carrying the Uloq!
      const holder = this.riders.find((r) => r.config.id === this.uloq.carrierId)!;

      // Check Marra (Goal) scoring
      if (holder.config.isPlayer) {
        const distToPlayerGoal = Math.hypot(holder.x - 0, holder.z - PLAYER_MARRA_Z);
        if (distToPlayerGoal <= MARRA_RADIUS && this.roundResetTimer <= 0) {
          this.scoreGoal(true, holder.config.name);
          return;
        }
      } else {
        const distToRivalGoal = Math.hypot(holder.x - 0, holder.z - RIVAL_MARRA_Z);
        if (distToRivalGoal <= MARRA_RADIUS && this.roundResetTimer <= 0) {
          this.scoreGoal(false, holder.config.name);
          return;
        }
      }

      // Check for Tortishuv (Tug-of-War) initiation!
      if (this.roundResetTimer <= 0) {
        if (holder.config.isPlayer) {
          // Any nearby rival without tugCooldown latches onto Player's Uloq!
          for (let i = 1; i < this.riders.length; i++) {
            const rival = this.riders[i];
            if (rival.tugCooldown > 0 || rival.stunTimer > 0) continue;
            const d = Math.hypot(rival.x - holder.x, rival.z - holder.z);
            if (d < 3.0) {
              this.startTugOfWar(holder, rival);
              return;
            }
          }
        } else {
          // Player can challenge the rival holder by pressing/holding Space nearby!
          const dPlayer = Math.hypot(player.x - holder.x, player.z - holder.z);
          if (
            dPlayer < 3.9 &&
            player.tugCooldown <= 0 &&
            (this.spaceJustPressed || this.spaceHeld)
          ) {
            this.startTugOfWar(holder, player);
            return;
          }

          // Rival vs Rival Tortishuv!
          for (let i = 1; i < this.riders.length; i++) {
            const other = this.riders[i];
            if (
              other.config.id === holder.config.id ||
              other.tugCooldown > 0 ||
              other.stunTimer > 0
            ) {
              continue;
            }
            if (other.config.role === 'puller' || other.config.role === 'flanker') {
              const d = Math.hypot(other.x - holder.x, other.z - holder.z);
              if (d < 2.6) {
                this.startTugOfWar(holder, other);
                return;
              }
            }
          }
        }
      }
    }
  }

  private assignUloqCarrier(rider: RiderEntity): void {
    this.uloq.carrierId = rider.config.id;
    this.audio.playSnatch();
    this.spawnDust(rider.x, terrainHeightAt(rider.x, rider.z), rider.z, 0, 1.2, 0, 1.3);
  }

  private startTugOfWar(holder: RiderEntity, challenger: RiderEntity): void {
    this.tug = {
      active: true,
      holderId: holder.config.id,
      challengerId: challenger.config.id,
      balance: 0.1,
      timer: 0,
      rivalSurgeTimer: 0.8,
    };

    const involvesPlayer = holder.config.isPlayer || challenger.config.isPlayer;
    if (involvesPlayer) {
      const rivalName = holder.config.isPlayer ? challenger.config.name : holder.config.name;
      this.showBanner(`Tortishuv! ${rivalName} bilan SPACE bosib uloqni torting!`, 'gold', 2.4);
      this.audio.playTugPull(false);
      this.audio.playCrowdCheer(0.75);
      this.crowdExcitement = 0.85;
      this.shakeStrength = 0.25;
    } else {
      this.crowdExcitement = Math.max(this.crowdExcitement, 0.6);
      this.showBanner(`${holder.config.name} va ${challenger.config.name} uloq talashmoqda!`, 'neutral', 2.0);
    }
  }

  private updateTugOfWar(dt: number): void {
    if (!this.tug) return;
    const holder = this.riders.find((r) => r.config.id === this.tug!.holderId)!;
    const challenger = this.riders.find((r) => r.config.id === this.tug!.challengerId)!;
    const involvesPlayer = holder.config.isPlayer || challenger.config.isPlayer;

    this.tug.timer += dt;

    // Position both horses side-by-side in a straining gallop
    const midX = (holder.x + challenger.x) * 0.5;
    const midZ = (holder.z + challenger.z) * 0.5;
    let avgYaw = holder.yaw;
    let yawDiff = challenger.yaw - holder.yaw;
    while (yawDiff > Math.PI) yawDiff -= Math.PI * 2;
    while (yawDiff < -Math.PI) diffNormalize: {
      yawDiff += Math.PI * 2;
      break diffNormalize;
    }
    avgYaw += yawDiff * 0.5;

    const fwdX = Math.sin(avgYaw);
    const fwdZ = Math.cos(avgYaw);
    const rightX = Math.cos(avgYaw);
    const rightZ = -Math.sin(avgYaw);

    const struggleSpeed = 4.6;
    const nextMidX = THREE.MathUtils.clamp(
      midX + fwdX * struggleSpeed * dt,
      -(ARENA_RADIUS_X - 4),
      ARENA_RADIUS_X - 4,
    );
    const nextMidZ = THREE.MathUtils.clamp(
      midZ + fwdZ * struggleSpeed * dt,
      -(ARENA_RADIUS_Z - 4),
      ARENA_RADIUS_Z - 4,
    );

    // Strain distance widens slightly as tension builds
    const sep = 1.05 + Math.abs(this.tug.balance) * 0.2;
    holder.x = nextMidX - rightX * sep;
    holder.z = nextMidZ - rightZ * sep;
    holder.yaw = avgYaw + 0.14;
    holder.speed = struggleSpeed;
    holder.vx = fwdX * struggleSpeed;
    holder.vz = fwdZ * struggleSpeed;
    holder.gaitPhase += 9.5 * dt;

    challenger.x = nextMidX + rightX * sep;
    challenger.z = nextMidZ + rightZ * sep;
    challenger.yaw = avgYaw - 0.14;
    challenger.speed = struggleSpeed;
    challenger.vx = fwdX * struggleSpeed;
    challenger.vz = fwdZ * struggleSpeed;
    challenger.gaitPhase += 9.5 * dt;

    // Kick up dramatic dust under struggling hooves
    if (Math.random() < 0.45) {
      this.spawnDust(nextMidX, terrainHeightAt(nextMidX, nextMidZ), nextMidZ, 0, 0.9, 0, 1.25);
    }

    if (involvesPlayer) {
      this.crowdExcitement = Math.max(this.crowdExcitement, 0.85);
      const playerIsHolder = holder.config.isPlayer;
      const diffPull =
        this.difficulty === 'easy' ? 0.34 : this.difficulty === 'hard' ? 0.62 : 0.48;

      // Rival pulls against player
      this.tug.rivalSurgeTimer -= dt;
      let surge = 1.0;
      if (this.tug.rivalSurgeTimer <= 0) {
        surge = 1.4;
        if (this.tug.rivalSurgeTimer < -0.35) {
          this.tug.rivalSurgeTimer = 0.75 + Math.random() * 0.6;
        }
      }

      const rivalDir = playerIsHolder ? -1 : 1;
      this.tug.balance += rivalDir * diffPull * surge * dt;

      // Direct physical pull on SPACE press modulated by horse breed tug power
      const player = this.riders[0];
      const breed = HORSE_BREEDS.find((b) => b.id === this.breedId) ?? HORSE_BREEDS[0];
      const playerDir = playerIsHolder ? 1 : -1;

      if (this.spaceJustPressed) {
        this.tug.balance += playerDir * 0.22 * breed.tugPowerMult;
        this.audio.playTugPull(true);
        this.shakeStrength = Math.max(this.shakeStrength, 0.16);
      }

      // Steering outward away from opponent + Shift boost adds steady pull leverage
      const steerLeft = this.heldKeys.has('KeyA') || this.heldKeys.has('ArrowLeft') || this.virtualInput.left;
      const steerRight = this.heldKeys.has('KeyD') || this.heldKeys.has('ArrowRight') || this.virtualInput.right;
      const outwardSteer = playerIsHolder ? steerLeft : steerRight;
      if (outwardSteer) {
        this.tug.balance += playerDir * 0.18 * breed.tugPowerMult * dt;
      }

      const boostHeld =
        this.heldKeys.has('ShiftLeft') ||
        this.heldKeys.has('ShiftRight') ||
        this.virtualInput.boost;
      if (boostHeld && player.stamina > 2) {
        this.tug.balance += playerDir * 0.28 * breed.tugPowerMult * dt;
        player.stamina = Math.max(0, player.stamina - 22 * breed.staminaDrainMult * dt);
      }

      if (this.tug.balance >= 1.0) {
        this.resolveTugWinner(holder, challenger);
      } else if (this.tug.balance <= -1.0) {
        this.resolveTugWinner(challenger, holder);
      }
    } else {
      // Rival vs Rival automated tug-of-war
      const shift = (Math.random() - 0.5) * 2.2 * dt;
      this.tug.balance += shift;
      if (this.tug.timer > 2.2 || Math.abs(this.tug.balance) >= 0.9) {
        if (this.tug.balance >= 0) {
          this.resolveTugWinner(holder, challenger);
        } else {
          this.resolveTugWinner(challenger, holder);
        }
      }
    }
  }

  private resolveTugWinner(winner: RiderEntity, loser: RiderEntity): void {
    this.tug = null;
    this.uloq.carrierId = winner.config.id;
    loser.tugCooldown = 2.4;
    loser.pickupDelay = 1.4;
    loser.stunTimer = 1.0;
    loser.speed = 3.0;
    winner.speed = 13.5;
    winner.tugCooldown = 0.8;

    const dx = loser.x - winner.x;
    const dz = loser.z - winner.z;
    const len = Math.max(0.1, Math.hypot(dx, dz));
    loser.x += (dx / len) * 1.4;
    loser.z += (dz / len) * 1.4;

    if (winner.config.isPlayer) {
      this.tugsWon += 1;
      this.hitstopTimer = 0.048; // crisp 48ms impact hitstop
      this.shakeStrength = 0.42;
      this.crowdExcitement = 0.9;
      this.audio.playSnatch();
      this.audio.playCrowdCheer(0.8);
      this.showBanner("Tortishuvni yutdingiz! Marraga choping!", 'crimson', 2.4);
    } else if (loser.config.isPlayer) {
      this.hitstopTimer = 0.045;
      this.shakeStrength = 0.38;
      this.crowdExcitement = 0.75;
      this.audio.playCollision(0.9);
      this.showBanner(`${winner.config.name} uloqni tortib oldi!`, 'cobalt', 2.2);
    }

    for (let k = 0; k < 10; k++) {
      this.spawnDust(winner.x, terrainHeightAt(winner.x, winner.z), winner.z, 0, 1.5, 0, 1.6);
    }
  }

  private scoreGoal(isPlayer: boolean, scorerName: string): void {
    if (isPlayer) {
      this.playerScore += 1;
      this.showBanner("MARRA! Qizil Qozonga uloq tushdi! (+1)", 'crimson', 2.4);
    } else {
      this.rivalScore += 1;
      this.showBanner(`${scorerName} Raqib Marrasiga uloq tashladi!`, 'cobalt', 2.4);
    }

    this.crowdExcitement = 1.0;
    this.audio.playCrowdCheer(1.0);
    this.audio.playKarnayFanfare(isPlayer);
    this.shakeStrength = 0.45;
    this.uloq.carrierId = null;

    const goalZ = isPlayer ? PLAYER_MARRA_Z : RIVAL_MARRA_Z;
    this.uloq.x = 0;
    this.uloq.z = goalZ;
    this.uloq.y = terrainHeightAt(0, goalZ) + 0.25;

    for (let k = 0; k < 18; k++) {
      this.spawnDust(0, terrainHeightAt(0, goalZ), goalZ, 0, 2.2, 0, 1.8);
    }

    if (this.playerScore >= this.targetScore || this.rivalScore >= this.targetScore) {
      this.roundResetTimer = 1.6;
      window.setTimeout(() => {
        if (!this.disposed && this.phase === 'playing') {
          this.finishMatch();
        }
      }, 1500);
    } else {
      this.roundResetTimer = 2.2;
    }
  }

  private finishMatch(): void {
    this.phase = 'gameover';
    if (this.playerScore > this.rivalScore) {
      this.winner = 'player';
    } else if (this.rivalScore > this.playerScore) {
      this.winner = 'rival';
    } else {
      this.winner = 'draw';
    }

    this.career = {
      wins: this.career.wins + (this.winner === 'player' ? 1 : 0),
      matches: this.career.matches + 1,
      totalGoals: this.career.totalGoals + this.playerScore,
      totalTugsWon: this.career.totalTugsWon + this.tugsWon,
    };
    saveCareerStats(this.career);
    this.emitHud();
  }

  private updateDust(dt: number): void {
    let anyChanged = false;
    for (let i = 0; i < this.dustPool.length; i++) {
      const p = this.dustPool[i];
      if (!p.active) continue;
      anyChanged = true;
      p.life += dt;
      if (p.life >= p.maxLife) {
        p.active = false;
        _dummy.position.set(0, -50, 0);
        _dummy.scale.setScalar(0.001);
        _dummy.updateMatrix();
        this.dustMesh.setMatrixAt(i, _dummy.matrix);
        continue;
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;
      p.vy -= 1.6 * dt;

      const t = p.life / p.maxLife;
      const scale = p.size * (0.4 + t * 1.4) * (1 - t * 0.55);
      _dummy.position.set(p.x, p.y, p.z);
      _dummy.rotation.set(t * 2, t * 1.5, 0);
      _dummy.scale.setScalar(Math.max(0.01, scale));
      _dummy.updateMatrix();
      this.dustMesh.setMatrixAt(i, _dummy.matrix);
    }
    if (anyChanged) {
      this.dustMesh.instanceMatrix.needsUpdate = true;
    }
  }

  private syncMeshesToEntities(dt: number): void {
    for (const r of this.riders) {
      const groundY = terrainHeightAt(r.x, r.z);
      r.rig.root.position.set(r.x, groundY, r.z);
      r.rig.root.rotation.y = r.yaw;

      const absSpd = Math.abs(r.speed);
      const runBlend = THREE.MathUtils.clamp(absSpd / 11, 0, 1);

      // 4-beat gallop animation
      const bounce = Math.sin(r.gaitPhase * 2) * 0.085 * runBlend;
      r.rig.bodyPivot.position.y = 1.24 + bounce;
      r.rig.bodyPivot.rotation.x = Math.cos(r.gaitPhase) * 0.075 * runBlend;

      // Horse banks smoothly into turns + leans outward during tug-of-war
      let tugLean = 0;
      if (this.tug && this.tug.active) {
        if (this.tug.holderId === r.config.id) tugLean = 0.2;
        else if (this.tug.challengerId === r.config.id) tugLean = -0.2;
      }
      const targetBank = THREE.MathUtils.clamp(-r.turnVel * runBlend * 0.11 + tugLean, -0.32, 0.32);
      r.rig.bodyPivot.rotation.z = THREE.MathUtils.damp(
        r.rig.bodyPivot.rotation.z,
        targetBank,
        10,
        dt || 0.016,
      );

      // Neck bobbing counter-phase
      r.rig.neckPivot.rotation.x = 0.62 - Math.cos(r.gaitPhase) * 0.14 * runBlend;

      // Tail flow
      r.rig.tailPivot.rotation.x = -0.35 - runBlend * 0.65 + Math.sin(r.gaitPhase * 2) * 0.12;

      // Four articulated leg joints
      const animateLeg = (
        leg: { hip: THREE.Group; knee: THREE.Group },
        phaseOffset: number,
        isFront: boolean,
      ) => {
        const p = r.gaitPhase + phaseOffset;
        const swing = Math.sin(p) * (isFront ? 0.68 : 0.62) * runBlend;
        const kneeBend = Math.max(0, -Math.cos(p)) * (isFront ? 0.78 : 0.68) * runBlend;
        leg.hip.rotation.x = swing;
        leg.knee.rotation.x = isFront ? kneeBend : -kneeBend * 0.85;
      };

      animateLeg(r.rig.legs.fl, 0, true);
      animateLeg(r.rig.legs.fr, 0.45, true);
      animateLeg(r.rig.legs.bl, Math.PI + 0.15, false);
      animateLeg(r.rig.legs.br, Math.PI + 0.65, false);

      // Rider torso & right arm posture
      const isTugHolder = this.tug?.active && this.tug.holderId === r.config.id;
      const isTugChallenger = this.tug?.active && this.tug.challengerId === r.config.id;

      let targetTorsoX = runBlend * 0.24;
      let targetTorsoZ = 0;
      let targetArmX = 0;
      let targetArmZ = 0;

      if (r.reachTimer > 0) {
        // Reaching down toward ground for Uloq snatch
        targetTorsoX = 0.55;
        targetTorsoZ = -0.45;
        targetArmX = 0.95;
        targetArmZ = -0.45;
      } else if (isTugHolder) {
        targetTorsoZ = 0.34;
        targetArmX = 0.45;
        targetArmZ = 0.55;
      } else if (isTugChallenger) {
        targetTorsoZ = -0.34;
        targetArmX = 0.45;
        targetArmZ = -0.55;
      } else if (r.whipTimer > 0) {
        // Whip swing animation
        targetTorsoX = 0.36;
        targetArmX = -0.8 + Math.sin(r.whipTimer * 24) * 0.9;
      } else if (this.uloq.carrierId === r.config.id) {
        // Holding Uloq tucked firmly at taqim
        targetArmX = 0.42;
        targetArmZ = 0.15;
      }

      r.rig.riderTorso.rotation.x = THREE.MathUtils.damp(
        r.rig.riderTorso.rotation.x,
        targetTorsoX,
        12,
        dt || 0.016,
      );
      r.rig.riderTorso.rotation.z = THREE.MathUtils.damp(
        r.rig.riderTorso.rotation.z,
        targetTorsoZ,
        12,
        dt || 0.016,
      );
      r.rig.rightArmPivot.rotation.x = THREE.MathUtils.damp(
        r.rig.rightArmPivot.rotation.x,
        targetArmX,
        14,
        dt || 0.016,
      );
      r.rig.rightArmPivot.rotation.z = THREE.MathUtils.damp(
        r.rig.rightArmPivot.rotation.z,
        targetArmZ,
        14,
        dt || 0.016,
      );
    }

    // Sync Uloq position & ground beacon ring
    this.uloqRig.group.updateMatrixWorld(true);
    if (this.tug && this.tug.active) {
      const holder = this.riders.find((r) => r.config.id === this.tug!.holderId)!;
      const challenger = this.riders.find((r) => r.config.id === this.tug!.challengerId)!;
      holder.rig.root.updateMatrixWorld(true);
      challenger.rig.root.updateMatrixWorld(true);
      holder.rig.uloqPullHandAnchor.getWorldPosition(_v1);
      challenger.rig.uloqPullHandAnchor.getWorldPosition(_v2);

      // Position Uloq stretched tightly between the two riders' pulling hands!
      const alpha = THREE.MathUtils.clamp(0.5 - this.tug.balance * 0.28, 0.18, 0.82);
      _v3.copy(_v1).lerp(_v2, alpha);
      this.uloqRig.group.position.copy(_v3);
      this.uloqRig.group.lookAt(_v2);
      this.uloqRig.bodyGroup.scale.set(1.0, 1.0, 1.18);
      this.uloqRig.groundRing.visible = false;
      this.uloq.x = _v3.x;
      this.uloq.z = _v3.z;
    } else if (this.uloq.carrierId) {
      const holder = this.riders.find((r) => r.config.id === this.uloq.carrierId)!;
      holder.rig.root.updateMatrixWorld(true);
      holder.rig.uloqCarryAnchor.getWorldPosition(_v1);
      this.uloqRig.group.position.copy(_v1);
      this.uloqRig.group.rotation.set(0.35, holder.yaw + 0.3, 0.45);
      this.uloqRig.bodyGroup.scale.set(1, 1, 1);
      this.uloqRig.groundRing.visible = false;
      this.uloq.x = holder.x;
      this.uloq.z = holder.z;
    } else {
      this.uloqRig.group.position.set(this.uloq.x, this.uloq.y, this.uloq.z);
      this.uloqRig.group.rotation.set(0, this.uloq.rotY, 0);
      this.uloqRig.bodyGroup.scale.set(1, 1, 1);
      this.uloqRig.groundRing.visible = this.phase !== 'title';
      const pulse = 1 + Math.sin(performance.now() * 0.005) * 0.12;
      this.uloqRig.groundRing.scale.setScalar(pulse);
    }
  }

  private updateTitleCamera(dt: number): void {
    // Showcase the player's customized steed galloping smoothly in the upper-right/center of frame
    const p = this.riders[0];
    const ang = this.elapsedTitle * 0.22;
    const focusX = p ? p.x * 0.65 : 0;
    const focusZ = p ? p.z * 0.65 : 0;
    _camDesired.set(
      focusX + Math.cos(ang) * 14.5,
      terrainHeightAt(focusX, focusZ) + 4.8,
      focusZ + Math.sin(ang) * 14.5,
    );
    _camTarget.set(focusX, terrainHeightAt(focusX, focusZ) + 1.5, focusZ);
    this.camPos.lerp(_camDesired, 1 - Math.exp(-3.2 * dt));
    this.camLook.lerp(_camTarget, 1 - Math.exp(-4.5 * dt));
    this.camera.position.copy(this.camPos);
    this.camera.lookAt(this.camLook);
  }

  private updatePlayingCamera(dt: number): void {
    const player = this.riders[0];
    const fwdX = Math.sin(player.yaw);
    const fwdZ = Math.cos(player.yaw);

    if (this.cameraMode === 'tactical') {
      _camDesired.set(player.x - fwdX * 14, 24, player.z - fwdZ * 14 + 6);
      _camTarget.set(player.x + fwdX * 6, 1.2, player.z + fwdZ * 6);
    } else if (this.cameraMode === 'action') {
      const distBack = this.tug?.active ? 6.8 : 7.6;
      const height = this.tug?.active ? 3.4 : 3.7;
      _camDesired.set(
        player.x - fwdX * distBack + Math.cos(player.yaw) * 1.4,
        terrainHeightAt(player.x, player.z) + height,
        player.z - fwdZ * distBack - Math.sin(player.yaw) * 1.4,
      );
      _camTarget.set(player.x + fwdX * 5.5, 1.85, player.z + fwdZ * 5.5);
    } else {
      // Classic dynamic third-person chase camera
      const distBack = this.tug?.active ? 8.2 : 9.8;
      const height = this.tug?.active ? 4.2 : 4.8;
      _camDesired.set(
        player.x - fwdX * distBack,
        terrainHeightAt(player.x, player.z) + height,
        player.z - fwdZ * distBack,
      );
      _camTarget.set(player.x + fwdX * 6.5, 1.9, player.z + fwdZ * 6.5);
    }

    // Subtle FOV widening during high-speed gallop
    const speedRatio = THREE.MathUtils.clamp(Math.abs(player.speed) / 18, 0, 1);
    const targetFov = 52 + speedRatio * 9;
    this.camera.fov = THREE.MathUtils.damp(this.camera.fov, targetFov, 5, dt);
    this.camera.updateProjectionMatrix();

    const posLambda = this.tug?.active ? 7.5 : 5.5;
    this.camPos.x = THREE.MathUtils.damp(this.camPos.x, _camDesired.x, posLambda, dt);
    this.camPos.y = THREE.MathUtils.damp(this.camPos.y, _camDesired.y, posLambda, dt);
    this.camPos.z = THREE.MathUtils.damp(this.camPos.z, _camDesired.z, posLambda, dt);

    this.camLook.x = THREE.MathUtils.damp(this.camLook.x, _camTarget.x, 8.5, dt);
    this.camLook.y = THREE.MathUtils.damp(this.camLook.y, _camTarget.y, 8.5, dt);
    this.camLook.z = THREE.MathUtils.damp(this.camLook.z, _camTarget.z, 8.5, dt);

    this.camera.position.copy(this.camPos);
    if (this.shakeStrength > 0.005) {
      this.camera.position.x += (Math.random() - 0.5) * this.shakeStrength;
      this.camera.position.y += (Math.random() - 0.5) * this.shakeStrength * 0.8;
    }
    this.camera.lookAt(this.camLook);
  }

  private emitHud(): void {
    const player = this.riders[0];
    const carrier = this.uloq.carrierId
      ? this.riders.find((r) => r.config.id === this.uloq.carrierId) ?? null
      : null;

    const distLoose = Math.hypot(player.x - this.uloq.x, player.z - this.uloq.z);
    const canGrabLoose = !this.uloq.carrierId && distLoose < 3.8 && this.phase === 'playing';
    const pickupSpeedOk = Math.abs(player.speed) <= 9.8;
    const canEngageTug =
      Boolean(carrier && !carrier.config.isPlayer) &&
      Math.hypot(player.x - (carrier?.x ?? 999), player.z - (carrier?.z ?? 999)) < 4.2 &&
      (!this.tug?.active ||
        (this.tug.holderId !== 'player' && this.tug.challengerId !== 'player')) &&
      this.phase === 'playing';
    const canScoreDrop =
      this.uloq.carrierId === player.config.id &&
      Math.hypot(player.x, player.z - PLAYER_MARRA_Z) < MARRA_RADIUS + 3.5;

    let tugActive = false;
    let tugBalance = 0;
    let tugRivalName: string | null = null;
    if (this.tug && this.tug.active) {
      if (this.tug.holderId === 'player') {
        tugActive = true;
        tugBalance = this.tug.balance;
        tugRivalName = this.riders.find((r) => r.config.id === this.tug!.challengerId)?.config.name ?? null;
      } else if (this.tug.challengerId === 'player') {
        tugActive = true;
        tugBalance = -this.tug.balance;
        tugRivalName = this.riders.find((r) => r.config.id === this.tug!.holderId)?.config.name ?? null;
      }
    }

    const miniMapDots: MiniMapDot[] = this.riders.map((r) => ({
      id: r.config.id,
      x: THREE.MathUtils.clamp(r.x / ARENA_RADIUS_X, -1, 1),
      z: THREE.MathUtils.clamp(r.z / ARENA_RADIUS_Z, -1, 1),
      kind: r.config.isPlayer ? 'player' : 'rival',
      hasUloq: this.uloq.carrierId === r.config.id,
    }));
    if (!this.uloq.carrierId) {
      miniMapDots.push({
        id: 'uloq',
        x: THREE.MathUtils.clamp(this.uloq.x / ARENA_RADIUS_X, -1, 1),
        z: THREE.MathUtils.clamp(this.uloq.z / ARENA_RADIUS_Z, -1, 1),
        kind: 'uloq',
      });
    }

    const breed = HORSE_BREEDS.find((b) => b.id === this.breedId) ?? HORSE_BREEDS[0];

    this.onHudUpdate({
      phase: this.phase,
      playerScore: this.playerScore,
      rivalScore: this.rivalScore,
      targetScore: this.targetScore,
      timeRemaining: this.timeRemaining,
      roundNumber: this.roundNumber,
      stamina: player.stamina,
      speedKmh: Math.round(Math.abs(player.speed) * 3.6),
      playerYaw: player.yaw,
      breedId: this.breedId,
      breedName: breed.name,
      choponId: this.choponId,
      carrierId: this.uloq.carrierId,
      carrierName: carrier?.config.name ?? null,
      canGrabLoose,
      pickupSpeedOk,
      canEngageTug,
      canScoreDrop,
      tugActive,
      tugBalance,
      tugRivalName,
      bannerText: this.bannerText,
      bannerTone: this.bannerTone,
      cameraMode: this.cameraMode,
      muted: this.audio.isMuted(),
      tugsWon: this.tugsWon,
      maxSpeedKmh: this.maxSpeedKmh,
      winner: this.winner,
      miniMapDots,
      career: this.career,
    });
  }

  public dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);
    this.unbindEvents();
    this.audio.dispose();

    this.scene.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        const mesh = obj as THREE.Mesh;
        mesh.geometry?.dispose();
        if (Array.isArray(mesh.material)) {
          mesh.material.forEach((m) => m.dispose());
        } else {
          mesh.material?.dispose();
        }
      }
    });

    this.envTexture.dispose();
    this.pmremGenerator.dispose();
    this.renderer.dispose();
    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
