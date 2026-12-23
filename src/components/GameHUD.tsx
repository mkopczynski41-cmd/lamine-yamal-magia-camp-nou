import { Gamepad2, Pause, Play, Volume2, VolumeX, Zap } from 'lucide-react';
import { OPPONENTS } from '../game/constants';
import { GameState, HudSnapshot, OpponentId } from '../game/types';

interface GameHUDProps {
  hud: HudSnapshot;
  gameState: GameState;
  opponentId: OpponentId;
  muted: boolean;
  showTouchControls: boolean;
  onToggleMute: () => void;
  onToggleTouchControls: () => void;
  onTogglePause: () => void;
  onTriggerSuper: () => void;
}

export function GameHUD({
  hud,
  gameState,
  opponentId,
  muted,
  showTouchControls,
  onToggleMute,
  onToggleTouchControls,
  onTogglePause,
  onTriggerSuper,
}: GameHUDProps) {
  const rival = OPPONENTS[opponentId];
  const superReady = hud.superCharge >= 100;

  return (
    <header className="w-full border-b border-white/10 bg-[#0B1528] px-4 py-2.5">
      <div className="mx-auto flex max-w-[1240px] flex-wrap items-center justify-between gap-3">
        {/* Left: Broadcast Scoreboard */}
        <div className="flex items-center gap-3 sm:gap-5">
          <div className="flex items-center overflow-hidden rounded-lg border border-white/15 bg-[#11203B] text-sm font-bold">
            <span className="bg-[#004D98] px-2.5 py-1.5 font-display text-base tracking-wide text-white">
              FCB
            </span>
            <span className="font-score px-3 py-1.5 text-lg text-[#EDBB00]">
              {hud.barcaGoals} - {hud.rivalGoals}
            </span>
            <span
              className="px-2.5 py-1.5 font-display text-base tracking-wide"
              style={{
                backgroundColor: rival.jerseyPrimary,
                color: rival.numberColor,
              }}
            >
              {rival.shortCode}
            </span>
          </div>

          <div className="flex items-center gap-3 text-sm tabular-nums">
            <span className="font-score text-base font-bold text-white">
              {String(hud.matchMinute).padStart(2, '0')}&apos;
            </span>
            <span aria-hidden="true" className="text-slate-600">·</span>
            <span className="text-slate-300">
              Punkty: <strong className="font-score text-white">{hud.points}</strong>
            </span>
            {hud.combo >= 2 && (
              <>
                <span aria-hidden="true" className="text-slate-600">·</span>
                <span className="font-semibold text-[#EDBB00]">
                  Seria x{hud.combo}
                </span>
              </>
            )}
          </div>
        </div>

        {/* Center: Super 304 Meter & Skill Status */}
        <div className="flex items-center gap-4">
          <button
            type="button"
            onClick={onTriggerSuper}
            disabled={!superReady}
            className={`flex items-center gap-2.5 rounded-lg border px-3 py-1.5 text-xs font-bold transition-all whitespace-nowrap ${
              superReady
                ? 'border-[#EDBB00] bg-[#EDBB00] text-[#081020] shadow-md shadow-[#EDBB00]/30 hover:bg-[#FACC15] cursor-pointer'
                : 'border-white/10 bg-[#11203B] text-slate-300 cursor-default'
            }`}
          >
            <Zap className="h-3.5 w-3.5 shrink-0" />
            <span>{superReady ? 'F — SUPER 304 GOTOWY!' : 'MOC 304'}</span>
            {!superReady && (
              <div className="h-2 w-20 overflow-hidden rounded-full bg-slate-800">
                <div
                  className="h-full bg-gradient-to-r from-[#004D98] via-[#A50044] to-[#EDBB00] transition-all duration-150"
                  style={{ width: `${hud.superCharge}%` }}
                />
              </div>
            )}
            {!superReady && (
              <span className="font-score text-[11px] text-slate-300">
                {hud.superCharge}%
              </span>
            )}
          </button>

          <div className="hidden md:flex items-center gap-2 text-xs text-slate-300">
            <span>Zwód:</span>
            <div className="h-2 w-14 overflow-hidden rounded-full bg-slate-800">
              <div
                className={`h-full transition-all duration-100 ${
                  hud.skillCooldown >= 0.99 ? 'bg-emerald-400' : 'bg-sky-400'
                }`}
                style={{ width: `${Math.round(hud.skillCooldown * 100)}%` }}
              />
            </div>
            <span className="font-semibold text-white">
              {hud.skillCooldown >= 0.99 ? 'Gotowy' : 'Ładowanie'}
            </span>
          </div>

          {hud.tikiTakaActive && (
            <span className="hidden lg:inline text-xs font-bold text-sky-300">
              Bonus Tiki-Taka aktywny
            </span>
          )}
        </div>

        {/* Right: Utility Actions */}
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onToggleTouchControls}
            aria-label="Przełącz przyciski ekranowe"
            title="Przyciski ekranowe (tablet / mysz)"
            className={`inline-flex h-9 items-center gap-1.5 rounded-lg border px-3 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
              showTouchControls
                ? 'border-[#EDBB00] bg-[#EDBB00]/15 text-[#EDBB00]'
                : 'border-white/15 bg-white/5 text-slate-300 hover:bg-white/10 hover:text-white'
            }`}
          >
            <Gamepad2 className="h-4 w-4" />
            <span className="hidden sm:inline">Pad</span>
          </button>

          <button
            type="button"
            onClick={onToggleMute}
            aria-label={muted ? 'Włącz dźwięk' : 'Wycisz dźwięk'}
            className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-white/15 bg-white/5 text-slate-200 hover:bg-white/10 transition-colors cursor-pointer"
          >
            {muted ? (
              <VolumeX className="h-4 w-4 text-slate-400" />
            ) : (
              <Volume2 className="h-4 w-4 text-[#EDBB00]" />
            )}
          </button>

          <button
            type="button"
            onClick={onTogglePause}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-white/15 bg-white/5 px-3 text-xs font-semibold text-white hover:bg-white/10 transition-colors whitespace-nowrap cursor-pointer"
          >
            {gameState === 'PAUSED' ? (
              <>
                <Play className="h-3.5 w-3.5 fill-current" />
                Wznów
              </>
            ) : (
              <>
                <Pause className="h-3.5 w-3.5" />
                Pauza
              </>
            )}
          </button>
        </div>
      </div>
    </header>
  );
}
