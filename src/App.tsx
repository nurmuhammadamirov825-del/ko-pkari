import { useEffect, useRef, useState } from 'react';
import { Camera, Pause, Play, RotateCcw, Volume2, VolumeX } from 'lucide-react';
import { KopkariEngine } from './game/engine';
import type { Difficulty, HudSnapshot } from './game/types';

const INITIAL_HUD: HudSnapshot = {
  phase: 'title',
  playerScore: 0,
  rivalScore: 0,
  targetScore: 3,
  timeRemaining: 180,
  roundNumber: 1,
  stamina: 100,
  speedKmh: 0,
  carrierId: null,
  carrierName: null,
  canGrabLoose: false,
  pickupSpeedOk: true,
  canEngageTug: false,
  canScoreDrop: false,
  tugActive: false,
  tugBalance: 0,
  tugRhythmPos: 0.5,
  tugFeedback: null,
  tugRivalName: null,
  bannerText: null,
  bannerTone: 'neutral',
  cameraMode: 'chase',
  muted: false,
  tugsWon: 0,
  maxSpeedKmh: 0,
  winner: null,
  miniMapDots: [],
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

    return () => {
      canvasEl?.removeEventListener('webglcontextlost', handleContextLost);
      engine?.dispose();
      engineRef.current = null;
    };
  }, []);

  const handleSelectDifficulty = (d: Difficulty) => {
    setDifficulty(d);
    engineRef.current?.setDifficulty(d);
  };

  const handleStart = () => {
    engineRef.current?.startMatch(difficulty);
  };

  const tugPercent = Math.round(((hud.tugBalance + 1) * 0.5) * 100);

  return (
    <div className="relative w-full h-full overflow-hidden bg-[#16110c] text-[#f7f1e3]">
      {/* Isolated 3D WebGL Mount */}
      <div ref={canvasMountRef} className="fixed inset-0 w-full h-full" />

      {webglError && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#16110c] p-6 text-center">
          <div className="max-w-md border border-amber-300/25 bg-[#211912] p-6 rounded-xl">
            <h1 className="font-display text-2xl text-amber-300 mb-2">Ko&apos;pkari 3D</h1>
            <p className="text-sm text-amber-100/80">{webglError}</p>
          </div>
        </div>
      )}

      {/* TITLE SCREEN */}
      {hud.phase === 'title' && !webglError && (
        <div className="fixed inset-0 z-20 flex flex-col justify-between pointer-events-none bg-gradient-to-t from-[#120c08]/92 via-[#120c08]/25 to-[#120c08]/45 p-6 md:p-10">
          {/* Top quiet header */}
          <div className="flex items-center justify-between">
            <div className="text-xs tracking-widest uppercase text-amber-200/75 font-medium">
              Milliy Ot Sporti · 3D Maydon
            </div>
            <button
              type="button"
              onClick={() => engineRef.current?.toggleMute()}
              className="pointer-events-auto flex items-center gap-2 px-3.5 py-2 rounded-lg border border-amber-200/20 bg-[#1c140e]/90 text-amber-100 hover:bg-[#2a1f16] transition-colors text-xs font-medium cursor-pointer"
              aria-label={hud.muted ? 'Ovozni yoqish' : "Ovozni o'chirish"}
            >
              {hud.muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
              <span>{hud.muted ? "Ovoz o'chiq" : 'Ovoz yoqiq'}</span>
            </button>
          </div>

          {/* Bottom-left / center hero lockup leaving upper/middle 3D horses clear */}
          <div className="max-w-xl pointer-events-auto">
            <div className="flex items-center gap-4 mb-3">
              {/* Bespoke inline SVG Uzbek Horse & Uloq Crest */}
              <svg
                viewBox="0 0 64 64"
                className="w-14 h-14 text-amber-400 shrink-0"
                fill="none"
                aria-hidden="true"
              >
                <circle cx="32" cy="32" r="29" stroke="currentColor" strokeWidth="1.75" strokeOpacity="0.45" />
                <path
                  d="M17 44c2-8 7-13 13-16l3-8 6-4 4 3-3 5c3 2 6 5 7 9l-5 1c-2-3-4-4-7-4-4 3-7 8-7 14h-11Z"
                  fill="currentColor"
                />
                <path d="M25 22l-5-4m20 26c-4 3-12 3-16 0" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
              </svg>
              <div>
                <h1 className="font-display text-4xl md:text-6xl font-extrabold tracking-wide text-amber-100 leading-none text-balance">
                  KO&apos;PKARI
                </h1>
                <p className="mt-1.5 text-sm md:text-base text-amber-100/80 font-medium">
                  Haqiqiy otlar, chaqqon chavandozlar va qizg&apos;in uloq tortishuvlari
                </p>
              </div>
            </div>

            <div className="mt-5 flex flex-wrap items-center gap-4">
              {/* Difficulty segmented control */}
              <div
                className="inline-flex items-center p-1 rounded-lg bg-[#1c140e]/95 border border-amber-200/20"
                role="group"
                aria-label="Qiyinlik darajasi"
              >
                {DIFFICULTY_OPTIONS.map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => handleSelectDifficulty(opt.id)}
                    className={`px-3.5 py-2 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      difficulty === opt.id
                        ? 'bg-amber-500 text-[#1a1109]'
                        : 'text-amber-100/75 hover:text-amber-50'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>

              <button
                type="button"
                onClick={handleStart}
                className="px-8 py-3 rounded-lg bg-[#c8322b] hover:bg-[#dc3c34] active:scale-[0.98] text-amber-50 font-semibold text-base tracking-wide border border-amber-300/30 transition-all cursor-pointer whitespace-nowrap shrink-0 shadow-lg"
              >
                O&apos;yinni boshlash
              </button>
            </div>

            <p className="mt-4 text-xs text-amber-100/70 tracking-wide">
              WASD Harakat · Shift Qamchi · Space Uloq olish / Tortish · C Kamera · Esc Pauza
            </p>
          </div>
        </div>
      )}

      {/* PLAYING HUD */}
      {hud.phase !== 'title' && !webglError && (
        <div className="fixed inset-0 z-10 pointer-events-none flex flex-col justify-between p-4 md:p-5">
          {/* TOP BAR */}
          <div className="flex items-start justify-between gap-4">
            {/* Top-left Scoreboard & Match Timer */}
            <div className="bg-[#18110c]/88 border border-amber-200/20 rounded-xl px-4 py-2.5 flex items-center gap-4">
              <div className="flex items-center gap-2.5">
                <span className="w-2.5 h-6 rounded-sm bg-[#c8322b]" aria-hidden="true" />
                <div>
                  <div className="text-[11px] text-amber-100/65 leading-none">Siz</div>
                  <div className="font-mono-tabular text-xl font-bold text-amber-50 leading-tight">
                    {hud.playerScore}
                  </div>
                </div>
              </div>

              <div className="h-7 w-px bg-amber-200/15" aria-hidden="true" />

              <div className="text-center px-1">
                <div className="font-mono-tabular text-lg font-bold text-amber-300 leading-none">
                  {formatClock(hud.timeRemaining)}
                </div>
                <div className="text-[11px] text-amber-100/65 mt-1 leading-none">
                  {hud.roundNumber}-davra · {hud.targetScore} marra
                </div>
              </div>

              <div className="h-7 w-px bg-amber-200/15" aria-hidden="true" />

              <div className="flex items-center gap-2.5">
                <div className="text-right">
                  <div className="text-[11px] text-amber-100/65 leading-none">Raqiblar</div>
                  <div className="font-mono-tabular text-xl font-bold text-amber-50 leading-tight">
                    {hud.rivalScore}
                  </div>
                </div>
                <span className="w-2.5 h-6 rounded-sm bg-[#23679e]" aria-hidden="true" />
              </div>
            </div>

            {/* Top-center Event Banner (only visible during active announcements) */}
            {hud.bannerText && (
              <div
                className={`hidden sm:block px-5 py-2 rounded-lg border text-sm font-semibold tracking-wide transition-opacity ${
                  hud.bannerTone === 'crimson'
                    ? 'bg-[#4f1614]/92 border-[#e0524b]/50 text-amber-50'
                    : hud.bannerTone === 'cobalt'
                      ? 'bg-[#132f47]/92 border-[#4ea0d9]/50 text-sky-50'
                      : hud.bannerTone === 'gold'
                        ? 'bg-[#382710]/92 border-amber-400/50 text-amber-100'
                        : 'bg-[#1a130e]/90 border-amber-200/25 text-amber-100'
                }`}
              >
                {hud.bannerText}
              </div>
            )}

            {/* Top-right Controls */}
            <div className="pointer-events-auto flex items-center gap-2">
              <button
                type="button"
                onClick={() => engineRef.current?.cycleCameraMode()}
                className="flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#18110c]/88 border border-amber-200/20 text-xs font-medium text-amber-100 hover:bg-[#2a1e15] transition-colors cursor-pointer whitespace-nowrap shrink-0"
                title="Kamerani almashtirish (C)"
              >
                <Camera className="w-4 h-4 text-amber-300" />
                <span className="hidden md:inline">{CAMERA_LABELS[hud.cameraMode]}</span>
              </button>

              <button
                type="button"
                onClick={() => engineRef.current?.toggleMute()}
                className="p-2 rounded-lg bg-[#18110c]/88 border border-amber-200/20 text-amber-100 hover:bg-[#2a1e15] transition-colors cursor-pointer"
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
                className="p-2 rounded-lg bg-[#18110c]/88 border border-amber-200/20 text-amber-100 hover:bg-[#2a1e15] transition-colors cursor-pointer"
                aria-label="Pauza"
              >
                {hud.phase === 'paused' ? <Play className="w-4 h-4" /> : <Pause className="w-4 h-4" />}
              </button>
            </div>
          </div>

          {/* BOTTOM CLUSTERS */}
          <div className="flex items-end justify-between gap-4">
            {/* Bottom-left Radar + Stamina & Speed */}
            <div className="flex items-end gap-3">
              {/* Field Mini-Radar */}
              <div
                className="relative w-24 h-32 rounded-2xl bg-[#18110c]/88 border border-amber-200/20 overflow-hidden shrink-0"
                aria-label="Maydon xaritasi"
              >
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
                  const colorCls =
                    dot.kind === 'player'
                      ? 'bg-[#e0483e] w-2.5 h-2.5 ring-2 ring-amber-200/80 z-20'
                      : dot.kind === 'uloq'
                        ? 'bg-amber-400 w-2.5 h-2.5 z-10'
                        : dot.hasUloq
                          ? 'bg-sky-400 w-2.5 h-2.5 ring-2 ring-amber-300 z-10'
                          : 'bg-sky-400/85 w-2 h-2';

                  return (
                    <span
                      key={dot.id}
                      style={{ left: `${leftPct}%`, top: `${topPct}%` }}
                      className={`absolute -translate-x-1/2 -translate-y-1/2 rounded-full ${colorCls}`}
                    />
                  );
                })}
              </div>

              {/* Stamina & Speedometer */}
              <div className="bg-[#18110c]/88 border border-amber-200/20 rounded-xl px-3.5 py-2.5 min-w-[158px]">
                <div className="flex items-baseline justify-between mb-1.5">
                  <span className="text-[11px] text-amber-100/70">Ot quvvati</span>
                  <span className="font-mono-tabular text-xs font-bold text-amber-200">
                    {hud.speedKmh} km/s
                  </span>
                </div>
                <div className="w-full h-2 rounded-full bg-amber-950/80 overflow-hidden border border-amber-200/15">
                  <div
                    className="h-full bg-amber-400 transition-[width] duration-75"
                    style={{ width: `${Math.round(hud.stamina)}%` }}
                  />
                </div>
                <div className="mt-1.5 text-[11px] text-amber-100/70 truncate max-w-[170px]">
                  {hud.carrierName
                    ? `Uloq: ${hud.carrierName}`
                    : 'Uloq maydon markazida / yerda'}
                </div>
              </div>
            </div>

            {/* Bottom-center: Rhythmic Tortishuv (Tug-of-War) or Speed-Gated Context Prompt */}
            <div className="flex flex-col items-center gap-2">
              {hud.tugActive && (
                <div className="pointer-events-auto bg-[#1a120c]/95 border border-amber-400/50 rounded-xl px-5 py-3 min-w-[280px] sm:min-w-[360px]">
                  <div className="flex items-center justify-between text-xs font-semibold mb-1.5">
                    <span className="text-[#ef635b]">Siz</span>
                    <span className="text-amber-300">
                      Tortishuv · {hud.tugRivalName ?? 'Raqib'}
                    </span>
                    <span className="text-sky-400">Raqib</span>
                  </div>

                  {/* Tug Balance Bar */}
                  <div className="relative w-full h-3 rounded-full bg-[#243242] overflow-hidden border border-amber-200/25">
                    <div
                      className="h-full bg-[#c8322b] transition-[width] duration-75"
                      style={{ width: `${tugPercent}%` }}
                    />
                    <div className="absolute top-0 bottom-0 left-1/2 w-0.5 bg-amber-100/70" />
                  </div>

                  {/* Rhythmic Sweet-Spot Pulse Bar */}
                  <div className="mt-2.5">
                    <div className="flex items-center justify-between text-[11px] mb-1">
                      <span className="text-amber-100/70">Ritm nishoni</span>
                      <span
                        className={`font-semibold ${
                          hud.tugFeedback === 'perfect'
                            ? 'text-emerald-400'
                            : hud.tugFeedback === 'good'
                              ? 'text-amber-300'
                              : hud.tugFeedback === 'miss'
                                ? 'text-rose-400'
                                : 'text-amber-100/65'
                        }`}
                      >
                        {hud.tugFeedback === 'perfect'
                          ? "ZO'R ZARBA!"
                          : hud.tugFeedback === 'good'
                            ? 'YAXSHI!'
                            : hud.tugFeedback === 'miss'
                              ? 'RITMDAN CHIQDI'
                              : 'Markazda SPACE bosing'}
                      </span>
                    </div>
                    <div className="relative w-full h-3.5 rounded-full bg-[#120c08] border border-amber-200/20 overflow-hidden">
                      {/* Center Sweet Spot */}
                      <div
                        className="absolute top-0 bottom-0 bg-amber-400/35 border-x border-amber-300/70"
                        style={{ left: '36%', width: '28%' }}
                      />
                      {/* Moving Pulse Marker */}
                      <div
                        className="absolute top-0.5 bottom-0.5 w-3 -translate-x-1/2 rounded-full bg-amber-300 border border-white/80"
                        style={{ left: `${Math.round(hud.tugRhythmPos * 100)}%` }}
                      />
                    </div>
                  </div>

                  <div className="mt-2.5 flex items-center justify-center gap-2">
                    <button
                      type="button"
                      onClick={() => engineRef.current?.triggerAction()}
                      className="px-5 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 active:scale-95 text-[#1a1109] font-bold text-xs tracking-wide cursor-pointer"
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
                  className={`pointer-events-auto px-5 py-2.5 rounded-lg font-bold text-xs tracking-wide border cursor-pointer ${
                    hud.pickupSpeedOk
                      ? 'bg-emerald-500 hover:bg-emerald-400 text-[#0d1912] border-emerald-200/60'
                      : 'bg-[#382311]/95 text-amber-200 border-amber-400/50'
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
                  className="pointer-events-auto px-5 py-2.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-[#1a1109] font-bold text-xs tracking-wide border border-amber-200/50 cursor-pointer"
                >
                  SPACE — Raqibdan uloqni tortish
                </button>
              )}
            </div>

            {/* Bottom-right: Touch controls for mobile/tablet + desktop control hint */}
            <div className="hidden md:block text-right text-[11px] text-amber-100/65 bg-[#18110c]/75 border border-amber-200/15 rounded-lg px-3 py-2">
              WASD Harakat · Shift Qamchi · Space Olish/Tortish
            </div>

            <div className="flex md:hidden pointer-events-auto items-center gap-1.5">
              <button
                type="button"
                onPointerDown={() => engineRef.current?.setVirtualInput({ left: true })}
                onPointerUp={() => engineRef.current?.setVirtualInput({ left: false })}
                onPointerLeave={() => engineRef.current?.setVirtualInput({ left: false })}
                className="w-11 h-11 rounded-lg bg-[#18110c]/90 border border-amber-200/25 text-amber-100 font-bold"
              >
                ◀
              </button>
              <div className="flex flex-col gap-1.5">
                <button
                  type="button"
                  onPointerDown={() => engineRef.current?.setVirtualInput({ forward: true })}
                  onPointerUp={() => engineRef.current?.setVirtualInput({ forward: false })}
                  onPointerLeave={() => engineRef.current?.setVirtualInput({ forward: false })}
                  className="w-11 h-11 rounded-lg bg-[#18110c]/90 border border-amber-200/25 text-amber-100 font-bold"
                >
                  ▲
                </button>
                <button
                  type="button"
                  onPointerDown={() => engineRef.current?.setVirtualInput({ backward: true })}
                  onPointerUp={() => engineRef.current?.setVirtualInput({ backward: false })}
                  onPointerLeave={() => engineRef.current?.setVirtualInput({ backward: false })}
                  className="w-11 h-11 rounded-lg bg-[#18110c]/90 border border-amber-200/25 text-amber-100 font-bold"
                >
                  ▼
                </button>
              </div>
              <button
                type="button"
                onPointerDown={() => engineRef.current?.setVirtualInput({ right: true })}
                onPointerUp={() => engineRef.current?.setVirtualInput({ right: false })}
                onPointerLeave={() => engineRef.current?.setVirtualInput({ right: false })}
                className="w-11 h-11 rounded-lg bg-[#18110c]/90 border border-amber-200/25 text-amber-100 font-bold"
              >
                ▶
              </button>
              <button
                type="button"
                onPointerDown={() => engineRef.current?.setVirtualInput({ boost: true, forward: true })}
                onPointerUp={() => engineRef.current?.setVirtualInput({ boost: false, forward: false })}
                onPointerLeave={() => engineRef.current?.setVirtualInput({ boost: false, forward: false })}
                className="px-3 h-11 rounded-lg bg-amber-600/90 border border-amber-200/30 text-xs font-bold text-white"
              >
                Qamchi
              </button>
              <button
                type="button"
                onClick={() => engineRef.current?.triggerAction()}
                className="px-3 h-11 rounded-lg bg-[#c8322b] border border-amber-200/30 text-xs font-bold text-white"
              >
                Tortish
              </button>
            </div>
          </div>
        </div>
      )}

      {/* PAUSE MODAL */}
      {hud.phase === 'paused' && (
        <div className="fixed inset-0 z-30 flex items-center justify-center bg-[#120c08]/75 p-4">
          <div className="w-full max-w-sm rounded-2xl bg-[#1f160f] border border-amber-200/25 p-6 text-center">
            <h2 className="font-display text-2xl font-bold text-amber-100">Pauza</h2>
            <p className="mt-1 text-sm text-amber-100/70">
              Hisob: {hud.playerScore} — {hud.rivalScore} · {hud.roundNumber}-davra
            </p>

            <div className="mt-6 flex flex-col gap-2.5">
              <button
                type="button"
                onClick={() => engineRef.current?.resumeGame()}
                className="w-full py-2.5 px-4 rounded-lg bg-[#c8322b] hover:bg-[#dc3c34] text-amber-50 font-semibold text-sm cursor-pointer"
              >
                Davom ettirish
              </button>
              <button
                type="button"
                onClick={() => engineRef.current?.startMatch(difficulty)}
                className="w-full py-2.5 px-4 rounded-lg bg-[#2b1f16] hover:bg-[#38291d] border border-amber-200/20 text-amber-100 font-medium text-sm cursor-pointer"
              >
                Qayta boshlash
              </button>
              <button
                type="button"
                onClick={() => engineRef.current?.returnToTitle()}
                className="w-full py-2.5 px-4 rounded-lg bg-transparent hover:bg-[#2b1f16] text-amber-100/75 font-medium text-sm cursor-pointer"
              >
                Bosh sahifaga qaytish
              </button>
            </div>
          </div>
        </div>
      )}

      {/* GAME OVER / VICTORY MODAL */}
      {hud.phase === 'gameover' && (
        <div className="fixed inset-0 z-30 flex items-center justify-center bg-[#120c08]/80 p-4">
          <div className="w-full max-w-md rounded-2xl bg-[#1f160f] border border-amber-300/30 p-7 text-center">
            <div className="text-xs uppercase tracking-widest text-amber-300/80 mb-1">
              Ko&apos;pkari yakuni
            </div>
            <h2 className="font-display text-3xl font-bold text-amber-100">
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

            <div className="mt-6 flex flex-col sm:flex-row gap-3">
              <button
                type="button"
                onClick={() => engineRef.current?.startMatch(difficulty)}
                className="flex-1 flex items-center justify-center gap-2 py-2.5 px-4 rounded-lg bg-[#c8322b] hover:bg-[#dc3c34] text-amber-50 font-semibold text-sm cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" />
                <span>Yana o&apos;ynash</span>
              </button>
              <button
                type="button"
                onClick={() => engineRef.current?.returnToTitle()}
                className="flex-1 py-2.5 px-4 rounded-lg bg-[#2b1f16] hover:bg-[#38291d] border border-amber-200/20 text-amber-100 font-medium text-sm cursor-pointer"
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
