import { useMemo, useState } from 'react';
import {
  Accessibility,
  BookOpen,
  CheckCircle2,
  Dumbbell,
  Filter,
  Home,
  Info,
  Plus,
  Search,
  Sparkles,
  TrendingUp,
  User,
  Users,
} from 'lucide-react';
import {
  ExerciseGender,
  ExerciseLibraryItem,
  ExerciseVenue,
  MuscleGroup,
  WorkoutSession,
} from '../types';
import { filterExerciseLibrary } from '../opengymLogic';
import { CALISTHENICS_LADDERS } from '../data/laddersData';
import { ExerciseThumbnail } from './ExerciseThumbnail';

interface ExerciseLibraryViewProps {
  library: ExerciseLibraryItem[];
  history: WorkoutSession[];
  isLibraryLoading: boolean;
  onInspectExercise: (
    exercise: ExerciseLibraryItem,
    tab?: 'guide' | 'calibrate'
  ) => void;
  onQuickAddToWorkout: (exercise: ExerciseLibraryItem) => void;
  onGoToMuscles: () => void;
  onOpenCustomExercise: () => void;
}

const MUSCLE_FILTERS: Array<MuscleGroup | 'Todos'> = [
  'Todos',
  'Pecho',
  'Espalda',
  'Hombros',
  'Cuádriceps',
  'Isquiotibiales',
  'Glúteos',
  'Bíceps',
  'Tríceps',
  'Core',
  'Gemelos',
  'Antebrazos',
  'Cardio',
  'Cuerpo Completo',
  'Cuello',
];

const PAGE_SIZE = 24;

function getVenueLabel(venue?: ExerciseVenue): string {
  if (venue === 'no_equipment') return 'Sin equipo';
  if (venue === 'home_adaptable') return 'En casa';
  return 'Gimnasio';
}

function getVenueBadgeClass(venue?: ExerciseVenue): string {
  if (venue === 'no_equipment') {
    return 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/25';
  }
  if (venue === 'home_adaptable') {
    return 'bg-blue-500/15 text-blue-700 dark:text-blue-300 border-blue-500/25';
  }
  return 'bg-slate-200/80 dark:bg-white/[0.08] text-slate-600 dark:text-slate-300 border-slate-300/60 dark:border-white/10';
}

function getGenderLabel(gender?: ExerciseGender): string {
  if (gender === 'male') return 'Hombre';
  if (gender === 'female') return 'Mujer';
  return 'Unisex';
}

