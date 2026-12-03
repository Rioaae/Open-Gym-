import { useEffect, useState } from 'react';
import {
  ArrowLeftRight,
  Calculator,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  Dumbbell,
  Info,
  Pause,
  Play,
  Plus,
  RotateCcw,
  Sparkles,
  Timer,
  Trash2,
  X,
} from 'lucide-react';
import { ActiveSession, PersonalRecord, Routine, SetType } from '../types';
import {
  SET_TYPE_META,
  calculateSessionVolume,
  countCompletedSets,
  describeRpe,
  formatDuration,
  formatWeight,
} from '../opengymLogic';
import { ExerciseThumbnail } from './ExerciseThumbnail';

interface ActiveWorkoutViewProps {
  activeSession: ActiveSession | null;
  routines: Routine[];
  personalRecords: PersonalRecord[];
  onStartRoutine: (routine: Routine) => void;
  onStartFreeSession: () => void;
  onUpdateSession: (updater: (prev: ActiveSession) => ActiveSession) => void;
  onFinishSession: () => void;
  onDiscardSession: () => void;
  onOpenAddExercise: () => void;
  onSwapExercise: (loggedExerciseId: string) => void;
  onInspectExerciseById: (
    exerciseId: string,
    fallbackName: string,
    tab?: 'guide' | 'calibrate'
  ) => void;
  onOpenPlateCalculator: (initialWeightKg?: number) => void;
}

const REST_PRESETS = [60, 90, 120, 180];
const SET_TYPE_ORDER: SetType[] = ['normal', 'warmup', 'drop', 'restpause'];

