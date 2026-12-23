import { MatchStats, PlayerProgress, TrophyId } from './types';

const STORAGE_KEY = 'yamal_camp_nou_progress_v1';

const DEFAULT_PROGRESS: PlayerProgress = {
  bestScore: 0,
  totalGoals: 0,
  matchesWon: 0,
  unlockedTrophies: [],
  selectedDifficulty: 'mlodzik',
  selectedKit: 'blaugrana',
  selectedOpponent: 'madryt',
  muted: false,
};

export function loadProgress(): PlayerProgress {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return { ...DEFAULT_PROGRESS };
    const parsed = JSON.parse(raw) as Partial<PlayerProgress>;
    return {
      ...DEFAULT_PROGRESS,
      ...parsed,
      unlockedTrophies: Array.isArray(parsed.unlockedTrophies)
        ? parsed.unlockedTrophies
        : [],
    };
  } catch {
    return { ...DEFAULT_PROGRESS };
  }
}

export function saveProgress(progress: PlayerProgress): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(progress));
  } catch {
    // Ignore storage quota or private browsing errors
  }
}

export function evaluateMatchProgress(
  current: PlayerProgress,
  stats: MatchStats
): { updated: PlayerProgress; newlyUnlocked: TrophyId[] } {
  const unlocked = new Set<TrophyId>(current.unlockedTrophies);
  const newlyUnlocked: TrophyId[] = [];

  const grant = (id: TrophyId) => {
    if (!unlocked.has(id)) {
      unlocked.add(id);
      newlyUnlocked.push(id);
    }
  };

  if (stats.barcaGoals >= 1) grant('pierwszy_gol');
  if (stats.barcaGoals >= 3) grant('hat_trick');
  if (stats.topCornerGoals >= 1) grant('krol_okienek');
  if (stats.nutmegs >= 3) grant('mistrz_siatki');
  if (stats.tikiTakaGoals >= 1) grant('tiki_taka');
  if (stats.superGoals >= 1) grant('super_304');

  const updated: PlayerProgress = {
    ...current,
    bestScore: Math.max(current.bestScore, stats.points),
    totalGoals: current.totalGoals + stats.barcaGoals,
    matchesWon:
      current.matchesWon + (stats.barcaGoals > stats.rivalGoals ? 1 : 0),
    unlockedTrophies: Array.from(unlocked),
  };

  saveProgress(updated);
  return { updated, newlyUnlocked };
}
