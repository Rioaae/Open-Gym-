import { useMemo, useState } from 'react';
import {
  Activity,
  Award,
  Calculator,
  CalendarDays,
  ChevronDown,
  ChevronUp,
  Flame,
  History,
  Plus,
  Scale,
  Search,
  SlidersHorizontal,
  Target,
  Trash2,
  TrendingDown,
  TrendingUp,
  Wrench,
} from 'lucide-react';
import {
  BodyMetric,
  ExerciseLibraryItem,
  MuscleGroup,
  PersonalRecord,
  WorkoutSession,
} from '../types';
import {
  SET_TYPE_META,
  compute1RMPercentages,
  computeActivityHeatmap,
  computeAnatomicalLoadForExercises,
  computeMuscleVolumeMap,
  computeStructuralBalance,
  computeWarmupRamp,
  formatWeight,
} from '../opengymLogic';
import { AnatomicalBodyMap } from './AnatomicalBodyMap';

interface ProgressViewProps {
  history: WorkoutSession[];
  personalRecords: PersonalRecord[];
  bodyMetrics: BodyMetric[];
  libraryById: Map<string, ExerciseLibraryItem>;
  targetWeightKg: number | null;
  onSetTargetWeightKg: (kg: number | null) => void;
  onDeleteSession: (sessionId: string) => void;
  onOpenBodyMetricModal: () => void;
  onDeleteBodyMetric: (metricId: string) => void;
  onOpenPlateCalculator: (initialWeightKg?: number) => void;
}

type ProgressTab = 'resumen' | 'cuerpo' | 'levantamientos' | 'herramientas';

function getRecoveryBadge(status: 'recuperando' | 'listo' | 'sin_entrenar') {
  if (status === 'recuperando') {
    return {
      label: 'Recuperando',
      classes:
        'bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/25',
    };
  }
  if (status === 'listo') {
    return {
      label: 'Listo',
      classes:
        'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/25',
    };
  }
  return {
    label: 'Sin estímulo',
    classes:
      'bg-slate-200/80 dark:bg-white/[0.08] text-slate-600 dark:text-slate-300 border-slate-300/60 dark:border-white/10',
  };
}

function getBalanceBadge(
  status: 'equilibrado' | 'limite' | 'debil' | 'sin_datos'
) {
  if (status === 'equilibrado') {
    return {
      label: 'Equilibrado',
      classes:
        'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/25',
      barClass: 'bg-gradient-to-r from-cyan-500 to-lime-500',
    };
  }
  if (status === 'limite') {
    return {
      label: 'En límite',
      classes:
        'bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/25',
      barClass: 'bg-amber-500',
    };
  }
  if (status === 'debil') {
    return {
      label: 'Por mejorar',
      classes:
        'bg-rose-500/15 text-rose-700 dark:text-rose-300 border-rose-500/25',
      barClass: 'bg-rose-500',
    };
  }
  return {
    label: 'Sin datos',
    classes:
      'bg-slate-200/80 dark:bg-white/[0.08] text-slate-500 dark:text-slate-400 border-slate-300/60 dark:border-white/10',
    barClass: 'bg-slate-400/40',
  };
}

function getHeatmapCellClass(level: 0 | 1 | 2 | 3 | 4): string {
  switch (level) {
    case 4:
      return 'bg-lime-500 dark:bg-lime-400 border-lime-600/30';
    case 3:
      return 'bg-cyan-500 dark:bg-cyan-400 border-cyan-600/30';
    case 2:
      return 'bg-cyan-500/60 dark:bg-cyan-500/55 border-cyan-500/30';
    case 1:
      return 'bg-cyan-500/30 dark:bg-cyan-500/25 border-cyan-500/20';
    default:
      return 'bg-slate-200/75 dark:bg-white/[0.06] border-slate-300/40 dark:border-white/[0.05]';
  }
}

