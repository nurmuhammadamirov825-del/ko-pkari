import { useEffect, useRef, useState } from 'react';
import { Camera, Eye, EyeOff, Pause, Play, RotateCcw, Volume2, VolumeX } from 'lucide-react';
import { KopkariEngine } from './game/engine';
import {
  CHOPON_STYLES,
  HORSE_BREEDS,
  type ChoponStyleId,
  type Difficulty,
  type HorseBreedId,
  type HudSnapshot,
} from './game/types';

const INITIAL_HUD: HudSnapshot = {
  phase: 'title',
  playerScore: 0,
  rivalScore: 0,
  targetScore: 3,
  timeRemaining: 180,
  roundNumber: 1,
  stamina: 100,
  speedKmh: 0,
  playerYaw: Math.PI,
  breedId: 'qorabayir',
  breedName: 'Qorabayir',
  choponId: 'qizil',
  carrierId: null,
  carrierName: null,
  canGrabLoose: false,
  pickupSpeedOk: true,
  canEngageTug: false,
  canScoreDrop: false,
  tugActive: false,
  tugBalance: 0,
  tugRivalName: null,
  bannerText: null,
  bannerTone: 'neutral',
  cameraMode: 'chase',
  muted: false,
  tugsWon: 0,
  maxSpeedKmh: 0,
  winner: null,
  miniMapDots: [],
  career: {
    wins: 0,
    matches: 0,
    totalGoals: 0,
    totalTugsWon: 0,
  },
};

