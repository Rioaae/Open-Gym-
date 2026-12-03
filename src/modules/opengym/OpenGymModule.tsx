import { useEffect, useMemo, useState } from 'react';
import {
  Accessibility,
  Activity,
  BarChart3,
  BookOpen,
  CheckCircle2,
  Dumbbell,
  LayoutGrid,
  ListChecks,
  Plus,
  Sparkles,
  X,
} from 'lucide-react';
import {
  ActiveSession,
  BodyMetric,
  ExerciseLibraryItem,
  GymCheckIn,
  OpenGymSubView,
  Routine,
  StarterPlan,
  WeeklyScheduleState,
  WorkoutSession,
} from './types';
import {
  CORE_EXERCISES_ES,
  INITIAL_ROUTINES,
  STARTER_PLANS,
  createInitialBodyMetrics,
  createInitialHistory,
} from './opengymData';
import {
  buildScheduleForImportedPlan,
  computeDashboardMetrics,
  computePersonalRecords,
  computeWeeklyActivity,
  countPlannedWeeklyWorkouts,
  createActiveSessionFromRoutine,
  createDefaultWeeklySchedule,
  finalizeActiveSession,
  sanitizeScheduleRoutines,
  toDateKey,
} from './opengymLogic';
import { OverviewView } from './components/OverviewView';
import { ActiveWorkoutView } from './components/ActiveWorkoutView';
import { RoutinesView } from './components/RoutinesView';
import { ExerciseLibraryView } from './components/ExerciseLibraryView';
import { MuscleExplorerView } from './components/MuscleExplorerView';
import { ProgressView } from './components/ProgressView';
import { AiRoutineModal } from './components/AiRoutineModal';
import {
  AddExerciseModal,
  BodyMetricModal,
  CustomExerciseModal,
  ExerciseDetailModal,
  PlateCalculatorModal,
  RoutineModal,
} from './components/Modals';

const STORAGE_KEYS = {
  routines: 'opengym_v2_routines',
  history: 'opengym_v2_history',
  active: 'opengym_v2_active_session',
  metrics: 'opengym_v2_body_metrics',
  customExercises: 'opengym_v2_custom_exercises',
  checkIns: 'opengym_v2_checkins',
  targetWeight: 'opengym_v2_target_weight',
  weeklySchedule: 'opengym_v2_weekly_schedule',
};

function loadFromStorage<T>(key: string, fallback: () => T): T {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback();
    return JSON.parse(raw) as T;
  } catch {
    return fallback();
  }
}

function normalizeActiveSession(session: ActiveSession | null): ActiveSession | null {
  if (!session) return null;
  return {
    ...session,
    exercises: session.exercises.map((ex) => ({
      ...ex,
      sets: ex.sets.map((s) => ({
        ...s,
        type: s.type ?? 'normal',
      })),
    })),
  };
}

function inferWeightKg(equipment: string): number {
  const eq = equipment.toLowerCase();
  if (eq.includes('peso corporal') || eq.includes('calistenia') || eq.includes('banda')) return 0;
  if (eq.includes('barra')) return 40;
  if (eq.includes('mancuerna')) return 16;
  if (eq.includes('polea') || eq.includes('máquina')) return 35;
  return 20;
}

function parseRepsFirstNum(reps: string): number {
  const m = reps.match(/\d+/);
  return m ? Number(m[0]) : 10;
}

const SUB_VIEWS: Array<{
  id: OpenGymSubView;
  label: string;
  icon: typeof LayoutGrid;
}> = [
  { id: 'resumen', label: 'Inicio', icon: LayoutGrid },
  { id: 'entreno', label: 'Entreno', icon: Activity },
  { id: 'rutinas', label: 'Rutinas', icon: ListChecks },
  { id: 'ejercicios', label: 'Ejercicios', icon: BookOpen },
  { id: 'musculos', label: 'Músculos', icon: Accessibility },
  { id: 'progreso', label: 'Progreso', icon: BarChart3 },
];

