import { Play, Trophy, Volume2, VolumeX } from 'lucide-react';
import { useState } from 'react';
import { ASSETS, DIFFICULTIES, KITS, OPPONENTS, TROPHIES } from '../game/constants';
import { DifficultyId, KitId, OpponentId, PlayerProgress } from '../game/types';

interface TitleScreenProps {
  progress: PlayerProgress;
  onSelectDifficulty: (id: DifficultyId) => void;
  onSelectKit: (id: KitId) => void;
  onSelectOpponent: (id: OpponentId) => void;
  onToggleMute: () => void;
  onStartMatch: () => void;
  onOpenTrophies: () => void;
}

export function TitleScreen({
  progress,
  onSelectDifficulty,
  onSelectKit,
  onSelectOpponent,
  onToggleMute,
  onStartMatch,
  onOpenTrophies,
}: TitleScreenProps) {
  const [heroLoaded, setHeroLoaded] = useState(true);
  const [cardLoaded, setCardLoaded] = useState(true);

  const selectedDiff = DIFFICULTIES[progress.selectedDifficulty];
  const selectedOpponent = OPPONENTS[progress.selectedOpponent];

  return (
    <div className="relative min-h-screen w-full overflow-x-hidden bg-[#081020] text-slate-50 flex flex-col">
      {/* Stadium backdrop with measured dark scrim for WCAG AA+ contrast */}
      <div className="pointer-events-none fixed inset-0 z-0">
        {heroLoaded ? (
          <img
            src={ASSETS.stadiumBackdrop}
            alt="Stadion Camp Nou o zachodzie słońca"
            referrerPolicy="no-referrer"
            onError={() => setHeroLoaded(false)}
            className="h-full w-full object-cover object-center opacity-45"
          />
        ) : (
          <div className="h-full w-full bg-gradient-to-br from-[#004D98]/40 via-[#081020] to-[#A50044]/40" />
        )}
        <div className="absolute inset-0 bg-gradient-to-r from-[#081020]/95 via-[#081020]/84 to-[#081020]/70" />
        <div className="absolute inset-0 bg-gradient-to-t from-[#081020] via-transparent to-[#081020]/60" />
      </div>

      {/* Minimal Top Bar */}
      <header className="relative z-10 mx-auto flex w-full max-w-6xl items-center justify-between gap-6 px-6 py-5 border-b border-white/10">
        <span className="font-display text-2xl font-extrabold tracking-wide text-white whitespace-nowrap shrink-0">
          MAGIA CAMP NOU
        </span>

        <div className="hidden sm:flex items-center gap-3 text-sm text-slate-300 tabular-nums">
          <span>Rekord: {progress.bestScore} pkt</span>
          <span aria-hidden="true" className="text-slate-500">·</span>
          <span>Gole: {progress.totalGoals}</span>
          <span aria-hidden="true" className="text-slate-500">·</span>
          <span>
            Trofea: {progress.unlockedTrophies.length}/{TROPHIES.length}
          </span>
        </div>

        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={onOpenTrophies}
            className="inline-flex items-center gap-2 rounded-lg border border-white/15 bg-white/5 px-4 py-2 text-sm font-semibold text-slate-100 hover:bg-white/10 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Trophy className="h-4 w-4 text-[#EDBB00]" />
            Trofea
          </button>
          <button
            type="button"
            onClick={onToggleMute}
            aria-label={progress.muted ? 'Włącz dźwięk' : 'Wycisz dźwięk'}
            className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-white/15 bg-white/5 text-slate-100 hover:bg-white/10 transition-colors cursor-pointer"
          >
            {progress.muted ? (
              <VolumeX className="h-4 w-4 text-slate-400" />
            ) : (
              <Volume2 className="h-4 w-4 text-[#EDBB00]" />
            )}
          </button>
        </div>
      </header>

      {/* Main Content Split */}
      <main className="relative z-10 mx-auto grid w-full max-w-6xl flex-1 grid-cols-1 items-center gap-10 px-6 py-8 lg:grid-cols-12 lg:py-10">
        {/* Left: Game Setup & Primary Action */}
        <div className="lg:col-span-7 flex flex-col gap-6">
          <div>
            <p className="text-sm font-semibold tracking-wide text-[#EDBB00]">
              FC Barcelona · Numer 10 · {selectedOpponent.stadiumNote}
            </p>
            <h1 className="mt-2 font-display text-5xl font-extrabold leading-[1.02] tracking-tight text-white sm:text-6xl text-balance">
              Lamine Yamal: Magia Camp Nou
            </h1>
            <p className="mt-3 max-w-xl text-base leading-relaxed text-slate-300">
              Wejdź na murawę jako Lamine Yamal! Rób zwody, graj klepki Tiki-Taka z Pedrim
              i Lewandowskim, a potem podkręcaj piłkę w samo okienko bramki.
            </p>
          </div>

          {/* Match Configuration Controls */}
          <div className="space-y-5 rounded-xl border border-white/10 bg-[#0E1A30]/85 p-5 backdrop-blur-sm">
            {/* Difficulty */}
            <div>
              <div className="mb-2 flex items-baseline justify-between gap-4">
                <span className="text-sm font-semibold text-slate-200">
                  Poziom trudności
                </span>
                <span className="text-xs text-slate-400">{selectedDiff.subtitle}</span>
              </div>
              <div className="grid grid-cols-3 gap-2">
                {(Object.keys(DIFFICULTIES) as DifficultyId[]).map((id) => {
                  const cfg = DIFFICULTIES[id];
                  const active = progress.selectedDifficulty === id;
                  return (
                    <button
                      key={id}
                      type="button"
                      onClick={() => onSelectDifficulty(id)}
                      className={`rounded-lg px-3 py-2.5 text-sm font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                        active
                          ? 'bg-[#004D98] text-white ring-2 ring-[#EDBB00]'
                          : 'bg-white/5 text-slate-300 hover:bg-white/10 hover:text-white'
                      }`}
                    >
                      {cfg.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Rival */}
            <div>
              <span className="mb-2 block text-sm font-semibold text-slate-200">
                Rywal w meczu
              </span>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                {(Object.keys(OPPONENTS) as OpponentId[]).map((id) => {
                  const opp = OPPONENTS[id];
                  const active = progress.selectedOpponent === id;
                  return (
                    <button
                      key={id}
                      type="button"
                      onClick={() => onSelectOpponent(id)}
                      className={`flex items-center justify-center gap-2 rounded-lg px-3 py-2.5 text-sm font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                        active
                          ? 'bg-[#A50044] text-white ring-2 ring-[#EDBB00]'
                          : 'bg-white/5 text-slate-300 hover:bg-white/10 hover:text-white'
                      }`}
                    >
                      <span
                        className="inline-block h-3 w-3 rounded-sm border border-white/40 shrink-0"
                        style={{ backgroundColor: opp.jerseyPrimary }}
                      />
                      <span className="truncate">{opp.name}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Barça Kit */}
            <div>
              <span className="mb-2 block text-sm font-semibold text-slate-200">
                Strój Lamine Yamala (#10)
              </span>
              <div className="grid grid-cols-3 gap-2">
                {(Object.keys(KITS) as KitId[]).map((id) => {
                  const kit = KITS[id];
                  const active = progress.selectedKit === id;
                  return (
                    <button
                      key={id}
                      type="button"
                      onClick={() => onSelectKit(id)}
                      className={`flex items-center justify-center gap-2 rounded-lg px-3 py-2.5 text-sm font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                        active
                          ? 'bg-slate-800 text-white ring-2 ring-[#EDBB00]'
                          : 'bg-white/5 text-slate-300 hover:bg-white/10 hover:text-white'
                      }`}
                    >
                      <span
                        className="inline-flex h-3.5 w-3.5 overflow-hidden rounded-sm border border-white/30 shrink-0"
                      >
                        <span className="w-1/2 h-full" style={{ backgroundColor: kit.primary }} />
                        <span className="w-1/2 h-full" style={{ backgroundColor: kit.secondary }} />
                      </span>
                      <span className="truncate">{kit.name.split(' ')[0]}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Primary Play Action */}
          <div className="flex flex-wrap items-center gap-4">
            <button
              type="button"
              onClick={onStartMatch}
              className="inline-flex items-center justify-center gap-3 rounded-xl bg-[#EDBB00] px-8 py-4 text-lg font-extrabold text-[#081020] shadow-lg shadow-[#EDBB00]/20 hover:bg-[#FACC15] active:scale-[0.98] transition-all whitespace-nowrap cursor-pointer"
            >
              <Play className="h-5 w-5 fill-current" />
              Rozpocznij mecz
            </button>

            <span className="text-sm text-slate-300">
              Czas meczu: 90 minut boiskowych (90 s) · Szczęsny #25 w bramce
            </span>
          </div>
        </div>

        {/* Right: Yamal #10 Showcase & Clean Controls Guide */}
        <div className="lg:col-span-5 flex flex-col gap-4">
          <div className="relative overflow-hidden rounded-2xl border border-white/15 bg-[#0E1A30] shadow-2xl">
            <div className="aspect-[4/4.6] w-full overflow-hidden">
              {cardLoaded ? (
                <img
                  src={ASSETS.yamalCard}
                  alt="Lamine Yamal z numerem 10 w koszulce FC Barcelony"
                  referrerPolicy="no-referrer"
                  onError={() => setCardLoaded(false)}
                  className="h-full w-full object-cover object-top"
                />
              ) : (
                <div className="flex h-full w-full items-center justify-center bg-gradient-to-b from-[#004D98] to-[#A50044]">
                  <span className="font-display text-8xl font-extrabold text-[#EDBB00]">
                    10
                  </span>
                </div>
              )}
            </div>
            <div className="bg-gradient-to-t from-[#081020] via-[#081020]/95 to-transparent px-5 py-4">
              <div className="flex items-baseline justify-between gap-2">
                <span className="font-display text-2xl font-bold text-white">
                  Lamine Yamal #10
                </span>
                <span className="text-xs font-semibold text-[#EDBB00]">
                  Prawy skrzydłowy · Rocafonda 304
                </span>
              </div>
              <div className="mt-3 grid grid-cols-2 gap-x-4 gap-y-2 border-t border-white/10 pt-3 text-xs text-slate-300">
                <div>
                  <strong className="text-white">WASD / Strzałki</strong> — Bieg
                </div>
                <div>
                  <strong className="text-white">Mysz lub E</strong> — Strzał z rotacją
                </div>
                <div>
                  <strong className="text-white">Spacja</strong> — Zwód / Siatka
                </div>
                <div>
                  <strong className="text-white">Q / Prawy klik</strong> — Klepka
                </div>
                <div className="col-span-2 text-[#EDBB00]">
                  <strong>F</strong> — Super Strzał 304 (gdy pasek mocy = 100%)
                </div>
              </div>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
