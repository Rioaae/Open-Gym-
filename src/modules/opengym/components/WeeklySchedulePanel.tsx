import { useEffect, useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  BarChart3,
  Calendar,
  Check,
  ChevronDown,
  ChevronRight,
  ChevronUp,
  Dumbbell,
  Moon,
  Play,
  Plus,
  Repeat,
  Trash2,
  X,
} from 'lucide-react';
import {
  ExerciseLibraryItem,
  Routine,
  TrainingScheduleMode,
  WeekdayIndex,
  WeeklyScheduleState,
} from '../types';
import {
  WEEKDAY_META,
  clearDaySchedule,
  computeAnatomicalLoadForExercises,
  computeScheduledWeeklyMuscleVolume,
  getWeekdayIndex,
  toggleRoutineOnDay,
} from '../opengymLogic';
import { AnatomicalBodyMap } from './AnatomicalBodyMap';

interface WeeklySchedulePanelProps {
  schedule: WeeklyScheduleState;
  routines: Routine[];
  libraryById: Map<string, ExerciseLibraryItem>;
  onChangeSchedule: (next: WeeklyScheduleState) => void;
  onStartRoutine: (routine: Routine) => void;
  onCreateRoutine: () => void;
  onBrowseProgrammes: () => void;
}

export function WeeklySchedulePanel({
  schedule,
  routines,
  libraryById,
  onChangeSchedule,
  onStartRoutine,
  onCreateRoutine,
  onBrowseProgrammes,
}: WeeklySchedulePanelProps) {
  const [editingDay, setEditingDay] = useState<WeekdayIndex | null>(null);
  const [volumeExpanded, setVolumeExpanded] = useState(true);
  const todayIndex = getWeekdayIndex();

  useEffect(() => {
    if (editingDay === null) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setEditingDay(null);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [editingDay]);

  const routinesById = useMemo(
    () => new Map(routines.map((r) => [r.id, r])),
    [routines]
  );

  const weeklyVolume = useMemo(
    () => computeScheduledWeeklyMuscleVolume(schedule, routines, libraryById),
    [schedule, routines, libraryById]
  );

  const plannedDaysCount = useMemo(
    () =>
      WEEKDAY_META.filter((d) =>
        (schedule.days[d.index] ?? []).some((id) => routinesById.has(id))
      ).length,
    [schedule.days, routinesById]
  );

  const setMode = (mode: TrainingScheduleMode) => {
    onChangeSchedule({ ...schedule, mode });
  };

  const handleMoveRotation = (idx: number, delta: -1 | 1) => {
    const target = idx + delta;
    if (target < 0 || target >= schedule.rotationOrder.length) return;
    const nextOrder = [...schedule.rotationOrder];
    const [moved] = nextOrder.splice(idx, 1);
    nextOrder.splice(target, 0, moved);
    onChangeSchedule({ ...schedule, rotationOrder: nextOrder });
  };

  const handleRemoveFromRotation = (idx: number) => {
    const nextOrder = schedule.rotationOrder.filter((_, i) => i !== idx);
    const nextCursor =
      nextOrder.length > 0 ? schedule.rotationCursor % nextOrder.length : 0;
    onChangeSchedule({
      ...schedule,
      rotationOrder: nextOrder,
      rotationCursor: nextCursor,
    });
  };

  const handleAddToRotation = (routineId: string) => {
    onChangeSchedule({
      ...schedule,
      rotationOrder: [...schedule.rotationOrder, routineId],
    });
  };

  const editingDayMeta =
    editingDay !== null
      ? WEEKDAY_META.find((m) => m.index === editingDay) ?? null
      : null;

  const maxMuscleSets = Math.max(
    1,
    ...weeklyVolume.byMuscle.map((m) => m.sets)
  );

  return (
    <div className="space-y-3 lg:space-y-5">
      {/* 1. "Cómo entrenas" Mode Card (Semana fija | Rotación) */}
      <section className="rounded-2xl lg:rounded-3xl backdrop-blur-2xl bg-white/75 dark:bg-slate-900/60 border border-slate-200/80 dark:border-white/[0.08] p-4 lg:p-5 shadow-md dark:shadow-xl space-y-2.5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <span className="w-9 h-9 rounded-xl bg-gradient-to-tr from-amber-500 to-orange-500 text-white shadow-md shadow-amber-500/20 flex items-center justify-center shrink-0">
              <Repeat className="w-4 h-4" />
            </span>
            <div>
              <h2 className="text-sm font-bold text-slate-900 dark:text-white tracking-tight">
                Cómo entrenas
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {schedule.mode === 'fixed'
                  ? 'Las mismas rutinas los mismos días, cada semana.'
                  : 'Alterna tus rutinas en orden sin depender de un día fijo.'}
              </p>
            </div>
          </div>

          <div
            role="group"
            aria-label="Modo de programación semanal"
            className="flex items-center p-1 bg-slate-200/60 dark:bg-black/40 border border-slate-300/40 dark:border-white/[0.06] rounded-2xl self-start sm:self-auto"
          >
            <button
              type="button"
              onClick={() => setMode('fixed')}
              className={`rounded-xl px-3.5 py-1.5 min-h-[34px] text-xs transition-all cursor-pointer whitespace-nowrap ${
                schedule.mode === 'fixed'
                  ? 'bg-gradient-to-r from-cyan-600 to-lime-600 text-white shadow-sm font-bold'
                  : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white font-medium'
              }`}
            >
              Semana fija
            </button>
            <button
              type="button"
              onClick={() => setMode('rotation')}
              className={`rounded-xl px-3.5 py-1.5 min-h-[34px] text-xs transition-all cursor-pointer whitespace-nowrap ${
                schedule.mode === 'rotation'
                  ? 'bg-gradient-to-r from-cyan-600 to-lime-600 text-white shadow-sm font-bold'
                  : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white font-medium'
              }`}
            >
              Rotación
            </button>
          </div>
        </div>
      </section>

      {/* 2. Fixed Week Schedule (Lu - Do) OR Rotation Queue */}
      {schedule.mode === 'fixed' ? (
        <section
          aria-label="Horario semanal por día"
          className="rounded-2xl lg:rounded-3xl backdrop-blur-2xl bg-white/75 dark:bg-slate-900/60 border border-slate-200/80 dark:border-white/[0.08] p-4 lg:p-6 shadow-md dark:shadow-xl space-y-3"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-sm font-bold text-slate-900 dark:text-white tracking-tight flex items-center gap-2">
              <Calendar className="w-4 h-4 text-cyan-600 dark:text-cyan-400" />
              Esta semana
            </h3>
            <span className="text-xs font-semibold px-2.5 py-1 rounded-xl border bg-slate-100/80 dark:bg-white/[0.06] border-slate-200/80 dark:border-white/10 text-slate-600 dark:text-slate-300 tabular-nums">
              {plannedDaysCount} {plannedDaysCount === 1 ? 'día activo' : 'días activos'} ·{' '}
              {7 - plannedDaysCount} descanso
            </span>
          </div>

          <div className="space-y-2">
            {WEEKDAY_META.map((day) => {
              const isToday = day.index === todayIndex;
              const assignedRoutines = (schedule.days[day.index] ?? [])
                .map((id) => routinesById.get(id))
                .filter((r): r is Routine => Boolean(r));
              const hasWorkout = assignedRoutines.length > 0;
              const totalExercises = assignedRoutines.reduce(
                (acc, rt) => acc + rt.exercises.length,
                0
              );
              const totalMinutes = assignedRoutines.reduce(
                (acc, rt) => acc + rt.estimatedMinutes,
                0
              );

              const dayMuscleLoad = hasWorkout
                ? computeAnatomicalLoadForExercises(
                    assignedRoutines.flatMap((rt) =>
                      rt.exercises.map((ex) => ({
                        exerciseId: ex.exerciseId,
                        muscleGroup: ex.muscleGroup,
                        setsCount: ex.targetSets,
                      }))
                    ),
                    libraryById
                  )
                : {};

              return (
                <div
                  key={day.index}
                  className={`rounded-2xl border transition-all flex items-center justify-between gap-3 p-3 sm:p-3.5 ${
                    isToday
                      ? 'bg-gradient-to-r from-cyan-500/12 via-lime-500/8 to-transparent border-cyan-500/35 shadow-sm'
                      : hasWorkout
                      ? 'bg-slate-100/75 dark:bg-black/35 border-slate-200/80 dark:border-white/[0.07] hover:border-cyan-500/35'
                      : 'bg-slate-100/45 dark:bg-black/20 border-slate-200/60 dark:border-white/[0.05] hover:border-slate-300 dark:hover:border-white/15'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => setEditingDay(day.index)}
                    aria-label={`Planificar ${day.full}: ${
                      hasWorkout
                        ? assignedRoutines.map((r) => r.name).join(' + ')
                        : 'Día de descanso'
                    }`}
                    className="flex items-center gap-3 min-w-0 flex-1 text-left cursor-pointer"
                  >
                    {/* Weekday Label */}
                    <span
                      className={`w-8 text-xs font-bold shrink-0 ${
                        isToday
                          ? 'text-lime-600 dark:text-lime-400'
                          : 'text-slate-500 dark:text-slate-400'
                      }`}
                    >
                      {day.short}
                    </span>

                    {/* Workout or Rest Icon */}
                    {hasWorkout ? (
                      <span className="w-9 h-9 rounded-xl bg-gradient-to-tr from-cyan-500 to-lime-500 text-white shadow-sm shadow-cyan-500/20 flex items-center justify-center shrink-0">
                        <Dumbbell className="w-4 h-4" />
                      </span>
                    ) : (
                      <span className="w-9 h-9 rounded-xl bg-slate-200/80 dark:bg-white/[0.07] border border-slate-300/50 dark:border-white/[0.08] text-slate-400 dark:text-slate-500 flex items-center justify-center shrink-0">
                        <Moon className="w-4 h-4" />
                      </span>
                    )}

                    {/* Title & Metadata */}
                    <div className="min-w-0 flex-1">
                      {hasWorkout ? (
                        <>
                          <div className="flex flex-wrap items-center gap-1.5">
                            <p className="text-xs sm:text-sm font-bold text-slate-900 dark:text-white truncate">
                              {assignedRoutines.map((r) => r.name).join(' + ')}
                            </p>
                            {isToday && (
                              <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-md bg-lime-500/15 text-lime-700 dark:text-lime-300 border border-lime-500/25">
                                Hoy
                              </span>
                            )}
                          </div>
                          <p className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums mt-0.5">
                            {totalExercises} ejercicios · ~{totalMinutes} min
                            {assignedRoutines.length > 1
                              ? ` · ${assignedRoutines.length} sesiones`
                              : ''}
                          </p>
                        </>
                      ) : (
                        <>
                          <div className="flex items-center gap-1.5">
                            <p className="text-xs sm:text-sm font-semibold text-slate-600 dark:text-slate-300">
                              Día de descanso
                            </p>
                            {isToday && (
                              <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-md bg-slate-200/80 dark:bg-white/10 text-slate-600 dark:text-slate-300">
                                Hoy
                              </span>
                            )}
                          </div>
                          <p className="text-[11px] text-slate-400 dark:text-slate-500 mt-0.5">
                            Toca para planificar algo
                          </p>
                        </>
                      )}
                    </div>
                  </button>

                  {/* Right Side: Mini BodyMap + Quick Start + Edit Chevron */}
                  <div className="flex items-center gap-2 shrink-0">
                    {hasWorkout && (
                      <div className="hidden sm:block">
                        <AnatomicalBodyMap load={dayMuscleLoad} compact />
                      </div>
                    )}
                    {hasWorkout && (
                      <button
                        type="button"
                        onClick={() => onStartRoutine(assignedRoutines[0])}
                        aria-label={`Empezar ${assignedRoutines[0].name}`}
                        className="px-2.5 py-1.5 min-h-[34px] rounded-xl bg-cyan-500/15 hover:bg-cyan-500/25 border border-cyan-500/25 text-cyan-700 dark:text-cyan-300 text-[11px] font-bold cursor-pointer inline-flex items-center gap-1 whitespace-nowrap"
                      >
                        <Play className="w-3 h-3 fill-current" />
                        <span className="hidden md:inline">Empezar</span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => setEditingDay(day.index)}
                      aria-label={`Elegir rutinas para ${day.full}`}
                      className="p-2 rounded-xl text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-200/70 dark:hover:bg-white/[0.08] cursor-pointer"
                    >
                      <ChevronRight className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>

          <p className="text-[11px] text-slate-500 dark:text-slate-400 px-1 pt-0.5">
            ¿Dos rutinas en un día? Toca el día y elige las dos.
          </p>
        </section>
      ) : (
        /* Rotation Queue Mode */
        <section
          aria-label="Cola de rotación de rutinas"
          className="rounded-2xl lg:rounded-3xl backdrop-blur-2xl bg-white/75 dark:bg-slate-900/60 border border-slate-200/80 dark:border-white/[0.08] p-4 lg:p-6 shadow-md dark:shadow-xl space-y-4"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-bold text-slate-900 dark:text-white tracking-tight flex items-center gap-2">
                <Repeat className="w-4 h-4 text-cyan-600 dark:text-cyan-400" />
                Orden de rotación
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Al terminar una sesión, la siguiente en la cola pasa automáticamente a estar lista para tu próximo día.
              </p>
            </div>
          </div>

          {schedule.rotationOrder.length > 0 ? (
            <div className="space-y-2">
              {schedule.rotationOrder.map((rtId, idx) => {
                const rt = routinesById.get(rtId);
                if (!rt) return null;
                const isNext =
                  idx ===
                  schedule.rotationCursor %
                    Math.max(1, schedule.rotationOrder.length);

                return (
                  <div
                    key={`${rtId}-${idx}`}
                    className={`rounded-2xl border p-3.5 flex flex-wrap items-center justify-between gap-3 ${
                      isNext
                        ? 'bg-gradient-to-r from-cyan-500/12 via-lime-500/10 to-transparent border-cyan-500/35'
                        : 'bg-slate-100/70 dark:bg-black/30 border-slate-200/70 dark:border-white/[0.06]'
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0 flex-1">
                      <span
                        className={`w-7 h-7 rounded-xl text-xs font-bold tabular-nums flex items-center justify-center shrink-0 ${
                          isNext
                            ? 'bg-gradient-to-tr from-cyan-600 to-lime-600 text-white'
                            : 'bg-slate-200/80 dark:bg-white/[0.08] text-slate-600 dark:text-slate-300'
                        }`}
                      >
                        {idx + 1}
                      </span>
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <p className="text-xs sm:text-sm font-bold text-slate-900 dark:text-white truncate">
                            {rt.name}
                          </p>
                          {isNext && (
                            <span className="text-[10px] font-bold px-2 py-0.5 rounded-lg bg-lime-500/15 text-lime-700 dark:text-lime-300 border border-lime-500/25">
                              Siguiente
                            </span>
                          )}
                        </div>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                          {rt.split} · {rt.exercises.length} ejercicios · ~{rt.estimatedMinutes} min
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      {!isNext && (
                        <button
                          type="button"
                          onClick={() =>
                            onChangeSchedule({ ...schedule, rotationCursor: idx })
                          }
                          className="px-2.5 py-1.5 rounded-xl bg-slate-200/80 dark:bg-white/[0.07] hover:bg-cyan-500/15 text-[11px] font-semibold text-slate-600 dark:text-slate-300 hover:text-cyan-700 dark:hover:text-cyan-300 cursor-pointer"
                        >
                          Siguiente
                        </button>
                      )}
                      {isNext && (
                        <button
                          type="button"
                          onClick={() => onStartRoutine(rt)}
                          className="px-3 py-1.5 rounded-xl bg-gradient-to-r from-cyan-600 to-lime-600 text-white text-[11px] font-bold cursor-pointer inline-flex items-center gap-1"
                        >
                          <Play className="w-3 h-3 fill-current" />
                          Empezar
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => handleMoveRotation(idx, -1)}
                        disabled={idx === 0}
                        aria-label={`Subir ${rt.name}`}
                        className="p-1.5 rounded-lg text-slate-400 hover:text-slate-900 dark:hover:text-white disabled:opacity-30 cursor-pointer"
                      >
                        <ArrowUp className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleMoveRotation(idx, 1)}
                        disabled={idx === schedule.rotationOrder.length - 1}
                        aria-label={`Bajar ${rt.name}`}
                        className="p-1.5 rounded-lg text-slate-400 hover:text-slate-900 dark:hover:text-white disabled:opacity-30 cursor-pointer"
                      >
                        <ArrowDown className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleRemoveFromRotation(idx)}
                        aria-label={`Quitar ${rt.name} de la rotación`}
                        className="p-1.5 rounded-lg text-slate-400 hover:text-rose-500 hover:bg-rose-500/10 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <p className="text-xs text-slate-500 dark:text-slate-400 py-2">
              Añade al menos una rutina para empezar tu rotación.
            </p>
          )}

          {/* Add routine to rotation */}
          {routines.length > 0 && (
            <div className="pt-2 border-t border-slate-200/70 dark:border-white/[0.06] space-y-2">
              <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                Añadir rutina a la cola de rotación:
              </p>
              <div className="flex flex-wrap gap-1.5">
                {routines.map((rt) => (
                  <button
                    key={rt.id}
                    type="button"
                    onClick={() => handleAddToRotation(rt.id)}
                    className="px-3 py-1.5 rounded-xl bg-slate-100/80 dark:bg-black/35 border border-slate-200/80 dark:border-white/[0.08] hover:border-cyan-500/40 text-xs font-semibold text-slate-700 dark:text-slate-200 inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Plus className="w-3 h-3 text-cyan-600 dark:text-cyan-400" />
                    {rt.name}
                  </button>
                ))}
              </div>
            </div>
          )}
        </section>
      )}

      {/* 3. "Volumen muscular semanal" Card (mirrors openGym bottom card) */}
      <section className="rounded-2xl lg:rounded-3xl backdrop-blur-2xl bg-white/75 dark:bg-slate-900/60 border border-slate-200/80 dark:border-white/[0.08] p-4 lg:p-6 shadow-md dark:shadow-xl space-y-4">
        <button
          type="button"
          onClick={() => setVolumeExpanded((v) => !v)}
          aria-expanded={volumeExpanded}
          className="w-full flex items-center justify-between gap-3 text-left cursor-pointer"
        >
          <div className="flex items-center gap-3 min-w-0">
            <span className="w-9 h-9 rounded-xl bg-indigo-500/15 border border-indigo-500/25 text-indigo-600 dark:text-indigo-300 flex items-center justify-center shrink-0">
              <BarChart3 className="w-4 h-4" />
            </span>
            <div className="min-w-0">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white tracking-tight">
                Volumen muscular semanal
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                {weeklyVolume.totalSets} series planificadas ·{' '}
                {weeklyVolume.byMuscle.length} grupos musculares
              </p>
            </div>
          </div>
          {volumeExpanded ? (
            <ChevronUp className="w-4 h-4 text-slate-400 shrink-0" />
          ) : (
            <ChevronDown className="w-4 h-4 text-slate-400 shrink-0" />
          )}
        </button>

        {volumeExpanded && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-center pt-2 border-t border-slate-200/70 dark:border-white/[0.06]">
            {weeklyVolume.byMuscle.length > 0 ? (
              <>
                <div className="lg:col-span-7 space-y-2.5">
                  {weeklyVolume.byMuscle.map((item) => {
                    const pct = Math.min(
                      100,
                      Math.round((item.sets / Math.max(12, maxMuscleSets)) * 100)
                    );
                    const zoneLabel =
                      item.sets >= 10 && item.sets <= 20
                        ? 'Óptimo'
                        : item.sets > 20
                        ? 'Alto'
                        : 'Base';
                    const zoneColor =
                      item.sets >= 10 && item.sets <= 20
                        ? 'text-emerald-700 dark:text-emerald-300'
                        : item.sets > 20
                        ? 'text-amber-700 dark:text-amber-300'
                        : 'text-slate-500 dark:text-slate-400';

                    return (
                      <div key={item.muscleGroup} className="space-y-1">
                        <div className="flex items-center justify-between gap-2 text-xs">
                          <span className="font-semibold text-slate-800 dark:text-slate-100">
                            {item.muscleGroup}
                          </span>
                          <span className="tabular-nums flex items-center gap-2">
                            <span className={`text-[11px] font-semibold ${zoneColor}`}>
                              {zoneLabel}
                            </span>
                            <strong className="text-slate-900 dark:text-white">
                              {item.sets} series
                            </strong>
                          </span>
                        </div>
                        <div className="h-2 rounded-full bg-slate-200/80 dark:bg-white/[0.08] overflow-hidden">
                          <div
                            className="h-full rounded-full bg-gradient-to-r from-cyan-500 to-lime-500 transition-all duration-300"
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>

                <div className="lg:col-span-5 flex justify-center">
                  <AnatomicalBodyMap load={weeklyVolume.anatomicalLoad} />
                </div>
              </>
            ) : (
              <p className="lg:col-span-12 text-xs text-slate-500 dark:text-slate-400 py-2">
                Asigna al menos una rutina a tu horario semanal para ver el reparto de series por músculo.
              </p>
            )}
          </div>
        )}
      </section>

      {/* 4. Day Assignment Picker Modal */}
      {editingDay !== null && editingDayMeta && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="day-schedule-modal-title"
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-md flex items-center justify-center p-4"
          onClick={(e) => {
            if (e.target === e.currentTarget) setEditingDay(null);
          }}
        >
          <div className="w-full max-w-lg max-h-[88vh] overflow-y-auto rounded-2xl lg:rounded-3xl backdrop-blur-3xl bg-white/95 dark:bg-[#0d1424]/95 border border-slate-200/80 dark:border-white/[0.14] shadow-2xl p-5 lg:p-6 space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2
                  id="day-schedule-modal-title"
                  className="text-base sm:text-lg font-bold text-slate-900 dark:text-white tracking-tight flex items-center gap-2"
                >
                  <Calendar className="w-4 h-4 text-cyan-600 dark:text-cyan-400" />
                  Planificar {editingDayMeta.full}
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Marca una o varias rutinas para este día, o déjalo como día de descanso.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setEditingDay(null)}
                aria-label="Cerrar selector de día"
                className="p-2 rounded-xl text-slate-500 hover:text-slate-900 dark:hover:text-white hover:bg-slate-200/70 dark:hover:bg-white/[0.08] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Rest Day Quick Option */}
            <button
              type="button"
              onClick={() => {
                onChangeSchedule(clearDaySchedule(schedule, editingDay));
              }}
              className={`w-full text-left rounded-2xl p-3 border transition-all cursor-pointer flex items-center justify-between gap-3 ${
                (schedule.days[editingDay] ?? []).length === 0
                  ? 'bg-cyan-500/15 border-cyan-500/40'
                  : 'bg-slate-100/75 dark:bg-black/35 border-slate-200/70 dark:border-white/[0.07] hover:border-cyan-500/35'
              }`}
            >
              <div className="flex items-center gap-3">
                <span className="w-8 h-8 rounded-xl bg-slate-200/80 dark:bg-white/[0.08] text-slate-600 dark:text-slate-300 flex items-center justify-center shrink-0">
                  <Moon className="w-4 h-4" />
                </span>
                <div>
                  <p className="text-xs sm:text-sm font-bold text-slate-900 dark:text-white">
                    Día de descanso
                  </p>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    Sin rutinas asignadas para recuperación
                  </p>
                </div>
              </div>
              {(schedule.days[editingDay] ?? []).length === 0 && (
                <span className="w-6 h-6 rounded-full bg-gradient-to-r from-cyan-600 to-lime-600 text-white flex items-center justify-center shrink-0">
                  <Check className="w-3.5 h-3.5" />
                </span>
              )}
            </button>

            {/* Multi-select list of user's routines */}
            <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
              {routines.map((rt) => {
                const isSelected = (schedule.days[editingDay] ?? []).includes(rt.id);
                return (
                  <button
                    key={rt.id}
                    type="button"
                    onClick={() =>
                      onChangeSchedule(toggleRoutineOnDay(schedule, editingDay, rt.id))
                    }
                    className={`w-full text-left rounded-2xl p-3 border transition-all cursor-pointer flex items-center justify-between gap-3 ${
                      isSelected
                        ? 'bg-gradient-to-r from-cyan-500/15 to-lime-500/10 border-cyan-500/45 shadow-sm'
                        : 'bg-slate-100/70 dark:bg-black/30 border-slate-200/70 dark:border-white/[0.06] hover:border-cyan-500/35'
                    }`}
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <p className="text-xs sm:text-sm font-bold text-slate-900 dark:text-white truncate">
                          {rt.name}
                        </p>
                        <span className="text-[10px] font-semibold px-2 py-0.5 rounded-lg bg-slate-200/80 dark:bg-white/[0.08] text-slate-600 dark:text-slate-300">
                          {rt.split}
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums mt-0.5">
                        {rt.exercises.length} ejercicios · ~{rt.estimatedMinutes} min
                      </p>
                    </div>
                    <span
                      className={`w-6 h-6 rounded-full border flex items-center justify-center shrink-0 transition-all ${
                        isSelected
                          ? 'bg-gradient-to-r from-cyan-600 to-lime-600 border-transparent text-white'
                          : 'border-slate-300 dark:border-white/20 text-transparent'
                      }`}
                    >
                      <Check className="w-3.5 h-3.5" />
                    </span>
                  </button>
                );
              })}

              {routines.length === 0 && (
                <div className="rounded-2xl bg-slate-100/70 dark:bg-black/30 border border-slate-200/70 dark:border-white/[0.06] p-4 text-center space-y-2">
                  <p className="text-xs text-slate-600 dark:text-slate-300">
                    Aún no tienes rutinas en tu lista.
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setEditingDay(null);
                      onBrowseProgrammes();
                    }}
                    className="text-xs font-bold text-cyan-700 dark:text-cyan-300 hover:underline cursor-pointer"
                  >
                    Importar uno de los 21 programas openGym →
                  </button>
                </div>
              )}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-200/70 dark:border-white/[0.08]">
              <button
                type="button"
                onClick={() => {
                  setEditingDay(null);
                  onCreateRoutine();
                }}
                className="px-3.5 py-2 min-h-[38px] rounded-xl bg-slate-200/80 dark:bg-white/[0.08] text-slate-700 dark:text-slate-200 text-xs font-semibold cursor-pointer inline-flex items-center gap-1"
              >
                <Plus className="w-3.5 h-3.5" />
                Nueva rutina
              </button>
              <button
                type="button"
                onClick={() => setEditingDay(null)}
                className="px-4 py-2 min-h-[38px] rounded-2xl bg-gradient-to-r from-cyan-600 to-lime-600 hover:from-cyan-500 hover:to-lime-500 text-white text-xs font-bold shadow-md shadow-cyan-500/20 cursor-pointer"
              >
                Guardar día
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