export function OpenGymModule() {
  const [activeView, setActiveView] = useState<OpenGymSubView>('resumen');
  const [routines, setRoutines] = useState<Routine[]>(() =>
    loadFromStorage(STORAGE_KEYS.routines, () => INITIAL_ROUTINES)
  );
  const [history, setHistory] = useState<WorkoutSession[]>(() =>
    loadFromStorage(STORAGE_KEYS.history, createInitialHistory)
  );
  const [activeSession, setActiveSession] = useState<ActiveSession | null>(() =>
    normalizeActiveSession(loadFromStorage(STORAGE_KEYS.active, () => null))
  );
  const [bodyMetrics, setBodyMetrics] = useState<BodyMetric[]>(() =>
    loadFromStorage(STORAGE_KEYS.metrics, createInitialBodyMetrics)
  );
  const [customExercises, setCustomExercises] = useState<ExerciseLibraryItem[]>(() =>
    loadFromStorage(STORAGE_KEYS.customExercises, () => [])
  );
  const [checkIns, setCheckIns] = useState<GymCheckIn[]>(() =>
    loadFromStorage(STORAGE_KEYS.checkIns, () => [])
  );
  const [targetWeightKg, setTargetWeightKg] = useState<number | null>(() =>
    loadFromStorage(STORAGE_KEYS.targetWeight, () => null)
  );
  const [weeklySchedule, setWeeklySchedule] = useState<WeeklyScheduleState>(() =>
    loadFromStorage(STORAGE_KEYS.weeklySchedule, () =>
      createDefaultWeeklySchedule(
        loadFromStorage(STORAGE_KEYS.routines, () => INITIAL_ROUTINES),
        'fixed'
      )
    )
  );

  // Full 5,632-exercise Spanish catalogue + all 21 official openGym programmes
  const [baseLibrary, setBaseLibrary] =
    useState<ExerciseLibraryItem[]>(CORE_EXERCISES_ES);
  const [isLibraryLoading, setIsLibraryLoading] = useState(true);
  const [programmes, setProgrammes] = useState<StarterPlan[]>(STARTER_PLANS);

  // Modals state
  const [routineModalOpen, setRoutineModalOpen] = useState(false);
  const [editingRoutine, setEditingRoutine] = useState<Routine | null>(null);
  const [aiRoutineModalOpen, setAiRoutineModalOpen] = useState(false);
  const [customExerciseModalOpen, setCustomExerciseModalOpen] = useState(false);
  const [addExerciseOpen, setAddExerciseOpen] = useState(false);
  const [swappingExerciseId, setSwappingExerciseId] = useState<string | null>(null);
  const [inspectedExerciseState, setInspectedExerciseState] = useState<{
    exercise: ExerciseLibraryItem;
    initialTab: 'guide' | 'calibrate';
  } | null>(null);
  const [plateCalcWeight, setPlateCalcWeight] = useState<number | null>(null);
  const [bodyMetricModalOpen, setBodyMetricModalOpen] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const exerciseLibrary = useMemo(
    () => [...customExercises, ...baseLibrary],
    [customExercises, baseLibrary]
  );

  const libraryById = useMemo(
    () => new Map(exerciseLibrary.map((ex) => [ex.id, ex])),
    [exerciseLibrary]
  );

  // Async load full Spanish exercise library & official 21 programmes from openGym repo assets
  useEffect(() => {
    let cancelled = false;
    fetch('/data/opengym-exercises-es.json')
      .then((res) => (res.ok ? res.json() : null))
      .then((data: ExerciseLibraryItem[] | null) => {
        if (!cancelled && Array.isArray(data) && data.length > 0) {
          setBaseLibrary(data);
        }
      })
      .catch(() => {
        // Keep CORE_EXERCISES_ES fallback gracefully
      })
      .finally(() => {
        if (!cancelled) setIsLibraryLoading(false);
      });

    fetch('/data/opengym-routines-es.json')
      .then((res) => (res.ok ? res.json() : null))
      .then((data: StarterPlan[] | null) => {
        if (!cancelled && Array.isArray(data) && data.length > 0) {
          setProgrammes(data);
        }
      })
      .catch(() => {
        // Keep STARTER_PLANS fallback gracefully
      });

    return () => {
      cancelled = true;
    };
  }, []);

  // Persist to localStorage
  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEYS.routines, JSON.stringify(routines));
    } catch {
      // Ignore quota errors
    }
  }, [routines]);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEYS.history, JSON.stringify(history));
    } catch {
      // Ignore quota errors
    }
  }, [history]);

  useEffect(() => {
    try {
      window.localStorage.setItem(
        STORAGE_KEYS.active,
        JSON.stringify(activeSession)
      );
    } catch {
      // Ignore quota errors
    }
  }, [activeSession]);

  useEffect(() => {
    try {
      window.localStorage.setItem(
        STORAGE_KEYS.metrics,
        JSON.stringify(bodyMetrics)
      );
    } catch {
      // Ignore quota errors
    }
  }, [bodyMetrics]);

  useEffect(() => {
    try {
      window.localStorage.setItem(
        STORAGE_KEYS.customExercises,
        JSON.stringify(customExercises)
      );
    } catch {
      // Ignore quota errors
    }
  }, [customExercises]);

  useEffect(() => {
    try {
      window.localStorage.setItem(
        STORAGE_KEYS.checkIns,
        JSON.stringify(checkIns)
      );
    } catch {
      // Ignore quota errors
    }
  }, [checkIns]);

  useEffect(() => {
    try {
      window.localStorage.setItem(
        STORAGE_KEYS.targetWeight,
        JSON.stringify(targetWeightKg)
      );
    } catch {
      // Ignore quota errors
    }
  }, [targetWeightKg]);

  useEffect(() => {
    try {
      window.localStorage.setItem(
        STORAGE_KEYS.weeklySchedule,
        JSON.stringify(weeklySchedule)
      );
    } catch {
      // Ignore quota errors
    }
  }, [weeklySchedule]);

  // Live session stopwatch
  useEffect(() => {
    if (!activeSession || !activeSession.isRunning) return;
    const interval = window.setInterval(() => {
      setActiveSession((prev) =>
        prev && prev.isRunning
          ? { ...prev, elapsedSeconds: prev.elapsedSeconds + 1 }
          : prev
      );
    }, 1000);
    return () => window.clearInterval(interval);
  }, [activeSession?.id, activeSession?.isRunning]);

  // Auto-dismiss toast
  useEffect(() => {
    if (!toastMessage) return;
    const timer = window.setTimeout(() => setToastMessage(null), 4000);
    return () => window.clearTimeout(timer);
  }, [toastMessage]);

  const plannedWeeklyGoal = useMemo(() => {
    const validIds = new Set(routines.map((r) => r.id));
    const count = countPlannedWeeklyWorkouts(weeklySchedule, validIds);
    return count > 0 ? count : 5;
  }, [routines, weeklySchedule]);

  const metrics = useMemo(
    () => computeDashboardMetrics(history, plannedWeeklyGoal),
    [history, plannedWeeklyGoal]
  );
  const weeklyActivity = useMemo(() => computeWeeklyActivity(history), [history]);
  const personalRecords = useMemo(
    () => computePersonalRecords(history),
    [history]
  );

  const latestBodyWeightKg = useMemo(() => {
    const sorted = [...bodyMetrics].sort((a, b) => b.date.localeCompare(a.date));
    return sorted[0]?.weightKg ?? 78;
  }, [bodyMetrics]);

  const switchView = (nextView: OpenGymSubView) => {
    setActiveView(nextView);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleToggleTodayCheckIn = () => {
    const today = toDateKey(new Date());
    const exists = checkIns.some((c) => c.date === today);
    if (exists) {
      setCheckIns((prev) => prev.filter((c) => c.date !== today));
      setToastMessage('Check-in de hoy retirado.');
    } else {
      const next: GymCheckIn = {
        id: `ci-${Date.now()}`,
        date: today,
        timestamp: new Date().toISOString(),
        gymName: 'Gimnasio Principal',
      };
      setCheckIns((prev) => [next, ...prev]);
      setToastMessage('¡Check-in en el gimnasio registrado para hoy!');
    }
  };

  const handleStartRoutine = (routine: Routine) => {
    const next = createActiveSessionFromRoutine(routine);
    setActiveSession(next);
    switchView('entreno');
    setToastMessage(`Sesión iniciada: ${routine.name}`);
  };

  const handleStartFreeSession = () => {
    const freeSession: ActiveSession = {
      id: `session-${Date.now()}`,
      routineId: null,
      routineName: 'Entrenamiento Libre',
      split: 'Full Body',
      startedAt: new Date().toISOString(),
      elapsedSeconds: 0,
      isRunning: true,
      notes: '',
      exercises: [],
    };
    setActiveSession(freeSession);
    switchView('entreno');
    setSwappingExerciseId(null);
    setAddExerciseOpen(true);
  };

  const handleFinishSession = () => {
    if (!activeSession) return;
    const { session, newPrExercises } = finalizeActiveSession(
      activeSession,
      history
    );
    setHistory((prev) => [session, ...prev]);
    setActiveSession(null);
    if (weeklySchedule.mode === 'rotation' && weeklySchedule.rotationOrder.length > 0) {
      setWeeklySchedule((prev) => ({
        ...prev,
        rotationCursor: (prev.rotationCursor + 1) % Math.max(1, prev.rotationOrder.length),
      }));
    }
    switchView('progreso');
    if (newPrExercises.length > 0) {
      setToastMessage(
        `Sesión guardada con ${newPrExercises.length} nuevo(s) PR: ${newPrExercises.join(', ')}`
      );
    } else {
      setToastMessage('Sesión completada y guardada en tu historial.');
    }
  };

  const handleDiscardSession = () => {
    setActiveSession(null);
    setToastMessage('Sesión descartada.');
  };

  const buildLoggedExercise = (
    item: ExerciseLibraryItem,
    calibration?: { weightKg: number; sets: number; reps: string; restSeconds: number }
  ) => {
    const suggestedKg = calibration ? calibration.weightKg : inferWeightKg(item.equipment);
    const setsCount = calibration ? Math.max(1, Math.min(8, calibration.sets)) : 3;
    const repsStr = calibration ? calibration.reps : '8-10';
    const repsNum = parseRepsFirstNum(repsStr);
    const restSec = calibration ? calibration.restSeconds : 90;

    return {
      id: `active-ex-${Date.now()}-${Math.random()}`,
      exerciseId: item.id,
      name: item.name,
      muscleGroup: item.muscleGroup,
      equipment: item.equipment,
      targetReps: repsStr,
      restSeconds: restSec,
      sets: Array.from({ length: setsCount }, (_, i) => ({
        id: `set-${Date.now()}-${i}-${Math.random()}`,
        type: 'normal' as const,
        weightKg: suggestedKg,
        reps: repsNum,
        rpe: 8,
        completed: false,
      })),
    };
  };

  const handleSelectExerciseInModal = (item: ExerciseLibraryItem) => {
    if (swappingExerciseId) {
      setActiveSession((prev) => {
        if (!prev) return prev;
        return {
          ...prev,
          exercises: prev.exercises.map((ex) =>
            ex.id === swappingExerciseId
              ? {
                  ...ex,
                  exerciseId: item.id,
                  name: item.name,
                  muscleGroup: item.muscleGroup,
                  equipment: item.equipment,
                }
              : ex
          ),
        };
      });
      setSwappingExerciseId(null);
      setAddExerciseOpen(false);
      setToastMessage(`Ejercicio sustituido por: ${item.name}`);
      return;
    }

    setActiveSession((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        exercises: [...prev.exercises, buildLoggedExercise(item)],
      };
    });
    setAddExerciseOpen(false);
    setToastMessage(`Ejercicio añadido: ${item.name}`);
  };

  const handleQuickAddFromLibrary = (
    item: ExerciseLibraryItem,
    calibration?: { weightKg: number; sets: number; reps: string; restSeconds: number }
  ) => {
    setInspectedExerciseState(null);

    if (activeSession) {
      const existingInSession = activeSession.exercises.find(
        (ex) => ex.exerciseId === item.id
      );

      if (existingInSession && calibration) {
        const repsNum = parseRepsFirstNum(calibration.reps);
        setActiveSession((prev) =>
          prev
            ? {
                ...prev,
                exercises: prev.exercises.map((ex) =>
                  ex.exerciseId === item.id
                    ? {
                        ...ex,
                        targetReps: calibration.reps,
                        restSeconds: calibration.restSeconds,
                        sets: Array.from(
                          { length: Math.max(1, Math.min(8, calibration.sets)) },
                          (_, i) => ({
                            id: ex.sets[i]?.id ?? `set-cal-${Date.now()}-${i}`,
                            type: 'normal' as const,
                            weightKg: calibration.weightKg,
                            reps: repsNum,
                            rpe: 8,
                            completed: ex.sets[i]?.completed ?? false,
                          })
                        ),
                      }
                    : ex
                ),
              }
            : prev
        );
        switchView('entreno');
        setToastMessage(
          `Calibración IA aplicada a ${item.name} (${calibration.weightKg} kg · ${calibration.sets}×${calibration.reps}).`
        );
        return;
      }

      setActiveSession((prev) =>
        prev
          ? {
              ...prev,
              exercises: [
                ...prev.exercises,
                buildLoggedExercise(item, calibration),
              ],
            }
          : prev
      );
      switchView('entreno');
      setToastMessage(
        calibration
          ? `Añadido con calibración IA: ${item.name} (${calibration.weightKg} kg)`
          : `Añadido a tu sesión activa: ${item.name}`
      );
    } else {
      const quickSession: ActiveSession = {
        id: `session-${Date.now()}`,
        routineId: null,
        routineName: `Entreno — ${item.muscleGroup}`,
        split: 'Full Body',
        startedAt: new Date().toISOString(),
        elapsedSeconds: 0,
        isRunning: true,
        notes: '',
        exercises: [buildLoggedExercise(item, calibration)],
      };
      setActiveSession(quickSession);
      switchView('entreno');
      setToastMessage(
        calibration
          ? `Sesión iniciada con ${item.name} calibrado por IA (${calibration.weightKg} kg)`
          : `Sesión iniciada con ${item.name}`
      );
    }
  };

  const handleInspectExercise = (
    exercise: ExerciseLibraryItem,
    tab: 'guide' | 'calibrate' = 'guide'
  ) => {
    setInspectedExerciseState({ exercise, initialTab: tab });
  };

  const handleInspectExerciseById = (
    exerciseId: string,
    fallbackName: string,
    tab: 'guide' | 'calibrate' = 'guide'
  ) => {
    const match =
      libraryById.get(exerciseId) ??
      CORE_EXERCISES_ES.find((ex) => ex.id === exerciseId) ??
      exerciseLibrary.find(
        (ex) => ex.name.toLowerCase() === fallbackName.toLowerCase()
      );

    if (match) {
      setInspectedExerciseState({ exercise: match, initialTab: tab });
    } else {
      setInspectedExerciseState({
        exercise: {
          id: exerciseId,
          name: fallbackName,
          muscleGroup: 'Cuerpo Completo',
          target: 'General',
          bodyPart: 'General',
          equipment: 'Libre',
          category: 'Fuerza',
          secondaryMuscles: [],
          instructions: [],
        },
        initialTab: tab,
      });
    }
  };

  const handleLoadStarterPlan = (plan: StarterPlan) => {
    let addedCount = 0;
    setRoutines((prev) => {
      const existingIds = new Set(prev.map((r) => r.id));
      const fresh = plan.routines.filter((r) => !existingIds.has(r.id));
      addedCount = fresh.length;
      if (fresh.length === 0) return prev;
      return [...fresh, ...prev];
    });
    setWeeklySchedule(
      buildScheduleForImportedPlan(
        plan.routines,
        plan.daysPerWeek,
        plan.mode === 'Rotación' ? 'rotation' : 'fixed'
      )
    );
    if (addedCount > 0) {
      setToastMessage(
        `Plan "${plan.title}" importado y asignado a tu horario semanal (${addedCount} ${
          addedCount === 1 ? 'rutina' : 'rutinas'
        }).`
      );
    } else {
      setToastMessage(
        `Horario semanal actualizado con las rutinas de "${plan.title}".`
      );
    }
  };

  const handleImportAiPlan = (aiRoutines: Routine[], startFirst = false) => {
    setRoutines((prev) => [...aiRoutines, ...prev]);
    setWeeklySchedule(
      buildScheduleForImportedPlan(aiRoutines, aiRoutines.length, 'fixed')
    );
    setAiRoutineModalOpen(false);
    if (startFirst && aiRoutines[0]) {
      const next = createActiveSessionFromRoutine(aiRoutines[0]);
      setActiveSession(next);
      switchView('entreno');
      setToastMessage(
        `Plan IA importado (${aiRoutines.length} sesiones), asignado al horario y Día 1 iniciado.`
      );
    } else {
      switchView('rutinas');
      setToastMessage(
        `Plan IA guardado y programado en tu horario semanal (${aiRoutines.length} sesiones).`
      );
    }
  };

  const handleSaveCustomExercise = (exercise: ExerciseLibraryItem) => {
    setCustomExercises((prev) => [exercise, ...prev]);
    setCustomExerciseModalOpen(false);
    setToastMessage(`Ejercicio personalizado creado: ${exercise.name}`);
  };

  const handleSaveRoutine = (saved: Routine) => {
    setRoutines((prev) => {
      const exists = prev.some((r) => r.id === saved.id);
      if (exists) {
        return prev.map((r) => (r.id === saved.id ? saved : r));
      }
      return [saved, ...prev];
    });
    setRoutineModalOpen(false);
    setEditingRoutine(null);
    setToastMessage(
      editingRoutine
        ? `Rutina actualizada: ${saved.name}`
        : `Rutina creada: ${saved.name}`
    );
  };

  const handleDeleteRoutine = (routineId: string) => {
    setRoutines((prev) => {
      const next = prev.filter((r) => r.id !== routineId);
      setWeeklySchedule((sched) =>
        sanitizeScheduleRoutines(sched, new Set(next.map((r) => r.id)))
      );
      return next;
    });
    setToastMessage('Rutina eliminada.');
  };

  const handleSaveBodyMetric = (metric: BodyMetric) => {
    setBodyMetrics((prev) => [metric, ...prev]);
    setBodyMetricModalOpen(false);
    setToastMessage(`Medición registrada: ${metric.weightKg.toFixed(1)} kg`);
  };

  const swappingExercise = swappingExerciseId
    ? activeSession?.exercises.find((e) => e.id === swappingExerciseId) ?? null
    : null;

  const inspectedPr = inspectedExerciseState
    ? personalRecords.find(
        (pr) => pr.exerciseId === inspectedExerciseState.exercise.id
      ) ?? null
    : null;

  return (
    <div className="w-full space-y-3 lg:space-y-6">
      {/* 1. Banner Principal del Módulo (Header Card) */}
      <header className="rounded-2xl lg:rounded-3xl backdrop-blur-2xl bg-gradient-to-br from-white/85 via-cyan-50/50 to-lime-50/40 dark:from-slate-900/75 dark:via-cyan-950/20 dark:to-lime-950/25 border border-cyan-200/70 dark:border-cyan-500/20 p-4 lg:p-6 shadow-lg dark:shadow-2xl">
        <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-4">
          {/* Izquierda: Icono + Título + Badges + Subtítulo */}
          <div className="flex items-start gap-3.5 sm:gap-4 min-w-0">
            <div className="w-12 h-12 rounded-2xl bg-gradient-to-tr from-cyan-500 to-lime-600 text-white shadow-lg shadow-cyan-500/30 flex items-center justify-center shrink-0">
              <Dumbbell className="w-6 h-6 stroke-[2.2]" />
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-white tracking-tight">
                  OpenGym
                </h1>
                <span className="text-xs font-semibold px-2.5 py-0.5 rounded-xl border bg-cyan-500/15 text-cyan-700 dark:text-cyan-300 border-cyan-500/25 whitespace-nowrap">
                  Salud & Físico
                </span>
                {activeSession ? (
                  <span className="text-xs font-semibold px-2.5 py-0.5 rounded-xl border bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/25 whitespace-nowrap">
                    Sesión Activa
                  </span>
                ) : (
                  <span className="text-xs font-semibold px-2.5 py-0.5 rounded-xl border bg-slate-200/80 dark:bg-white/[0.08] text-slate-600 dark:text-slate-300 border-slate-300/60 dark:border-white/10 tabular-nums whitespace-nowrap">
                    {programmes.length} programas · {metrics.sessionsThisWeek}/{metrics.weeklyGoal} sem.
                  </span>
                )}
              </div>
              <p className="text-xs text-slate-600 dark:text-slate-300 mt-1 max-w-xl leading-relaxed">
                {programmes.length} programas openGym, {exerciseLibrary.length.toLocaleString('es-ES')} ejercicios animados, mapa muscular anatómico y calibración inteligente con IA.
              </p>
            </div>
          </div>

          {/* Derecha: Segmented Control (6 vistas) + Botón CTA Principal */}
          <div className="flex flex-col sm:flex-row sm:items-center gap-2.5 shrink-0 min-w-0">
            <nav
              aria-label="Vistas del módulo OpenGym"
              className="flex items-center p-1 bg-slate-200/50 dark:bg-black/40 border border-slate-300/40 dark:border-white/[0.06] rounded-2xl overflow-x-auto no-scrollbar max-w-full"
            >
              {SUB_VIEWS.map((view) => {
                const Icon = view.icon;
                const isActive = activeView === view.id;
                return (
                  <button
                    key={view.id}
                    type="button"
                    onClick={() => switchView(view.id)}
                    aria-current={isActive ? 'page' : undefined}
                    className={`rounded-xl px-2.5 sm:px-3 py-1.5 min-h-[36px] text-xs transition-all cursor-pointer inline-flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 ${
                      isActive
                        ? 'bg-gradient-to-r from-cyan-600 to-lime-600 text-white shadow-sm font-bold'
                        : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white font-medium'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5 shrink-0" />
                    <span>{view.label}</span>
                  </button>
                );
              })}
            </nav>

            <button
              type="button"
              onClick={() => {
                if (activeView === 'entreno' && activeSession) {
                  setSwappingExerciseId(null);
                  setAddExerciseOpen(true);
                } else if (activeView === 'progreso') {
                  setBodyMetricModalOpen(true);
                } else if (activeView === 'ejercicios') {
                  setCustomExerciseModalOpen(true);
                } else {
                  setAiRoutineModalOpen(true);
                }
              }}
              className="px-4 py-2.5 min-h-[40px] rounded-2xl bg-gradient-to-r from-cyan-600 to-lime-600 hover:from-cyan-500 hover:to-lime-500 text-white text-xs font-bold shadow-lg shadow-cyan-500/20 active:scale-95 transition-all cursor-pointer inline-flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0"
            >
              {activeView === 'entreno' && activeSession ? (
                <>
                  <Plus className="w-4 h-4" />
                  Añadir Ejercicio
                </>
              ) : activeView === 'progreso' ? (
                <>
                  <Plus className="w-4 h-4" />
                  Nueva Medición
                </>
              ) : activeView === 'ejercicios' ? (
                <>
                  <Plus className="w-4 h-4" />
                  Crear Ejercicio
                </>
              ) : (
                <>
                  <Sparkles className="w-4 h-4" />
                  Crear con IA
                </>
              )}
            </button>
          </div>
        </div>
      </header>

      {/* Subtle Feedback Banner */}
      {toastMessage && (
        <div
          role="status"
          className="rounded-2xl backdrop-blur-2xl bg-emerald-500/15 border border-emerald-500/30 px-4 py-2.5 flex items-center justify-between gap-3 text-xs font-semibold text-emerald-800 dark:text-emerald-200"
        >
          <span className="inline-flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            {toastMessage}
          </span>
          <button
            type="button"
            onClick={() => setToastMessage(null)}
            aria-label="Cerrar notificación"
            className="p-1 rounded-lg hover:bg-emerald-500/20 cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Sub-Views */}
      {activeView === 'resumen' && (
        <OverviewView
          metrics={metrics}
          weeklyActivity={weeklyActivity}
          history={history}
          routines={routines}
          weeklySchedule={weeklySchedule}
          libraryById={libraryById}
          personalRecords={personalRecords}
          activeSession={activeSession}
          libraryCount={exerciseLibrary.length}
          programmesCount={programmes.length}
          checkIns={checkIns}
          onToggleTodayCheckIn={handleToggleTodayCheckIn}
          onStartRoutine={handleStartRoutine}
          onResumeActive={() => switchView('entreno')}
          onOpenAiRoutine={() => setAiRoutineModalOpen(true)}
          onGoToProgress={() => switchView('progreso')}
          onGoToRoutines={() => switchView('rutinas')}
          onGoToLibrary={() => switchView('ejercicios')}
          onGoToMuscles={() => switchView('musculos')}
          onInspectExerciseById={handleInspectExerciseById}
        />
      )}

      {activeView === 'entreno' && (
        <ActiveWorkoutView
          activeSession={activeSession}
          routines={routines}
          personalRecords={personalRecords}
          onStartRoutine={handleStartRoutine}
          onStartFreeSession={handleStartFreeSession}
          onUpdateSession={(updater) =>
            setActiveSession((prev) => (prev ? updater(prev) : prev))
          }
          onFinishSession={handleFinishSession}
          onDiscardSession={handleDiscardSession}
          onOpenAddExercise={() => {
            setSwappingExerciseId(null);
            setAddExerciseOpen(true);
          }}
          onSwapExercise={(loggedExerciseId) => {
            setSwappingExerciseId(loggedExerciseId);
            setAddExerciseOpen(true);
          }}
          onInspectExerciseById={handleInspectExerciseById}
          onOpenPlateCalculator={(weightKg) =>
            setPlateCalcWeight(weightKg && weightKg >= 20 ? weightKg : 60)
          }
        />
      )}

      {activeView === 'rutinas' && (
        <RoutinesView
          routines={routines}
          programmes={programmes}
          libraryById={libraryById}
          weeklySchedule={weeklySchedule}
          onChangeWeeklySchedule={setWeeklySchedule}
          onStartRoutine={handleStartRoutine}
          onCreateRoutine={() => {
            setEditingRoutine(null);
            setRoutineModalOpen(true);
          }}
          onOpenAiRoutine={() => setAiRoutineModalOpen(true)}
          onEditRoutine={(rt) => {
            setEditingRoutine(rt);
            setRoutineModalOpen(true);
          }}
          onDeleteRoutine={handleDeleteRoutine}
          onLoadStarterPlan={handleLoadStarterPlan}
          onInspectExerciseById={handleInspectExerciseById}
        />
      )}

      {activeView === 'ejercicios' && (
        <ExerciseLibraryView
          library={exerciseLibrary}
          history={history}
          isLibraryLoading={isLibraryLoading}
          onInspectExercise={handleInspectExercise}
          onQuickAddToWorkout={handleQuickAddFromLibrary}
          onGoToMuscles={() => switchView('musculos')}
          onOpenCustomExercise={() => setCustomExerciseModalOpen(true)}
        />
      )}

      {activeView === 'musculos' && (
        <MuscleExplorerView
          library={exerciseLibrary}
          onInspectExercise={handleInspectExercise}
          onQuickAddToWorkout={handleQuickAddFromLibrary}
        />
      )}

      {activeView === 'progreso' && (
        <ProgressView
          history={history}
          personalRecords={personalRecords}
          bodyMetrics={bodyMetrics}
          libraryById={libraryById}
          targetWeightKg={targetWeightKg}
          onSetTargetWeightKg={(kg) => {
            setTargetWeightKg(kg);
            setToastMessage(
              kg !== null
                ? `Peso objetivo guardado: ${kg} kg`
                : 'Peso objetivo eliminado.'
            );
          }}
          onDeleteSession={(id) => {
            setHistory((prev) => prev.filter((s) => s.id !== id));
            setToastMessage('Sesión eliminada del historial.');
          }}
          onOpenBodyMetricModal={() => setBodyMetricModalOpen(true)}
          onDeleteBodyMetric={(id) => {
            setBodyMetrics((prev) => prev.filter((m) => m.id !== id));
            setToastMessage('Medición eliminada.');
          }}
          onOpenPlateCalculator={(weightKg) =>
            setPlateCalcWeight(weightKg && weightKg >= 20 ? weightKg : 80)
          }
        />
      )}

      {/* Modals */}
      {routineModalOpen && (
        <RoutineModal
          library={exerciseLibrary}
          initialRoutine={editingRoutine}
          onSave={handleSaveRoutine}
          onClose={() => {
            setRoutineModalOpen(false);
            setEditingRoutine(null);
          }}
        />
      )}

      {aiRoutineModalOpen && (
        <AiRoutineModal
          library={exerciseLibrary}
          onImportPlan={handleImportAiPlan}
          onClose={() => setAiRoutineModalOpen(false)}
        />
      )}

      {customExerciseModalOpen && (
        <CustomExerciseModal
          onSave={handleSaveCustomExercise}
          onClose={() => setCustomExerciseModalOpen(false)}
        />
      )}

      {addExerciseOpen && (
        <AddExerciseModal
          library={exerciseLibrary}
          title={
            swappingExercise
              ? `Sustituir: ${swappingExercise.name}`
              : 'Añadir Ejercicio a la Sesión'
          }
          actionLabel={swappingExercise ? 'Sustituir' : 'Añadir'}
          initialMuscle={swappingExercise?.muscleGroup ?? 'Todos'}
          onSelect={handleSelectExerciseInModal}
          onClose={() => {
            setAddExerciseOpen(false);
            setSwappingExerciseId(null);
          }}
        />
      )}

      {inspectedExerciseState && (
        <ExerciseDetailModal
          exercise={inspectedExerciseState.exercise}
          initialTab={inspectedExerciseState.initialTab}
          bodyWeightKg={latestBodyWeightKg}
          personalRecord={inspectedPr}
          onAddToWorkout={handleQuickAddFromLibrary}
          onClose={() => setInspectedExerciseState(null)}
        />
      )}

      {plateCalcWeight !== null && (
        <PlateCalculatorModal
          initialWeightKg={plateCalcWeight}
          onClose={() => setPlateCalcWeight(null)}
        />
      )}

      {bodyMetricModalOpen && (
        <BodyMetricModal
          onSave={handleSaveBodyMetric}
          onClose={() => setBodyMetricModalOpen(false)}
        />
      )}
    </div>
  );
}
