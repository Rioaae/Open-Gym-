export type OpenGymSubView =
  | 'resumen'
  | 'entreno'
  | 'rutinas'
  | 'ejercicios'
  | 'musculos'
  | 'progreso';

export type SplitCategory = 'Empuje' | 'Tirón' | 'Pierna' | 'Torso' | 'Full Body' | 'Core';

export type SetType = 'normal' | 'warmup' | 'drop' | 'restpause';

export type BarbellType = 'olympic' | 'ez' | 'trap' | 'smith';

export type ExerciseVenue = 'no_equipment' | 'home_adaptable' | 'gym';

export type ExerciseGender = 'unisex' | 'male' | 'female';

export type AnatomicalMuscleSlug =
  | 'trapezius'
  | 'front-delts'
  | 'side-delts'
  | 'rear-delts'
  | 'chest'
  | 'lats'
  | 'upper-back'
  | 'serratus'
  | 'biceps'
  | 'triceps'
  | 'forearm'
  | 'abs'
  | 'obliques'
  | 'lower-back'
  | 'gluteal'
  | 'quadriceps'
  | 'hamstring'
  | 'adductors'
  | 'hip-flexors'
  | 'calves'
  | 'tibialis';

export type MuscleGroup =
  | 'Pecho'
  | 'Espalda'
  | 'Hombros'
  | 'Cuádriceps'
  | 'Isquiotibiales'
  | 'Glúteos'
  | 'Bíceps'
  | 'Tríceps'
  | 'Antebrazos'
  | 'Gemelos'
  | 'Core'
  | 'Cardio'
  | 'Cuerpo Completo'
  | 'Cuello';

export interface ExerciseLibraryItem {
  id: string;
  name: string;
  enName?: string;
  muscleGroup: MuscleGroup;
  target: string;
  bodyPart: string;
  equipment: string;
  category: string;
  venue?: ExerciseVenue;
  gender?: ExerciseGender;
  primaryMuscles?: AnatomicalMuscleSlug[];
  muscles?: AnatomicalMuscleSlug[];
  secondaryMuscles: string[];
  instructions: string[];
  isCustom?: boolean;
}

export interface BodyPathsView {
  vb: string;
  p: Record<string, string[]>;
}

export interface BodyPathsData {
  male: { front: BodyPathsView; back: BodyPathsView };
  female: { front: BodyPathsView; back: BodyPathsView };
}

export interface CalisthenicsLadder {
  id: string;
  title: string;
  subtitle: string;
  steps: string[];
}

export interface RoutineExercise {
  id: string;
  exerciseId: string;
  name: string;
  muscleGroup: MuscleGroup;
  equipment?: string;
  targetSets: number;
  targetReps: string;
  suggestedWeightKg: number;
  restSeconds: number;
}

export interface Routine {
  id: string;
  name: string;
  split: SplitCategory;
  scheduledDay: string;
  estimatedMinutes: number;
  intensity: 'Alta' | 'Media' | 'Recuperación';
  notes?: string;
  exercises: RoutineExercise[];
}

export interface StarterPlan {
  id: string;
  source?: 'starter' | 'opengym';
  title: string;
  level: 'Principiante' | 'Intermedio' | 'Avanzado';
  goal?: string;
  venue?: 'Gimnasio' | 'En Casa';
  daysPerWeek: number;
  mode: 'Semanal' | 'Rotación';
  durationMinutes?: number;
  tags?: string[];
  description: string;
  routines: Routine[];
}

export type WeekdayIndex = 0 | 1 | 2 | 3 | 4 | 5 | 6;

export type TrainingScheduleMode = 'fixed' | 'rotation';

export interface WeeklyScheduleState {
  mode: TrainingScheduleMode;
  days: Record<WeekdayIndex, string[]>;
  rotationOrder: string[];
  rotationCursor: number;
}

export interface LoggedSet {
  id: string;
  type: SetType;
  weightKg: number;
  reps: number;
  rpe: number;
  completed: boolean;
}

