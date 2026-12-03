import { AnatomicalMuscleSlug, CalisthenicsLadder } from '../types';

export const ANATOMICAL_MUSCLE_LABELS: Record<AnatomicalMuscleSlug, string> = {
  trapezius: 'Trapecio',
  'front-delts': 'Deltoides Anterior',
  'side-delts': 'Deltoides Lateral',
  'rear-delts': 'Deltoides Posterior',
  chest: 'Pecho',
  lats: 'Dorsales',
  'upper-back': 'Espalda Alta',
  serratus: 'Serrato Anterior',
  biceps: 'Bíceps',
  triceps: 'Tríceps',
  forearm: 'Antebrazos',
  abs: 'Abdominales',
  obliques: 'Oblicuos',
  'lower-back': 'Espalda Baja',
  gluteal: 'Glúteos',
  quadriceps: 'Cuádriceps',
  hamstring: 'Isquiotibiales',
  adductors: 'Aductores',
  'hip-flexors': 'Flexores de Cadera',
  calves: 'Gemelos',
  tibialis: 'Tibiales',
};

export const ANATOMICAL_MUSCLE_ORDER: AnatomicalMuscleSlug[] = [
  'trapezius',
  'front-delts',
  'side-delts',
  'rear-delts',
  'chest',
  'lats',
  'upper-back',
  'serratus',
  'biceps',
  'triceps',
  'forearm',
  'abs',
  'obliques',
  'lower-back',
  'gluteal',
  'quadriceps',
  'hamstring',
  'adductors',
  'hip-flexors',
  'calves',
  'tibialis',
];

export const ANATOMICAL_GROUPS: Array<{
  label: string;
  muscles: AnatomicalMuscleSlug[];
}> = [
  { label: 'Pecho', muscles: ['chest', 'serratus'] },
  { label: 'Espalda', muscles: ['trapezius', 'lats', 'upper-back', 'lower-back'] },
  { label: 'Hombros', muscles: ['front-delts', 'side-delts', 'rear-delts'] },
  { label: 'Brazos', muscles: ['biceps', 'triceps', 'forearm'] },
  { label: 'Core', muscles: ['abs', 'obliques', 'hip-flexors'] },
  { label: 'Piernas', muscles: ['gluteal', 'quadriceps', 'hamstring', 'adductors', 'calves', 'tibialis'] },
];

/**
 * Official 7 Calisthenics Progression Ladders from DuarteSantos8/openGym (lib/ladders.js).
 * Ordered from easiest variation to most advanced.
 */
export const CALISTHENICS_LADDERS: CalisthenicsLadder[] = [
  {
    id: 'push-up',
    title: 'Flexiones (Empuje horizontal)',
    subtitle: 'Desde pared e inclinadas hasta flexión arquero y a una mano',
    steps: ['0659', '0493', '3211', '0662', '0283', '3294', '0725'],
  },
  {
    id: 'pull-up',
    title: 'Dominadas (Tirón vertical)',
    subtitle: 'Desde remo invertido y negativas hasta dominada arquero y a un brazo',
    steps: ['0499', '0970', '4725', '1326', '0652', '3293', '0638'],
  },
  {
    id: 'dip',
    title: 'Fondos (Empuje vertical)',
    subtitle: 'Desde fondos en banco hasta paralelas, anillas y fondo coreano',
    steps: ['0129', '0814', '0251', '0677', '3288'],
  },
  {
    id: 'squat',
    title: 'Sentadillas (Pierna unilateral)',
    subtitle: 'Desde sentadilla libre hasta sentadilla pistola completa y shrimp',
    steps: ['1197', '0781', '1762', '2984', '1759', '3366'],
  },
  {
    id: 'hinge',
    title: 'Cadena Posterior y Glúteo',
    subtitle: 'Desde puente de glúteo hasta hip thrust unilateral y curl nórdico',
    steps: ['2471', '2475', '2072', '2071', '7746'],
  },
  {
    id: 'core',
    title: 'Core y Control Abdominal',
    subtitle: 'Desde plancha y hollow hold hasta L-sit y dragon flag',
    steps: ['0463', '1246', '9819', '0472', '3419', '4058'],
  },
  {
    id: 'handstand',
    title: 'Vertical y Flexión en Pino',
    subtitle: 'Desde flexión en pica y caminatas en pared hasta handstand push-up',
    steps: ['2921', '2831', '5234', '3302', '0471'],
  },
];

const GITHUB_RAW_BASE =
  'https://raw.githubusercontent.com/DuarteSantos8/openGym/main/catalogue/media';

export function getExerciseStillUrl(exerciseId: string): string | null {
  if (!/^\d{4,6}$/.test(exerciseId)) return null;
  return `${GITHUB_RAW_BASE}/still/${exerciseId}.webp`;
}

export function getExerciseClipUrl(exerciseId: string): string | null {
  if (!/^\d{4,6}$/.test(exerciseId)) return null;
  return `${GITHUB_RAW_BASE}/clip/${exerciseId}.mp4`;
}