function formatClock(seconds: number): string {
  const s = Math.max(0, Math.ceil(seconds));
  const mins = Math.floor(s / 60);
  const secs = s % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

const CAMERA_LABELS: Record<HudSnapshot['cameraMode'], string> = {
  chase: 'Orqa kamera',
  action: 'Yaqin kamera',
  tactical: 'Maydon ko‘rinishi',
};

const DIFFICULTY_OPTIONS: { id: Difficulty; label: string }[] = [
  { id: 'easy', label: 'Oson' },
  { id: 'medium', label: "O'rta" },
  { id: 'hard', label: 'Qiyin' },
];

export default function App() {
  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<KopkariEngine | null>(null);
  const [hud, setHud] = useState<HudSnapshot>(INITIAL_HUD);
  const [difficulty, setDifficulty] = useState<Difficulty>('medium');
  const [zenHud, setZenHud] = useState(false);
  const [webglError, setWebglError] = useState<string | null>(null);

  useEffect(() => {
    const mountEl = canvasMountRef.current;
    if (!mountEl) return;

    let engine: KopkariEngine | null = null;
    try {
      engine = new KopkariEngine(mountEl, (snapshot) => {
        setHud(snapshot);
      });
      engineRef.current = engine;
    } catch {
      setWebglError("Brauzerda 3D WebGL grafikasi ishga tushmadi. Iltimos, sahifani yangilang.");
    }

    const handleContextLost = (e: Event) => {
      e.preventDefault();
    };
    const canvasEl = mountEl.querySelector('canvas');
    canvasEl?.addEventListener('webglcontextlost', handleContextLost);

    const handleHudShortcut = (e: KeyboardEvent) => {
      if (e.code === 'KeyH' && !e.repeat) {
        setZenHud((prev) => !prev);
      } else if (e.code === 'KeyM' && !e.repeat) {
        engineRef.current?.toggleMute();
      }
    };
    window.addEventListener('keydown', handleHudShortcut);

    return () => {
      window.removeEventListener('keydown', handleHudShortcut);
      canvasEl?.removeEventListener('webglcontextlost', handleContextLost);
      engine?.dispose();
      engineRef.current = null;
    };
  }, []);

  const handleSelectDifficulty = (d: Difficulty) => {
    setDifficulty(d);
    engineRef.current?.setDifficulty(d);
  };

  const handleSelectBreed = (breedId: HorseBreedId) => {
    engineRef.current?.setPlayerCustomization(breedId, hud.choponId);
  };

  const handleSelectChopon = (choponId: ChoponStyleId) => {
    engineRef.current?.setPlayerCustomization(hud.breedId, choponId);
  };

  const handleStart = () => {
    setZenHud(false);
    engineRef.current?.startMatch(difficulty);
  };

  const activeBreed = HORSE_BREEDS.find((b) => b.id === hud.breedId) ?? HORSE_BREEDS[0];
  const tugPercent = Math.round(((hud.tugBalance + 1) * 0.5) * 100);
  // Convert Three.js yaw (0 = +Z down on radar, PI = -Z up on radar) to CSS rotation degrees
  const playerRadarDeg = Math.round(180 - (hud.playerYaw * 180) / Math.PI);

  return (
    <div className="relative w-full h-full overflow-hidden bg-[#14100c] text-[#f7f1e3]">
      {/* Isolated 3D WebGL Mount */}
      <div ref={canvasMountRef} className="fixed inset-0 w-full h-full" />

      {webglError && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#14100c] p-6 text-center">
          <div className="max-w-md border border-amber-300/25 bg-[#1e1711] p-6 rounded-xl">
            <h1 className="font-display text-2xl text-amber-300 mb-2">Ko&apos;pkari 3D</h1>
            <p className="text-sm text-amber-100/80">{webglError}</p>
          </div>
        </div>
      )}

      {/* TITLE SCREEN — Broadcast Pre-Match Studio & Horse/Chopon Customization */}
      {hud.phase === 'title' && !webglError && (
        <div className="fixed inset-0 z-20 flex flex-col justify-between pointer-events-none bg-gradient-to-r from-[#120d09]/92 via-[#120d09]/35 to-transparent p-5 md:p-9">
          {/* Top quiet broadcast header */}
          <div className="flex items-center justify-between gap-4">
            <div className="flex flex-wrap items-center gap-3 text-xs tracking-wider uppercase text-amber-200/80 font-medium">
              <span>Milliy Ot Sporti</span>
              <span aria-hidden="true">·</span>
              <span>3D Maydon Translyatsiyasi</span>
              {hud.career.matches > 0 && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono-tabular text-amber-300">
                    G&apos;alaba: {hud.career.wins}/{hud.career.matches}
                  </span>
                </>
              )}
            </div>

            <button
              type="button"
              onClick={() => engineRef.current?.toggleMute()}
              className="pointer-events-auto flex items-center gap-2 px-3.5 py-2 rounded-lg border border-amber-200/20 bg-[#1a130e]/92 text-amber-100 hover:bg-[#271d15] transition-colors text-xs font-medium cursor-pointer whitespace-nowrap shrink-0"
              aria-label={hud.muted ? 'Ovozni yoqish' : "Ovozni o'chirish"}
            >
              {hud.muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
              <span>{hud.muted ? "Ovoz o'chiq" : 'Ovoz yoqiq'}</span>
            </button>
          </div>

          {/* Bottom-left Studio Lockup + Breed & Chopon Selector (center/right 3D horse stays clear) */}
          <div className="w-full max-w-[560px] pointer-events-auto">
            <div className="flex items-center gap-4 mb-4">
              {/* Bespoke inline SVG Uzbek Horse & Uloq Crest */}
              <svg
                viewBox="0 0 64 64"
                className="w-14 h-14 text-amber-400 shrink-0"
                fill="none"
                aria-hidden="true"
              >
                <circle
                  cx="32"
                  cy="32"
                  r="29"
                  stroke="currentColor"
                  strokeWidth="1.75"
                  strokeOpacity="0.45"
                />
                <path
                  d="M17 44c2-8 7-13 13-16l3-8 6-4 4 3-3 5c3 2 6 5 7 9l-5 1c-2-3-4-4-7-4-4 3-7 8-7 14h-11Z"
                  fill="currentColor"
                />
                <path
                  d="M25 22l-5-4m20 26c-4 3-12 3-16 0"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                />
              </svg>
              <div>
                <h1 className="font-display text-4xl md:text-5xl font-extrabold tracking-wide text-amber-100 leading-none text-balance">
                  KO&apos;PKARI 3D
                </h1>
                <p className="mt-1.5 text-sm text-amber-100/80">
                  Zotingizni tanlang va maydonda uloq uchun kurashing
                </p>
              </div>
            </div>

            {/* Customization Card */}
            <div className="bg-[#18120d]/94 border border-amber-200/20 rounded-xl p-4 sm:p-5 space-y-4">
              {/* Horse Breed Selector */}
              <div>
                <div className="flex items-baseline justify-between mb-2">
                  <span className="text-xs font-semibold text-amber-200/90 tracking-wide">
                    Ot zotini tanlang
                  </span>
                  <span className="text-xs text-amber-100/60">{activeBreed.origin}</span>
                </div>
                <div className="grid grid-cols-3 gap-2">
                  {HORSE_BREEDS.map((b) => {
                    const selected = hud.breedId === b.id;
                    return (
                      <button
                        key={b.id}
                        type="button"
                        onClick={() => handleSelectBreed(b.id)}
                        className={`px-3 py-2 rounded-lg border text-left transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                          selected
                            ? 'bg-[#2a1f16] border-amber-400 text-amber-100'
                            : 'bg-[#130e0a] border-amber-200/15 text-amber-100/70 hover:border-amber-200/35 hover:text-amber-50'
                        }`}
                      >
                        <div className="text-xs font-bold truncate">{b.name}</div>
                        <div className="font-mono-tabular text-[11px] text-amber-300/80 mt-0.5">
                          Tezlik {b.speedStat}
                        </div>
                      </button>
                    );
                  })}
                </div>

                {/* Selected Breed Performance Bars */}
                <div className="mt-3 grid grid-cols-3 gap-3 pt-2.5 border-t border-amber-200/10">
                  <div>
                    <div className="flex justify-between text-[11px] text-amber-100/65 mb-1">
                      <span>Tezlik</span>
                      <span className="font-mono-tabular text-amber-200">{activeBreed.speedStat}</span>
                    </div>
                    <div className="h-1.5 rounded-full bg-[#2a2017] overflow-hidden">
                      <div
                        className="h-full bg-amber-400 transition-[width] duration-200"
                        style={{ width: `${activeBreed.speedStat}%` }}
                      />
                    </div>
                  </div>
                  <div>
                    <div className="flex justify-between text-[11px] text-amber-100/65 mb-1">
                      <span>Chidamlilik</span>
                      <span className="font-mono-tabular text-amber-200">
                        {activeBreed.staminaStat}
                      </span>
                    </div>
                    <div className="h-1.5 rounded-full bg-[#2a2017] overflow-hidden">
                      <div
                        className="h-full bg-emerald-400 transition-[width] duration-200"
                        style={{ width: `${activeBreed.staminaStat}%` }}
                      />
                    </div>
                  </div>
                  <div>
                    <div className="flex justify-between text-[11px] text-amber-100/65 mb-1">
                      <span>Chaqqonlik</span>
                      <span className="font-mono-tabular text-amber-200">
                        {activeBreed.agilityStat}
                      </span>
                    </div>
                    <div className="h-1.5 rounded-full bg-[#2a2017] overflow-hidden">
                      <div
                        className="h-full bg-sky-400 transition-[width] duration-200"
                        style={{ width: `${activeBreed.agilityStat}%` }}
                      />
                    </div>
                  </div>
                </div>
              </div>

              {/* Chopon Colorway + Difficulty Row */}
              <div className="flex flex-wrap items-center justify-between gap-4 pt-2 border-t border-amber-200/10">
                <div>
                  <div className="text-xs font-semibold text-amber-200/90 mb-1.5">
                    Chopon va yopqich
                  </div>
                  <div className="flex items-center gap-2">
                    {CHOPON_STYLES.map((c) => {
                      const active = hud.choponId === c.id;
                      return (
                        <button
                          key={c.id}
                          type="button"
                          onClick={() => handleSelectChopon(c.id)}
                          title={c.name}
                          aria-label={c.name}
                          className={`relative w-8 h-8 rounded-lg border transition-transform cursor-pointer ${
                            active
                              ? 'border-amber-300 scale-110 ring-1 ring-amber-300/70'
                              : 'border-amber-200/25 hover:scale-105'
                          }`}
                          style={{ backgroundColor: c.swatchHex }}
                        >
                          <span
                            className="absolute inset-x-1.5 bottom-1.5 h-1 rounded-sm"
                            style={{ backgroundColor: c.accentHex }}
                          />
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div>
                  <div className="text-xs font-semibold text-amber-200/90 mb-1.5">
                    Qiyinlik darajasi
                  </div>
                  <div
                    className="inline-flex items-center p-1 rounded-lg bg-[#120d09] border border-amber-200/15"
                    role="group"
                    aria-label="Qiyinlik darajasi"
                  >
                    {DIFFICULTY_OPTIONS.map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => handleSelectDifficulty(opt.id)}
                        className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                          difficulty === opt.id
                            ? 'bg-amber-500 text-[#1a1109]'
                            : 'text-amber-100/75 hover:text-amber-50'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* Start Match Action */}
              <div className="flex flex-wrap items-center gap-3 pt-1">
                <button
                  type="button"
                  onClick={handleStart}
                  className="flex-1 min-w-[200px] px-6 py-3 rounded-lg bg-[#c8322b] hover:bg-[#dc3c34] active:scale-[0.99] text-amber-50 font-semibold text-sm tracking-wide border border-amber-300/30 transition-all cursor-pointer whitespace-nowrap shrink-0"
                >
                  Maydonga tushish
                </button>
                <div className="text-[11px] text-amber-100/65 leading-snug">
                  WASD Harakat · Shift Qamchi
                  <br />
                  Space Olish / Tortish · C Kamera
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* PLAYING BROADCAST HUD */}
      {hud.phase !== 'title' && !webglError && (
        <div className="fixed inset-0 z-10 pointer-events-none flex flex-col justify-between p-4 md:p-5">
          {/* TOP BROADCAST ROW */}
          <div className="flex items-start justify-between gap-4">
            {/* Top-left Broadcast Scorebug */}
            <div className="bg-[#140f0b]/92 border border-amber-200/20 rounded-xl overflow-hidden">
              <div className="px-3.5 py-2 flex items-center gap-3.5">
                <div className="flex items-center gap-2.5">
                  <span className="w-1.5 h-7 rounded-sm bg-[#c8322b]" aria-hidden="true" />
                  <div>
                    <div className="text-[11px] text-amber-100/65 leading-none whitespace-nowrap">
                      Siz · {hud.breedName}
                    </div>
                    <div className="font-mono-tabular text-xl font-bold text-amber-50 leading-tight">
                      {hud.playerScore}
                    </div>
                  </div>
                </div>

                <div className="h-8 w-px bg-amber-200/15" aria-hidden="true" />

                <div className="text-center px-1">
                  <div className="font-mono-tabular text-lg font-bold text-amber-300 leading-none">
                    {formatClock(hud.timeRemaining)}
                  </div>
                  <div className="text-[11px] text-amber-100/65 mt-1 leading-none whitespace-nowrap">
                    {hud.roundNumber}-davra · {hud.targetScore} marra
                  </div>
                </div>

                <div className="h-8 w-px bg-amber-200/15" aria-hidden="true" />

                <div className="flex items-center gap-2.5">
                  <div className="text-right">
                    <div className="text-[11px] text-amber-100/65 leading-none">Raqiblar</div>
                    <div className="font-mono-tabular text-xl font-bold text-amber-50 leading-tight">
                      {hud.rivalScore}
                    </div>
                  </div>
                  <span className="w-1.5 h-7 rounded-sm bg-[#23679e]" aria-hidden="true" />
                </div>
              </div>

              {/* Possession strip attached to scorebug */}
              <div className="px-3.5 py-1 bg-[#1e1610]/95 border-t border-amber-200/10 flex items-center justify-between gap-3 text-[11px]">
                <span className="text-amber-100/60">Uloq holati</span>
                <span
                  className={`font-semibold truncate max-w-[175px] ${
                    hud.carrierId === 'player'
                      ? 'text-[#f0645d]'
                      : hud.carrierId
                        ? 'text-sky-300'
                        : 'text-amber-300'
                  }`}
                >
                  {hud.carrierName ?? 'Maydon markazida / yerda'}
                </span>
              </div>
            </div>

            {/* Top-center Broadcast Chyron Event Banner */}
            {hud.bannerText && (
              <div
                className={`hidden sm:flex items-center px-5 py-2.5 rounded-lg border text-sm font-semibold tracking-wide transition-opacity ${
                  hud.bannerTone === 'crimson'
                    ? 'bg-[#471412]/94 border-[#e0524b]/55 text-amber-50'
                    : hud.bannerTone === 'cobalt'
                      ? 'bg-[#122b42]/94 border-[#4ea0d9]/55 text-sky-50'
                      : hud.bannerTone === 'gold'
                        ? 'bg-[#33230f]/94 border-amber-400/55 text-amber-100'
                        : 'bg-[#18110c]/92 border-amber-200/25 text-amber-100'
                }`}
              >
                {hud.bannerText}
              </div>
            )}

            {/* Top-right Broadcast Controls */}
            <div className="pointer-events-auto flex items-center gap-2">
              <button
                type="button"
                onClick={() => engineRef.current?.cycleCameraMode()}
                className="flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#140f0b]/92 border border-amber-200/20 text-xs font-medium text-amber-100 hover:bg-[#241a13] transition-colors cursor-pointer whitespace-nowrap shrink-0"
                title="Kamerani almashtirish (C)"
              >
                <Camera className="w-4 h-4 text-amber-300" />
                <span className="hidden md:inline">{CAMERA_LABELS[hud.cameraMode]}</span>
              </button>

              <button
                type="button"
                onClick={() => setZenHud((prev) => !prev)}
                className="p-2 rounded-lg bg-[#140f0b]/92 border border-amber-200/20 text-amber-100 hover:bg-[#241a13] transition-colors cursor-pointer"
                title={zenHud ? 'Panelni ko‘rsatish (H)' : 'Toza ekran (H)'}
                aria-label={zenHud ? 'Panelni ko‘rsatish' : 'Toza ekran'}
              >
                {zenHud ? <Eye className="w-4 h-4 text-amber-300" /> : <EyeOff className="w-4 h-4" />}
              </button>

              <button
                type="button"
                onClick={() => engineRef.current?.toggleMute()}
                className="p-2 rounded-lg bg-[#140f0b]/92 border border-amber-200/20 text-amber-100 hover:bg-[#241a13] transition-colors cursor-pointer"
                title="Ovoz (M)"
                aria-label={hud.muted ? 'Ovozni yoqish' : "Ovozni o'chirish"}
              >
                {hud.muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
              </button>

              <button
                type="button"
                onClick={() =>
                  hud.phase === 'paused'
                    ? engineRef.current?.resumeGame()
                    : engineRef.current?.pauseGame()
                }
                className="p-2 rounded-lg bg-[#140f0b]/92 border border-amber-200/20 text-amber-100 hover:bg-[#241a13] transition-colors cursor-pointer"
                title="Pauza (Esc)"
                aria-label="Pauza"
              >
                {hud.phase === 'paused' ? <Play className="w-4 h-4" /> : <Pause className="w-4 h-4" />}
              </button>
            </div>
          </div>

          {/* BOTTOM BROADCAST CLUSTERS */}
          <div className="flex items-end justify-between gap-4">
            {/* Bottom-left Directional Field Radar & Horse Telemetry */}
            {!zenHud ? (
              <div className="flex items-end gap-3">
                {/* Tactical Oval Field Radar */}
                <div
                  className="relative w-24 h-32 rounded-2xl bg-[#140f0b]/92 border border-amber-200/20 overflow-hidden shrink-0"
                  aria-label="Maydon xaritasi"
                >
                  {/* Field oval boundary outline */}
                  <div className="absolute inset-2 rounded-full border border-amber-100/12" />
                  {/* Qizil Marra (top) */}
                  <div
                    className="absolute left-1/2 -translate-x-1/2 top-2 w-4 h-4 rounded-full border-2 border-[#e0483e]"
                    title="Qizil Marra (Siz)"
                  />
                  {/* Center Circle */}
                  <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-5 h-5 rounded-full border border-amber-100/20" />
                  {/* Ko'k Marra (bottom) */}
                  <div
                    className="absolute left-1/2 -translate-x-1/2 bottom-2 w-4 h-4 rounded-full border-2 border-[#3b8ec9]"
                    title="Ko'k Marra (Raqiblar)"
                  />

                  {hud.miniMapDots.map((dot) => {
                    const leftPct = 50 + dot.x * 42;
                    const topPct = 50 + dot.z * 42;

                    if (dot.kind === 'player') {
                      return (
                        <span
                          key={dot.id}
                          style={{
                            left: `${leftPct}%`,
                            top: `${topPct}%`,
                            transform: `translate(-50%, -50%) rotate(${playerRadarDeg}deg)`,
                          }}
                          className="absolute z-20 w-3.5 h-3.5 flex items-center justify-center"
                        >
                          <svg viewBox="0 0 16 16" className="w-3.5 h-3.5 text-[#f0544a]" fill="currentColor">
                            <path d="M8 1L14 14L8 11L2 14Z" />
                          </svg>
                        </span>
                      );
                    }

                    if (dot.kind === 'uloq') {
                      return (
                        <span
                          key={dot.id}
                          style={{ left: `${leftPct}%`, top: `${topPct}%` }}
                          className="absolute -translate-x-1/2 -translate-y-1/2 w-2.5 h-2.5 rotate-45 bg-amber-400 border border-amber-100 z-10"
                        />
                      );
                    }

                    return (
                      <span
                        key={dot.id}
                        style={{ left: `${leftPct}%`, top: `${topPct}%` }}
                        className={`absolute -translate-x-1/2 -translate-y-1/2 rounded-full ${
                          dot.hasUloq
                            ? 'bg-sky-400 w-2.5 h-2.5 ring-2 ring-amber-300 z-10'
                            : 'bg-sky-400/85 w-2 h-2'
                        }`}
                      />
                    );
                  })}
                </div>

                {/* Broadcast Telemetry Plate */}
                <div className="bg-[#140f0b]/92 border border-amber-200/20 rounded-xl px-3.5 py-2.5 min-w-[172px]">
                  <div className="flex items-baseline justify-between gap-3">
                    <span className="text-[11px] text-amber-100/65">Tezlik</span>
                    <div className="font-mono-tabular text-lg font-bold text-amber-200 leading-none">
                      {hud.speedKmh}{' '}
                      <span className="text-[11px] font-normal text-amber-100/65">km/s</span>
                    </div>
                  </div>

                  <div className="mt-2 flex items-center justify-between text-[11px] text-amber-100/65 mb-1">
                    <span>Ot quvvati</span>
                    <span className="font-mono-tabular text-amber-100/85">
                      {Math.round(hud.stamina)}%
                    </span>
                  </div>
                  <div className="w-full h-2 rounded-full bg-amber-950/80 overflow-hidden border border-amber-200/15">
                    <div
                      className={`h-full transition-[width] duration-75 ${
                        hud.stamina < 25 ? 'bg-rose-400' : 'bg-amber-400'
                      }`}
                      style={{ width: `${Math.round(hud.stamina)}%` }}
                    />
                  </div>

                  {hud.canGrabLoose && (
                    <div
                      className={`mt-1.5 text-[11px] font-semibold ${
                        hud.pickupSpeedOk ? 'text-emerald-400' : 'text-amber-300'
                      }`}
                    >
                      {hud.pickupSpeedOk
                        ? 'Ko‘tarish tezligi mos'
                        : 'Sekinlashing (≤35 km/s)'}
                    </div>
                  )}
                </div>
              </div>
            ) : (
              <div />
            )}

            {/* Bottom-center: Rhythmic Tortishuv Broadcast Duel Gauge or Action Prompt */}
            <div className="flex flex-col items-center gap-2">
              {hud.tugActive && (
                <div className="pointer-events-auto bg-[#140f0b]/95 border border-amber-400/55 rounded-xl px-5 py-3.5 min-w-[290px] sm:min-w-[380px]">
                  <div className="flex items-center justify-between text-xs font-semibold mb-1.5">
                    <span className="text-[#f0645d]">Siz</span>
                    <span className="text-amber-300">
                      Tortishuv · {hud.tugRivalName ?? 'Raqib'}
                    </span>
                    <span className="text-sky-400">Raqib</span>
                  </div>

                  {/* Tug Balance Bar */}
                  <div className="relative w-full h-3.5 rounded-full bg-[#203040] overflow-hidden border border-amber-200/25">
                    <div
                      className="h-full bg-[#c8322b] transition-[width] duration-75"
                      style={{ width: `${tugPercent}%` }}
                    />
                    <div className="absolute top-0 bottom-0 left-1/2 w-0.5 bg-amber-100/75" />
                  </div>

                  <div className="mt-2 flex items-center justify-between text-[11px] text-amber-100/70">
                    <span>Tez-tez SPACE bosing</span>
                    <span>A/D + Shift — qo&apos;shimcha kuch</span>
                  </div>

                  <div className="mt-2.5 flex items-center justify-center">
                    <button
                      type="button"
                      onClick={() => engineRef.current?.triggerAction()}
                      className="px-5 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 active:scale-95 text-[#1a1109] font-bold text-xs tracking-wide cursor-pointer whitespace-nowrap shrink-0"
                    >
                      TORTISH (SPACE)
                    </button>
                  </div>
                </div>
              )}

              {!hud.tugActive && hud.canGrabLoose && (
                <button
                  type="button"
                  onClick={() => engineRef.current?.triggerAction()}
                  className={`pointer-events-auto px-5 py-2.5 rounded-lg font-bold text-xs tracking-wide border cursor-pointer whitespace-nowrap shrink-0 ${
                    hud.pickupSpeedOk
                      ? 'bg-emerald-500 hover:bg-emerald-400 text-[#0d1912] border-emerald-200/60'
                      : 'bg-[#362110]/95 text-amber-200 border-amber-400/50'
                  }`}
                >
                  {hud.pickupSpeedOk
                    ? 'SPACE — Uloqni yerdan olish'
                    : 'Sekinlashib SPACE bosing (≤35 km/s)'}
                </button>
              )}

              {!hud.tugActive && !hud.canGrabLoose && hud.canEngageTug && (
                <button
                  type="button"
                  onClick={() => engineRef.current?.triggerAction()}
                  className="pointer-events-auto px-5 py-2.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-[#1a1109] font-bold text-xs tracking-wide border border-amber-200/50 cursor-pointer whitespace-nowrap shrink-0"
                >
                  SPACE — Raqibdan uloqni tortish
                </button>
              )}
            </div>

            {/* Bottom-right Desktop Hint / Mobile Touch Controls */}
            {!zenHud ? (
              <div className="hidden md:block text-right text-[11px] text-amber-100/70 bg-[#140f0b]/85 border border-amber-200/15 rounded-lg px-3 py-2 whitespace-nowrap shrink-0">
                WASD Harakat · Shift Qamchi · Space Olish/Tortish · H Toza ekran
              </div>
            ) : (
              <div className="hidden md:block" />
            )}

            <div className="flex md:hidden pointer-events-auto items-center gap-1.5">
              <button
                type="button"
                onPointerDown={() => engineRef.current?.setVirtualInput({ left: true })}
                onPointerUp={() => engineRef.current?.setVirtualInput({ left: false })}
                onPointerLeave={() => engineRef.current?.setVirtualInput({ left: false })}
                className="w-11 h-11 rounded-lg bg-[#140f0b]/92 border border-amber-200/25 text-amber-100 font-bold"
              >
                ◀
              </button>
              <div className="flex flex-col gap-1.5">
                <button
                  type="button"
                  onPointerDown={() => engineRef.current?.setVirtualInput({ forward: true })}
                  onPointerUp={() => engineRef.current?.setVirtualInput({ forward: false })}
                  onPointerLeave={() => engineRef.current?.setVirtualInput({ forward: false })}
                  className="w-11 h-11 rounded-lg bg-[#140f0b]/92 border border-amber-200/25 text-amber-100 font-bold"
                >
                  ▲
                </button>
                <button
                  type="button"
                  onPointerDown={() => engineRef.current?.setVirtualInput({ backward: true })}
                  onPointerUp={() => engineRef.current?.setVirtualInput({ backward: false })}
                  onPointerLeave={() => engineRef.current?.setVirtualInput({ backward: false })}
                  className="w-11 h-11 rounded-lg bg-[#140f0b]/92 border border-amber-200/25 text-amber-100 font-bold"
                >
                  ▼
                </button>
              </div>
              <button
                type="button"
                onPointerDown={() => engineRef.current?.setVirtualInput({ right: true })}
                onPointerUp={() => engineRef.current?.setVirtualInput({ right: false })}
                onPointerLeave={() => engineRef.current?.setVirtualInput({ right: false })}
                className="w-11 h-11 rounded-lg bg-[#140f0b]/92 border border-amber-200/25 text-amber-100 font-bold"
              >
                ▶
              </button>
              <button
                type="button"
                onPointerDown={() => engineRef.current?.setVirtualInput({ boost: true, forward: true })}
                onPointerUp={() => engineRef.current?.setVirtualInput({ boost: false, forward: false })}
                onPointerLeave={() => engineRef.current?.setVirtualInput({ boost: false, forward: false })}
                className="px-3 h-11 rounded-lg bg-amber-600/95 border border-amber-200/30 text-xs font-bold text-white whitespace-nowrap shrink-0"
              >
                Qamchi
              </button>
              <button
                type="button"
                onClick={() => engineRef.current?.triggerAction()}
                className="px-3 h-11 rounded-lg bg-[#c8322b] border border-amber-200/30 text-xs font-bold text-white whitespace-nowrap shrink-0"
              >
                Tortish
              </button>
            </div>
          </div>
        </div>
      )}

      {/* PAUSE MODAL */}
      {hud.phase === 'paused' && (
        <div className="fixed inset-0 z-30 flex items-center justify-center bg-[#100b08]/78 p-4">
          <div className="w-full max-w-sm rounded-2xl bg-[#1b140e] border border-amber-200/25 p-6 text-center">
            <h2 className="font-display text-2xl font-bold text-amber-100">Pauza</h2>
            <p className="mt-1 text-sm text-amber-100/70">
              Hisob: {hud.playerScore} — {hud.rivalScore} · {hud.roundNumber}-davra · {hud.breedName}
            </p>

            <div className="mt-6 flex flex-col gap-2.5">
              <button
                type="button"
                onClick={() => engineRef.current?.resumeGame()}
                className="w-full py-2.5 px-4 rounded-lg bg-[#c8322b] hover:bg-[#dc3c34] text-amber-50 font-semibold text-sm cursor-pointer whitespace-nowrap shrink-0"
              >
                Davom ettirish
              </button>
              <button
                type="button"
                onClick={() => engineRef.current?.startMatch(difficulty)}
                className="w-full py-2.5 px-4 rounded-lg bg-[#281d15] hover:bg-[#34261c] border border-amber-200/20 text-amber-100 font-medium text-sm cursor-pointer whitespace-nowrap shrink-0"
              >
                Qayta boshlash
              </button>
              <button
                type="button"
                onClick={() => engineRef.current?.returnToTitle()}
                className="w-full py-2.5 px-4 rounded-lg bg-transparent hover:bg-[#281d15] text-amber-100/75 font-medium text-sm cursor-pointer whitespace-nowrap shrink-0"
              >
                Bosh sahifaga qaytish
              </button>
            </div>
          </div>
        </div>
      )}

      {/* GAME OVER / BROADCAST MATCH SUMMARY MODAL */}
      {hud.phase === 'gameover' && (
        <div className="fixed inset-0 z-30 flex items-center justify-center bg-[#100b08]/82 p-4">
          <div className="w-full max-w-md rounded-2xl bg-[#1b140e] border border-amber-300/30 p-7 text-center">
            <div className="text-xs uppercase tracking-widest text-amber-300/80 mb-1">
              Ko&apos;pkari yakuni · {hud.breedName}
            </div>
            <h2 className="font-display text-3xl font-bold text-amber-100 text-balance">
              {hud.winner === 'player'
                ? "G'alaba! Barakalla!"
                : hud.winner === 'rival'
                  ? 'Raqiblar g‘olib chiqdi'
                  : 'Durang natija'}
            </h2>

            <div className="mt-5 grid grid-cols-3 gap-3 border-y border-amber-200/15 py-4">
              <div>
                <div className="text-[11px] text-amber-100/65">Hisob</div>
                <div className="font-mono-tabular text-xl font-bold text-amber-200 mt-0.5">
                  {hud.playerScore} : {hud.rivalScore}
                </div>
              </div>
              <div>
                <div className="text-[11px] text-amber-100/65">Tortishuvlar</div>
                <div className="font-mono-tabular text-xl font-bold text-amber-200 mt-0.5">
                  {hud.tugsWon}
                </div>
              </div>
              <div>
                <div className="text-[11px] text-amber-100/65">Maks. tezlik</div>
                <div className="font-mono-tabular text-xl font-bold text-amber-200 mt-0.5">
                  {hud.maxSpeedKmh} km/s
                </div>
              </div>
            </div>

            <div className="mt-3 text-xs text-amber-100/65 font-mono-tabular">
              Umumiy g&apos;alabalar: {hud.career.wins} / {hud.career.matches} · Jami marraga tushgan:{' '}
              {hud.career.totalGoals}
            </div>

            <div className="mt-6 flex flex-col sm:flex-row gap-3">
              <button
                type="button"
                onClick={() => engineRef.current?.startMatch(difficulty)}
                className="flex-1 flex items-center justify-center gap-2 py-2.5 px-4 rounded-lg bg-[#c8322b] hover:bg-[#dc3c34] text-amber-50 font-semibold text-sm cursor-pointer whitespace-nowrap shrink-0"
              >
                <RotateCcw className="w-4 h-4" />
                <span>Yana o&apos;ynash</span>
              </button>
              <button
                type="button"
                onClick={() => engineRef.current?.returnToTitle()}
                className="flex-1 py-2.5 px-4 rounded-lg bg-[#281d15] hover:bg-[#34261c] border border-amber-200/20 text-amber-100 font-medium text-sm cursor-pointer whitespace-nowrap shrink-0"
              >
                Bosh sahifa
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