export interface LoggedExercise {
  id: string;
  exerciseId: string;
  name: string;
  muscleGroup: MuscleGroup;
  equipment?: string;
  targetReps: string;
  restSeconds: number;
  sets: LoggedSet[];
}

export interface ActiveSession {
  id: string;
  routineId: string | null;
  routineName: string;
  split: SplitCategory;
  startedAt: string;
  elapsedSeconds: number;
  isRunning: boolean;
  notes: string;
  exercises: LoggedExercise[];
}

export interface WorkoutSession {
  id: string;
  routineId: string | null;
  routineName: string;
  split: SplitCategory;
  date: string; // YYYY-MM-DD
  completedAt: string; // ISO
  durationMinutes: number;
  totalVolumeKg: number;
  completedSets: number;
  prsAchieved: number;
  notes?: string;
  exercises: LoggedExercise[];
}

export interface PersonalRecord {
  exerciseId: string;
  exerciseName: string;
  muscleGroup: MuscleGroup;
  bestWeightKg: number;
  repsAtBest: number;
  estimated1RM: number;
  achievedDate: string;
}

export interface BodyMetric {
  id: string;
  date: string; // YYYY-MM-DD
  weightKg: number;
  bodyFatPct?: number;
  waistCm?: number;
  notes?: string;
}

export interface GymCheckIn {
  id: string;
  date: string; // YYYY-MM-DD
  timestamp: string; // ISO
  gymName: string;
}

export interface DayActivityPoint {
  date: string;
  dayLabel: string;
  volumeKg: number;
  sessionsCount: number;
  isToday: boolean;
}

export interface HeatmapDay {
  date: string;
  volumeKg: number;
  durationMinutes: number;
  sessionsCount: number;
  intensityLevel: 0 | 1 | 2 | 3 | 4;
}

export interface MuscleRecoveryItem {
  muscleGroup: MuscleGroup;
  setsLast7Days: number;
  volumeLast7Days: number;
  hoursSinceLast: number | null;
  status: 'recuperando' | 'listo' | 'sin_entrenar';
}

export interface PlateLoadingResult {
  barWeightKg: number;
  targetWeightKg: number;
  perSideKg: number;
  platesPerSide: number[];
  totalLoadedKg: number;
  remainderKg: number;
}

export interface WarmupStep {
  label: string;
  percent: number;
  weightKg: number;
  reps: string;
}

export interface StructuralBalanceItem {
  id: string;
  label: string;
  exerciseName: string;
  targetPct: number;
  actualPct: number | null;
  current1RM: number | null;
  target1RM: number | null;
  status: 'equilibrado' | 'limite' | 'debil' | 'sin_datos';
}

export interface OneRMPercentRow {
  percent: number;
  weightKg: number;
  estReps: string;
  zone: string;
}

export interface DashboardMetrics {
  sessionsThisWeek: number;
  weeklyGoal: number;
  weeklyVolumeKg: number;
  volumeDeltaPct: number;
  streakDays: number;
  monthlyPrs: number;
}

export interface RoutineDraft {
  id?: string;
  name: string;
  split: SplitCategory;
  scheduledDay: string;
  estimatedMinutes: number;
  intensity: 'Alta' | 'Media' | 'Recuperación';
  notes: string;
  exercises: RoutineExercise[];
}

export interface BodyMetricDraft {
  date: string;
  weightKg: string;
  bodyFatPct: string;
  waistCm: string;
  notes: string;
}

export interface AiCalibrationResult {
  recommendedWeightKg: number;
  recommendedSets: number;
  recommendedReps: string;
  targetRpe: number;
  tempo: string;
  restSeconds: number;
  warmupRamp: Array<{ label: string; weightKg: number; reps: string }>;
  techniqueCues: string[];
  commonMistakes: string[];
  progressionRule: string;
  adaptationNote: string;
}

export interface AiRoutinePlanResult {
  planTitle: string;
  summary: string;
  calibrationTips: string[];
  routines: Routine[];
}
