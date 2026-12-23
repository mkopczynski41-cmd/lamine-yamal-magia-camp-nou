export type GameState =
  | 'TITLE_MENU'
  | 'PLAYING'
  | 'PAUSED'
  | 'GOAL_CELEBRATION'
  | 'GAME_OVER';

export type DifficultyId = 'mlodzik' | 'gwiazda' | 'mistrz';

export type KitId = 'blaugrana' | 'nocny' | 'zloty';

export type OpponentId = 'madryt' | 'monachium' | 'paryz';

export type TrophyId =
  | 'pierwszy_gol'
  | 'hat_trick'
  | 'krol_okienek'
  | 'mistrz_siatki'
  | 'tiki_taka'
  | 'super_304';

export interface DifficultyConfig {
  id: DifficultyId;
  label: string;
  subtitle: string;
  defenderCount: number;
  defenderSpeed: number;
  keeperSpeed: number;
  keeperReaction: number;
  scoreMultiplier: number;
  matchSeconds: number;
}

export interface KitConfig {
  id: KitId;
  name: string;
  primary: string;
  secondary: string;
  shorts: string;
  numberColor: string;
  accent: string;
}

export interface OpponentConfig {
  id: OpponentId;
  name: string;
  shortCode: string;
  jerseyPrimary: string;
  jerseySecondary: string;
  shorts: string;
  numberColor: string;
  stadiumNote: string;
}

export interface TrophyDefinition {
  id: TrophyId;
  title: string;
  description: string;
  icon: 'ball' | 'flame' | 'target' | 'zap' | 'users' | 'crown';
}

export interface MatchStats {
  barcaGoals: number;
  rivalGoals: number;
  points: number;
  topCornerGoals: number;
  nutmegs: number;
  tikiTakaGoals: number;
  superGoals: number;
  shotsOnTarget: number;
  bestCombo: number;
}

export interface HudSnapshot {
  barcaGoals: number;
  rivalGoals: number;
  points: number;
  matchMinute: number;
  superCharge: number; // 0..100
  skillCooldown: number; // 0..1 (1 = ready)
  combo: number;
  hasBall: boolean;
  tikiTakaActive: boolean;
  lastBanner: {
    title: string;
    subtitle: string;
    tone: 'gold' | 'blaugrana' | 'rival';
  } | null;
}

export interface PlayerProgress {
  bestScore: number;
  totalGoals: number;
  matchesWon: number;
  unlockedTrophies: TrophyId[];
  selectedDifficulty: DifficultyId;
  selectedKit: KitId;
  selectedOpponent: OpponentId;
  muted: boolean;
}
