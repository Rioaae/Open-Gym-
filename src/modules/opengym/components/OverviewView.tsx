import { useMemo, useState } from 'react';
import {
  Accessibility,
  Activity,
  Award,
  BarChart3,
  BookOpen,
  Calendar,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Dumbbell,
  Flame,
  MapPin,
  Play,
  RefreshCw,
  Sparkles,
  TrendingUp,
} from 'lucide-react';
import {
  ActiveSession,
  DashboardMetrics,
  DayActivityPoint,
  ExerciseLibraryItem,
  GymCheckIn,
  PersonalRecord,
  Routine,
  WeekdayIndex,
  WeeklyScheduleState,
  WorkoutSession,
} from '../types';
import {
  computeAnatomicalLoadForExercises,
  countPlannedWeeklyWorkouts,
  formatWeight,
  getScheduledRoutinesForWeekday,
  getWeekdayIndex,
  toDateKey,
} from '../opengymLogic';
import { AnatomicalBodyMap } from './AnatomicalBodyMap';
import { ExerciseThumbnail } from './ExerciseThumbnail';

interface OverviewViewProps {
  metrics: DashboardMetrics;
  weeklyActivity: DayActivityPoint[];
  history: WorkoutSession[];
  routines: Routine[];
  weeklySchedule: WeeklyScheduleState;
  libraryById: Map<string, ExerciseLibraryItem>;
  personalRecords: PersonalRecord[];
  activeSession: ActiveSession | null;
  libraryCount: number;
  programmesCount: number;
  checkIns: GymCheckIn[];
  onToggleTodayCheckIn: () => void;
  onStartRoutine: (routine: Routine) => void;
  onResumeActive: () => void;
  onOpenAiRoutine: () => void;
  onGoToProgress: () => void;
  onGoToRoutines: () => void;
  onGoToLibrary: () => void;
  onGoToMuscles: () => void;
  onInspectExerciseById: (
    exerciseId: string,
    fallbackName: string,
    tab?: 'guide' | 'calibrate'
  ) => void;
}

const WEEKDAY_LABELS = ['Lu', 'Ma', 'Mi', 'Ju', 'Vi', 'Sá', 'Do'];

function getIntensityBadgeClasses(intensity: Routine['intensity']): string {
  if (intensity === 'Alta') {
    return 'bg-rose-500/15 text-rose-700 dark:text-rose-300 border-rose-500/25';
  }
  if (intensity === 'Media') {
    return 'bg-blue-500/15 text-blue-700 dark:text-blue-300 border-blue-500/25';
  }
  return 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/25';
}

