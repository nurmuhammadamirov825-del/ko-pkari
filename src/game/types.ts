export type GamePhase = 'title' | 'playing' | 'paused' | 'gameover';

export type Difficulty = 'easy' | 'medium' | 'hard';

export type CameraMode = 'chase' | 'action' | 'tactical';

export type HorseBreedId = 'qorabayir' | 'axalteke' | 'boz';

export type ChoponStyleId = 'qizil' | 'zumrad' | 'kok' | 'zafaron';

export interface HorseBreedSpec {
  id: HorseBreedId;
  name: string;
  origin: string;
  coatColor: number;
  coatAccent: number;
  maneColor: number;
  dappled: boolean;
  hasBlaze: boolean;
  hasSocks: boolean;
  sheen: number;
  clearcoat: number;
  speedStat: number;
  staminaStat: number;
  agilityStat: number;
  maxSpeedMult: number;
  turnRateMult: number;
  staminaDrainMult: number;
  tugPowerMult: number;
}

export interface ChoponStyleSpec {
  id: ChoponStyleId;
  name: string;
  choponColor: number;
  sashColor: number;
  saddleColor: number;
  swatchHex: string;
  accentHex: string;
}

export const HORSE_BREEDS: HorseBreedSpec[] = [
  {
    id: 'qorabayir',
    name: 'Qorabayir',
    origin: "O'zbek jangovar zoti",
    coatColor: 0x6b2c19,
    coatAccent: 0x38150b,
    maneColor: 0x161210,
    dappled: false,
    hasBlaze: true,
    hasSocks: true,
    sheen: 0.42,
    clearcoat: 0.16,
    speedStat: 84,
    staminaStat: 94,
    agilityStat: 86,
    maxSpeedMult: 1.0,
    turnRateMult: 1.02,
    staminaDrainMult: 0.86,
    tugPowerMult: 1.1,
  },
  {
    id: 'axalteke',
    name: 'Axalteke',
    origin: 'Oltin saman tulpor',
    coatColor: 0xc59342,
    coatAccent: 0x8a5e1b,
    maneColor: 0x241911,
    dappled: false,
    hasBlaze: true,
    hasSocks: false,
    sheen: 0.72,
    clearcoat: 0.34,
    speedStat: 96,
    staminaStat: 80,
    agilityStat: 84,
    maxSpeedMult: 1.07,
    turnRateMult: 0.96,
    staminaDrainMult: 1.04,
    tugPowerMult: 0.98,
  },
  {
    id: 'boz',
    name: "Bo'z Tulpor",
    origin: 'Olma-cho‘por chaqqon ot',
    coatColor: 0xc7cbd0,
    coatAccent: 0x727880,
    maneColor: 0x35383e,
    dappled: true,
    hasBlaze: false,
    hasSocks: false,
    sheen: 0.5,
    clearcoat: 0.22,
    speedStat: 86,
    staminaStat: 88,
    agilityStat: 95,
    maxSpeedMult: 1.01,
    turnRateMult: 1.12,
    staminaDrainMult: 0.94,
    tugPowerMult: 1.02,
  },
];

export const CHOPON_STYLES: ChoponStyleSpec[] = [
  {
    id: 'qizil',
    name: 'Qizil Baxmal',
    choponColor: 0xa41f1f,
    sashColor: 0xf2c14e,
    saddleColor: 0x4c2815,
    swatchHex: '#a41f1f',
    accentHex: '#f2c14e',
  },
  {
    id: 'zumrad',
    name: 'Zumrad Atlas',
    choponColor: 0x1b6650,
    sashColor: 0xe8be54,
    saddleColor: 0x3f2414,
    swatchHex: '#1b6650',
    accentHex: '#e8be54',
  },
  {
    id: 'kok',
    name: "Shohona Ko'k",
    choponColor: 0x1d4776,
    sashColor: 0xf0c75e,
    saddleColor: 0x382317,
    swatchHex: '#1d4776',
    accentHex: '#f0c75e',
  },
  {
    id: 'zafaron',
    name: 'Zafaron Oltin',
    choponColor: 0xb67921,
    sashColor: 0x7c1c1c,
    saddleColor: 0x452615,
    swatchHex: '#b67921',
    accentHex: '#7c1c1c',
  },
];

export interface MiniMapDot {
  id: string;
  x: number; // normalized -1..1
  z: number; // normalized -1..1
  kind: 'player' | 'rival' | 'uloq';
  hasUloq?: boolean;
}

export interface CareerStats {
  wins: number;
  matches: number;
  totalGoals: number;
  totalTugsWon: number;
}

export interface HudSnapshot {
  phase: GamePhase;
  playerScore: number;
  rivalScore: number;
  targetScore: number;
  timeRemaining: number; // seconds
  roundNumber: number;
  stamina: number; // 0..100
  speedKmh: number;
  playerYaw: number;
  breedId: HorseBreedId;
  breedName: string;
  choponId: ChoponStyleId;
  carrierId: string | null;
  carrierName: string | null;
  canGrabLoose: boolean;
  pickupSpeedOk: boolean;
  canEngageTug: boolean;
  canScoreDrop: boolean;
  tugActive: boolean;
  tugBalance: number; // -1 (rival wins) to +1 (player wins)
  tugRivalName: string | null;
  bannerText: string | null;
  bannerTone: 'gold' | 'crimson' | 'cobalt' | 'neutral';
  cameraMode: CameraMode;
  muted: boolean;
  tugsWon: number;
  maxSpeedKmh: number;
  winner: 'player' | 'rival' | 'draw' | null;
  miniMapDots: MiniMapDot[];
  career: CareerStats;
}

export interface RiderConfig {
  id: string;
  name: string;
  isPlayer: boolean;
  coatColor: number;
  coatAccent: number;
  maneColor: number;
  choponColor: number;
  sashColor: number;
  saddleColor: number;
  dappled?: boolean;
  hasBlaze?: boolean;
  hasSocks?: boolean;
  sheen?: number;
  clearcoat?: number;
  role: 'player' | 'striker' | 'interceptor' | 'puller' | 'flanker';
}