export function ActiveWorkoutView({
  activeSession,
  routines,
  personalRecords,
  onStartRoutine,
  onStartFreeSession,
  onUpdateSession,
  onFinishSession,
  onDiscardSession,
  onOpenAddExercise,
  onSwapExercise,
  onInspectExerciseById,
  onOpenPlateCalculator,
}: ActiveWorkoutViewProps) {
  const [restRemaining, setRestRemaining] = useState<number>(0);
  const [restInitial, setRestInitial] = useState<number>(90);
  const [confirmDiscard, setConfirmDiscard] = useState(false);

  useEffect(() => {
    if (restRemaining <= 0) return;
    const timer = window.setInterval(() => {
      setRestRemaining((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [restRemaining > 0]);

  const startRest = (seconds: number) => {
    setRestInitial(seconds);
    setRestRemaining(seconds);
  };

  const nextSetType = (current: SetType): SetType => {
    const idx = SET_TYPE_ORDER.indexOf(current);
    return SET_TYPE_ORDER[(idx + 1) % SET_TYPE_ORDER.length];
  };

  if (!activeSession) {
    return (
      <div className="space-y-4 lg:space-y-6">
        <section className="rounded-2xl lg:rounded-3xl backdrop-blur-2xl bg-white/75 dark:bg-slate-900/60 border border-slate-200/80 dark:border-white/[0.08] p-4 lg:p-6 shadow-md dark:shadow-xl space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white tracking-tight flex items-center gap-2">
                <Dumbbell className="w-4 h-4 text-cyan-600 dark:text-cyan-400" />
                Iniciar Nueva Sesión de Entrenamiento
              </h2>
              <p className="text-xs text-slate-600 dark:text-slate-400 mt-1">
                Elige una rutina preconfigurada o comienza una sesión libre con calibración IA, series de calentamiento, drop sets y calculadora de discos.
              </p>
            </div>
            <button
              type="button"
              onClick={onStartFreeSession}
              className="px-4 py-2.5 min-h-[40px] rounded-2xl bg-gradient-to-r from-cyan-600 to-lime-600 hover:from-cyan-500 hover:to-lime-500 text-white text-xs font-bold shadow-lg shadow-cyan-500/20 active:scale-95 transition-all cursor-pointer inline-flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0"
            >
              <Plus className="w-4 h-4" />
              Sesión Libre
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            {routines.map((rt) => (
              <button
                key={rt.id}
                type="button"
                onClick={() => onStartRoutine(rt)}
                className="text-left rounded-xl lg:rounded-2xl bg-slate-100/70 dark:bg-black/30 border border-slate-200/70 dark:border-white/[0.06] hover:border-cyan-500/40 p-4 transition-all cursor-pointer active:scale-[0.99] flex flex-col justify-between gap-3"
              >
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-semibold px-2 py-0.5 rounded-lg border bg-slate-200/80 dark:bg-white/[0.08] text-slate-700 dark:text-slate-300 border-slate-300/60 dark:border-white/10">
                      {rt.split}
                    </span>
                    <span className="text-xs tabular-nums text-slate-500 dark:text-slate-400">
                      {rt.estimatedMinutes} min
                    </span>
                  </div>
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                    {rt.name}
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {rt.exercises.length} ejercicios · {rt.scheduledDay}
                  </p>
                </div>
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-cyan-700 dark:text-cyan-300">
                  <Play className="w-3.5 h-3.5 fill-current" />
                  Cargar y empezar
                </span>
              </button>
            ))}
          </div>
        </section>
      </div>
    );
  }

  const liveVolume = calculateSessionVolume(activeSession.exercises, true, false);
  const { completed: completedSets, total: totalSets } = countCompletedSets(
    activeSession.exercises,
    true
  );
  const prMap = new Map(personalRecords.map((pr) => [pr.exerciseId, pr]));
  const restPct =
    restInitial > 0 ? Math.round((restRemaining / restInitial) * 100) : 0;

  return (
    <div className="space-y-3 lg:space-y-6">
      {/* Live Session Control Card */}
      <section className="rounded-2xl lg:rounded-3xl backdrop-blur-2xl bg-white/75 dark:bg-slate-900/60 border border-slate-200/80 dark:border-white/[0.08] p-4 lg:p-6 shadow-md dark:shadow-xl space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-base sm:text-lg font-bold text-slate-900 dark:text-white tracking-tight">
                {activeSession.routineName}
              </h2>
              <span className="text-xs font-semibold px-2.5 py-0.5 rounded-xl border bg-blue-500/15 text-blue-700 dark:text-blue-300 border-blue-500/25">
                {activeSession.split}
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-4 text-xs text-slate-600 dark:text-slate-300 tabular-nums">
              <span className="inline-flex items-center gap-1.5 font-semibold">
                <Clock className="w-3.5 h-3.5 text-cyan-600 dark:text-cyan-400" />
                {formatDuration(activeSession.elapsedSeconds)}
              </span>
              <span>
                Series:{' '}
                <strong className="text-slate-900 dark:text-white">
                  {completedSets}/{totalSets}
                </strong>
              </span>
              <span>
                Volumen efectivo:{' '}
                <strong className="text-slate-900 dark:text-white">
                  {formatWeight(liveVolume)} kg
                </strong>
              </span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => onOpenPlateCalculator(80)}
              className="px-3 py-2 min-h-[40px] rounded-xl bg-cyan-500/10 hover:bg-cyan-500/20 border border-cyan-500/25 text-cyan-700 dark:text-cyan-300 text-xs font-semibold transition-colors cursor-pointer inline-flex items-center gap-1.5 whitespace-nowrap"
            >
              <Calculator className="w-3.5 h-3.5" />
              Discos
            </button>

            <button
              type="button"
              onClick={() =>
                onUpdateSession((prev) => ({ ...prev, isRunning: !prev.isRunning }))
              }
              aria-label={activeSession.isRunning ? 'Pausar cronómetro' : 'Reanudar cronómetro'}
              className="px-3 py-2 min-h-[40px] rounded-xl bg-slate-200/80 dark:bg-white/[0.08] hover:bg-slate-300/70 dark:hover:bg-white/[0.14] border border-slate-300/60 dark:border-white/10 text-slate-700 dark:text-slate-200 text-xs font-semibold transition-colors cursor-pointer inline-flex items-center gap-1.5 whitespace-nowrap"
            >
              {activeSession.isRunning ? (
                <>
                  <Pause className="w-3.5 h-3.5" />
                  Pausar
                </>
              ) : (
                <>
                  <Play className="w-3.5 h-3.5 fill-current" />
                  Reanudar
                </>
              )}
            </button>

            {confirmDiscard ? (
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    setConfirmDiscard(false);
                    onDiscardSession();
                  }}
                  className="px-3 py-2 min-h-[40px] rounded-xl bg-rose-500/15 hover:bg-rose-500/25 border border-rose-500/30 text-rose-700 dark:text-rose-300 text-xs font-bold cursor-pointer whitespace-nowrap"
                >
                  Confirmar descarte
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmDiscard(false)}
                  aria-label="Cancelar descarte"
                  className="p-2 min-h-[40px] min-w-[40px] rounded-xl bg-slate-200/80 dark:bg-white/[0.08] text-slate-600 dark:text-slate-300 flex items-center justify-center cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmDiscard(true)}
                className="px-3 py-2 min-h-[40px] rounded-xl bg-rose-500/10 hover:bg-rose-500/20 border border-rose-500/25 text-rose-700 dark:text-rose-300 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap"
              >
                Descartar
              </button>
            )}

            <button
              type="button"
              onClick={onFinishSession}
              disabled={completedSets === 0}
              className="px-4 py-2.5 min-h-[40px] rounded-2xl bg-gradient-to-r from-cyan-600 to-lime-600 hover:from-cyan-500 hover:to-lime-500 disabled:opacity-45 disabled:cursor-not-allowed text-white text-xs font-bold shadow-lg shadow-cyan-500/20 active:scale-95 transition-all cursor-pointer inline-flex items-center gap-1.5 whitespace-nowrap"
            >
              <CheckCircle2 className="w-4 h-4" />
              Finalizar Sesión
            </button>
          </div>
        </div>

        {/* Rest Timer Bar */}
        <div className="rounded-xl lg:rounded-2xl bg-slate-100/70 dark:bg-black/30 border border-slate-200/70 dark:border-white/[0.06] p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <Timer className="w-4 h-4 text-cyan-600 dark:text-cyan-400 shrink-0" />
            <span className="text-xs font-semibold text-slate-800 dark:text-slate-200">
              Descanso entre series
            </span>
            {restRemaining > 0 && (
              <span className="text-xs font-bold tabular-nums px-2 py-0.5 rounded-lg border bg-cyan-500/15 text-cyan-700 dark:text-cyan-300 border-cyan-500/25">
                {formatDuration(restRemaining)}
              </span>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {REST_PRESETS.map((sec) => (
              <button
                key={sec}
                type="button"
                onClick={() => startRest(sec)}
                className="px-2.5 py-1.5 min-h-[36px] rounded-xl bg-white/80 dark:bg-white/[0.06] hover:border-cyan-500/40 border border-slate-200/80 dark:border-white/[0.08] text-xs tabular-nums font-semibold text-slate-700 dark:text-slate-200 transition-colors cursor-pointer"
              >
                {sec}s
              </button>
            ))}
            {restRemaining > 0 && (
              <button
                type="button"
                onClick={() => setRestRemaining(0)}
                aria-label="Reiniciar temporizador de descanso"
                className="px-2.5 py-1.5 min-h-[36px] rounded-xl bg-slate-200/80 dark:bg-white/[0.08] text-slate-600 dark:text-slate-300 text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Saltar
              </button>
            )}
          </div>
        </div>

        {restRemaining > 0 && (
          <div className="h-1.5 w-full rounded-full bg-slate-200/80 dark:bg-white/[0.08] overflow-hidden">
            <div
              className="h-full rounded-full bg-gradient-to-r from-cyan-500 to-lime-500 transition-all duration-500"
              style={{ width: `${restPct}%` }}
            />
          </div>
        )}

        <div>
          <label htmlFor="active-session-notes" className="sr-only">
            Notas de la sesión
          </label>
          <input
            id="active-session-notes"
            type="text"
            value={activeSession.notes}
            onChange={(e) =>
              onUpdateSession((prev) => ({ ...prev, notes: e.target.value }))
            }
            placeholder="Notas de sensaciones, técnica o nivel de energía de hoy..."
            className="w-full bg-slate-100/90 dark:bg-black/40 border border-slate-200 dark:border-white/10 rounded-xl px-3.5 py-2.5 text-xs sm:text-sm text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:border-cyan-500 focus:ring-2 focus:ring-cyan-500/20"
          />
        </div>
      </section>

      {/* Exercise Cards */}
      <div className="space-y-3 lg:space-y-4">
        {activeSession.exercises.map((exercise) => {
          const prevPr = prMap.get(exercise.exerciseId);
          const firstWeight = exercise.sets[0]?.weightKg ?? 60;
          return (
            <section
              key={exercise.id}
              className="rounded-2xl lg:rounded-3xl backdrop-blur-2xl bg-white/75 dark:bg-slate-900/60 border border-slate-200/80 dark:border-white/[0.08] p-4 lg:p-6 shadow-md dark:shadow-xl space-y-3.5"
            >
              <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                <div className="flex items-start gap-3 min-w-0">
                  <button
                    type="button"
                    onClick={() =>
                      onInspectExerciseById(exercise.exerciseId, exercise.name, 'guide')
                    }
                    aria-label={`Ver animación y guía de ${exercise.name}`}
                    className="shrink-0 cursor-pointer"
                  >
                    <ExerciseThumbnail
                      exerciseId={exercise.exerciseId}
                      name={exercise.name}
                      size="md"
                    />
                  </button>
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white tracking-tight">
                        {exercise.name}
                      </h3>
                      <span className="text-[11px] font-semibold px-2 py-0.5 rounded-lg border bg-slate-200/80 dark:bg-white/[0.08] text-slate-600 dark:text-slate-300 border-slate-300/60 dark:border-white/10">
                        {exercise.muscleGroup}
                      </span>
                    </div>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 tabular-nums">
                      Objetivo: {exercise.targetReps} reps · Descanso {exercise.restSeconds}s
                      {prevPr
                        ? ` · PR actual: ${prevPr.bestWeightKg} kg × ${prevPr.repsAtBest} (1RM ${prevPr.estimated1RM} kg)`
                        : ''}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() =>
                      onInspectExerciseById(
                        exercise.exerciseId,
                        exercise.name,
                        'calibrate'
                      )
                    }
                    title="Calibrar carga y técnica con IA"
                    className="px-2.5 py-1.5 min-h-[36px] rounded-xl bg-lime-500/15 hover:bg-lime-500/25 border border-lime-500/30 text-lime-700 dark:text-lime-300 text-xs font-bold transition-colors cursor-pointer inline-flex items-center gap-1 whitespace-nowrap"
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    Calibrar IA
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      onInspectExerciseById(exercise.exerciseId, exercise.name, 'guide')
                    }
                    aria-label={`Ver técnica de ${exercise.name}`}
                    title="Ver animación y guía paso a paso"
                    className="p-2 min-h-[36px] min-w-[36px] rounded-xl text-slate-500 dark:text-slate-400 hover:text-cyan-600 dark:hover:text-cyan-300 hover:bg-cyan-500/10 transition-colors cursor-pointer flex items-center justify-center"
                  >
                    <Info className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onOpenPlateCalculator(firstWeight)}
                    aria-label={`Calcular discos para ${exercise.name}`}
                    title="Calculadora de discos"
                    className="p-2 min-h-[36px] min-w-[36px] rounded-xl text-slate-500 dark:text-slate-400 hover:text-cyan-600 dark:hover:text-cyan-300 hover:bg-cyan-500/10 transition-colors cursor-pointer flex items-center justify-center"
                  >
                    <Calculator className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onSwapExercise(exercise.id)}
                    aria-label={`Sustituir ${exercise.name}`}
                    title="Sustituir por otro ejercicio"
                    className="p-2 min-h-[36px] min-w-[36px] rounded-xl text-slate-500 dark:text-slate-400 hover:text-cyan-600 dark:hover:text-cyan-300 hover:bg-cyan-500/10 transition-colors cursor-pointer flex items-center justify-center"
                  >
                    <ArrowLeftRight className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      onUpdateSession((prev) => ({
                        ...prev,
                        exercises: prev.exercises.filter((e) => e.id !== exercise.id),
                      }))
                    }
                    aria-label={`Eliminar ${exercise.name} de la sesión`}
                    className="p-2 min-h-[36px] min-w-[36px] rounded-xl text-slate-400 hover:text-rose-500 hover:bg-rose-500/10 transition-colors cursor-pointer flex items-center justify-center"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {/* Sets Table Header */}
              <div className="grid grid-cols-12 gap-2 px-2 text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                <span className="col-span-2 sm:col-span-2">Tipo / #</span>
                <span className="col-span-3 sm:col-span-3">Peso (kg)</span>
                <span className="col-span-3 sm:col-span-2">Reps</span>
                <span className="hidden sm:block sm:col-span-2">RPE</span>
                <span className="col-span-4 sm:col-span-3 text-right">Acciones</span>
              </div>

              <div className="space-y-2">
                {exercise.sets.map((set, idx) => {
                  const typeMeta = SET_TYPE_META[set.type ?? 'normal'];
                  return (
                    <div
                      key={set.id}
                      className={`grid grid-cols-12 gap-2 items-center rounded-xl lg:rounded-2xl border p-2.5 transition-colors ${
                        set.completed
                          ? 'bg-emerald-500/10 border-emerald-500/30'
                          : 'bg-slate-100/70 dark:bg-black/30 border-slate-200/70 dark:border-white/[0.06]'
                      }`}
                    >
                      <div className="col-span-2 sm:col-span-2 flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() =>
                            onUpdateSession((prev) => ({
                              ...prev,
                              exercises: prev.exercises.map((ex) =>
                                ex.id === exercise.id
                                  ? {
                                      ...ex,
                                      sets: ex.sets.map((s) =>
                                        s.id === set.id
                                          ? { ...s, type: nextSetType(s.type ?? 'normal') }
                                          : s
                                      ),
                                    }
                                  : ex
                              ),
                            }))
                          }
                          title={`Tipo: ${typeMeta.label} (clic para cambiar)`}
                          aria-label={`Tipo de serie ${idx + 1}: ${typeMeta.label}. Clic para cambiar`}
                          className={`px-2 py-1 min-h-[32px] rounded-lg border text-[11px] font-bold tabular-nums cursor-pointer transition-colors ${typeMeta.badgeClass}`}
                        >
                          {set.type === 'normal' ? `#${idx + 1}` : typeMeta.short}
                        </button>
                      </div>

                      <div className="col-span-3 sm:col-span-3">
                        <input
                          type="number"
                          step="0.5"
                          min="0"
                          aria-label={`Peso serie ${idx + 1} de ${exercise.name}`}
                          value={set.weightKg}
                          onChange={(e) => {
                            const val = Math.max(0, Number(e.target.value) || 0);
                            onUpdateSession((prev) => ({
                              ...prev,
                              exercises: prev.exercises.map((ex) =>
                                ex.id === exercise.id
                                  ? {
                                      ...ex,
                                      sets: ex.sets.map((s) =>
                                        s.id === set.id ? { ...s, weightKg: val } : s
                                      ),
                                    }
                                  : ex
                              ),
                            }));
                          }}
                          className="w-full bg-white/90 dark:bg-black/40 border border-slate-200 dark:border-white/10 rounded-xl px-2.5 py-2 text-xs sm:text-sm tabular-nums text-slate-900 dark:text-white focus:outline-none focus:border-cyan-500 focus:ring-2 focus:ring-cyan-500/20"
                        />
                      </div>

                      <div className="col-span-3 sm:col-span-2">
                        <input
                          type="number"
                          min="0"
                          aria-label={`Repeticiones serie ${idx + 1} de ${exercise.name}`}
                          value={set.reps}
                          onChange={(e) => {
                            const val = Math.max(0, Number(e.target.value) || 0);
                            onUpdateSession((prev) => ({
                              ...prev,
                              exercises: prev.exercises.map((ex) =>
                                ex.id === exercise.id
                                  ? {
                                      ...ex,
                                      sets: ex.sets.map((s) =>
                                        s.id === set.id ? { ...s, reps: val } : s
                                      ),
                                    }
                                  : ex
                              ),
                            }));
                          }}
                          className="w-full bg-white/90 dark:bg-black/40 border border-slate-200 dark:border-white/10 rounded-xl px-2.5 py-2 text-xs sm:text-sm tabular-nums text-slate-900 dark:text-white focus:outline-none focus:border-cyan-500 focus:ring-2 focus:ring-cyan-500/20"
                        />
                      </div>

                      <div className="hidden sm:block sm:col-span-2">
                        <input
                          type="number"
                          step="0.5"
                          min="5"
                          max="10"
                          title={describeRpe(set.rpe)}
                          aria-label={`RPE serie ${idx + 1} de ${exercise.name}`}
                          value={set.rpe}
                          onChange={(e) => {
                            const val = Math.min(10, Math.max(5, Number(e.target.value) || 8));
                            onUpdateSession((prev) => ({
                              ...prev,
                              exercises: prev.exercises.map((ex) =>
                                ex.id === exercise.id
                                  ? {
                                      ...ex,
                                      sets: ex.sets.map((s) =>
                                        s.id === set.id ? { ...s, rpe: val } : s
                                      ),
                                    }
                                  : ex
                              ),
                            }));
                          }}
                          className="w-full bg-white/90 dark:bg-black/40 border border-slate-200 dark:border-white/10 rounded-xl px-2.5 py-2 text-xs sm:text-sm tabular-nums text-slate-900 dark:text-white focus:outline-none focus:border-cyan-500 focus:ring-2 focus:ring-cyan-500/20"
                        />
                      </div>

                      <div className="col-span-4 sm:col-span-3 flex items-center justify-end gap-1">
                        <button
                          type="button"
                          onClick={() => {
                            const nextCompleted = !set.completed;
                            onUpdateSession((prev) => ({
                              ...prev,
                              exercises: prev.exercises.map((ex) =>
                                ex.id === exercise.id
                                  ? {
                                      ...ex,
                                      sets: ex.sets.map((s) =>
                                        s.id === set.id
                                          ? { ...s, completed: nextCompleted }
                                          : s
                                      ),
                                    }
                                  : ex
                              ),
                            }));
                            if (nextCompleted) {
                              startRest(exercise.restSeconds || 90);
                            }
                          }}
                          aria-label={`${set.completed ? 'Desmarcar' : 'Completar'} serie ${idx + 1} de ${exercise.name}`}
                          aria-pressed={set.completed}
                          className={`px-3 py-2 min-h-[40px] rounded-xl border text-xs font-bold transition-all cursor-pointer active:scale-95 inline-flex items-center gap-1 whitespace-nowrap ${
                            set.completed
                              ? 'bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 border-emerald-500/40'
                              : 'bg-white/80 dark:bg-white/[0.06] text-slate-700 dark:text-slate-300 border-slate-300/60 dark:border-white/10 hover:border-cyan-500/40'
                          }`}
                        >
                          <Check className="w-3.5 h-3.5" />
                          <span className="hidden sm:inline">
                            {set.completed ? 'Hecha' : 'Marcar'}
                          </span>
                        </button>

                        <button
                          type="button"
                          onClick={() =>
                            onUpdateSession((prev) => ({
                              ...prev,
                              exercises: prev.exercises.map((ex) =>
                                ex.id === exercise.id
                                  ? {
                                      ...ex,
                                      sets: [
                                        ...ex.sets.slice(0, idx + 1),
                                        {
                                          ...set,
                                          id: `set-copy-${Date.now()}-${Math.random()}`,
                                          completed: false,
                                        },
                                        ...ex.sets.slice(idx + 1),
                                      ],
                                    }
                                  : ex
                              ),
                            }))
                          }
                          aria-label={`Duplicar serie ${idx + 1} de ${exercise.name}`}
                          title="Duplicar serie"
                          className="hidden sm:flex p-2 min-h-[40px] min-w-[34px] rounded-xl text-slate-400 hover:text-cyan-600 dark:hover:text-cyan-300 hover:bg-cyan-500/10 transition-colors cursor-pointer items-center justify-center"
                        >
                          <Copy className="w-3.5 h-3.5" />
                        </button>

                        {exercise.sets.length > 1 && (
                          <button
                            type="button"
                            onClick={() =>
                              onUpdateSession((prev) => ({
                                ...prev,
                                exercises: prev.exercises.map((ex) =>
                                  ex.id === exercise.id
                                    ? {
                                        ...ex,
                                        sets: ex.sets.filter((s) => s.id !== set.id),
                                      }
                                    : ex
                                ),
                              }))
                            }
                            aria-label={`Quitar serie ${idx + 1} de ${exercise.name}`}
                            className="p-2 min-h-[40px] min-w-[34px] rounded-xl text-slate-400 hover:text-rose-500 hover:bg-rose-500/10 transition-colors cursor-pointer flex items-center justify-center"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="pt-1 flex flex-wrap items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => {
                    const lastSet = exercise.sets[exercise.sets.length - 1];
                    onUpdateSession((prev) => ({
                      ...prev,
                      exercises: prev.exercises.map((ex) =>
                        ex.id === exercise.id
                          ? {
                              ...ex,
                              sets: [
                                ...ex.sets,
                                {
                                  id: `set-added-${Date.now()}-${Math.random()}`,
                                  type: 'normal',
                                  weightKg: lastSet?.weightKg ?? 40,
                                  reps: lastSet?.reps ?? 10,
                                  rpe: lastSet?.rpe ?? 8,
                                  completed: false,
                                },
                              ],
                            }
                          : ex
                      ),
                    }));
                  }}
                  className="px-3 py-2 min-h-[40px] rounded-xl bg-cyan-500/10 hover:bg-cyan-500/20 border border-cyan-500/25 text-cyan-700 dark:text-cyan-300 text-xs font-semibold transition-colors cursor-pointer inline-flex items-center gap-1.5"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Añadir serie
                </button>
                <span className="text-[11px] text-slate-500 dark:text-slate-400">
                  Clic en # para alternar Calentamiento (C), Drop Set (D) o Rest-Pause (RP)
                </span>
              </div>
            </section>
          );
        })}
      </div>

      {/* Add Exercise Footer CTA */}
      <div className="flex justify-center">
        <button
          type="button"
          onClick={onOpenAddExercise}
          className="px-4 py-2.5 min-h-[42px] rounded-2xl bg-cyan-500/10 hover:bg-cyan-500/20 border border-cyan-500/25 text-cyan-700 dark:text-cyan-300 text-xs font-bold transition-colors cursor-pointer inline-flex items-center gap-2"
        >
          <Plus className="w-4 h-4" />
          Añadir ejercicio a esta sesión
        </button>
      </div>
    </div>
  );
}