export function OverviewView({
  metrics,
  weeklyActivity,
  history,
  routines,
  weeklySchedule,
  libraryById,
  personalRecords,
  activeSession,
  libraryCount,
  programmesCount,
  checkIns,
  onToggleTodayCheckIn,
  onStartRoutine,
  onResumeActive,
  onOpenAiRoutine,
  onGoToProgress,
  onGoToRoutines,
  onGoToLibrary,
  onGoToMuscles,
  onInspectExerciseById,
}: OverviewViewProps) {
  const [overrideRoutineId, setOverrideRoutineId] = useState<string | null>(null);
  const [selectedWeekday, setSelectedWeekday] = useState<WeekdayIndex>(() =>
    getWeekdayIndex()
  );
  const [showRoutinePicker, setShowRoutinePicker] = useState(false);
  const [weekOffset, setWeekOffset] = useState(0);

  const todayWeekday = getWeekdayIndex();
  const scheduledForSelectedDay = useMemo(
    () => getScheduledRoutinesForWeekday(weeklySchedule, routines, selectedWeekday),
    [weeklySchedule, routines, selectedWeekday]
  );

  const featuredRoutine = useMemo(() => {
    if (overrideRoutineId) {
      const found = routines.find((r) => r.id === overrideRoutineId);
      if (found) return found;
    }
    return scheduledForSelectedDay[0] ?? null;
  }, [overrideRoutineId, routines, scheduledForSelectedDay]);

  const todayKey = toDateKey(new Date());
  const isCheckedInToday = checkIns.some((c) => c.date === todayKey);

  // Build Monday–Sunday calendar week strip synced with weeklySchedule
  const calendarDays = useMemo(() => {
    const now = new Date();
    const dayOfWeek = (now.getDay() + 6) % 7; // Monday = 0, Sunday = 6
    const monday = new Date(
      now.getFullYear(),
      now.getMonth(),
      now.getDate() - dayOfWeek + weekOffset * 7
    );

    const workoutDates = new Set(history.map((s) => s.date));
    const checkInDates = new Set(checkIns.map((c) => c.date));
    const validRoutineIds = new Set(routines.map((r) => r.id));

    return Array.from({ length: 7 }, (_, i) => {
      const d = new Date(
        monday.getFullYear(),
        monday.getMonth(),
        monday.getDate() + i
      );
      const key = toDateKey(d);
      const weekday = i as WeekdayIndex;
      const hasPlanned =
        weeklySchedule.mode === 'fixed' &&
        (weeklySchedule.days[weekday] ?? []).some((id) => validRoutineIds.has(id));
      return {
        key,
        weekday,
        label: WEEKDAY_LABELS[i],
        dayNum: d.getDate(),
        isToday: key === todayKey,
        hasWorkout: workoutDates.has(key),
        hasCheckIn: checkInDates.has(key),
        hasPlanned,
      };
    });
  }, [weekOffset, history, checkIns, todayKey, weeklySchedule, routines]);

  const plannedWeeklyTarget = useMemo(() => {
    const validIds = new Set(routines.map((r) => r.id));
    const count = countPlannedWeeklyWorkouts(weeklySchedule, validIds);
    return count > 0 ? count : metrics.weeklyGoal;
  }, [weeklySchedule, routines, metrics.weeklyGoal]);

  const completedInSelectedWeek = calendarDays.filter((d) => d.hasWorkout).length;
  const remainingThisWeek = Math.max(
    0,
    plannedWeeklyTarget - completedInSelectedWeek
  );

  const featuredMuscleLoad = useMemo(() => {
    if (!featuredRoutine) return {};
    return computeAnatomicalLoadForExercises(
      featuredRoutine.exercises.map((ex) => ({
        exerciseId: ex.exerciseId,
        muscleGroup: ex.muscleGroup,
        setsCount: ex.targetSets,
      })),
      libraryById
    );
  }, [featuredRoutine, libraryById]);

  const maxDailyVolume = Math.max(
    1,
    ...weeklyActivity.map((day) => day.volumeKg)
  );
  const weeklyProgressPct = Math.min(
    100,
    Math.round((metrics.sessionsThisWeek / Math.max(1, metrics.weeklyGoal)) * 100)
  );

  return (
    <div className="space-y-3 lg:space-y-6">
      {/* KPI Strip */}
      <section
        aria-label="Indicadores principales"
        className="grid grid-cols-2 lg:grid-cols-4 gap-3 lg:gap-4"
      >
        <div className="rounded-2xl lg:rounded-3xl backdrop-blur-2xl bg-white/75 dark:bg-slate-900/60 border border-slate-200/80 dark:border-white/[0.08] p-3.5 lg:p-5 shadow-md dark:shadow-xl flex flex-col justify-between gap-2.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-slate-600 dark:text-slate-400">
              Sesiones Semana
            </span>
            <span className="w-8 h-8 rounded-xl bg-cyan-500/15 border border-cyan-500/25 text-cyan-700 dark:text-cyan-300 flex items-center justify-center shrink-0">
              <Calendar className="w-4 h-4" />
            </span>
          </div>
          <div>
            <div className="flex items-baseline gap-1.5">
              <span className="text-xl lg:text-2xl font-bold text-slate-900 dark:text-white tabular-nums">
                {metrics.sessionsThisWeek}
              </span>
              <span className="text-xs tabular-nums text-slate-500 dark:text-slate-400">
                / {metrics.weeklyGoal} meta
              </span>
            </div>
            <div className="mt-2 h-1.5 w-full rounded-full bg-slate-200/80 dark:bg-white/[0.08] overflow-hidden">
              <div
                className="h-full rounded-full bg-gradient-to-r from-cyan-500 to-lime-500 transition-all duration-300"
                style={{ width: `${weeklyProgressPct}%` }}
              />
            </div>
          </div>
        </div>

        <div className="rounded-2xl lg:rounded-3xl backdrop-blur-2xl bg-white/75 dark:bg-slate-900/60 border border-slate-200/80 dark:border-white/[0.08] p-3.5 lg:p-5 shadow-md dark:shadow-xl flex flex-col justify-between gap-2.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-slate-600 dark:text-slate-400">
              Volumen 7 Días
            </span>
            <span className="w-8 h-8 rounded-xl bg-blue-500/15 border border-blue-500/25 text-blue-700 dark:text-blue-300 flex items-center justify-center shrink-0">
              <Activity className="w-4 h-4" />
            </span>
          </div>
          <div>
            <div className="flex items-baseline gap-1">
              <span className="text-xl lg:text-2xl font-bold text-slate-900 dark:text-white tabular-nums">
                {formatWeight(metrics.weeklyVolumeKg)}
              </span>
              <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                kg
              </span>
            </div>
            <div className="mt-1.5 flex items-center gap-1.5">
              <span
                className={`inline-flex items-center gap-1 text-[11px] font-semibold px-2 py-0.5 rounded-lg border tabular-nums ${
                  metrics.volumeDeltaPct >= 0
                    ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/25'
                    : 'bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/25'
                }`}
              >
                <TrendingUp className="w-3 h-3" />
                {metrics.volumeDeltaPct >= 0 ? '+' : ''}
                {metrics.volumeDeltaPct}%
              </span>
              <span className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                vs sem. anterior
              </span>
            </div>
          </div>
        </div>

        <div className="rounded-2xl lg:rounded-3xl backdrop-blur-2xl bg-white/75 dark:bg-slate-900/60 border border-slate-200/80 dark:border-white/[0.08] p-3.5 lg:p-5 shadow-md dark:shadow-xl flex flex-col justify-between gap-2.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-slate-600 dark:text-slate-400">
              Racha Constancia
            </span>
            <span className="w-8 h-8 rounded-xl bg-amber-500/15 border border-amber-500/25 text-amber-700 dark:text-amber-300 flex items-center justify-center shrink-0">
              <Flame className="w-4 h-4" />
            </span>
          </div>
          <div>
            <div className="flex items-baseline gap-1.5">
              <span className="text-xl lg:text-2xl font-bold text-slate-900 dark:text-white tabular-nums">
                {metrics.streakDays}
              </span>
              <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                sesiones
              </span>
            </div>
            <p className="mt-1.5 text-[11px] text-slate-500 dark:text-slate-400">
              {programmesCount} programas openGym listos
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={onGoToLibrary}
          className="text-left rounded-2xl lg:rounded-3xl backdrop-blur-2xl bg-white/75 dark:bg-slate-900/60 border border-slate-200/80 dark:border-white/[0.08] hover:border-cyan-500/40 p-3.5 lg:p-5 shadow-md dark:shadow-xl flex flex-col justify-between gap-2.5 transition-all cursor-pointer"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-slate-600 dark:text-slate-400">
              Catálogo Español
            </span>
            <span className="w-8 h-8 rounded-xl bg-emerald-500/15 border border-emerald-500/25 text-emerald-700 dark:text-emerald-300 flex items-center justify-center shrink-0">
              <BookOpen className="w-4 h-4" />
            </span>
          </div>
          <div>
            <div className="flex items-baseline gap-1.5">
              <span className="text-xl lg:text-2xl font-bold text-slate-900 dark:text-white tabular-nums">
                {libraryCount.toLocaleString('es-ES')}
              </span>
              <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                animados
              </span>
            </div>
            <p className="mt-1.5 text-[11px] text-cyan-700 dark:text-cyan-300 font-medium inline-flex items-center gap-1">
              Explorar biblioteca
              <ChevronRight className="w-3 h-3" />
            </p>
          </div>
        </button>
      </section>

      {/* Main Content Split */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 lg:gap-6 items-start">
        {/* Left: Weekly Calendar + Today's Session with Mini BodyMap */}
        <section className="lg:col-span-7 rounded-2xl lg:rounded-3xl backdrop-blur-2xl bg-white/75 dark:bg-slate-900/60 border border-slate-200/80 dark:border-white/[0.08] p-4 lg:p-6 shadow-md dark:shadow-xl space-y-4">
          {/* Interactive Week Strip (Lu - Do) */}
          <div className="rounded-2xl bg-slate-100/75 dark:bg-black/35 border border-slate-200/70 dark:border-white/[0.06] p-3.5 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => setWeekOffset((w) => w - 1)}
                aria-label="Semana anterior"
                className="p-1.5 rounded-lg text-slate-500 hover:text-slate-900 dark:hover:text-white hover:bg-slate-200/70 dark:hover:bg-white/[0.08] cursor-pointer"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => setWeekOffset(0)}
                className="text-xs font-bold text-slate-800 dark:text-slate-100 cursor-pointer hover:text-cyan-600 dark:hover:text-cyan-300"
              >
                {weekOffset === 0
                  ? 'Esta semana'
                  : weekOffset === -1
                  ? 'Semana pasada'
                  : weekOffset === 1
                  ? 'Próxima semana'
                  : `Semana ${weekOffset > 0 ? `+${weekOffset}` : weekOffset}`}
              </button>
              <button
                type="button"
                onClick={() => setWeekOffset((w) => w + 1)}
                aria-label="Semana siguiente"
                className="p-1.5 rounded-lg text-slate-500 hover:text-slate-900 dark:hover:text-white hover:bg-slate-200/70 dark:hover:bg-white/[0.08] cursor-pointer"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-7 gap-1 text-center">
              {calendarDays.map((d) => {
                const isSelectedDay = d.weekday === selectedWeekday;
                return (
                  <button
                    key={d.key}
                    type="button"
                    onClick={() => {
                      setSelectedWeekday(d.weekday);
                      setOverrideRoutineId(null);
                    }}
                    aria-pressed={isSelectedDay}
                    className="flex flex-col items-center gap-1 py-1 rounded-xl hover:bg-slate-200/60 dark:hover:bg-white/[0.06] transition-colors cursor-pointer"
                  >
                    <span
                      className={`text-[11px] font-medium ${
                        isSelectedDay
                          ? 'text-cyan-700 dark:text-cyan-300 font-bold'
                          : 'text-slate-500 dark:text-slate-400'
                      }`}
                    >
                      {d.label}
                    </span>
                    <span
                      className={`w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold tabular-nums transition-all ${
                        d.isToday
                          ? 'bg-gradient-to-r from-cyan-600 to-lime-600 text-white shadow-md shadow-cyan-500/25'
                          : isSelectedDay
                          ? 'bg-cyan-500/20 text-cyan-800 dark:text-cyan-200 ring-2 ring-cyan-500/40'
                          : d.hasWorkout
                          ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30'
                          : 'text-slate-700 dark:text-slate-200'
                      }`}
                    >
                      {d.dayNum}
                    </span>
                    <span
                      className={`w-1.5 h-1.5 rounded-full ${
                        d.hasWorkout
                          ? 'bg-lime-500'
                          : d.hasPlanned
                          ? 'bg-cyan-500/70'
                          : d.hasCheckIn
                          ? 'bg-blue-500'
                          : 'bg-transparent'
                      }`}
                    />
                  </button>
                );
              })}
            </div>

            <p className="text-[11px] text-center font-medium text-slate-500 dark:text-slate-400 tabular-nums">
              {remainingThisWeek === 0
                ? `¡Objetivo cumplido! ${completedInSelectedWeek} de ${plannedWeeklyTarget} sesiones completadas.`
                : `Quedan ${remainingThisWeek} de ${plannedWeeklyTarget} esta semana`}
            </p>
          </div>

          {activeSession && (
            <div className="rounded-xl lg:rounded-2xl bg-cyan-500/10 border border-cyan-500/25 p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="space-y-0.5">
                <p className="text-xs font-bold text-cyan-800 dark:text-cyan-200">
                  Entrenamiento en curso: {activeSession.routineName}
                </p>
                <p className="text-xs text-cyan-700/80 dark:text-cyan-300/80 tabular-nums">
                  {activeSession.exercises.length} ejercicios cargados · Sesión activa
                </p>
              </div>
              <button
                type="button"
                onClick={onResumeActive}
                className="px-4 py-2.5 min-h-[40px] rounded-2xl bg-gradient-to-r from-cyan-600 to-lime-600 hover:from-cyan-500 hover:to-lime-500 text-white text-xs font-bold shadow-lg shadow-cyan-500/20 active:scale-95 transition-all cursor-pointer inline-flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0"
              >
                <Play className="w-3.5 h-3.5 fill-current" />
                Continuar Entreno
              </button>
            </div>
          )}

          {featuredRoutine ? (
            <div className="space-y-3.5">
              {/* Featured Routine Card with Mini Anatomical BodyMap */}
              <div className="rounded-2xl bg-gradient-to-br from-slate-100/85 via-white/70 to-cyan-50/40 dark:from-black/40 dark:via-slate-900/50 dark:to-cyan-950/25 border border-slate-200/80 dark:border-white/[0.08] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="space-y-1.5 min-w-0">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="text-[11px] font-bold text-cyan-700 dark:text-cyan-300">
                      {selectedWeekday === todayWeekday
                        ? 'Hoy'
                        : WEEKDAY_LABELS[selectedWeekday]}
                    </span>
                    <span className="text-[11px] font-semibold px-2 py-0.5 rounded-lg border bg-slate-200/80 dark:bg-white/[0.08] text-slate-700 dark:text-slate-200 border-slate-300/60 dark:border-white/10">
                      {featuredRoutine.split}
                    </span>
                    <span
                      className={`text-[11px] font-semibold px-2 py-0.5 rounded-lg border ${getIntensityBadgeClasses(
                        featuredRoutine.intensity
                      )}`}
                    >
                      {featuredRoutine.intensity}
                    </span>
                  </div>
                  <h2 className="text-base lg:text-lg font-bold text-slate-900 dark:text-white tracking-tight">
                    {featuredRoutine.name}
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums inline-flex items-center gap-2">
                    <span className="inline-flex items-center gap-1">
                      <Clock className="w-3.5 h-3.5" />
                      {featuredRoutine.estimatedMinutes} min
                    </span>
                    <span>· {featuredRoutine.exercises.length} ejercicios</span>
                  </p>
                </div>

                <div className="flex items-center justify-between sm:justify-end gap-3 shrink-0">
                  <AnatomicalBodyMap load={featuredMuscleLoad} compact />
                  <button
                    type="button"
                    onClick={() => onStartRoutine(featuredRoutine)}
                    className="px-4 py-2.5 min-h-[42px] rounded-2xl bg-gradient-to-r from-cyan-600 to-lime-600 hover:from-cyan-500 hover:to-lime-500 text-white text-xs font-bold shadow-lg shadow-cyan-500/20 active:scale-95 transition-all cursor-pointer inline-flex items-center gap-1.5 whitespace-nowrap"
                  >
                    <Play className="w-3.5 h-3.5 fill-current" />
                    Empezar
                  </button>
                </div>
              </div>

              {/* Second routine badge if user scheduled 2+ routines on this day */}
              {scheduledForSelectedDay.length > 1 && !overrideRoutineId && (
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                    Sesiones de este día:
                  </span>
                  {scheduledForSelectedDay.map((rt) => (
                    <button
                      key={rt.id}
                      type="button"
                      onClick={() => setOverrideRoutineId(rt.id)}
                      className={`px-2.5 py-1 rounded-xl text-[11px] font-bold border cursor-pointer ${
                        rt.id === featuredRoutine.id
                          ? 'bg-cyan-500/15 border-cyan-500/35 text-cyan-700 dark:text-cyan-300'
                          : 'bg-slate-100/80 dark:bg-black/35 border-slate-200/80 dark:border-white/10 text-slate-600 dark:text-slate-300'
                      }`}
                    >
                      {rt.name}
                    </button>
                  ))}
                </div>
              )}

              {/* Choose Another Workout / Edit Schedule Toggle */}
              <div className="space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => setShowRoutinePicker((v) => !v)}
                    className="text-xs font-semibold text-cyan-700 dark:text-cyan-300 hover:underline inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    Elegir otro entrenamiento
                  </button>
                  <button
                    type="button"
                    onClick={onGoToRoutines}
                    className="text-xs font-semibold text-slate-500 dark:text-slate-400 hover:text-cyan-600 dark:hover:text-cyan-300 cursor-pointer"
                  >
                    Editar horario semanal →
                  </button>
                </div>

                {showRoutinePicker && (
                  <div className="flex flex-wrap gap-1.5 pt-1">
                    {routines.map((rt) => (
                      <button
                        key={rt.id}
                        type="button"
                        onClick={() => {
                          setOverrideRoutineId(rt.id);
                          setShowRoutinePicker(false);
                        }}
                        className={`px-3 py-1.5 rounded-xl text-xs border transition-all cursor-pointer ${
                          rt.id === featuredRoutine.id
                            ? 'bg-gradient-to-r from-cyan-600 to-lime-600 text-white border-transparent font-bold'
                            : 'bg-slate-100/80 dark:bg-black/35 border-slate-200/80 dark:border-white/[0.08] text-slate-700 dark:text-slate-200 hover:border-cyan-500/40 font-medium'
                        }`}
                      >
                        {rt.name}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {/* Preview Exercises with Real Thumbnails */}
              <div className="space-y-2">
                {featuredRoutine.exercises.map((ex) => (
                  <div
                    key={ex.id}
                    className="rounded-xl lg:rounded-2xl bg-slate-100/70 dark:bg-black/30 border border-slate-200/70 dark:border-white/[0.06] hover:border-cyan-500/35 p-2.5 flex items-center justify-between gap-3 transition-colors"
                  >
                    <button
                      type="button"
                      onClick={() =>
                        onInspectExerciseById(ex.exerciseId, ex.name, 'guide')
                      }
                      className="flex items-center gap-3 min-w-0 flex-1 text-left cursor-pointer"
                    >
                      <ExerciseThumbnail
                        exerciseId={ex.exerciseId}
                        name={ex.name}
                        size="sm"
                      />
                      <div className="min-w-0">
                        <p className="text-xs sm:text-sm font-semibold text-slate-900 dark:text-white truncate">
                          {ex.name}
                        </p>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                          {ex.muscleGroup} · Descanso {ex.restSeconds}s
                        </p>
                      </div>
                    </button>

                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() =>
                          onInspectExerciseById(ex.exerciseId, ex.name, 'calibrate')
                        }
                        title="Calibrar carga con IA"
                        className="px-2 py-1 rounded-lg bg-lime-500/10 hover:bg-lime-500/20 border border-lime-500/25 text-lime-700 dark:text-lime-300 text-[11px] font-bold cursor-pointer inline-flex items-center gap-1"
                      >
                        <Sparkles className="w-3 h-3" />
                        IA
                      </button>
                      <div className="text-right">
                        <p className="text-xs font-bold text-slate-900 dark:text-white tabular-nums">
                          {ex.targetSets} × {ex.targetReps}
                        </p>
                        <p className="text-[10px] text-slate-500 dark:text-slate-400 tabular-nums">
                          {ex.suggestedWeightKg > 0
                            ? `${ex.suggestedWeightKg} kg`
                            : 'Peso corporal'}
                        </p>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ) : (
            <div className="rounded-2xl bg-slate-100/70 dark:bg-black/30 border border-slate-200/70 dark:border-white/[0.06] p-5 text-center space-y-3">
              <p className="text-sm font-bold text-slate-900 dark:text-white">
                {routines.length > 0
                  ? `Día de descanso (${WEEKDAY_LABELS[selectedWeekday]})`
                  : 'Aún no tienes rutinas configuradas'}
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {routines.length > 0
                  ? 'No hay ninguna rutina asignada a este día en tu horario semanal. Puedes planificar una o elegir un entrenamiento libre.'
                  : `Genera una rutina personalizada con IA o importa uno de los ${programmesCount} programas de openGym.`}
              </p>
              <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
                <button
                  type="button"
                  onClick={onGoToRoutines}
                  className="px-3.5 py-2 min-h-[38px] rounded-xl bg-gradient-to-r from-cyan-600 to-lime-600 text-white text-xs font-bold cursor-pointer"
                >
                  Configurar horario semanal
                </button>
                {routines.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setOverrideRoutineId(routines[0].id)}
                    className="px-3.5 py-2 min-h-[38px] rounded-xl bg-slate-200/80 dark:bg-white/[0.08] text-slate-700 dark:text-slate-200 text-xs font-semibold cursor-pointer"
                  >
                    Entrenar {routines[0].name}
                  </button>
                )}
              </div>
            </div>
          )}
        </section>

        {/* Right: Quick Action Cards (IA + Gym Check-in + Muscles) + Volume Chart + PRs */}
        <div className="lg:col-span-5 space-y-3 lg:space-y-4">
          {/* Quick Action Strip: AI Routine Builder + Gym Check-in */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <button
              type="button"
              onClick={onOpenAiRoutine}
              className="text-left rounded-2xl lg:rounded-3xl backdrop-blur-2xl bg-gradient-to-br from-cyan-500/15 via-white/80 to-lime-500/15 dark:from-cyan-950/50 dark:via-slate-900/70 dark:to-lime-950/40 border border-cyan-500/30 hover:border-cyan-400 p-4 shadow-md dark:shadow-xl transition-all cursor-pointer flex items-center justify-between gap-3 group"
            >
              <div className="space-y-1 min-w-0">
                <span className="inline-flex items-center gap-1 text-[11px] font-bold text-cyan-700 dark:text-cyan-300">
                  <Sparkles className="w-3.5 h-3.5" />
                  Entrenador IA
                </span>
                <p className="text-sm font-bold text-slate-900 dark:text-white leading-snug">
                  Crear rutina con IA
                </p>
                <p className="text-[11px] text-slate-600 dark:text-slate-400">
                  Plan y cargas calibradas a tu medida
                </p>
              </div>
              <ChevronRight className="w-4 h-4 text-cyan-600 dark:text-cyan-300 shrink-0 group-hover:translate-x-0.5 transition-transform" />
            </button>

            <button
              type="button"
              onClick={onToggleTodayCheckIn}
              aria-pressed={isCheckedInToday}
              className={`text-left rounded-2xl lg:rounded-3xl backdrop-blur-2xl border p-4 shadow-md dark:shadow-xl transition-all cursor-pointer flex items-center justify-between gap-3 ${
                isCheckedInToday
                  ? 'bg-emerald-500/15 border-emerald-500/35'
                  : 'bg-white/75 dark:bg-slate-900/60 border-slate-200/80 dark:border-white/[0.08] hover:border-cyan-500/40'
              }`}
            >
              <div className="space-y-1 min-w-0">
                <span
                  className={`inline-flex items-center gap-1 text-[11px] font-bold ${
                    isCheckedInToday
                      ? 'text-emerald-700 dark:text-emerald-300'
                      : 'text-blue-700 dark:text-blue-300'
                  }`}
                >
                  {isCheckedInToday ? (
                    <CheckCircle2 className="w-3.5 h-3.5" />
                  ) : (
                    <MapPin className="w-3.5 h-3.5" />
                  )}
                  En el gimnasio
                </span>
                <p className="text-sm font-bold text-slate-900 dark:text-white leading-snug">
                  {isCheckedInToday ? 'Check-in hecho hoy' : 'Hacer check-in'}
                </p>
                <p className="text-[11px] text-slate-600 dark:text-slate-400 tabular-nums">
                  {checkIns.length}{' '}
                  {checkIns.length === 1 ? 'visita registrada' : 'visitas registradas'}
                </p>
              </div>
              <span
                className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 ${
                  isCheckedInToday
                    ? 'bg-emerald-500/20 text-emerald-700 dark:text-emerald-300'
                    : 'bg-blue-500/15 text-blue-700 dark:text-blue-300'
                }`}
              >
                {isCheckedInToday ? (
                  <CheckCircle2 className="w-4 h-4" />
                ) : (
                  <Dumbbell className="w-4 h-4" />
                )}
              </span>
            </button>
          </div>

          {/* Interactive Muscle Explorer Quick Banner */}
          <button
            type="button"
            onClick={onGoToMuscles}
            className="w-full text-left rounded-2xl backdrop-blur-2xl bg-white/75 dark:bg-slate-900/60 border border-slate-200/80 dark:border-white/[0.08] hover:border-cyan-500/40 px-4 py-3 shadow-md dark:shadow-xl flex items-center justify-between gap-3 cursor-pointer transition-all"
          >
            <div className="flex items-center gap-3 min-w-0">
              <span className="w-9 h-9 rounded-xl bg-lime-500/15 border border-lime-500/25 text-lime-700 dark:text-lime-300 flex items-center justify-center shrink-0">
                <Accessibility className="w-4 h-4" />
              </span>
              <div className="min-w-0">
                <p className="text-xs sm:text-sm font-bold text-slate-900 dark:text-white">
                  Explorar por Mapa Anatómico
                </p>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                  Toca cualquier músculo frontal o posterior y filtra ejercicios al instante
                </p>
              </div>
            </div>
            <ChevronRight className="w-4 h-4 text-slate-400 shrink-0" />
          </button>

          {/* Weekly Volume Bar Chart */}
          <section className="rounded-2xl lg:rounded-3xl backdrop-blur-2xl bg-white/75 dark:bg-slate-900/60 border border-slate-200/80 dark:border-white/[0.08] p-4 lg:p-5 shadow-md dark:shadow-xl space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-sm font-bold text-slate-900 dark:text-white tracking-tight flex items-center gap-2">
                <BarChart3 className="w-4 h-4 text-cyan-600 dark:text-cyan-400" />
                Volumen Últimos 7 Días
              </h2>
              <span className="text-xs font-semibold tabular-nums text-slate-500 dark:text-slate-400">
                {formatWeight(metrics.weeklyVolumeKg)} kg
              </span>
            </div>

            <div className="grid grid-cols-7 gap-2 items-end h-36 pt-3">
              {weeklyActivity.map((day) => {
                const heightPct =
                  day.volumeKg > 0
                    ? Math.max(14, Math.round((day.volumeKg / maxDailyVolume) * 100))
                    : 8;
                return (
                  <div
                    key={day.date}
                    className="flex flex-col items-center justify-end h-full gap-1.5"
                    title={`${day.dayLabel} (${day.date}): ${formatWeight(day.volumeKg)} kg`}
                  >
                    <span className="text-[11px] font-medium tabular-nums text-slate-500 dark:text-slate-400">
                      {day.volumeKg > 0 ? `${(day.volumeKg / 1000).toFixed(1)}t` : '—'}
                    </span>
                    <div className="w-full flex-1 flex items-end justify-center">
                      <div
                        className={`w-full max-w-[26px] rounded-xl transition-all duration-300 ${
                          day.volumeKg > 0
                            ? 'bg-gradient-to-t from-cyan-600 to-lime-500 shadow-sm shadow-cyan-500/20'
                            : 'bg-slate-200/80 dark:bg-white/[0.07]'
                        } ${day.isToday ? 'ring-2 ring-cyan-500/40' : ''}`}
                        style={{ height: `${heightPct}%` }}
                      />
                    </div>
                    <span
                      className={`text-[11px] font-semibold ${
                        day.isToday
                          ? 'text-cyan-700 dark:text-cyan-300'
                          : 'text-slate-500 dark:text-slate-400'
                      }`}
                    >
                      {day.dayLabel}
                    </span>
                  </div>
                );
              })}
            </div>
          </section>

          {/* Top PRs */}
          <section className="rounded-2xl lg:rounded-3xl backdrop-blur-2xl bg-white/75 dark:bg-slate-900/60 border border-slate-200/80 dark:border-white/[0.08] p-4 lg:p-5 shadow-md dark:shadow-xl space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-sm font-bold text-slate-900 dark:text-white tracking-tight flex items-center gap-2">
                <Award className="w-4 h-4 text-lime-600 dark:text-lime-400" />
                Top Marcas (1RM Est.)
              </h2>
              <button
                type="button"
                onClick={onGoToProgress}
                className="text-xs font-semibold text-cyan-700 dark:text-cyan-300 hover:underline cursor-pointer whitespace-nowrap"
              >
                Ver todo
              </button>
            </div>

            {personalRecords.length > 0 ? (
              <div className="space-y-2">
                {personalRecords.slice(0, 3).map((pr) => (
                  <div
                    key={pr.exerciseId}
                    className="rounded-xl lg:rounded-2xl bg-slate-100/70 dark:bg-black/30 border border-slate-200/70 dark:border-white/[0.06] p-2.5 flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-slate-900 dark:text-white truncate">
                        {pr.exerciseName}
                      </p>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                        {pr.muscleGroup} · {pr.bestWeightKg} kg × {pr.repsAtBest}
                      </p>
                    </div>
                    <span className="text-xs font-bold tabular-nums px-2.5 py-1 rounded-xl border bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/25 shrink-0">
                      {pr.estimated1RM} kg
                    </span>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Registra tu primera sesión completada para calcular tus récords de 1RM.
              </p>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
