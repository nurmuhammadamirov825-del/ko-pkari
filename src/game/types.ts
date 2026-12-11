export type GamePhase = 'title' | 'playing' | 'paused' | 'gameover';

export type Difficulty = 'easy' | 'medium' | 'hard';

export type CameraMode = 'chase' | 'action' | 'tactical';

export interface MiniMapDot {
  id: string;
  x: number; // normalized -1..1
  z: number; // normalized -1..1
  kind: 'player' | 'rival' | 'uloq';
  hasUloq?: boolean;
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
  carrierId: string | null; // 'player' | rival id | null
  carrierName: string | null;
  canGrabLoose: boolean;
  pickupSpeedOk: boolean;
  canEngageTug: boolean;
  canScoreDrop: boolean;
  tugActive: boolean;
  tugBalance: number; // -1 (rival wins) to +1 (player wins)
  tugRhythmPos: number; // 0..1 moving indicator position
  tugFeedback: 'perfect' | 'good' | 'miss' | null;
  tugRivalName: string | null;
  bannerText: string | null;
  bannerTone: 'gold' | 'crimson' | 'cobalt' | 'neutral';
  cameraMode: CameraMode;
  muted: boolean;
  tugsWon: number;
  maxSpeedKmh: number;
  winner: 'player' | 'rival' | 'draw' | null;
  miniMapDots: MiniMapDot[];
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
  role: 'player' | 'striker' | 'interceptor' | 'puller' | 'flanker';
}