export function ProgressView({
  history,
  personalRecords,
  bodyMetrics,
  libraryById,
  targetWeightKg,
  onSetTargetWeightKg,
  onDeleteSession,
  onOpenBodyMetricModal,
  onDeleteBodyMetric,
  onOpenPlateCalculator,
}: ProgressViewProps) {
  const [subTab, setSubTab] = useState<ProgressTab>('resumen');
  const [heatmapMode, setHeatmapMode] = useState<'volume' | 'duration'>('volume');
  const [bodyModel, setBodyModel] = useState<'male' | 'female'>('male');
  const [muscleFilter, setMuscleFilter] = useState<MuscleGroup | 'Todos'>('Todos');
  const [historySearch, setHistorySearch] = useState('');
  const [expandedSessionId, setExpandedSessionId] = useState<string | null>(
    history[0]?.id ?? null
  );
  const [balanceTemplate, setBalanceTemplate] = useState<'poliquin' | 'thibaudeau'>(
    'poliquin'
  );
  const [selectedHeatmapDate, setSelectedHeatmapDate] = useState<string | null>(
    null
  );
  const [customOneRm, setCustomOneRm] = useState<string>(() =>
    personalRecords[0] ? String(personalRecords[0].estimated1RM) : '100'
  );
  const [warmupWorkWeight, setWarmupWorkWeight] = useState<string>('100');
  const [warmupBarWeight, setWarmupBarWeight] = useState<number>(20);
  const [targetWeightInput, setTargetWeightInput] = useState<string>(
    targetWeightKg ? String(targetWeightKg) : ''
  );

  const sortedMetrics = useMemo(
    () => [...bodyMetrics].sort((a, b) => b.date.localeCompare(a.date)),
    [bodyMetrics]
  );
  const latestMetric = sortedMetrics[0] ?? null;
  const previousMetric = sortedMetrics[1] ?? null;
  const weightDelta =
    latestMetric && previousMetric
      ? Number((latestMetric.weightKg - previousMetric.weightKg).toFixed(1))
      : null;

  const muscleMap = useMemo(() => computeMuscleVolumeMap(history), [history]);

  // 7-day anatomical SVG heat load for BodyMap
  const anatomical7DayLoad = useMemo(() => {
    const nowMs = Date.now();
    const sevenDaysMs = 7 * 24 * 60 * 60 * 1000;
    const recentExercises: Array<{
      exerciseId: string;
      muscleGroup: MuscleGroup;
      setsCount: number;
    }> = [];

    for (const session of history) {
      const age = nowMs - new Date(session.completedAt).getTime();
      if (age < 0 || age > sevenDaysMs) continue;
      for (const ex of session.exercises) {
        const setsCount = ex.sets.filter((s) => s.completed && s.type !== 'warmup').length;
        if (setsCount > 0) {
          recentExercises.push({
            exerciseId: ex.exerciseId,
            muscleGroup: ex.muscleGroup,
            setsCount,
          });
        }
      }
    }

    return computeAnatomicalLoadForExercises(recentExercises, libraryById);
  }, [history, libraryById]);

  // 52-week (12-month) activity heatmap
  const heatmapDays = useMemo(
    () => computeActivityHeatmap(history, 52, new Date(), heatmapMode),
    [history, heatmapMode]
  );
  const activeHeatmapDays = useMemo(
    () => heatmapDays.filter((d) => d.sessionsCount > 0),
    [heatmapDays]
  );
  const selectedHeatmapDay = useMemo(() => {
    if (selectedHeatmapDate) {
      return heatmapDays.find((d) => d.date === selectedHeatmapDate) ?? null;
    }
    return activeHeatmapDays[activeHeatmapDays.length - 1] ?? null;
  }, [heatmapDays, activeHeatmapDays, selectedHeatmapDate]);

  const heatmapWeeks = useMemo(() => {
    const weeks: Array<typeof heatmapDays> = [];
    for (let i = 0; i < heatmapDays.length; i += 7) {
      weeks.push(heatmapDays.slice(i, i + 7));
    }
    return weeks;
  }, [heatmapDays]);

  const structuralBalance = useMemo(
    () =>
      computeStructuralBalance(
        personalRecords,
        balanceTemplate,
        latestMetric?.weightKg ?? 78
      ),
    [personalRecords, balanceTemplate, latestMetric?.weightKg]
  );

  const numericOneRm = Math.max(0, Number(customOneRm) || 0);
  const oneRmTable = useMemo(
    () => compute1RMPercentages(numericOneRm),
    [numericOneRm]
  );

  const warmupSteps = useMemo(
    () => computeWarmupRamp(Number(warmupWorkWeight) || 0, warmupBarWeight),
    [warmupWorkWeight, warmupBarWeight]
  );

  const availableMuscles = Array.from(
    new Set(personalRecords.map((pr) => pr.muscleGroup))
  );

  const filteredPrs =
    muscleFilter === 'Todos'
      ? personalRecords
      : personalRecords.filter((pr) => pr.muscleGroup === muscleFilter);

  const normalizedHistoryQuery = historySearch.trim().toLowerCase();
  const filteredHistory = history.filter((session) => {
    if (!normalizedHistoryQuery) return true;
    return (
      session.routineName.toLowerCase().includes(normalizedHistoryQuery) ||
      session.split.toLowerCase().includes(normalizedHistoryQuery) ||
      session.date.includes(normalizedHistoryQuery)
    );
  });

  const handleSaveTargetWeight = (e: React.FormEvent) => {
    e.preventDefault();
    const num = Number(targetWeightInput);
    if (!targetWeightInput.trim() || !Number.isFinite(num) || num < 30 || num > 250) {
      onSetTargetWeightKg(null);
      return;
    }
    onSetTargetWeightKg(Number(num.toFixed(1)));
  };

  return (
    <div className="space-y-3 lg:space-y-6">
      {/* Sub-view Segmented Control matching openGym Progress tabs */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div
          role="tablist"
          aria-label="Secciones de progreso"
          className="flex items-center p-1 bg-slate-200/50 dark:bg-black/40 border border-slate-300/40 dark:border-white/[0.06] rounded-2xl overflow-x-auto no-scrollbar max-w-full"
        >
          {(
            [
              { id: 'resumen', label: 'Resumen', icon: Activity },
              { id: 'cuerpo', label: 'Cuerpo', icon: Scale },
              { id: 'levantamientos', label: 'Levantamientos', icon: Award },
              { id: 'herramientas', label: 'Herramientas', icon: Wrench },
            ] as const
          ).map((tab) => {
            const Icon = tab.icon;
            const active = subTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setSubTab(tab.id)}
                className={`rounded-xl px-3.5 py-2 text-xs transition-all cursor-pointer inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 ${
                  active
                    ? 'bg-gradient-to-r from-cyan-600 to-lime-600 text-white shadow-sm font-bold'
                    : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white font-medium'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                {tab.label}
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={() => onOpenPlateCalculator(numericOneRm || 80)}
          className="px-3.5 py-2 min-h-[38px] rounded-xl bg-cyan-500/10 hover:bg-cyan-500/20 border border-cyan-500/25 text-cyan-700 dark:text-cyan-300 text-xs font-bold cursor-pointer inline-flex items-center gap-1.5 whitespace-nowrap"
        >
          <Calculator className="w-3.5 h-3.5" />
          Calculadora de Discos
        </button>
      </div>

      {/* TAB 1: RESUMEN (12-Month Heatmap + Anatomical BodyMap + Recovery + History) */}
      {subTab === 'resumen' && (
        <div className="space-y-3 lg:space-y-6">
          {/* 12-Month (52-Week) Consistency Heatmap with Volumen vs Tiempo */}
          <section className="rounded-2xl lg:rounded-3xl backdrop-blur-2xl bg-white/75 dark:bg-slate-900/60 border border-slate-200/80 dark:border-white/[0.08] p-4 lg:p-6 shadow-md dark:shadow-xl space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h2 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white tracking-tight flex items-center gap-2">
                  <CalendarDays className="w-4 h-4 text-lime-600 dark:text-lime-400" />
                  Mapa de Actividad (Últimos 12 meses)
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 tabular-nums">
                  {activeHeatmapDays.length}{' '}
                  {activeHeatmapDays.length === 1 ? 'día activo' : 'días activos'} en el último año · Toca cualquier cuadro para ver el detalle.
                </p>
              </div>

              <div className="flex items-center p-1 bg-slate-200/50 dark:bg-black/40 border border-slate-300/40 dark:border-white/[0.06] rounded-xl self-start">
                <button
                  type="button"
                  onClick={() => setHeatmapMode('volume')}
                  className={`px-3 py-1.5 rounded-lg text-xs cursor-pointer transition-all ${
                    heatmapMode === 'volume'
                      ? 'bg-gradient-to-r from-cyan-600 to-lime-600 text-white font-bold shadow-sm'
                      : 'text-slate-500 dark:text-slate-400 font-medium'
                  }`}
                >
                  Volumen
                </button>
                <button
                  type="button"
                  onClick={() => setHeatmapMode('duration')}
                  className={`px-3 py-1.5 rounded-lg text-xs cursor-pointer transition-all ${
                    heatmapMode === 'duration'
                      ? 'bg-gradient-to-r from-cyan-600 to-lime-600 text-white font-bold shadow-sm'
                      : 'text-slate-500 dark:text-slate-400 font-medium'
                  }`}
                >
                  Tiempo
                </button>
              </div>
            </div>

            <div className="overflow-x-auto no-scrollbar pb-1">
              <div className="inline-flex gap-1 min-w-max">
                {heatmapWeeks.map((week, wIdx) => (
                  <div key={wIdx} className="grid grid-rows-7 gap-1">
                    {week.map((day) => {
                      const isSelected = selectedHeatmapDay?.date === day.date;
                      return (
                        <button
                          key={day.date}
                          type="button"
                          onClick={() => setSelectedHeatmapDate(day.date)}
                          title={`${day.date}: ${formatWeight(day.volumeKg)} kg · ${day.durationMinutes} min`}
                          aria-label={`${day.date}, ${day.sessionsCount} sesiones, ${formatWeight(day.volumeKg)} kg, ${day.durationMinutes} minutos`}
                          className={`w-3 h-3 rounded-[4px] border transition-all cursor-pointer ${getHeatmapCellClass(
                            day.intensityLevel
                          )} ${
                            isSelected
                              ? 'ring-2 ring-cyan-500 ring-offset-1 ring-offset-white dark:ring-offset-slate-900'
                              : 'hover:scale-125'
                          }`}
                        />
                      );
                    })}
                  </div>
                ))}
              </div>
            </div>

            <div className="rounded-xl lg:rounded-2xl bg-slate-100/70 dark:bg-black/30 border border-slate-200/70 dark:border-white/[0.06] p-3 flex flex-wrap items-center justify-between gap-3 text-xs">
              {selectedHeatmapDay ? (
                <>
                  <div>
                    <p className="font-bold text-slate-900 dark:text-white tabular-nums">
                      {selectedHeatmapDay.date}
                    </p>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                      {selectedHeatmapDay.sessionsCount === 0
                        ? 'Día de descanso'
                        : selectedHeatmapDay.sessionsCount === 1
                        ? '1 sesión completada'
                        : `${selectedHeatmapDay.sessionsCount} sesiones completadas`}
                    </p>
                  </div>
                  <div className="flex items-center gap-3 tabular-nums">
                    <span className="font-bold text-cyan-700 dark:text-cyan-300">
                      {formatWeight(selectedHeatmapDay.volumeKg)} kg
                    </span>
                    <span className="font-semibold text-slate-600 dark:text-slate-300">
                      {selectedHeatmapDay.durationMinutes} min
                    </span>
                  </div>
                </>
              ) : (
                <span className="text-slate-500 dark:text-slate-400">
                  Registra sesiones para iluminar tu calendario anual.
                </span>
              )}
            </div>
          </section>

          {/* Anatomical Muscle Heat Map + Recovery Cards */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 lg:gap-6 items-start">
            <section className="lg:col-span-5 rounded-2xl lg:rounded-3xl backdrop-blur-2xl bg-white/75 dark:bg-slate-900/60 border border-slate-200/80 dark:border-white/[0.08] p-4 lg:p-6 shadow-md dark:shadow-xl space-y-4">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h2 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white tracking-tight flex items-center gap-2">
                    <Activity className="w-4 h-4 text-cyan-600 dark:text-cyan-400" />
                    Mapa Anatómico (7 días)
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    Intensidad muscular acumulada esta semana.
                  </p>
                </div>

                <div className="flex items-center p-1 bg-slate-200/50 dark:bg-black/40 border border-slate-300/40 dark:border-white/[0.06] rounded-xl">
                  <button
                    type="button"
                    onClick={() => setBodyModel('male')}
                    className={`px-2 py-1 rounded-lg text-[11px] cursor-pointer ${
                      bodyModel === 'male'
                        ? 'bg-gradient-to-r from-cyan-600 to-lime-600 text-white font-bold'
                        : 'text-slate-500 dark:text-slate-400'
                    }`}
                  >
                    H
                  </button>
                  <button
                    type="button"
                    onClick={() => setBodyModel('female')}
                    className={`px-2 py-1 rounded-lg text-[11px] cursor-pointer ${
                      bodyModel === 'female'
                        ? 'bg-gradient-to-r from-cyan-600 to-lime-600 text-white font-bold'
                        : 'text-slate-500 dark:text-slate-400'
                    }`}
                  >
                    M
                  </button>
                </div>
              </div>

              <div className="rounded-2xl bg-slate-100/75 dark:bg-black/35 border border-slate-200/70 dark:border-white/[0.06] p-4 flex items-center justify-center min-h-[260px]">
                <AnatomicalBodyMap body={bodyModel} load={anatomical7DayLoad} />
              </div>
            </section>

            <section className="lg:col-span-7 rounded-2xl lg:rounded-3xl backdrop-blur-2xl bg-white/75 dark:bg-slate-900/60 border border-slate-200/80 dark:border-white/[0.08] p-4 lg:p-6 shadow-md dark:shadow-xl space-y-4">
              <div>
                <h2 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white tracking-tight">
                  Recuperación Muscular (Ventana 48 h)
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Series efectivas semanales y estado de disponibilidad por grupo muscular.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                {muscleMap.map((item) => {
                  const badge = getRecoveryBadge(item.status);
                  const fillPct = Math.min(100, Math.round((item.setsLast7Days / 16) * 100));
                  return (
                    <div
                      key={item.muscleGroup}
                      className="rounded-xl lg:rounded-2xl bg-slate-100/70 dark:bg-black/30 border border-slate-200/70 dark:border-white/[0.06] p-3 space-y-2"
                    >
                      <div className="flex items-center justify-between gap-1.5">
                        <span className="text-xs font-bold text-slate-900 dark:text-white truncate">
                          {item.muscleGroup}
                        </span>
                        <span
                          className={`text-[10px] font-semibold px-2 py-0.5 rounded-lg border shrink-0 ${badge.classes}`}
                        >
                          {badge.label}
                        </span>
                      </div>

                      <div className="flex items-baseline justify-between text-xs tabular-nums">
                        <span className="font-semibold text-slate-700 dark:text-slate-200">
                          {item.setsLast7Days}{' '}
                          {item.setsLast7Days === 1 ? 'serie' : 'series'}
                        </span>
                        <span className="text-[11px] text-slate-500 dark:text-slate-400">
                          {formatWeight(item.volumeLast7Days)} kg
                        </span>
                      </div>

                      <div className="h-1.5 w-full rounded-full bg-slate-200/80 dark:bg-white/[0.08] overflow-hidden">
                        <div
                          className={`h-full rounded-full transition-all ${
                            item.status === 'recuperando'
                              ? 'bg-gradient-to-r from-amber-500 to-orange-500'
                              : 'bg-gradient-to-r from-cyan-500 to-lime-500'
                          }`}
                          style={{
                            width: `${item.setsLast7Days > 0 ? Math.max(12, fillPct) : 0}%`,
                          }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
          </div>

          {/* Workout History */}
          <section className="rounded-2xl lg:rounded-3xl backdrop-blur-2xl bg-white/75 dark:bg-slate-900/60 border border-slate-200/80 dark:border-white/[0.08] p-4 lg:p-6 shadow-md dark:shadow-xl space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <h2 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white tracking-tight flex items-center gap-2">
                <History className="w-4 h-4 text-cyan-600 dark:text-cyan-400" />
                Historial de Sesiones ({history.length})
              </h2>

              <div className="relative w-full sm:w-60">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <label htmlFor="history-search-input" className="sr-only">
                  Filtrar historial de sesiones
                </label>
                <input
                  id="history-search-input"
                  type="text"
                  value={historySearch}
                  onChange={(e) => setHistorySearch(e.target.value)}
                  placeholder="Buscar por rutina o fecha..."
                  className="w-full bg-slate-100/90 dark:bg-black/40 border border-slate-200 dark:border-white/10 rounded-xl pl-9 pr-3 py-2 text-xs text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:border-cyan-500 focus:ring-2 focus:ring-cyan-500/20"
                />
              </div>
            </div>

            {filteredHistory.length > 0 ? (
              <div className="space-y-2.5">
                {filteredHistory.map((session) => {
                  const isExpanded = expandedSessionId === session.id;
                  return (
                    <div
                      key={session.id}
                      className="rounded-xl lg:rounded-2xl bg-slate-100/70 dark:bg-black/30 border border-slate-200/70 dark:border-white/[0.06] overflow-hidden"
                    >
                      <div className="p-3.5 flex items-center justify-between gap-3">
                        <button
                          type="button"
                          onClick={() =>
                            setExpandedSessionId(isExpanded ? null : session.id)
                          }
                          aria-expanded={isExpanded}
                          className="flex-1 text-left min-w-0 cursor-pointer"
                        >
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="text-xs sm:text-sm font-bold text-slate-900 dark:text-white truncate">
                              {session.routineName}
                            </span>
                            <span className="text-[11px] font-semibold px-2 py-0.5 rounded-lg border bg-slate-200/80 dark:bg-white/[0.08] text-slate-600 dark:text-slate-300 border-slate-300/60 dark:border-white/10">
                              {session.split}
                            </span>
                            {session.prsAchieved > 0 && (
                              <span className="text-[11px] font-semibold px-2 py-0.5 rounded-lg border bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/25 tabular-nums">
                                +{session.prsAchieved} PR
                              </span>
                            )}
                          </div>
                          <div className="flex flex-wrap items-center gap-3 mt-1 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                            <span>{session.date}</span>
                            <span>{session.durationMinutes} min</span>
                            <span>
                              {session.completedSets}{' '}
                              {session.completedSets === 1 ? 'serie' : 'series'}
                            </span>
                            <span className="text-slate-800 dark:text-slate-200 font-semibold">
                              {formatWeight(session.totalVolumeKg)} kg
                            </span>
                          </div>
                        </button>

                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={() =>
                              setExpandedSessionId(isExpanded ? null : session.id)
                            }
                            aria-label={
                              isExpanded
                                ? `Contraer detalle de ${session.routineName}`
                                : `Expandir detalle de ${session.routineName}`
                            }
                            className="p-2 min-h-[36px] min-w-[36px] rounded-xl text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white flex items-center justify-center cursor-pointer"
                          >
                            {isExpanded ? (
                              <ChevronUp className="w-4 h-4" />
                            ) : (
                              <ChevronDown className="w-4 h-4" />
                            )}
                          </button>
                          <button
                            type="button"
                            onClick={() => onDeleteSession(session.id)}
                            aria-label={`Eliminar sesión ${session.routineName} del ${session.date}`}
                            className="p-2 min-h-[36px] min-w-[36px] rounded-xl text-slate-400 hover:text-rose-500 hover:bg-rose-500/10 flex items-center justify-center cursor-pointer transition-colors"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>

                      {isExpanded && (
                        <div className="px-3.5 pb-3.5 pt-1 border-t border-slate-200/70 dark:border-white/[0.06] space-y-2">
                          {session.notes && (
                            <p className="text-xs text-slate-600 dark:text-slate-300 italic">
                              “{session.notes}”
                            </p>
                          )}
                          {session.exercises.length > 0 ? (
                            <div className="space-y-1.5">
                              {session.exercises.map((ex) => (
                                <div
                                  key={ex.id}
                                  className="flex flex-col sm:flex-row sm:items-center justify-between gap-1 text-xs py-1"
                                >
                                  <span className="font-semibold text-slate-800 dark:text-slate-200">
                                    {ex.name}
                                  </span>
                                  <span className="tabular-nums text-slate-500 dark:text-slate-400">
                                    {ex.sets
                                      .map((s) => {
                                        const prefix =
                                          s.type && s.type !== 'normal'
                                            ? `[${SET_TYPE_META[s.type].short}] `
                                            : '';
                                        return `${prefix}${s.weightKg}kg×${s.reps}`;
                                      })
                                      .join(' · ')}
                                  </span>
                                </div>
                              ))}
                            </div>
                          ) : (
                            <p className="text-xs text-slate-500 dark:text-slate-400">
                              Sin desglose individual de series.
                            </p>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            ) : (
              <p className="text-xs text-slate-500 dark:text-slate-400 py-4 text-center">
                No hay sesiones registradas que coincidan con tu búsqueda.
              </p>
            )}
          </section>
        </div>
      )}

      {/* TAB 2: CUERPO (Body Metrics + Target Weight Goal) */}
      {subTab === 'cuerpo' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 lg:gap-6 items-start">
          <section className="lg:col-span-5 rounded-2xl lg:rounded-3xl backdrop-blur-2xl bg-white/75 dark:bg-slate-900/60 border border-slate-200/80 dark:border-white/[0.08] p-4 lg:p-6 shadow-md dark:shadow-xl space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white tracking-tight flex items-center gap-2">
                <Scale className="w-4 h-4 text-cyan-600 dark:text-cyan-400" />
                Peso Corporal y Objetivo
              </h2>
              <button
                type="button"
                onClick={onOpenBodyMetricModal}
                className="px-3 py-1.5 min-h-[36px] rounded-xl bg-gradient-to-r from-cyan-600 to-lime-600 text-white text-xs font-bold cursor-pointer inline-flex items-center gap-1 whitespace-nowrap"
              >
                <Plus className="w-3.5 h-3.5" />
                Medición
              </button>
            </div>

            {latestMetric ? (
              <div className="rounded-2xl bg-slate-100/70 dark:bg-black/30 border border-slate-200/70 dark:border-white/[0.06] p-4 space-y-2.5">
                <div className="flex items-baseline justify-between gap-2">
                  <div>
                    <span className="text-3xl font-bold text-slate-900 dark:text-white tabular-nums">
                      {latestMetric.weightKg.toFixed(1)}
                    </span>
                    <span className="text-xs text-slate-500 dark:text-slate-400 ml-1">
                      kg actual
                    </span>
                  </div>
                  {weightDelta !== null && (
                    <span
                      className={`inline-flex items-center gap-1 text-xs font-semibold px-2 py-0.5 rounded-lg border tabular-nums ${
                        weightDelta <= 0
                          ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/25'
                          : 'bg-blue-500/15 text-blue-700 dark:text-blue-300 border-blue-500/25'
                      }`}
                    >
                      {weightDelta <= 0 ? (
                        <TrendingDown className="w-3 h-3" />
                      ) : (
                        <TrendingUp className="w-3 h-3" />
                      )}
                      {weightDelta > 0 ? '+' : ''}
                      {weightDelta} kg
                    </span>
                  )}
                </div>

                <div className="flex items-center gap-4 text-xs text-slate-600 dark:text-slate-300 tabular-nums">
                  {latestMetric.bodyFatPct !== undefined && (
                    <span>Grasa: {latestMetric.bodyFatPct}%</span>
                  )}
                  {latestMetric.waistCm !== undefined && (
                    <span>Cintura: {latestMetric.waistCm} cm</span>
                  )}
                </div>

                {targetWeightKg !== null && (
                  <div className="pt-2 border-t border-slate-200/70 dark:border-white/[0.08] flex items-center justify-between text-xs tabular-nums">
                    <span className="text-slate-500 dark:text-slate-400 inline-flex items-center gap-1">
                      <Target className="w-3.5 h-3.5 text-lime-600 dark:text-lime-400" />
                      Meta: <strong className="text-slate-900 dark:text-white">{targetWeightKg} kg</strong>
                    </span>
                    <span className="font-bold text-cyan-700 dark:text-cyan-300">
                      {Math.abs(latestMetric.weightKg - targetWeightKg).toFixed(1)} kg de diferencia
                    </span>
                  </div>
                )}
              </div>
            ) : (
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Aún no hay mediciones registradas.
              </p>
            )}

            {/* Target Weight Form */}
            <form onSubmit={handleSaveTargetWeight} className="space-y-2">
              <label
                htmlFor="target-weight-input"
                className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
              >
                Definir peso objetivo (kg)
              </label>
              <div className="flex items-center gap-2">
                <input
                  id="target-weight-input"
                  type="number"
                  step="0.5"
                  min="30"
                  max="250"
                  value={targetWeightInput}
                  onChange={(e) => setTargetWeightInput(e.target.value)}
                  placeholder="Ej. 75.0"
                  className="flex-1 bg-slate-100/90 dark:bg-black/40 border border-slate-200 dark:border-white/10 rounded-xl px-3 py-2 text-xs sm:text-sm tabular-nums text-slate-900 dark:text-white focus:outline-none focus:border-cyan-500"
                />
                <button
                  type="submit"
                  className="px-3.5 py-2 min-h-[38px] rounded-xl bg-cyan-500/15 hover:bg-cyan-500/25 border border-cyan-500/25 text-cyan-700 dark:text-cyan-300 text-xs font-bold cursor-pointer"
                >
                  Guardar
                </button>
              </div>
            </form>
          </section>

          <section className="lg:col-span-7 rounded-2xl lg:rounded-3xl backdrop-blur-2xl bg-white/75 dark:bg-slate-900/60 border border-slate-200/80 dark:border-white/[0.08] p-4 lg:p-6 shadow-md dark:shadow-xl space-y-4">
            <h2 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white tracking-tight">
              Historial de Mediciones ({sortedMetrics.length})
            </h2>
            <div className="space-y-2">
              {sortedMetrics.map((m) => (
                <div
                  key={m.id}
                  className="rounded-xl bg-slate-100/70 dark:bg-black/30 border border-slate-200/70 dark:border-white/[0.06] px-3.5 py-3 flex items-center justify-between gap-2 text-xs"
                >
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2 tabular-nums">
                      <span className="font-bold text-slate-900 dark:text-white text-sm">
                        {m.weightKg.toFixed(1)} kg
                      </span>
                      {m.bodyFatPct !== undefined && (
                        <span className="text-slate-500 dark:text-slate-400">
                          · {m.bodyFatPct}% grasa
                        </span>
                      )}
                      {m.waistCm !== undefined && (
                        <span className="text-slate-500 dark:text-slate-400">
                          · {m.waistCm} cm cintura
                        </span>
                      )}
                    </div>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate tabular-nums mt-0.5">
                      {m.date}
                      {m.notes ? ` · ${m.notes}` : ''}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onDeleteBodyMetric(m.id)}
                    aria-label={`Eliminar medición del ${m.date}`}
                    className="p-2 rounded-lg text-slate-400 hover:text-rose-500 hover:bg-rose-500/10 cursor-pointer shrink-0"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          </section>
        </div>
      )}

      {/* TAB 3: LEVANTAMIENTOS (PRs + Structural Balance) */}
      {subTab === 'levantamientos' && (
        <div className="space-y-3 lg:space-y-6">
          {/* Personal Records */}
          <section className="rounded-2xl lg:rounded-3xl backdrop-blur-2xl bg-white/75 dark:bg-slate-900/60 border border-slate-200/80 dark:border-white/[0.08] p-4 lg:p-6 shadow-md dark:shadow-xl space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <h2 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white tracking-tight flex items-center gap-2">
                <Award className="w-4 h-4 text-lime-600 dark:text-lime-400" />
                Récords Personales (1RM Estimado)
              </h2>

              {availableMuscles.length > 0 && (
                <div className="flex items-center gap-1 p-1 bg-slate-200/50 dark:bg-black/40 border border-slate-300/40 dark:border-white/[0.06] rounded-2xl overflow-x-auto no-scrollbar">
                  <button
                    type="button"
                    onClick={() => setMuscleFilter('Todos')}
                    className={`rounded-xl px-2.5 py-1 text-xs cursor-pointer whitespace-nowrap shrink-0 transition-all ${
                      muscleFilter === 'Todos'
                        ? 'bg-gradient-to-r from-cyan-600 to-lime-600 text-white font-bold shadow-sm'
                        : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white font-medium'
                    }`}
                  >
                    Todos
                  </button>
                  {availableMuscles.map((muscle) => (
                    <button
                      key={muscle}
                      type="button"
                      onClick={() => setMuscleFilter(muscle)}
                      className={`rounded-xl px-2.5 py-1 text-xs cursor-pointer whitespace-nowrap shrink-0 transition-all ${
                        muscleFilter === muscle
                          ? 'bg-gradient-to-r from-cyan-600 to-lime-600 text-white font-bold shadow-sm'
                          : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white font-medium'
                      }`}
                    >
                      {muscle}
                    </button>
                  ))}
                </div>
              )}
            </div>

            {filteredPrs.length > 0 ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {filteredPrs.map((pr) => (
                  <div
                    key={pr.exerciseId}
                    className="rounded-xl lg:rounded-2xl bg-slate-100/70 dark:bg-black/30 border border-slate-200/70 dark:border-white/[0.06] p-3.5 flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <p className="text-xs sm:text-sm font-bold text-slate-900 dark:text-white truncate">
                        {pr.exerciseName}
                      </p>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 tabular-nums">
                        {pr.muscleGroup} · {pr.achievedDate}
                      </p>
                      <p className="text-xs text-slate-600 dark:text-slate-300 mt-1 tabular-nums">
                        Mejor serie: {pr.bestWeightKg} kg × {pr.repsAtBest} reps
                      </p>
                    </div>
                    <div className="text-right shrink-0">
                      <span className="text-[10px] font-medium text-slate-500 dark:text-slate-400 block">
                        1RM Est.
                      </span>
                      <button
                        type="button"
                        onClick={() => onOpenPlateCalculator(pr.estimated1RM)}
                        title={`Calcular discos para ${pr.estimated1RM} kg`}
                        className="inline-block mt-0.5 text-sm font-bold tabular-nums px-2.5 py-1 rounded-xl border bg-amber-500/15 hover:bg-amber-500/25 text-amber-700 dark:text-amber-300 border-amber-500/25 cursor-pointer transition-colors"
                      >
                        {pr.estimated1RM} kg
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Completa entrenamientos con cargas registradas para visualizar tu tabla de récords.
              </p>
            )}
          </section>

          {/* Structural Balance */}
          <section className="rounded-2xl lg:rounded-3xl backdrop-blur-2xl bg-white/75 dark:bg-slate-900/60 border border-slate-200/80 dark:border-white/[0.08] p-4 lg:p-6 shadow-md dark:shadow-xl space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h2 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white tracking-tight flex items-center gap-2">
                  <SlidersHorizontal className="w-4 h-4 text-cyan-600 dark:text-cyan-400" />
                  Balance Estructural de Fuerza
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Compara tus proporciones de fuerza frente a los estándares de Poliquin y Thibaudeau.
                </p>
              </div>

              <div className="flex items-center p-1 bg-slate-200/50 dark:bg-black/40 border border-slate-300/40 dark:border-white/[0.06] rounded-2xl shrink-0">
                <button
                  type="button"
                  onClick={() => setBalanceTemplate('poliquin')}
                  className={`rounded-xl px-3 py-1.5 text-xs transition-all cursor-pointer whitespace-nowrap ${
                    balanceTemplate === 'poliquin'
                      ? 'bg-gradient-to-r from-cyan-600 to-lime-600 text-white font-bold shadow-sm'
                      : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white font-medium'
                  }`}
                >
                  Poliquin (Torso)
                </button>
                <button
                  type="button"
                  onClick={() => setBalanceTemplate('thibaudeau')}
                  className={`rounded-xl px-3 py-1.5 text-xs transition-all cursor-pointer whitespace-nowrap ${
                    balanceTemplate === 'thibaudeau'
                      ? 'bg-gradient-to-r from-cyan-600 to-lime-600 text-white font-bold shadow-sm'
                      : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white font-medium'
                  }`}
                >
                  Thibaudeau (Pierna)
                </button>
              </div>
            </div>

            <div className="space-y-2.5">
              {structuralBalance.map((row) => {
                const badge = getBalanceBadge(row.status);
                const ratioFill =
                  row.actualPct !== null
                    ? Math.min(100, Math.round((row.actualPct / row.targetPct) * 100))
                    : 0;
                return (
                  <div
                    key={row.id}
                    className="rounded-xl lg:rounded-2xl bg-slate-100/70 dark:bg-black/30 border border-slate-200/70 dark:border-white/[0.06] p-3 space-y-2"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="min-w-0">
                        <p className="text-xs sm:text-sm font-bold text-slate-900 dark:text-white truncate">
                          {row.label}
                        </p>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                          {row.current1RM !== null
                            ? `Tu 1RM: ${row.current1RM} kg`
                            : 'Aún sin marca registrada'}
                          {row.target1RM !== null
                            ? ` · Objetivo: ${row.target1RM} kg (${row.targetPct}%)`
                            : ` · Meta: ${row.targetPct}%`}
                        </p>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        {row.actualPct !== null && (
                          <span className="text-xs font-bold text-slate-800 dark:text-slate-100 tabular-nums">
                            {row.actualPct}%
                          </span>
                        )}
                        <span
                          className={`text-[11px] font-semibold px-2 py-0.5 rounded-lg border ${badge.classes}`}
                        >
                          {badge.label}
                        </span>
                      </div>
                    </div>

                    <div className="h-1.5 w-full rounded-full bg-slate-200/80 dark:bg-white/[0.08] overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all ${badge.barClass}`}
                        style={{ width: `${ratioFill}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        </div>
      )}

      {/* TAB 4: HERRAMIENTAS (1RM % + Warmup Ramp + Plate Calculator) */}
      {subTab === 'herramientas' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 lg:gap-6 items-start">
          {/* 1RM % Table */}
          <section className="lg:col-span-6 rounded-2xl lg:rounded-3xl backdrop-blur-2xl bg-white/75 dark:bg-slate-900/60 border border-slate-200/80 dark:border-white/[0.08] p-4 lg:p-6 shadow-md dark:shadow-xl space-y-4">
            <div className="flex items-start justify-between gap-2">
              <div>
                <h2 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white tracking-tight flex items-center gap-2">
                  <Calculator className="w-4 h-4 text-lime-600 dark:text-lime-400" />
                  Tabla % 1RM y Zonas
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Toca cualquier carga para abrir la calculadora visual de discos.
                </p>
              </div>
              <button
                type="button"
                onClick={() => onOpenPlateCalculator(numericOneRm || 100)}
                className="px-3 py-1.5 min-h-[36px] rounded-xl bg-cyan-500/10 hover:bg-cyan-500/20 border border-cyan-500/25 text-cyan-700 dark:text-cyan-300 text-xs font-semibold cursor-pointer inline-flex items-center gap-1.5 shrink-0"
              >
                <Calculator className="w-3.5 h-3.5" />
                Discos
              </button>
            </div>

            <div className="flex items-center gap-2">
              <label
                htmlFor="one-rm-calc-input"
                className="text-xs font-semibold text-slate-600 dark:text-slate-300 whitespace-nowrap"
              >
                1RM base (kg):
              </label>
              <input
                id="one-rm-calc-input"
                type="number"
                step="2.5"
                min="0"
                value={customOneRm}
                onChange={(e) => setCustomOneRm(e.target.value)}
                className="w-28 bg-slate-100/90 dark:bg-black/40 border border-slate-200 dark:border-white/10 rounded-xl px-3 py-1.5 text-xs sm:text-sm font-bold tabular-nums text-slate-900 dark:text-white focus:outline-none focus:border-cyan-500"
              />
            </div>

            <div className="space-y-1.5">
              {oneRmTable.map((row) => (
                <div
                  key={row.percent}
                  className="rounded-xl bg-slate-100/70 dark:bg-black/30 border border-slate-200/70 dark:border-white/[0.06] px-3 py-2 flex items-center justify-between gap-2 text-xs"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className="w-10 font-bold text-cyan-700 dark:text-cyan-300 tabular-nums shrink-0">
                      {row.percent}%
                    </span>
                    <div className="min-w-0">
                      <span className="font-semibold text-slate-800 dark:text-slate-100">
                        {row.estReps}
                      </span>
                      <span className="text-[11px] text-slate-500 dark:text-slate-400 ml-1.5">
                        · {row.zone}
                      </span>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => onOpenPlateCalculator(row.weightKg)}
                    className="px-2.5 py-1 rounded-lg bg-white/80 dark:bg-white/[0.06] hover:bg-cyan-500/15 border border-slate-200/70 dark:border-white/10 font-bold text-slate-900 dark:text-white tabular-nums shrink-0 cursor-pointer"
                  >
                    {row.weightKg} kg
                  </button>
                </div>
              ))}
            </div>
          </section>

          {/* Warm-up Ramp Generator (openGym tool) */}
          <section className="lg:col-span-6 rounded-2xl lg:rounded-3xl backdrop-blur-2xl bg-white/75 dark:bg-slate-900/60 border border-slate-200/80 dark:border-white/[0.08] p-4 lg:p-6 shadow-md dark:shadow-xl space-y-4">
            <div>
              <h2 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white tracking-tight flex items-center gap-2">
                <Flame className="w-4 h-4 text-amber-500" />
                Generador de Rampa de Calentamiento
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Calcula tus series de aproximación progresivas sin generar fatiga previa.
              </p>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <label
                  htmlFor="warmup-target-weight"
                  className="block text-xs font-semibold text-slate-600 dark:text-slate-300"
                >
                  Peso de serie efectiva (kg)
                </label>
                <input
                  id="warmup-target-weight"
                  type="number"
                  step="2.5"
                  min="0"
                  value={warmupWorkWeight}
                  onChange={(e) => setWarmupWorkWeight(e.target.value)}
                  className="w-full bg-slate-100/90 dark:bg-black/40 border border-slate-200 dark:border-white/10 rounded-xl px-3 py-2 text-xs sm:text-sm font-bold tabular-nums text-slate-900 dark:text-white focus:outline-none focus:border-cyan-500"
                />
              </div>
              <div className="space-y-1">
                <label
                  htmlFor="warmup-bar-weight"
                  className="block text-xs font-semibold text-slate-600 dark:text-slate-300"
                >
                  Peso de barra (kg)
                </label>
                <select
                  id="warmup-bar-weight"
                  value={warmupBarWeight}
                  onChange={(e) => setWarmupBarWeight(Number(e.target.value))}
                  className="w-full bg-slate-100/90 dark:bg-black/40 border border-slate-200 dark:border-white/10 rounded-xl px-3 py-2 text-xs sm:text-sm text-slate-900 dark:text-white focus:outline-none focus:border-cyan-500"
                >
                  <option value={20} className="bg-white dark:bg-slate-900">Olímpica (20 kg)</option>
                  <option value={15} className="bg-white dark:bg-slate-900">Femenina / Smith (15 kg)</option>
                  <option value={10} className="bg-white dark:bg-slate-900">Barra Z (10 kg)</option>
                </select>
              </div>
            </div>

            <div className="space-y-2">
              {warmupSteps.map((step, idx) => (
                <div
                  key={idx}
                  className="rounded-xl bg-slate-100/70 dark:bg-black/30 border border-slate-200/70 dark:border-white/[0.06] px-3.5 py-2.5 flex items-center justify-between gap-2 text-xs"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className="w-6 h-6 rounded-lg bg-amber-500/15 text-amber-700 dark:text-amber-300 font-bold tabular-nums flex items-center justify-center shrink-0">
                      {idx + 1}
                    </span>
                    <div className="min-w-0">
                      <p className="font-bold text-slate-900 dark:text-white truncate">
                        {step.label}
                      </p>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                        {step.percent}% · {step.reps}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => onOpenPlateCalculator(step.weightKg)}
                    className="px-2.5 py-1 rounded-lg bg-white/80 dark:bg-white/[0.06] hover:bg-cyan-500/15 border border-slate-200/70 dark:border-white/10 font-bold text-slate-900 dark:text-white tabular-nums shrink-0 cursor-pointer"
                  >
                    {step.weightKg} kg
                  </button>
                </div>
              ))}
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
