import { CheckCircle2, Crown, Flame, Lock, Target, Trophy, Users, X, Zap } from 'lucide-react';
import { TROPHIES } from '../game/constants';
import { PlayerProgress, TrophyDefinition } from '../game/types';

interface TrophyCabinetModalProps {
  progress: PlayerProgress;
  onClose: () => void;
}

function TrophyGlyph({ icon, unlocked }: { icon: TrophyDefinition['icon']; unlocked: boolean }) {
  const cls = `h-5 w-5 ${unlocked ? 'text-[#EDBB00]' : 'text-slate-500'}`;
  switch (icon) {
    case 'flame':
      return <Flame className={cls} />;
    case 'target':
      return <Target className={cls} />;
    case 'zap':
      return <Zap className={cls} />;
    case 'users':
      return <Users className={cls} />;
    case 'crown':
      return <Crown className={cls} />;
    default:
      return <Trophy className={cls} />;
  }
}

export function TrophyCabinetModal({ progress, onClose }: TrophyCabinetModalProps) {
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#050B16]/85 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label="Gablotka trofeów Camp Nou"
    >
      <div className="animate-pop-in w-full max-w-2xl rounded-2xl border border-white/15 bg-[#0E1A30] p-6 shadow-2xl">
        <div className="flex items-start justify-between gap-4 border-b border-white/10 pb-4">
          <div>
            <h2 className="font-display text-3xl font-extrabold text-white">
              Gablotka trofeów Camp Nou
            </h2>
            <p className="mt-1 text-sm text-slate-300 tabular-nums">
              Zdobyte: {progress.unlockedTrophies.length}/{TROPHIES.length} · Wygrane mecze:{' '}
              {progress.matchesWon} · Łącznie goli: {progress.totalGoals}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Zamknij gablotkę"
            className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-white/15 bg-white/5 text-slate-200 hover:bg-white/10 transition-colors cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2">
          {TROPHIES.map((trophy) => {
            const unlocked = progress.unlockedTrophies.includes(trophy.id);
            return (
              <div
                key={trophy.id}
                className={`rounded-xl border p-4 transition-colors ${
                  unlocked
                    ? 'border-[#EDBB00]/45 bg-[#132544]'
                    : 'border-white/10 bg-[#0A1324]'
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <div
                      className={`flex h-10 w-10 items-center justify-center rounded-lg ${
                        unlocked ? 'bg-[#EDBB00]/15' : 'bg-white/5'
                      }`}
                    >
                      <TrophyGlyph icon={trophy.icon} unlocked={unlocked} />
                    </div>
                    <div>
                      <h3 className="text-sm font-bold text-white">{trophy.title}</h3>
                      <div className="mt-0.5 flex items-center gap-1.5 text-xs">
                        {unlocked ? (
                          <>
                            <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" />
                            <span className="font-semibold text-emerald-300">Zdobyte</span>
                          </>
                        ) : (
                          <>
                            <Lock className="h-3.5 w-3.5 text-slate-500" />
                            <span className="text-slate-400">Do zdobycia</span>
                          </>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
                <p className="mt-2.5 text-xs leading-relaxed text-slate-300">
                  {trophy.description}
                </p>
              </div>
            );
          })}
        </div>

        <div className="mt-6 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl bg-[#004D98] px-5 py-2.5 text-sm font-bold text-white hover:bg-[#005BB5] transition-colors cursor-pointer"
          >
            Zamknij
          </button>
        </div>
      </div>
    </div>
  );
}
