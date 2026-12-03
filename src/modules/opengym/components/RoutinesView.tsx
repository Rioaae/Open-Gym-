import { useMemo, useState } from 'react';
import {
  Calendar,
  ChevronDown,
  ChevronUp,
  Clock,
  Download,
  Dumbbell,
  Edit3,
  Home,
  Layers,
  Play,
  Plus,
  Search,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import {
  ExerciseLibraryItem,
  Routine,
  SplitCategory,
  StarterPlan,
  WeekdayIndex,
  WeeklyScheduleState,
} from '../types';
import {
  WEEKDAY_META,
  filterRoutines,
  getAssignedWeekdaysForRoutine,
  toggleRoutineOnDay,
} from '../opengymLogic';
import { ExerciseThumbnail } from './ExerciseThumbnail';
import { WeeklySchedulePanel } from './WeeklySchedulePanel';

interface RoutinesViewProps {
  routines: Routine[];
  programmes: StarterPlan[];
  libraryById: Map<string, ExerciseLibraryItem>;
  weeklySchedule: WeeklyScheduleState;
  onChangeWeeklySchedule: (next: WeeklyScheduleState) => void;
  onStartRoutine: (routine: Routine) => void;
  onCreateRoutine: () => void;
  onOpenAiRoutine: () => void;
  onEditRoutine: (routine: Routine) => void;
  onDeleteRoutine: (routineId: string) => void;
  onLoadStarterPlan: (plan: StarterPlan) => void;
  onInspectExerciseById: (
    exerciseId: string,
    fallbackName: string,
    tab?: 'guide' | 'calibrate'
  ) => void;
}

const SPLIT_OPTIONS: Array<SplitCategory | 'Todas'> = [
  'Todas',
  'Empuje',
  'Tirón',
  'Pierna',
  'Torso',
  'Full Body',
  'Core',
];

function getIntensityBadge(intensity: Routine['intensity']): string {
  if (intensity === 'Alta') {
    return 'bg-rose-500/15 text-rose-700 dark:text-rose-300 border-rose-500/25';
  }
  if (intensity === 'Media') {
    return 'bg-blue-500/15 text-blue-700 dark:text-blue-300 border-blue-500/25';
  }
  return 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/25';
}

function getLevelBadge(level: StarterPlan['level']): string {
  if (level === 'Avanzado') {
    return 'bg-rose-500/15 text-rose-700 dark:text-rose-300 border-rose-500/25';
  }
  if (level === 'Intermedio') {
    return 'bg-blue-500/15 text-blue-700 dark:text-blue-300 border-blue-500/25';
  }
  return 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/25';
}

export function RoutinesView({
  routines,
  programmes,
  libraryById,
  weeklySchedule,
  onChangeWeeklySchedule,
  onStartRoutine,
  onCreateRoutine,
  onOpenAiRoutine,
  onEditRoutine,
  onDeleteRoutine,
  onLoadStarterPlan,
  onInspectExerciseById,
}: RoutinesViewProps) {
  const [subTab, setSubTab] = useState<'horario' | 'mis-rutinas' | 'catalogo'>('horario');
  const [search, setSearch] = useState('');
  const [splitFilter, setSplitFilter] = useState<SplitCategory | 'Todas'>('Todas');
  const [venueFilter, setVenueFilter] = useState<'Todos' | 'Gimnasio' | 'En Casa'>('Todos');
  const [pendingDeleteId, setPendingDeleteId] = useState<string | null>(null);
  const [expandedPlanId, setExpandedPlanId] = useState<string | null>(
    programmes[0]?.id ?? null
  );

  const filteredRoutines = filterRoutines(routines, search, splitFilter);

  const filteredProgrammes = useMemo(() => {
    const q = search.trim().toLowerCase();
    return programmes.filter((plan) => {
      if (venueFilter !== 'Todos' && plan.venue !== venueFilter) return false;
      if (!q) return true;
      const matchTitle = plan.title.toLowerCase().includes(q);
      const matchDesc = plan.description.toLowerCase().includes(q);
      const matchTags = (plan.tags ?? []).some((t) => t.toLowerCase().includes(q));
      const matchRoutines = plan.routines.some(
        (rt) =>
          rt.name.toLowerCase().includes(q) ||
          rt.exercises.some((ex) => ex.name.toLowerCase().includes(q))
      );
      return matchTitle || matchDesc || matchTags || matchRoutines;
    });
  }, [programmes, search, venueFilter]);

  const totalCatalogRoutines = useMemo(
    () => programmes.reduce((acc, p) => acc + p.routines.length, 0),
    [programmes]
  );

  return (
    <div className="space-y-3 lg:space-y-6">
      {/* Top Bar: Sub-view switcher (Horario | Mis Rutinas | Programas openGym) + AI CTA */}
      <section className="rounded-2xl lg:rounded-3xl backdrop-blur-2xl bg-white/75 dark:bg-slate-900/60 border border-slate-200/80 dark:border-white/[0.08] p-4 lg:p-5 shadow-md dark:shadow-xl space-y-3.5">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="flex items-center p-1 bg-slate-200/50 dark:bg-black/40 border border-slate-300/40 dark:border-white/[0.06] rounded-2xl self-start overflow-x-auto no-scrollbar max-w-full">
            <button
              type="button"
              onClick={() => setSubTab('horario')}
              className={`rounded-xl px-3.5 py-2 text-xs transition-all cursor-pointer whitespace-nowrap inline-flex items-center gap-1.5 ${
                subTab === 'horario'
                  ? 'bg-gradient-to-r from-cyan-600 to-lime-600 text-white shadow-sm font-bold'
                  : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white font-medium'
              }`}
            >
              <Calendar className="w-3.5 h-3.5" />
              Horario
            </button>
            <button
              type="button"
              onClick={() => setSubTab('mis-rutinas')}
              className={`rounded-xl px-3.5 py-2 text-xs transition-all cursor-pointer whitespace-nowrap tabular-nums ${
                subTab === 'mis-rutinas'
                  ? 'bg-gradient-to-r from-cyan-600 to-lime-600 text-white shadow-sm font-bold'
                  : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white font-medium'
              }`}
            >
              Mis Rutinas ({routines.length})
            </button>
            <button
              type="button"
              onClick={() => setSubTab('catalogo')}
              className={`rounded-xl px-3.5 py-2 text-xs transition-all cursor-pointer whitespace-nowrap tabular-nums ${
                subTab === 'catalogo'
                  ? 'bg-gradient-to-r from-cyan-600 to-lime-600 text-white shadow-sm font-bold'
                  : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white font-medium'
              }`}
            >
              Programas openGym ({programmes.length})
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={onOpenAiRoutine}
              className="px-3.5 py-2 min-h-[40px] rounded-2xl bg-gradient-to-r from-cyan-600 to-lime-600 hover:from-cyan-500 hover:to-lime-500 text-white text-xs font-bold shadow-lg shadow-cyan-500/20 active:scale-95 transition-all cursor-pointer inline-flex items-center gap-1.5 whitespace-nowrap"
            >
              <Sparkles className="w-3.5 h-3.5" />
              Crear Rutina con IA
            </button>
            <button
              type="button"
              onClick={onCreateRoutine}
              className="px-3.5 py-2 min-h-[40px] rounded-xl bg-cyan-500/10 hover:bg-cyan-500/20 border border-cyan-500/25 text-cyan-700 dark:text-cyan-300 text-xs font-bold transition-colors cursor-pointer inline-flex items-center gap-1.5 whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5" />
              Rutina Manual
            </button>
          </div>
        </div>

        {/* Search & Secondary Filter Row (shown for Catalog & Mis Rutinas) */}
        {subTab !== 'horario' && (
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-2.5">
            <div className="relative flex-1 max-w-md">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <label htmlFor="routine-search-input" className="sr-only">
                Buscar programas, rutinas o ejercicios
              </label>
              <input
                id="routine-search-input"
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={
                  subTab === 'catalogo'
                    ? 'Buscar Bodyweight, 5x5, Glúteos, PPL, Mancuernas, Kettlebell...'
                    : 'Buscar rutina, músculo o ejercicio...'
                }
                className="w-full bg-slate-100/90 dark:bg-black/40 border border-slate-200 dark:border-white/10 rounded-xl pl-10 pr-3.5 py-2.5 text-xs sm:text-sm text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:border-cyan-500 focus:ring-2 focus:ring-cyan-500/20"
              />
            </div>

            {subTab === 'catalogo' ? (
              <div className="flex items-center gap-1 p-1 bg-slate-200/50 dark:bg-black/40 border border-slate-300/40 dark:border-white/[0.06] rounded-2xl self-start">
                {(['Todos', 'Gimnasio', 'En Casa'] as const).map((v) => (
                  <button
                    key={v}
                    type="button"
                    onClick={() => setVenueFilter(v)}
                    className={`rounded-xl px-3 py-1.5 min-h-[34px] text-xs transition-all cursor-pointer whitespace-nowrap inline-flex items-center gap-1.5 ${
                      venueFilter === v
                        ? 'bg-gradient-to-r from-cyan-600 to-lime-600 text-white shadow-sm font-bold'
                        : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white font-medium'
                    }`}
                  >
                    {v === 'Gimnasio' && <Dumbbell className="w-3 h-3" />}
                    {v === 'En Casa' && <Home className="w-3 h-3" />}
                    {v}
                  </button>
                ))}
              </div>
            ) : (
              <div
                role="group"
                aria-label="Filtrar por tipo de rutina"
                className="flex items-center gap-1 p-1 bg-slate-200/50 dark:bg-black/40 border border-slate-300/40 dark:border-white/[0.06] rounded-2xl overflow-x-auto no-scrollbar max-w-full"
              >
                {SPLIT_OPTIONS.map((split) => {
                  const active = splitFilter === split;
                  return (
                    <button
                      key={split}
                      type="button"
                      onClick={() => setSplitFilter(split)}
                      className={`rounded-xl px-3 py-1.5 min-h-[34px] text-xs transition-all cursor-pointer whitespace-nowrap shrink-0 ${
                        active
                          ? 'bg-gradient-to-r from-cyan-600 to-lime-600 text-white shadow-sm font-bold'
                          : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white font-medium'
                      }`}
                    >
                      {split}
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </section>

      {/* TAB 0: Weekly Schedule (Horario: Semana fija / Rotación + Volumen semanal) */}
      {subTab === 'horario' ? (
        <WeeklySchedulePanel
          schedule={weeklySchedule}
          routines={routines}
          libraryById={libraryById}
          onChangeSchedule={onChangeWeeklySchedule}
          onStartRoutine={onStartRoutine}
          onCreateRoutine={onCreateRoutine}
          onBrowseProgrammes={() => setSubTab('catalogo')}
        />
      ) : subTab === 'catalogo' ? (
        <div className="space-y-3">
          <div className="flex items-center justify-between px-1">
            <p className="text-xs text-slate-600 dark:text-slate-400 tabular-nums">
              Mostrando <strong className="text-slate-900 dark:text-white">{filteredProgrammes.length}</strong> de {programmes.length} programas oficiales de openGym ({totalCatalogRoutines} rutinas completas)
            </p>
          </div>

          {filteredProgrammes.length > 0 ? (
            <section
              aria-label="Catálogo oficial de programas openGym"
              className="grid grid-cols-1 lg:grid-cols-2 gap-3 lg:gap-5 items-start"
            >
              {filteredProgrammes.map((plan) => {
                const isExpanded = expandedPlanId === plan.id;
                const totalExercises = plan.routines.reduce(
                  (acc, rt) => acc + rt.exercises.length,
                  0
                );

                return (
                  <article
                    key={plan.id}
                    className="rounded-2xl lg:rounded-3xl backdrop-blur-2xl bg-white/75 dark:bg-slate-900/60 border border-slate-200/80 dark:border-white/[0.08] hover:border-cyan-500/40 p-4 lg:p-5 shadow-md dark:shadow-xl transition-all flex flex-col justify-between gap-3.5"
                  >
                    <div className="space-y-2.5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span
                            className={`text-[11px] font-semibold px-2 py-0.5 rounded-lg border ${getLevelBadge(
                              plan.level
                            )}`}
                          >
                            {plan.level}
                          </span>
                          <span className="text-[11px] font-semibold px-2 py-0.5 rounded-lg border bg-cyan-500/15 text-cyan-700 dark:text-cyan-300 border-cyan-500/25">
                            {plan.venue ?? 'Gimnasio'}
                          </span>
                          <span className="text-[11px] font-semibold px-2 py-0.5 rounded-lg border bg-slate-200/80 dark:bg-white/[0.08] text-slate-600 dark:text-slate-300 border-slate-300/60 dark:border-white/10 tabular-nums">
                            {plan.daysPerWeek} días/sem · {plan.routines.length}{' '}
                            {plan.routines.length === 1 ? 'rutina' : 'rutinas'}
                          </span>
                        </div>
                        {plan.durationMinutes && (
                          <span className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums inline-flex items-center gap-1">
                            <Clock className="w-3 h-3" />
                            ~{plan.durationMinutes} min
                          </span>
                        )}
                      </div>

                      <div>
                        <h3 className="text-base font-bold text-slate-900 dark:text-white tracking-tight">
                          {plan.title}
                        </h3>
                        <p className="text-xs text-slate-600 dark:text-slate-400 mt-1 leading-relaxed">
                          {plan.description}
                        </p>
                      </div>

                      {/* Routine Chips Overview */}
                      <div className="flex flex-wrap gap-1.5 pt-0.5">
                        {plan.routines.map((rt) => (
                          <span
                            key={rt.id}
                            className="text-[11px] font-medium px-2.5 py-1 rounded-xl bg-slate-100/80 dark:bg-black/35 border border-slate-200/70 dark:border-white/[0.07] text-slate-700 dark:text-slate-200"
                          >
                            {rt.name} ({rt.exercises.length})
                          </span>
                        ))}
                      </div>

                      {/* Expandable Exercises Preview */}
                      {isExpanded && (
                        <div className="pt-2 border-t border-slate-200/70 dark:border-white/[0.06] space-y-3">
                          {plan.routines.map((rt) => (
                            <div
                              key={rt.id}
                              className="rounded-2xl bg-slate-100/70 dark:bg-black/35 border border-slate-200/70 dark:border-white/[0.06] p-3 space-y-2"
                            >
                              <div className="flex items-center justify-between gap-2">
                                <div>
                                  <p className="text-xs font-bold text-slate-900 dark:text-white">
                                    {rt.name}
                                  </p>
                                  <p className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                                    {rt.scheduledDay} · {rt.exercises.length} ejercicios
                                  </p>
                                </div>
                                <button
                                  type="button"
                                  onClick={() => onStartRoutine(rt)}
                                  className="px-2.5 py-1.5 rounded-xl bg-cyan-500/15 hover:bg-cyan-500/25 border border-cyan-500/25 text-cyan-700 dark:text-cyan-300 text-[11px] font-bold cursor-pointer inline-flex items-center gap-1 shrink-0"
                                >
                                  <Play className="w-3 h-3 fill-current" />
                                  Empezar
                                </button>
                              </div>

                              <div className="space-y-1.5">
                                {rt.exercises.map((ex) => (
                                  <button
                                    key={ex.id}
                                    type="button"
                                    onClick={() =>
                                      onInspectExerciseById(ex.exerciseId, ex.name, 'guide')
                                    }
                                    className="w-full text-left flex items-center justify-between gap-2 p-1.5 rounded-xl hover:bg-white/70 dark:hover:bg-white/[0.05] transition-colors cursor-pointer"
                                  >
                                    <div className="flex items-center gap-2 min-w-0">
                                      <ExerciseThumbnail
                                        exerciseId={ex.exerciseId}
                                        name={ex.name}
                                        size="sm"
                                      />
                                      <div className="min-w-0">
                                        <p className="text-xs font-semibold text-slate-800 dark:text-slate-100 truncate">
                                          {ex.name}
                                        </p>
                                        <p className="text-[10px] text-slate-500 dark:text-slate-400 truncate">
                                          {ex.muscleGroup} · Descanso {ex.restSeconds}s
                                        </p>
                                      </div>
                                    </div>
                                    <span className="text-[11px] font-bold text-slate-600 dark:text-slate-300 tabular-nums shrink-0">
                                      {ex.targetSets}×{ex.targetReps}
                                    </span>
                                  </button>
                                ))}
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>

                    <div className="pt-2.5 border-t border-slate-200/70 dark:border-white/[0.06] flex flex-wrap items-center justify-between gap-2">
                      <button
                        type="button"
                        onClick={() =>
                          setExpandedPlanId(isExpanded ? null : plan.id)
                        }
                        aria-expanded={isExpanded}
                        className="px-3 py-1.5 min-h-[36px] rounded-xl bg-slate-200/70 dark:bg-white/[0.07] hover:bg-slate-300/70 dark:hover:bg-white/[0.12] text-slate-700 dark:text-slate-200 text-xs font-semibold cursor-pointer inline-flex items-center gap-1.5"
                      >
                        {isExpanded ? (
                          <>
                            <ChevronUp className="w-3.5 h-3.5" />
                            Ocultar ejercicios
                          </>
                        ) : (
                          <>
                            <ChevronDown className="w-3.5 h-3.5" />
                            Ver {totalExercises} ejercicios
                          </>
                        )}
                      </button>

                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => {
                            onLoadStarterPlan(plan);
                            setSubTab('horario');
                          }}
                          className="px-3 py-1.5 min-h-[36px] rounded-xl bg-cyan-500/15 hover:bg-cyan-500/25 border border-cyan-500/25 text-cyan-700 dark:text-cyan-300 text-xs font-bold cursor-pointer inline-flex items-center gap-1.5 whitespace-nowrap"
                        >
                          <Download className="w-3.5 h-3.5" />
                          Importar Plan
                        </button>
                        {plan.routines[0] && (
                          <button
                            type="button"
                            onClick={() => onStartRoutine(plan.routines[0])}
                            className="px-3 py-1.5 min-h-[36px] rounded-xl bg-gradient-to-r from-cyan-600 to-lime-600 hover:from-cyan-500 hover:to-lime-500 text-white text-xs font-bold shadow-sm cursor-pointer inline-flex items-center gap-1 whitespace-nowrap"
                          >
                            <Play className="w-3.5 h-3.5 fill-current" />
                            Empezar
                          </button>
                        )}
                      </div>
                    </div>
                  </article>
                );
              })}
            </section>
          ) : (
            <section className="rounded-2xl lg:rounded-3xl backdrop-blur-2xl bg-white/75 dark:bg-slate-900/60 border border-slate-200/80 dark:border-white/[0.08] p-8 text-center shadow-md dark:shadow-xl space-y-3">
              <p className="text-sm font-bold text-slate-900 dark:text-white">
                No encontramos programas con ese filtro
              </p>
              <button
                type="button"
                onClick={() => {
                  setSearch('');
                  setVenueFilter('Todos');
                }}
                className="px-4 py-2 rounded-xl bg-cyan-500/10 border border-cyan-500/25 text-cyan-700 dark:text-cyan-300 text-xs font-bold cursor-pointer"
              >
                Mostrar todos los programas
              </button>
            </section>
          )}
        </div>
      ) : filteredRoutines.length > 0 ? (
        /* TAB 2: User's Saved & Imported Routines */
        <section
          aria-label="Listado de mis rutinas"
          className="grid grid-cols-1 md:grid-cols-2 gap-3 lg:gap-5"
        >
          {filteredRoutines.map((routine) => {
            const totalSets = routine.exercises.reduce(
              (acc, ex) => acc + ex.targetSets,
              0
            );
            const isDeleting = pendingDeleteId === routine.id;
            const musclesCovered = Array.from(
              new Set(routine.exercises.map((e) => e.muscleGroup))
            );

            return (
              <article
                key={routine.id}
                className="rounded-2xl lg:rounded-3xl backdrop-blur-2xl bg-white/75 dark:bg-slate-900/60 border border-slate-200/80 dark:border-white/[0.08] hover:border-cyan-500/40 p-4 lg:p-6 shadow-md dark:shadow-xl transition-all flex flex-col justify-between gap-4"
              >
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-3">
                    <div className="space-y-1.5 min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="text-[11px] font-semibold px-2.5 py-0.5 rounded-xl border bg-slate-200/80 dark:bg-white/[0.08] text-slate-700 dark:text-slate-200 border-slate-300/60 dark:border-white/10">
                          {routine.split}
                        </span>
                        <span
                          className={`text-[11px] font-semibold px-2.5 py-0.5 rounded-xl border ${getIntensityBadge(
                            routine.intensity
                          )}`}
                        >
                          {routine.intensity}
                        </span>
                      </div>
                      <h3 className="text-base font-bold text-slate-900 dark:text-white tracking-tight">
                        {routine.name}
                      </h3>
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => onEditRoutine(routine)}
                        aria-label={`Editar rutina ${routine.name}`}
                        className="p-2 min-h-[36px] min-w-[36px] rounded-xl text-slate-500 dark:text-slate-400 hover:text-cyan-600 dark:hover:text-cyan-300 hover:bg-cyan-500/10 transition-colors cursor-pointer flex items-center justify-center"
                      >
                        <Edit3 className="w-4 h-4" />
                      </button>

                      {isDeleting ? (
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => {
                              setPendingDeleteId(null);
                              onDeleteRoutine(routine.id);
                            }}
                            className="px-2.5 py-1.5 min-h-[36px] rounded-xl bg-rose-500/15 border border-rose-500/30 text-rose-700 dark:text-rose-300 text-xs font-bold cursor-pointer whitespace-nowrap"
                          >
                            Eliminar
                          </button>
                          <button
                            type="button"
                            onClick={() => setPendingDeleteId(null)}
                            aria-label="Cancelar eliminación"
                            className="p-2 min-h-[36px] min-w-[36px] rounded-xl bg-slate-200/80 dark:bg-white/[0.08] text-slate-600 dark:text-slate-300 flex items-center justify-center cursor-pointer"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setPendingDeleteId(routine.id)}
                          aria-label={`Eliminar rutina ${routine.name}`}
                          className="p-2 min-h-[36px] min-w-[36px] rounded-xl text-slate-500 dark:text-slate-400 hover:text-rose-500 hover:bg-rose-500/10 transition-colors cursor-pointer flex items-center justify-center"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-3 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                    <span className="inline-flex items-center gap-1">
                      <Clock className="w-3.5 h-3.5" />
                      {routine.estimatedMinutes} min
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <Layers className="w-3.5 h-3.5" />
                      {routine.exercises.length} ej. · {totalSets} series
                    </span>
                  </div>

                  {/* Interactive Day-of-Week Assignment Strip (Lu–Do) */}
                  <div className="space-y-1">
                    <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 flex items-center gap-1">
                      <Calendar className="w-3 h-3 text-cyan-600 dark:text-cyan-400" />
                      Días asignados en tu horario:
                    </span>
                    <div className="flex items-center gap-1">
                      {WEEKDAY_META.map((day) => {
                        const assignedDays = getAssignedWeekdaysForRoutine(
                          weeklySchedule,
                          routine.id
                        );
                        const isAssigned = assignedDays.includes(day.index);
                        return (
                          <button
                            key={day.index}
                            type="button"
                            onClick={() =>
                              onChangeWeeklySchedule(
                                toggleRoutineOnDay(
                                  weeklySchedule,
                                  day.index as WeekdayIndex,
                                  routine.id
                                )
                              )
                            }
                            aria-pressed={isAssigned}
                            aria-label={`${
                              isAssigned ? 'Quitar' : 'Asignar'
                            } ${routine.name} el ${day.full}`}
                            className={`flex-1 py-1.5 rounded-lg text-[11px] font-bold border transition-all cursor-pointer ${
                              isAssigned
                                ? 'bg-gradient-to-r from-cyan-600 to-lime-600 text-white border-transparent shadow-sm'
                                : 'bg-slate-100/80 dark:bg-black/35 border-slate-200/80 dark:border-white/[0.08] text-slate-500 dark:text-slate-400 hover:border-cyan-500/40'
                            }`}
                          >
                            {day.short}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {musclesCovered.length > 0 && (
                    <p className="text-[11px] text-cyan-700 dark:text-cyan-300 font-medium">
                      Músculos: {musclesCovered.join(' · ')}
                    </p>
                  )}

                  <div className="space-y-1.5">
                    {routine.exercises.slice(0, 4).map((ex) => (
                      <button
                        key={ex.id}
                        type="button"
                        onClick={() =>
                          onInspectExerciseById(ex.exerciseId, ex.name, 'guide')
                        }
                        className="w-full text-left rounded-xl bg-slate-100/70 dark:bg-black/30 border border-slate-200/70 dark:border-white/[0.06] hover:border-cyan-500/35 px-2.5 py-2 flex items-center justify-between gap-2.5 text-xs transition-colors cursor-pointer"
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <ExerciseThumbnail
                            exerciseId={ex.exerciseId}
                            name={ex.name}
                            size="sm"
                          />
                          <span className="font-medium text-slate-800 dark:text-slate-200 truncate">
                            {ex.name}
                          </span>
                        </div>
                        <span className="tabular-nums text-slate-500 dark:text-slate-400 shrink-0 font-semibold">
                          {ex.targetSets}×{ex.targetReps}
                        </span>
                      </button>
                    ))}
                    {routine.exercises.length > 4 && (
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 px-1">
                        +{routine.exercises.length - 4}{' '}
                        {routine.exercises.length - 4 === 1
                          ? 'ejercicio adicional'
                          : 'ejercicios adicionales'}
                      </p>
                    )}
                  </div>
                </div>

                <div className="pt-2 border-t border-slate-200/70 dark:border-white/[0.06] flex items-center justify-between gap-2">
                  <span className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                    {routine.notes || 'Lista para iniciar'}
                  </span>
                  <button
                    type="button"
                    onClick={() => onStartRoutine(routine)}
                    className="px-3.5 py-2 min-h-[40px] rounded-xl bg-cyan-500/10 hover:bg-cyan-500/20 border border-cyan-500/25 text-cyan-700 dark:text-cyan-300 text-xs font-semibold transition-colors cursor-pointer inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 active:scale-95"
                  >
                    <Play className="w-3.5 h-3.5 fill-current" />
                    Entrenar
                  </button>
                </div>
              </article>
            );
          })}
        </section>
      ) : (
        <section className="rounded-2xl lg:rounded-3xl backdrop-blur-2xl bg-white/75 dark:bg-slate-900/60 border border-slate-200/80 dark:border-white/[0.08] p-8 text-center shadow-md dark:shadow-xl space-y-3">
          <p className="text-sm font-bold text-slate-900 dark:text-white">
            No se encontraron rutinas con ese criterio
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Prueba limpiar los filtros, importa un programa de openGym o crea uno con IA.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
            <button
              type="button"
              onClick={() => {
                setSearch('');
                setSplitFilter('Todas');
              }}
              className="px-3 py-2 min-h-[40px] rounded-xl bg-slate-200/80 dark:bg-white/[0.08] text-slate-700 dark:text-slate-200 text-xs font-semibold cursor-pointer"
            >
              Limpiar filtros
            </button>
            <button
              type="button"
              onClick={() => setSubTab('catalogo')}
              className="px-3.5 py-2 min-h-[40px] rounded-xl bg-cyan-500/15 border border-cyan-500/25 text-cyan-700 dark:text-cyan-300 text-xs font-bold cursor-pointer"
            >
              Ver Programas openGym ({programmes.length})
            </button>
            <button
              type="button"
              onClick={onOpenAiRoutine}
              className="px-4 py-2 min-h-[40px] rounded-2xl bg-gradient-to-r from-cyan-600 to-lime-600 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Sparkles className="w-3.5 h-3.5" />
              Crear con IA
            </button>
          </div>
        </section>
      )}
    </div>
  );
}
