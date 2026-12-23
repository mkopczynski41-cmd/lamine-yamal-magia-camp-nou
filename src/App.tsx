import { Home, Play, RotateCcw } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { GameHUD } from './components/GameHUD';
import { GameOverModal } from './components/GameOverModal';
import { TitleScreen } from './components/TitleScreen';
import { TouchControls } from './components/TouchControls';
import { TrophyCabinetModal } from './components/TrophyCabinetModal';
import { PITCH_HEIGHT, PITCH_WIDTH } from './game/constants';
import { CampNouEngine } from './game/engine';
import { soundEngine } from './game/sound';
import { evaluateMatchProgress, loadProgress, saveProgress } from './game/storage';
import {
  DifficultyId,
  GameState,
  HudSnapshot,
  KitId,
  MatchStats,
  OpponentId,
  PlayerProgress,
  TrophyId,
} from './game/types';

const INITIAL_HUD: HudSnapshot = {
  barcaGoals: 0,
  rivalGoals: 0,
  points: 0,
  matchMinute: 0,
  superCharge: 35,
  skillCooldown: 1,
  combo: 0,
  hasBall: true,
  tikiTakaActive: false,
  lastBanner: null,
};

export default function App() {
  const [progress, setProgress] = useState<PlayerProgress>(() => {
    const loaded = loadProgress();
    soundEngine.setMuted(loaded.muted);
    return loaded;
  });

  const [gameState, setGameState] = useState<GameState>('TITLE_MENU');
  const [hud, setHud] = useState<HudSnapshot>(INITIAL_HUD);
  const [finalStats, setFinalStats] = useState<MatchStats | null>(null);
  const [newlyUnlocked, setNewlyUnlocked] = useState<TrophyId[]>([]);
  const [showTrophies, setShowTrophies] = useState(false);
  const [showTouchControls, setShowTouchControls] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return window.matchMedia('(pointer: coarse)').matches;
  });

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const engineRef = useRef<CampNouEngine | null>(null);
  const progressRef = useRef(progress);
  progressRef.current = progress;

  // Initialize CampNouEngine once canvas mounts
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const engine = new CampNouEngine(canvas, {
      onHudUpdate: (snapshot) => setHud(snapshot),
      onStateChange: (nextState) => setGameState(nextState),
      onMatchFinish: (stats) => {
        setFinalStats(stats);
        const { updated, newlyUnlocked: unlocked } = evaluateMatchProgress(
          progressRef.current,
          stats
        );
        setProgress(updated);
        setNewlyUnlocked(unlocked);
      },
    });

    engineRef.current = engine;
    return () => {
      engine.destroy();
      engineRef.current = null;
    };
  }, []);

  const updateProgressField = useCallback(
    <K extends keyof PlayerProgress>(key: K, value: PlayerProgress[K]) => {
      setProgress((prev) => {
        const next = { ...prev, [key]: value };
        saveProgress(next);
        return next;
      });
    },
    []
  );

  const handleToggleMute = useCallback(() => {
    const nextMuted = !progressRef.current.muted;
    soundEngine.setMuted(nextMuted);
    updateProgressField('muted', nextMuted);
  }, [updateProgressField]);

  const handleStartMatch = useCallback(() => {
    const engine = engineRef.current;
    if (!engine) return;
    setFinalStats(null);
    setNewlyUnlocked([]);
    engine.configure(
      progressRef.current.selectedDifficulty,
      progressRef.current.selectedKit,
      progressRef.current.selectedOpponent
    );
    engine.startMatch();
  }, []);

  const handleTogglePause = useCallback(() => {
    const engine = engineRef.current;
    if (!engine) return;
    if (gameState === 'PLAYING') engine.pause();
    else if (gameState === 'PAUSED') engine.resume();
  }, [gameState]);

  const handleBackToMenu = useCallback(() => {
    engineRef.current?.stopToMenu();
    setFinalStats(null);
  }, []);

  const inMatch = gameState !== 'TITLE_MENU';

  return (
    <div className="min-h-screen w-full bg-[#081020] text-slate-50 flex flex-col">
      {!inMatch && (
        <TitleScreen
          progress={progress}
          onSelectDifficulty={(id: DifficultyId) =>
            updateProgressField('selectedDifficulty', id)
          }
          onSelectKit={(id: KitId) => updateProgressField('selectedKit', id)}
          onSelectOpponent={(id: OpponentId) =>
            updateProgressField('selectedOpponent', id)
          }
          onToggleMute={handleToggleMute}
          onStartMatch={handleStartMatch}
          onOpenTrophies={() => setShowTrophies(true)}
        />
      )}

      {/* Active Match Arena (kept mounted so canvas ref is always ready) */}
      <div
        className={`flex min-h-screen w-full flex-col bg-[#081020] ${
          inMatch ? 'flex' : 'hidden'
        }`}
      >
        <GameHUD
          hud={hud}
          gameState={gameState}
          opponentId={progress.selectedOpponent}
          muted={progress.muted}
          showTouchControls={showTouchControls}
          onToggleMute={handleToggleMute}
          onToggleTouchControls={() => setShowTouchControls((v) => !v)}
          onTogglePause={handleTogglePause}
          onTriggerSuper={() => engineRef.current?.triggerSuper304()}
        />

        {/* Pitch Viewport */}
        <main className="relative flex flex-1 flex-col items-center justify-center px-3 py-3 sm:px-6">
          <div className="relative w-full max-w-[1200px] overflow-hidden rounded-2xl border border-white/15 bg-[#0A1628] shadow-2xl">
            <canvas
              ref={canvasRef}
              width={PITCH_WIDTH}
              height={PITCH_HEIGHT}
              className="block aspect-[5/3] w-full cursor-crosshair select-none"
            />

            {/* Goal Celebration Banner */}
            {gameState === 'GOAL_CELEBRATION' && hud.lastBanner && (
              <div className="pointer-events-none absolute inset-0 flex items-center justify-center bg-[#081020]/30 p-4">
                <div
                  className={`animate-pop-in rounded-2xl border-2 px-8 py-5 text-center shadow-2xl ${
                    hud.lastBanner.tone === 'gold'
                      ? 'border-[#EDBB00] bg-[#0B1528]/95'
                      : hud.lastBanner.tone === 'blaugrana'
                      ? 'border-[#60A5FA] bg-[#00356B]/95'
                      : 'border-rose-400 bg-[#2B1220]/95'
                  }`}
                >
                  <div className="font-display text-5xl font-extrabold tracking-wide text-[#EDBB00] sm:text-6xl">
                    {hud.lastBanner.title}
                  </div>
                  <p className="mt-1 text-base font-semibold text-white">
                    {hud.lastBanner.subtitle}
                  </p>
                </div>
              </div>
            )}

            {/* Pause Overlay */}
            {gameState === 'PAUSED' && (
              <div className="absolute inset-0 z-20 flex items-center justify-center bg-[#050B16]/80 p-4 backdrop-blur-sm">
                <div className="animate-pop-in w-full max-w-sm rounded-2xl border border-white/15 bg-[#0E1A30] p-6 text-center shadow-2xl">
                  <h2 className="font-display text-4xl font-extrabold text-white">
                    Przerwa w meczu
                  </h2>
                  <p className="mt-1 text-sm text-slate-300">
                    Złap oddech i wracaj na murawę Camp Nou!
                  </p>
                  <div className="mt-6 flex flex-col gap-3">
                    <button
                      type="button"
                      onClick={() => engineRef.current?.resume()}
                      className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#EDBB00] px-5 py-3 text-base font-extrabold text-[#081020] hover:bg-[#FACC15] transition-colors cursor-pointer"
                    >
                      <Play className="h-4 w-4 fill-current" />
                      Wznów mecz
                    </button>
                    <button
                      type="button"
                      onClick={handleStartMatch}
                      className="inline-flex items-center justify-center gap-2 rounded-xl border border-white/15 bg-white/5 px-5 py-3 text-sm font-semibold text-white hover:bg-white/10 transition-colors cursor-pointer"
                    >
                      <RotateCcw className="h-4 w-4" />
                      Zacznij od nowa
                    </button>
                    <button
                      type="button"
                      onClick={handleBackToMenu}
                      className="inline-flex items-center justify-center gap-2 rounded-xl border border-white/10 px-5 py-3 text-sm font-semibold text-slate-300 hover:bg-white/5 hover:text-white transition-colors cursor-pointer"
                    >
                      <Home className="h-4 w-4" />
                      Wróć do menu
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Subtle single-line controls bar below pitch for desktop */}
          {!showTouchControls && (
            <div className="mt-2.5 flex flex-wrap items-center justify-center gap-x-4 gap-y-1 text-xs text-slate-400">
              <span>WASD / Strzałki: bieg</span>
              <span aria-hidden="true">·</span>
              <span>Lewy klik / E: podkręcony strzał</span>
              <span aria-hidden="true">·</span>
              <span>Spacja: zwód i siatka</span>
              <span aria-hidden="true">·</span>
              <span>Q / Prawy klik: klepka z Pedrim i Lewym</span>
              <span aria-hidden="true">·</span>
              <span className="text-[#EDBB00]">F: Super Strzał 304</span>
            </div>
          )}

          {/* Optional Touch / Tablet Controls */}
          {showTouchControls && (
            <TouchControls
              superReady={hud.superCharge >= 100}
              onMove={(dx, dy) => engineRef.current?.setTouchMove(dx, dy)}
              onShoot={() => engineRef.current?.triggerQuickShot(0.82)}
              onSkill={() => engineRef.current?.triggerSkillMove()}
              onPass={() => engineRef.current?.triggerTikiTakaPass()}
              onSuper={() => engineRef.current?.triggerSuper304()}
            />
          )}
        </main>
      </div>

      {/* End-of-Match Summary Modal */}
      {gameState === 'GAME_OVER' && finalStats && (
        <GameOverModal
          stats={finalStats}
          opponentId={progress.selectedOpponent}
          bestScore={progress.bestScore}
          newlyUnlocked={newlyUnlocked}
          onPlayAgain={handleStartMatch}
          onBackToMenu={handleBackToMenu}
        />
      )}

      {/* Trophy Cabinet Modal */}
      {showTrophies && (
        <TrophyCabinetModal
          progress={progress}
          onClose={() => setShowTrophies(false)}
        />
      )}
    </div>
  );
}
