import { useMemo, useState } from 'react';
import {
  Accessibility,
  Info,
  Plus,
  RotateCcw,
  Search,
  Sparkles,
} from 'lucide-react';
import { AnatomicalMuscleSlug, ExerciseLibraryItem } from '../types';
import {
  ANATOMICAL_GROUPS,
  ANATOMICAL_MUSCLE_LABELS,
} from '../data/laddersData';
import { filterExercisesByAnatomicalMuscles } from '../opengymLogic';
import { AnatomicalBodyMap } from './AnatomicalBodyMap';
import { ExerciseThumbnail } from './ExerciseThumbnail';

interface MuscleExplorerViewProps {
  library: ExerciseLibraryItem[];
  onInspectExercise: (exercise: ExerciseLibraryItem, tab?: 'guide' | 'calibrate') => void;
  onQuickAddToWorkout: (exercise: ExerciseLibraryItem) => void;
}

const EQUIP_FILTERS = [
  'Todos',
  'Barra',
  'Mancuernas',
  'Peso Corporal',
  'Polea',
  'Máquina',
  'Kettlebell',
  'Banda Elástica',
];

export function MuscleExplorerView({
  library,
  onInspectExercise,
  onQuickAddToWorkout,
}: MuscleExplorerViewProps) {
  const [selectedMuscles, setSelectedMuscles] = useState<AnatomicalMuscleSlug[]>([
    'chest',
  ]);
  const [matchMode, setMatchMode] = useState<'all' | 'any'>('all');
  const [bodyModel, setBodyModel] = useState<'male' | 'female'>('male');
  const [activeGroup, setActiveGroup] = useState<string>('Pecho');
  const [query, setQuery] = useState('');
  const [equipment, setEquipment] = useState('Todos');
  const [visibleCount, setVisibleCount] = useState(24);

  const toggleMuscle = (slug: AnatomicalMuscleSlug) => {
    setVisibleCount(24);
    setSelectedMuscles((prev) =>
      prev.includes(slug) ? prev.filter((m) => m !== slug) : [...prev, slug]
    );
  };

  // Precompute counts per muscle slug
  const countsByMuscle = useMemo(() => {
    const map = new Map<AnatomicalMuscleSlug, number>();
    for (const ex of library) {
      for (const m of ex.muscles ?? []) {
        map.set(m, (map.get(m) ?? 0) + 1);
      }
    }
    return map;
  }, [library]);

  const matchingExercises = useMemo(
    () =>
      filterExercisesByAnatomicalMuscles(library, selectedMuscles, matchMode, {
        query,
        equipment,
      }),
    [library, selectedMuscles, matchMode, query, equipment]
  );

  const visibleExercises = matchingExercises.slice(0, visibleCount);
  const currentGroupMuscles =
    ANATOMICAL_GROUPS.find((g) => g.label === activeGroup)?.muscles ??
    ANATOMICAL_GROUPS[0].muscles;

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 lg:gap-6 items-start">
      {/* Left Column: Interactive Anatomical BodyMap */}
      <section className="lg:col-span-5 rounded-2xl lg:rounded-3xl backdrop-blur-2xl bg-white/75 dark:bg-slate-900/60 border border-slate-200/80 dark:border-white/[0.08] p-4 lg:p-6 shadow-md dark:shadow-xl space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white tracking-tight flex items-center gap-2">
              <Accessibility className="w-4 h-4 text-cyan-600 dark:text-cyan-400" />
              Explorar Músculos
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Toca cualquier músculo en el mapa frontal o posterior para filtrar ejercicios.
            </p>
          </div>

          <div className="flex items-center p-1 bg-slate-200/50 dark:bg-black/40 border border-slate-300/40 dark:border-white/[0.06] rounded-xl">
            <button
              type="button"
              onClick={() => setBodyModel('male')}
              className={`px-2.5 py-1 rounded-lg text-[11px] cursor-pointer transition-all ${
                bodyModel === 'male'
                  ? 'bg-gradient-to-r from-cyan-600 to-lime-600 text-white font-bold shadow-sm'
                  : 'text-slate-500 dark:text-slate-400 font-medium'
              }`}
            >
              Hombre
            </button>
            <button
              type="button"
              onClick={() => setBodyModel('female')}
              className={`px-2.5 py-1 rounded-lg text-[11px] cursor-pointer transition-all ${
                bodyModel === 'female'
                  ? 'bg-gradient-to-r from-cyan-600 to-lime-600 text-white font-bold shadow-sm'
                  : 'text-slate-500 dark:text-slate-400 font-medium'
              }`}
            >
              Mujer
            </button>
          </div>
        </div>

        {/* SVG Anatomical Silhouette */}
        <div className="rounded-2xl bg-slate-100/75 dark:bg-black/35 border border-slate-200/70 dark:border-white/[0.06] p-4 flex items-center justify-center min-h-[290px]">
          <AnatomicalBodyMap
            body={bodyModel}
            selected={selectedMuscles}
            onToggleMuscle={toggleMuscle}
          />
        </div>

        {/* Anatomical Group Tabs & Muscle Selector */}
        <div className="space-y-2.5">
          <div className="flex items-center gap-1 overflow-x-auto no-scrollbar pb-0.5">
            {ANATOMICAL_GROUPS.map((grp) => (
              <button
                key={grp.label}
                type="button"
                onClick={() => setActiveGroup(grp.label)}
                className={`px-2.5 py-1 rounded-xl text-xs whitespace-nowrap shrink-0 cursor-pointer transition-all ${
                  activeGroup === grp.label
                    ? 'bg-cyan-500/15 text-cyan-700 dark:text-cyan-300 font-bold border border-cyan-500/30'
                    : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white font-medium border border-transparent'
                }`}
              >
                {grp.label}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap gap-1.5">
            {currentGroupMuscles.map((slug) => {
              const isSelected = selectedMuscles.includes(slug);
              const count = countsByMuscle.get(slug) ?? 0;
              return (
                <button
                  key={slug}
                  type="button"
                  onClick={() => toggleMuscle(slug)}
                  className={`px-2.5 py-1.5 rounded-xl text-xs border transition-all cursor-pointer inline-flex items-center gap-1.5 tabular-nums ${
                    isSelected
                      ? 'bg-gradient-to-r from-cyan-600 to-lime-600 text-white border-transparent font-bold shadow-sm'
                      : 'bg-slate-100/80 dark:bg-black/30 border-slate-200/70 dark:border-white/[0.08] text-slate-700 dark:text-slate-200 hover:border-cyan-500/35 font-medium'
                  }`}
                >
                  <span>{ANATOMICAL_MUSCLE_LABELS[slug]}</span>
                  <span className={isSelected ? 'opacity-85 text-[11px]' : 'text-slate-400 text-[11px]'}>
                    {count}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Match Mode: Todos vs Cualquiera */}
        <div className="flex items-center justify-between gap-2 pt-1 border-t border-slate-200/70 dark:border-white/[0.06]">
          <div className="flex items-center p-1 bg-slate-200/50 dark:bg-black/40 border border-slate-300/40 dark:border-white/[0.06] rounded-xl flex-1">
            <button
              type="button"
              onClick={() => setMatchMode('all')}
              className={`flex-1 py-1.5 rounded-lg text-xs cursor-pointer transition-all ${
                matchMode === 'all'
                  ? 'bg-gradient-to-r from-cyan-600 to-lime-600 text-white font-bold shadow-sm'
                  : 'text-slate-500 dark:text-slate-400 font-medium'
              }`}
            >
              Todos los seleccionados
            </button>
            <button
              type="button"
              onClick={() => setMatchMode('any')}
              className={`flex-1 py-1.5 rounded-lg text-xs cursor-pointer transition-all ${
                matchMode === 'any'
                  ? 'bg-gradient-to-r from-cyan-600 to-lime-600 text-white font-bold shadow-sm'
                  : 'text-slate-500 dark:text-slate-400 font-medium'
              }`}
            >
              Cualquiera
            </button>
          </div>

          {selectedMuscles.length > 0 && (
            <button
              type="button"
              onClick={() => setSelectedMuscles([])}
              className="px-2.5 py-2 rounded-xl bg-slate-200/70 dark:bg-white/[0.06] hover:bg-rose-500/15 text-slate-600 dark:text-slate-300 hover:text-rose-500 text-xs font-semibold cursor-pointer inline-flex items-center gap-1 shrink-0"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Limpiar
            </button>
          )}
        </div>
      </section>

      {/* Right Column: Matching Exercises List */}
      <section className="lg:col-span-7 rounded-2xl lg:rounded-3xl backdrop-blur-2xl bg-white/75 dark:bg-slate-900/60 border border-slate-200/80 dark:border-white/[0.08] p-4 lg:p-6 shadow-md dark:shadow-xl space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white tracking-tight">
              {selectedMuscles.length > 0
                ? `Ejercicios para ${selectedMuscles
                    .map((s) => ANATOMICAL_MUSCLE_LABELS[s])
                    .join(' + ')}`
                : 'Todos los ejercicios anatómicos'}
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums mt-0.5">
              {matchingExercises.length.toLocaleString('es-ES')} coincidencias encontradas
            </p>
          </div>
        </div>

        {/* Search & Equipment Filter */}
        <div className="space-y-2.5">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setVisibleCount(24);
              }}
              placeholder="Buscar ejercicio dentro de esta selección muscular..."
              className="w-full bg-slate-100/90 dark:bg-black/40 border border-slate-200 dark:border-white/10 rounded-xl pl-10 pr-3.5 py-2.5 text-xs sm:text-sm text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:border-cyan-500 focus:ring-2 focus:ring-cyan-500/20"
            />
          </div>

          <div className="flex items-center gap-1 p-1 bg-slate-200/50 dark:bg-black/40 border border-slate-300/40 dark:border-white/[0.06] rounded-2xl overflow-x-auto no-scrollbar">
            {EQUIP_FILTERS.map((eq) => (
              <button
                key={eq}
                type="button"
                onClick={() => {
                  setEquipment(eq);
                  setVisibleCount(24);
                }}
                className={`rounded-xl px-2.5 py-1 text-xs whitespace-nowrap shrink-0 cursor-pointer transition-all ${
                  equipment === eq
                    ? 'bg-gradient-to-r from-cyan-600 to-lime-600 text-white font-bold shadow-sm'
                    : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white font-medium'
                }`}
              >
                {eq === 'Todos' ? 'Cualquier equipo' : eq}
              </button>
            ))}
          </div>
        </div>

        {/* Exercises List with Real Animations Thumbnails */}
        {visibleExercises.length > 0 ? (
          <div className="space-y-2.5">
            {visibleExercises.map((ex) => (
              <div
                key={ex.id}
                className="rounded-2xl bg-slate-100/70 dark:bg-black/30 border border-slate-200/70 dark:border-white/[0.06] hover:border-cyan-500/35 p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 transition-all"
              >
                <button
                  type="button"
                  onClick={() => onInspectExercise(ex, 'guide')}
                  className="flex items-center gap-3 text-left min-w-0 flex-1 cursor-pointer"
                >
                  <ExerciseThumbnail exerciseId={ex.id} name={ex.name} size="md" />
                  <div className="min-w-0">
                    <p className="text-xs sm:text-sm font-bold text-slate-900 dark:text-white leading-snug line-clamp-2">
                      {ex.name}
                    </p>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 truncate">
                      {ex.target} · {ex.equipment} · {ex.category}
                    </p>
                  </div>
                </button>

                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => onInspectExercise(ex, 'calibrate')}
                    title="Calibrar carga y técnica con IA"
                    className="px-2.5 py-1.5 min-h-[34px] rounded-xl bg-lime-500/10 hover:bg-lime-500/20 border border-lime-500/25 text-lime-700 dark:text-lime-300 text-xs font-semibold inline-flex items-center gap-1 cursor-pointer transition-colors"
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    IA
                  </button>
                  <button
                    type="button"
                    onClick={() => onInspectExercise(ex, 'guide')}
                    className="px-2.5 py-1.5 min-h-[34px] rounded-xl bg-slate-200/80 dark:bg-white/[0.08] hover:bg-slate-300/80 dark:hover:bg-white/[0.14] text-slate-700 dark:text-slate-200 text-xs font-semibold inline-flex items-center gap-1 cursor-pointer transition-colors"
                  >
                    <Info className="w-3.5 h-3.5" />
                    Técnica
                  </button>
                  <button
                    type="button"
                    onClick={() => onQuickAddToWorkout(ex)}
                    className="px-2.5 py-1.5 min-h-[34px] rounded-xl bg-cyan-500/15 hover:bg-cyan-500/25 border border-cyan-500/25 text-cyan-700 dark:text-cyan-300 text-xs font-bold inline-flex items-center gap-1 cursor-pointer transition-colors"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Entrenar
                  </button>
                </div>
              </div>
            ))}

            {matchingExercises.length > visibleCount && (
              <div className="flex justify-center pt-1">
                <button
                  type="button"
                  onClick={() => setVisibleCount((c) => c + 24)}
                  className="px-4 py-2 rounded-xl bg-cyan-500/10 hover:bg-cyan-500/20 border border-cyan-500/25 text-cyan-700 dark:text-cyan-300 text-xs font-bold cursor-pointer tabular-nums"
                >
                  Mostrar más ({(matchingExercises.length - visibleCount).toLocaleString('es-ES')} restantes)
                </button>
              </div>
            )}
          </div>
        ) : (
          <div className="rounded-2xl bg-slate-100/70 dark:bg-black/30 border border-slate-200/70 dark:border-white/[0.06] p-8 text-center space-y-2">
            <p className="text-sm font-bold text-slate-900 dark:text-white">
              Sin coincidencias para esta combinación muscular
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Prueba cambiar el modo a &ldquo;Cualquiera&rdquo; o quita algún músculo seleccionado.
            </p>
          </div>
        )}
      </section>
    </div>
  );
}
