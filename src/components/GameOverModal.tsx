import { Home, RotateCcw, Trophy } from 'lucide-react';
import { useState } from 'react';
import { ASSETS, OPPONENTS, TROPHIES } from '../game/constants';
import { MatchStats, OpponentId, TrophyId } from '../game/types';

interface GameOverModalProps {
  stats: MatchStats;
  opponentId: OpponentId;
  bestScore: number;
  newlyUnlocked: TrophyId[];
  onPlayAgain: () => void;
  onBackToMenu: () => void;
}

export function GameOverModal({
  stats,
  opponentId,
  bestScore,
  newlyUnlocked,
  onPlayAgain,
  onBackToMenu,
}: GameOverModalProps) {
  const [imgOk, setImgOk] = useState(true);
  const rival = OPPONENTS[opponentId];

  const isWin = stats.barcaGoals > stats.rivalGoals;
  const isDraw = stats.barcaGoals === stats.rivalGoals;

  const headline = isWin
    ? 'Zwycięstwo FC Barcelony!'
    : isDraw
    ? 'Emocjonujący remis!'
    : 'Świetna walka na Camp Nou!';

  const subtext = isWin
    ? 'Trybuny skandują imię Lamine Yamala! Visca el Barça!'
    : isDraw
    ? 'Zabrakło jednego trafienia — następnym razem puchar będzie Twój!'
    : 'Trening czyni mistrza! Zrób więcej zwodów i spróbuj jeszcze raz.';

  const unlockedDefs = TROPHIES.filter((t) => newlyUnlocked.includes(t.id));

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-[#050B16]/85 p-4 backdrop-blur-sm">
      <div className="animate-pop-in w-full max-w-xl rounded-2xl border border-white/15 bg-[#0E1A30] p-6 shadow-2xl">
        <div className="flex flex-col items-center text-center">
          <div className="mb-4 h-24 w-24 overflow-hidden rounded-2xl border border-[#EDBB00]/40 bg-[#081020]">
            {imgOk ? (
              <img
                src={ASSETS.trophyIcon}
                alt="Złoty puchar Camp Nou"
                referrerPolicy="no-referrer"
                onError={() => setImgOk(false)}
                className="h-full w-full object-cover"
              />
            ) : (
              <div className="flex h-full w-full items-center justify-center">
                <Trophy className="h-11 w-11 text-[#EDBB00]" />
              </div>
            )}
          </div>

          <h2 className="font-display text-4xl font-extrabold text-white">
            {headline}
          </h2>
          <p className="mt-1 text-sm text-slate-300">{subtext}</p>

          {/* Final Scoreline */}
          <div className="mt-5 flex items-center gap-4 rounded-xl border border-white/10 bg-[#081020] px-6 py-3">
            <span className="font-display text-2xl font-bold text-[#60A5FA]">
              FC BARCELONA
            </span>
            <span className="font-score text-3xl font-bold text-[#EDBB00]">
              {stats.barcaGoals} : {stats.rivalGoals}
            </span>
            <span className="font-display text-2xl font-bold text-slate-300">
              {rival.shortCode}
            </span>
          </div>
        </div>

        {/* Match Stats Grid */}
        <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
          <div className="rounded-xl border border-white/10 bg-white/5 p-3 text-center">
            <div className="text-xs text-slate-400">Punkty</div>
            <div className="mt-1 font-score text-xl font-bold text-[#EDBB00]">
              {stats.points}
            </div>
          </div>
          <div className="rounded-xl border border-white/10 bg-white/5 p-3 text-center">
            <div className="text-xs text-slate-400">Okienka</div>
            <div className="mt-1 font-score text-xl font-bold text-white">
              {stats.topCornerGoals}
            </div>
          </div>
          <div className="rounded-xl border border-white/10 bg-white/5 p-3 text-center">
            <div className="text-xs text-slate-400">Siatki / Zwody</div>
            <div className="mt-1 font-score text-xl font-bold text-white">
              {stats.nutmegs}
            </div>
          </div>
          <div className="rounded-xl border border-white/10 bg-white/5 p-3 text-center">
            <div className="text-xs text-slate-400">Rekord</div>
            <div className="mt-1 font-score text-xl font-bold text-emerald-400">
              {bestScore}
            </div>
          </div>
        </div>

        {/* Newly Unlocked Trophies */}
        {unlockedDefs.length > 0 && (
          <div className="mt-5 rounded-xl border border-[#EDBB00]/35 bg-[#EDBB00]/10 p-4">
            <p className="text-xs font-bold uppercase tracking-wide text-[#EDBB00]">
              Nowe odblokowane trofea ({unlockedDefs.length})
            </p>
            <div className="mt-2 space-y-1.5">
              {unlockedDefs.map((t) => (
                <div key={t.id} className="text-sm text-white">
                  <strong>{t.title}</strong> —{' '}
                  <span className="text-slate-300">{t.description}</span>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Actions */}
        <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:justify-center">
          <button
            type="button"
            onClick={onPlayAgain}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#EDBB00] px-6 py-3.5 text-base font-extrabold text-[#081020] hover:bg-[#FACC15] transition-colors whitespace-nowrap cursor-pointer"
          >
            <RotateCcw className="h-4 w-4" />
            Zagraj ponownie
          </button>
          <button
            type="button"
            onClick={onBackToMenu}
            className="inline-flex items-center justify-center gap-2 rounded-xl border border-white/15 bg-white/5 px-6 py-3.5 text-base font-semibold text-white hover:bg-white/10 transition-colors whitespace-nowrap cursor-pointer"
          >
            <Home className="h-4 w-4" />
            Wróć do menu
          </button>
        </div>
      </div>
    </div>
  );
}