export function ExerciseLibraryView({
  library,
  history,
  isLibraryLoading,
  onInspectExercise,
  onQuickAddToWorkout,
  onGoToMuscles,
  onOpenCustomExercise,
}: ExerciseLibraryViewProps) {
  const [mode, setMode] = useState<'catalogo' | 'escaleras'>('catalogo');
  const [query, setQuery] = useState('');
  const [muscleGroup, setMuscleGroup] = useState<MuscleGroup | 'Todos'>('Todos');
  const [equipment, setEquipment] = useState<string>('Todos');
  const [category, setCategory] = useState<string>('Todas');
  const [venueFilter, setVenueFilter] = useState<'all' | 'no_gym' | ExerciseVenue>('all');
  const [genderFilter, setGenderFilter] = useState<'all' | ExerciseGender>('all');
  const [onlyWithInstructions, setOnlyWithInstructions] = useState(false);
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);

  const libraryById = useMemo(
    () => new Map(library.map((ex) => [ex.id, ex])),
    [library]
  );

  // Track which exercises the user has already logged at least once for ladder progress
  const completedExerciseIds = useMemo(() => {
    const set = new Set<string>();
    for (const session of history) {
      for (const ex of session.exercises) {
        if (ex.sets.some((s) => s.completed)) {
          set.add(ex.exerciseId);
        }
      }
    }
    return set;
  }, [history]);

  // Live venue & gender counts matching openGym's exercise browser
  const counts = useMemo(() => {
    let noEquipment = 0;
    let homeAdaptable = 0;
    let gym = 0;
    let male = 0;
    let female = 0;
    let unisex = 0;

    for (const item of library) {
      const v = item.venue ?? 'gym';
      if (v === 'no_equipment') noEquipment += 1;
      else if (v === 'home_adaptable') homeAdaptable += 1;
      else gym += 1;

      const g = item.gender ?? 'unisex';
      if (g === 'male') male += 1;
      else if (g === 'female') female += 1;
      else unisex += 1;
    }

    return {
      noGym: noEquipment + homeAdaptable,
      noEquipment,
      homeAdaptable,
      gym,
      male,
      female,
      unisex,
    };
  }, [library]);

  const equipmentOptions = useMemo(() => {
    const map = new Map<string, number>();
    for (const item of library) {
      map.set(item.equipment, (map.get(item.equipment) ?? 0) + 1);
    }
    return [
      'Todos',
      ...Array.from(map.entries())
        .sort((a, b) => b[1] - a[1])
        .map(([k]) => k),
    ];
  }, [library]);

  const categoryOptions = useMemo(() => {
    const set = new Set<string>();
    for (const item of library) set.add(item.category);
    return ['Todas', ...Array.from(set).sort((a, b) => a.localeCompare(b, 'es'))];
  }, [library]);

  const filtered = useMemo(
    () =>
      filterExerciseLibrary(library, {
        query,
        muscleGroup,
        equipment,
        category,
        onlyWithInstructions,
        venueFilter,
        genderFilter,
      }),
    [
      library,
      query,
      muscleGroup,
      equipment,
      category,
      onlyWithInstructions,
      venueFilter,
      genderFilter,
    ]
  );

  const visibleItems = filtered.slice(0, visibleCount);

  const resetFilters = () => {
    setQuery('');
    setMuscleGroup('Todos');
    setEquipment('Todos');
    setCategory('Todas');
    setVenueFilter('all');
    setGenderFilter('all');
    setOnlyWithInstructions(false);
    setVisibleCount(PAGE_SIZE);
  };

  return (
    <div className="space-y-3 lg:space-y-6">
      {/* Top Header & Quick Mode Controls */}
      <section className="rounded-2xl lg:rounded-3xl backdrop-blur-2xl bg-white/75 dark:bg-slate-900/60 border border-slate-200/80 dark:border-white/[0.08] p-4 lg:p-6 shadow-md dark:shadow-xl space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white tracking-tight flex items-center gap-2">
              <BookOpen className="w-4 h-4 text-cyan-600 dark:text-cyan-400" />
              {mode === 'catalogo'
                ? 'Ejercicios con Animaciones y Calibración IA'
                : 'Escaleras de Progresión (Calistenia openGym)'}
            </h2>
            <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5 tabular-nums">
              {isLibraryLoading
                ? 'Cargando catálogo completo de openGym...'
                : mode === 'catalogo'
                ? `${library.length.toLocaleString('es-ES')} ejercicios en español con demostración visual · ${filtered.length.toLocaleString('es-ES')} mostrados`
                : '7 progresiones paso a paso desde nivel básico hasta habilidades avanzadas.'}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={onGoToMuscles}
              className="px-3.5 py-2 min-h-[38px] rounded-xl bg-cyan-500/10 hover:bg-cyan-500/20 border border-cyan-500/25 text-cyan-700 dark:text-cyan-300 text-xs font-bold transition-colors cursor-pointer inline-flex items-center gap-1.5 whitespace-nowrap"
            >
              <Accessibility className="w-3.5 h-3.5" />
              Por músculo
            </button>

            <button
              type="button"
              onClick={() =>
                setMode((prev) => (prev === 'catalogo' ? 'escaleras' : 'catalogo'))
              }
              aria-pressed={mode === 'escaleras'}
              className={`px-3.5 py-2 min-h-[38px] rounded-xl border text-xs font-bold transition-all cursor-pointer inline-flex items-center gap-1.5 whitespace-nowrap ${
                mode === 'escaleras'
                  ? 'bg-gradient-to-r from-cyan-600 to-lime-600 text-white border-transparent shadow-sm'
                  : 'bg-lime-500/10 hover:bg-lime-500/20 border-lime-500/25 text-lime-700 dark:text-lime-300'
              }`}
            >
              <TrendingUp className="w-3.5 h-3.5" />
              Escaleras ({CALISTHENICS_LADDERS.length})
            </button>
          </div>
        </div>

        {mode === 'catalogo' && (
          <div className="space-y-3">
            {/* Search + Selects */}
            <div className="grid grid-cols-1 md:grid-cols-12 gap-2.5">
              <div className="relative md:col-span-5">
                <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <label htmlFor="library-search" className="sr-only">
                  Buscar ejercicio por nombre, músculo o equipo
                </label>
                <input
                  id="library-search"
                  type="text"
                  value={query}
                  onChange={(e) => {
                    setQuery(e.target.value);
                    setVisibleCount(PAGE_SIZE);
                  }}
                  placeholder="Buscar ejercicio (ej. press banca, sentadilla, dominadas)..."
                  className="w-full bg-slate-100/90 dark:bg-black/40 border border-slate-200 dark:border-white/10 rounded-xl pl-10 pr-3.5 py-2.5 text-xs sm:text-sm text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:border-cyan-500 focus:ring-2 focus:ring-cyan-500/20"
                />
              </div>

              <div className="md:col-span-3">
                <label htmlFor="library-equipment" className="sr-only">
                  Filtrar por equipamiento
                </label>
                <select
                  id="library-equipment"
                  value={equipment}
                  onChange={(e) => {
                    setEquipment(e.target.value);
                    setVisibleCount(PAGE_SIZE);
                  }}
                  className="w-full bg-slate-100/90 dark:bg-black/40 border border-slate-200 dark:border-white/10 rounded-xl px-3.5 py-2.5 text-xs sm:text-sm text-slate-900 dark:text-white focus:outline-none focus:border-cyan-500 focus:ring-2 focus:ring-cyan-500/20"
                >
                  {equipmentOptions.map((eq) => (
                    <option key={eq} value={eq} className="bg-white dark:bg-slate-900">
                      {eq === 'Todos' ? 'Todo el equipo' : eq}
                    </option>
                  ))}
                </select>
              </div>

              <div className="md:col-span-2">
                <label htmlFor="library-category" className="sr-only">
                  Filtrar por categoría
                </label>
                <select
                  id="library-category"
                  value={category}
                  onChange={(e) => {
                    setCategory(e.target.value);
                    setVisibleCount(PAGE_SIZE);
                  }}
                  className="w-full bg-slate-100/90 dark:bg-black/40 border border-slate-200 dark:border-white/10 rounded-xl px-3.5 py-2.5 text-xs sm:text-sm text-slate-900 dark:text-white focus:outline-none focus:border-cyan-500 focus:ring-2 focus:ring-cyan-500/20"
                >
                  {categoryOptions.map((cat) => (
                    <option key={cat} value={cat} className="bg-white dark:bg-slate-900">
                      {cat === 'Todas' ? 'Categoría' : cat}
                    </option>
                  ))}
                </select>
              </div>

              <div className="md:col-span-2 flex items-center">
                <button
                  type="button"
                  onClick={() => {
                    setOnlyWithInstructions((prev) => !prev);
                    setVisibleCount(PAGE_SIZE);
                  }}
                  aria-pressed={onlyWithInstructions}
                  className={`w-full px-3 py-2.5 min-h-[40px] rounded-xl border text-xs font-semibold transition-all cursor-pointer inline-flex items-center justify-center gap-1.5 whitespace-nowrap ${
                    onlyWithInstructions
                      ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30'
                      : 'bg-slate-100/90 dark:bg-black/40 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-white/10 hover:border-cyan-500/40'
                  }`}
                >
                  <Info className="w-3.5 h-3.5 shrink-0" />
                  Con guía
                </button>
              </div>
            </div>

            {/* Venue Chips (openGym style: Sin gimnasio / Sin equipo / Adaptable en casa / Equipo de gimnasio) */}
            <div className="flex flex-wrap items-center gap-1.5">
              {(
                [
                  { id: 'no_gym', label: 'Sin gimnasio', count: counts.noGym, icon: Home },
                  { id: 'no_equipment', label: 'Sin equipo', count: counts.noEquipment, icon: Accessibility },
                  { id: 'home_adaptable', label: 'Adaptable en casa', count: counts.homeAdaptable, icon: Sparkles },
                  { id: 'gym', label: 'Equipo de gimnasio', count: counts.gym, icon: Dumbbell },
                ] as const
              ).map((chip) => {
                const active = venueFilter === chip.id;
                const Icon = chip.icon;
                return (
                  <button
                    key={chip.id}
                    type="button"
                    onClick={() => {
                      setVenueFilter(active ? 'all' : chip.id);
                      setVisibleCount(PAGE_SIZE);
                    }}
                    className={`px-3 py-1.5 rounded-xl border text-xs transition-all cursor-pointer inline-flex items-center gap-1.5 tabular-nums ${
                      active
                        ? 'bg-gradient-to-r from-cyan-600 to-lime-600 text-white border-transparent font-bold shadow-sm'
                        : 'bg-slate-100/80 dark:bg-black/35 border-slate-200/80 dark:border-white/[0.08] text-slate-700 dark:text-slate-200 hover:border-cyan-500/35 font-medium'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5 shrink-0" />
                    <span>{chip.label}</span>
                    <span className={active ? 'opacity-85 text-[11px]' : 'text-slate-400 text-[11px]'}>
                      {chip.count.toLocaleString('es-ES')}
                    </span>
                  </button>
                );
              })}

              <span className="hidden sm:inline-block w-px h-5 bg-slate-300/60 dark:bg-white/10 mx-1" />

              {(
                [
                  { id: 'male', label: 'Hombre', count: counts.male, icon: User },
                  { id: 'female', label: 'Mujer', count: counts.female, icon: User },
                  { id: 'unisex', label: 'Unisex', count: counts.unisex, icon: Users },
                ] as const
              ).map((chip) => {
                const active = genderFilter === chip.id;
                const Icon = chip.icon;
                return (
                  <button
                    key={chip.id}
                    type="button"
                    onClick={() => {
                      setGenderFilter(active ? 'all' : chip.id);
                      setVisibleCount(PAGE_SIZE);
                    }}
                    className={`px-2.5 py-1.5 rounded-xl border text-xs transition-all cursor-pointer inline-flex items-center gap-1.5 tabular-nums ${
                      active
                        ? 'bg-cyan-500/20 border-cyan-500/45 text-cyan-700 dark:text-cyan-300 font-bold'
                        : 'bg-slate-100/80 dark:bg-black/35 border-slate-200/80 dark:border-white/[0.08] text-slate-600 dark:text-slate-300 hover:border-cyan-500/35 font-medium'
                    }`}
                  >
                    <Icon className="w-3 h-3 shrink-0" />
                    <span>{chip.label}</span>
                    <span className="text-[11px] opacity-70">
                      {chip.count.toLocaleString('es-ES')}
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Muscle Group Segmented Strip */}
            <div
              role="group"
              aria-label="Filtrar ejercicios por grupo muscular"
              className="flex items-center gap-1 p-1 bg-slate-200/50 dark:bg-black/40 border border-slate-300/40 dark:border-white/[0.06] rounded-2xl overflow-x-auto no-scrollbar"
            >
              {MUSCLE_FILTERS.map((muscle) => {
                const active = muscleGroup === muscle;
                return (
                  <button
                    key={muscle}
                    type="button"
                    onClick={() => {
                      setMuscleGroup(muscle);
                      setVisibleCount(PAGE_SIZE);
                    }}
                    className={`rounded-xl px-3 py-1.5 min-h-[34px] text-xs transition-all cursor-pointer whitespace-nowrap shrink-0 ${
                      active
                        ? 'bg-gradient-to-r from-cyan-600 to-lime-600 text-white shadow-sm font-bold'
                        : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white font-medium'
                    }`}
                  >
                    {muscle}
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </section>

      {/* Mode 1: Calisthenics Progression Ladders */}
      {mode === 'escaleras' ? (
        <section
          aria-label="Escaleras de progresión"
          className="grid grid-cols-1 lg:grid-cols-2 gap-3 lg:gap-5"
        >
          {CALISTHENICS_LADDERS.map((ladder) => {
            const reachedCount = ladder.steps.filter((id) =>
              completedExerciseIds.has(id)
            ).length;

            return (
              <article
                key={ladder.id}
                className="rounded-2xl lg:rounded-3xl backdrop-blur-2xl bg-white/75 dark:bg-slate-900/60 border border-slate-200/80 dark:border-white/[0.08] p-4 lg:p-6 shadow-md dark:shadow-xl space-y-4"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h3 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white tracking-tight">
                      {ladder.title}
                    </h3>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                      {ladder.subtitle}
                    </p>
                  </div>
                  <span className="text-[11px] font-bold px-2.5 py-1 rounded-xl border bg-lime-500/15 text-lime-700 dark:text-lime-300 border-lime-500/25 tabular-nums shrink-0">
                    {reachedCount}/{ladder.steps.length} nivel
                  </span>
                </div>

                <div className="space-y-2">
                  {ladder.steps.map((stepId, idx) => {
                    const ex = libraryById.get(stepId);
                    const reached = completedExerciseIds.has(stepId);
                    return (
                      <div
                        key={stepId}
                        className={`rounded-xl lg:rounded-2xl border p-2.5 flex items-center justify-between gap-3 transition-all ${
                          reached
                            ? 'bg-emerald-500/10 border-emerald-500/30'
                            : 'bg-slate-100/70 dark:bg-black/30 border-slate-200/70 dark:border-white/[0.06] hover:border-cyan-500/35'
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => ex && onInspectExercise(ex, 'guide')}
                          className="flex items-center gap-2.5 text-left min-w-0 flex-1 cursor-pointer"
                        >
                          <span className="w-6 h-6 rounded-lg bg-cyan-500/15 text-cyan-700 dark:text-cyan-300 text-xs font-bold tabular-nums flex items-center justify-center shrink-0">
                            {idx + 1}
                          </span>
                          <ExerciseThumbnail
                            exerciseId={stepId}
                            name={ex?.name ?? `Nivel ${idx + 1}`}
                            size="sm"
                          />
                          <div className="min-w-0">
                            <p className="text-xs font-bold text-slate-900 dark:text-white truncate">
                              {ex?.name ?? `Ejercicio #${stepId}`}
                            </p>
                            <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                              {ex ? `${ex.target} · ${ex.equipment}` : 'Cargando...'}
                            </p>
                          </div>
                        </button>

                        <div className="flex items-center gap-1 shrink-0">
                          {reached && (
                            <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0 mr-1" />
                          )}
                          {ex && (
                            <>
                              <button
                                type="button"
                                onClick={() => onInspectExercise(ex, 'calibrate')}
                                title="Calibrar con IA"
                                className="px-2 py-1.5 rounded-lg bg-lime-500/10 hover:bg-lime-500/20 border border-lime-500/25 text-lime-700 dark:text-lime-300 text-[11px] font-bold cursor-pointer inline-flex items-center gap-1"
                              >
                                <Sparkles className="w-3 h-3" />
                                IA
                              </button>
                              <button
                                type="button"
                                onClick={() => onQuickAddToWorkout(ex)}
                                className="px-2.5 py-1.5 rounded-lg bg-cyan-500/15 hover:bg-cyan-500/25 border border-cyan-500/25 text-cyan-700 dark:text-cyan-300 text-[11px] font-bold cursor-pointer inline-flex items-center gap-1"
                              >
                                <Plus className="w-3 h-3" />
                                Entrenar
                              </button>
                            </>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </article>
            );
          })}
        </section>
      ) : visibleItems.length > 0 ? (
        /* Mode 2: Full Animated Catalogue */
        <div className="space-y-4">
          <section
            aria-label="Resultados de ejercicios"
            className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3 lg:gap-4"
          >
            {/* Create Your Own Exercise Card (openGym feature) */}
            <button
              type="button"
              onClick={onOpenCustomExercise}
              className="text-left rounded-2xl lg:rounded-3xl backdrop-blur-2xl bg-gradient-to-br from-cyan-500/10 via-white/75 to-lime-500/10 dark:from-cyan-950/35 dark:via-slate-900/65 dark:to-lime-950/30 border border-dashed border-cyan-500/40 hover:border-cyan-500 p-4 shadow-md dark:shadow-xl transition-all cursor-pointer flex items-center justify-between gap-3 group"
            >
              <div className="flex items-center gap-3.5 min-w-0">
                <div className="w-14 h-14 rounded-2xl bg-cyan-500/15 border border-cyan-500/25 text-cyan-700 dark:text-cyan-300 flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform">
                  <Plus className="w-6 h-6" />
                </div>
                <div className="min-w-0">
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                    Crea tu propio ejercicio
                  </h3>
                  <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5 leading-snug">
                    Añade nombre, grupo muscular, equipo y pasos técnicos personalizados.
                  </p>
                </div>
              </div>
              <span className="w-8 h-8 rounded-xl bg-cyan-500/15 text-cyan-700 dark:text-cyan-300 flex items-center justify-center shrink-0">
                <Plus className="w-4 h-4" />
              </span>
            </button>

            {visibleItems.map((ex) => (
              <article
                key={ex.id}
                className="rounded-2xl lg:rounded-3xl backdrop-blur-2xl bg-white/75 dark:bg-slate-900/60 border border-slate-200/80 dark:border-white/[0.08] hover:border-cyan-500/40 p-4 shadow-md dark:shadow-xl transition-all flex flex-col justify-between gap-3"
              >
                <div className="flex items-start gap-3">
                  <button
                    type="button"
                    onClick={() => onInspectExercise(ex, 'guide')}
                    className="shrink-0 cursor-pointer"
                    aria-label={`Ver animación de ${ex.name}`}
                  >
                    <ExerciseThumbnail exerciseId={ex.id} name={ex.name} size="md" />
                  </button>

                  <div className="min-w-0 flex-1 space-y-1.5">
                    <h3
                      onClick={() => onInspectExercise(ex, 'guide')}
                      className="text-sm font-bold text-slate-900 dark:text-white leading-snug line-clamp-2 cursor-pointer hover:text-cyan-600 dark:hover:text-cyan-300 transition-colors"
                    >
                      {ex.name}
                    </h3>

                    <p className="text-xs text-slate-600 dark:text-slate-400 truncate">
                      {ex.target} · {ex.equipment}
                    </p>

                    <div className="flex flex-wrap items-center gap-1">
                      <span className="text-[10px] font-semibold px-2 py-0.5 rounded-lg border bg-cyan-500/15 text-cyan-700 dark:text-cyan-300 border-cyan-500/25">
                        {ex.muscleGroup}
                      </span>
                      <span
                        className={`text-[10px] font-semibold px-2 py-0.5 rounded-lg border ${getVenueBadgeClass(
                          ex.venue
                        )}`}
                      >
                        {getVenueLabel(ex.venue)}
                      </span>
                      {ex.gender && ex.gender !== 'unisex' && (
                        <span className="text-[10px] font-semibold px-2 py-0.5 rounded-lg border bg-slate-200/70 dark:bg-white/[0.07] text-slate-600 dark:text-slate-300 border-slate-300/60 dark:border-white/10">
                          {getGenderLabel(ex.gender)}
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                <div className="pt-2.5 border-t border-slate-200/70 dark:border-white/[0.06] flex items-center justify-between gap-1.5">
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => onInspectExercise(ex, 'guide')}
                      className="px-2.5 py-1.5 min-h-[34px] rounded-xl bg-slate-200/70 dark:bg-white/[0.07] hover:bg-slate-300/70 dark:hover:bg-white/[0.12] text-slate-700 dark:text-slate-200 text-xs font-semibold transition-colors cursor-pointer inline-flex items-center gap-1 whitespace-nowrap"
                    >
                      <Info className="w-3.5 h-3.5" />
                      Técnica
                    </button>
                    <button
                      type="button"
                      onClick={() => onInspectExercise(ex, 'calibrate')}
                      title="Calibrar peso, series y técnica con IA"
                      className="px-2.5 py-1.5 min-h-[34px] rounded-xl bg-lime-500/10 hover:bg-lime-500/20 border border-lime-500/25 text-lime-700 dark:text-lime-300 text-xs font-bold transition-colors cursor-pointer inline-flex items-center gap-1 whitespace-nowrap"
                    >
                      <Sparkles className="w-3.5 h-3.5" />
                      Calibrar IA
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={() => onQuickAddToWorkout(ex)}
                    className="px-3 py-1.5 min-h-[34px] rounded-xl bg-cyan-500/15 hover:bg-cyan-500/25 border border-cyan-500/25 text-cyan-700 dark:text-cyan-300 text-xs font-bold transition-colors cursor-pointer inline-flex items-center gap-1 whitespace-nowrap active:scale-95"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Entrenar
                  </button>
                </div>
              </article>
            ))}
          </section>

          {filtered.length > visibleCount && (
            <div className="flex justify-center pt-1">
              <button
                type="button"
                onClick={() => setVisibleCount((prev) => prev + PAGE_SIZE)}
                className="px-5 py-2.5 min-h-[42px] rounded-2xl bg-cyan-500/10 hover:bg-cyan-500/20 border border-cyan-500/25 text-cyan-700 dark:text-cyan-300 text-xs font-bold transition-colors cursor-pointer inline-flex items-center gap-2 tabular-nums"
              >
                <Dumbbell className="w-4 h-4" />
                Mostrar más ejercicios ({Math.min(PAGE_SIZE, filtered.length - visibleCount)} de{' '}
                {(filtered.length - visibleCount).toLocaleString('es-ES')} restantes)
              </button>
            </div>
          )}
        </div>
      ) : (
        <section className="rounded-2xl lg:rounded-3xl backdrop-blur-2xl bg-white/75 dark:bg-slate-900/60 border border-slate-200/80 dark:border-white/[0.08] p-8 text-center shadow-md dark:shadow-xl space-y-3">
          <Filter className="w-6 h-6 text-slate-400 mx-auto" />
          <p className="text-sm font-bold text-slate-900 dark:text-white">
            No encontramos ejercicios con esos filtros
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Prueba con otra palabra clave o limpia los filtros de músculo, lugar y equipamiento.
          </p>
          <button
            type="button"
            onClick={resetFilters}
            className="px-4 py-2 min-h-[40px] rounded-xl bg-cyan-500/10 hover:bg-cyan-500/20 border border-cyan-500/25 text-cyan-700 dark:text-cyan-300 text-xs font-semibold cursor-pointer"
          >
            Limpiar filtros
          </button>
        </section>
      )}
    </div>
  );
}
