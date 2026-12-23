import {
  DifficultyConfig,
  DifficultyId,
  KitConfig,
  KitId,
  OpponentConfig,
  OpponentId,
  TrophyDefinition,
} from './types';

export const PITCH_WIDTH = 1200;
export const PITCH_HEIGHT = 720;

export const FIELD_MARGIN_X = 76;
export const FIELD_MARGIN_Y = 60;
export const FIELD_LEFT = FIELD_MARGIN_X;
export const FIELD_RIGHT = PITCH_WIDTH - FIELD_MARGIN_X;
export const FIELD_TOP = FIELD_MARGIN_Y;
export const FIELD_BOTTOM = PITCH_HEIGHT - FIELD_MARGIN_Y;
export const FIELD_W = FIELD_RIGHT - FIELD_LEFT;
export const FIELD_H = FIELD_BOTTOM - FIELD_TOP;

export const GOAL_HEIGHT = 186;
export const GOAL_DEPTH = 48;
export const GOAL_TOP = PITCH_HEIGHT / 2 - GOAL_HEIGHT / 2;
export const GOAL_BOTTOM = PITCH_HEIGHT / 2 + GOAL_HEIGHT / 2;

export const ASSETS = {
  stadiumBackdrop: '/src/assets/images/hero_camp_nou_backdrop_1797713004704.jpg',
  yamalCard: '/src/assets/images/yamal_player_card_ten_1797713566650.jpg',
  trophyIcon: '/src/assets/images/trophy_camp_nou_1797713005064.jpg',
} as const;

export const DIFFICULTIES: Record<DifficultyId, DifficultyConfig> = {
  mlodzik: {
    id: 'mlodzik',
    label: 'Młodzik',
    subtitle: 'Idealny na start · 3 obrońców',
    defenderCount: 3,
    defenderSpeed: 158,
    keeperSpeed: 185,
    keeperReaction: 0.72,
    scoreMultiplier: 1,
    matchSeconds: 90,
  },
  gwiazda: {
    id: 'gwiazda',
    label: 'Gwiazda',
    subtitle: 'Szybka gra · 4 obrońców',
    defenderCount: 4,
    defenderSpeed: 196,
    keeperSpeed: 235,
    keeperReaction: 0.86,
    scoreMultiplier: 1.5,
    matchSeconds: 90,
  },
  mistrz: {
    id: 'mistrz',
    label: 'Mistrz',
    subtitle: 'Liga Mistrzów · 5 obrońców',
    defenderCount: 5,
    defenderSpeed: 232,
    keeperSpeed: 278,
    keeperReaction: 0.96,
    scoreMultiplier: 2,
    matchSeconds: 90,
  },
};

export const KITS: Record<KitId, KitConfig> = {
  blaugrana: {
    id: 'blaugrana',
    name: 'Blaugrana Domowy',
    primary: '#004D98',
    secondary: '#A50044',
    shorts: '#00356B',
    numberColor: '#EDBB00',
    accent: '#EDBB00',
  },
  nocny: {
    id: 'nocny',
    name: 'Czarny Wyjazdowy',
    primary: '#111827',
    secondary: '#A50044',
    shorts: '#0F172A',
    numberColor: '#F8FAFC',
    accent: '#004D98',
  },
  zloty: {
    id: 'zloty',
    name: 'Złoty 304 Specjalny',
    primary: '#D9A700',
    secondary: '#0F2557',
    shorts: '#0F2557',
    numberColor: '#0B1324',
    accent: '#FDE047',
  },
};

export const OPPONENTS: Record<OpponentId, OpponentConfig> = {
  madryt: {
    id: 'madryt',
    name: 'Królewscy Madryt',
    shortCode: 'MAD',
    jerseyPrimary: '#F8FAFC',
    jerseySecondary: '#CBD5E1',
    shorts: '#E2E8F0',
    numberColor: '#1E293B',
    stadiumNote: 'El Clásico na Camp Nou',
  },
  monachium: {
    id: 'monachium',
    name: 'Bawaria Monachium',
    shortCode: 'MON',
    jerseyPrimary: '#DC2626',
    jerseySecondary: '#991B1B',
    shorts: '#7F1D1D',
    numberColor: '#FFFFFF',
    stadiumNote: 'Wieczór Ligi Mistrzów',
  },
  paryz: {
    id: 'paryz',
    name: 'Paryż Gwiazdy',
    shortCode: 'PAR',
    jerseyPrimary: '#1E3A8A',
    jerseySecondary: '#EF4444',
    shorts: '#172554',
    numberColor: '#FFFFFF',
    stadiumNote: 'Wielki Ćwierćfinał',
  },
};

export const TROPHIES: TrophyDefinition[] = [
  {
    id: 'pierwszy_gol',
    title: 'Debiut na Camp Nou',
    description: 'Zdobądź swoją pierwszą bramkę jako Lamine Yamal #10.',
    icon: 'ball',
  },
  {
    id: 'hat_trick',
    title: 'Hat-trick Mistrza',
    description: 'Strzel co najmniej 3 gole w jednym meczu.',
    icon: 'flame',
  },
  {
    id: 'krol_okienek',
    title: 'Król Okienek',
    description: 'Posłij podkręcony strzał w samo okienko bramki.',
    icon: 'target',
  },
  {
    id: 'mistrz_siatki',
    title: 'Magik Dryblingu',
    description: 'Omiń zwodem (Spacja) 3 obrońców w jednym meczu.',
    icon: 'zap',
  },
  {
    id: 'tiki_taka',
    title: 'Szkoła La Masia',
    description: 'Strzel gola zaraz po klepce Tiki-Taka z Pedrim lub Lewandowskim.',
    icon: 'users',
  },
  {
    id: 'super_304',
    title: 'Legenda 304',
    description: 'Zdobądź bramkę złotym Super Strzałem 304.',
    icon: 'crown',
  },
];
