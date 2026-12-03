import { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  BookOpen,
  Calculator,
  CheckCircle2,
  Dumbbell,
  Flame,
  Loader2,
  Minus,
  Plus,
  Scale,
  Search,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import {
  AiCalibrationResult,
  BarbellType,
  BodyMetric,
  BodyMetricDraft,
  ExerciseLibraryItem,
  MuscleGroup,
  PersonalRecord,
  Routine,
  RoutineDraft,
  RoutineExercise,
  SplitCategory,
} from '../types';
import {
  BARBELL_WEIGHTS_KG,
  calculatePlateLoading,
  computeAnatomicalLoadForExercises,
  filterExerciseLibrary,
  parseApiJsonResponse,
  validateBodyMetricDraft,
  validateRoutineDraft,
} from '../opengymLogic';
import { AnatomicalBodyMap } from './AnatomicalBodyMap';
import { ExerciseAnimationPlayer, ExerciseThumbnail } from './ExerciseThumbnail';

const SPLIT_CATEGORIES: SplitCategory[] = [
  'Empuje',
  'Tirón',
  'Pierna',
  'Torso',
  'Full Body',
  'Core',
];

const MUSCLE_GROUPS: MuscleGroup[] = [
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
];

function inferDefaultWeight(equipment: string): number {
  const eq = equipment.toLowerCase();
  if (eq.includes('peso corporal') || eq.includes('calistenia') || eq.includes('banda')) return 0;
  if (eq.includes('barra')) return 40;
  if (eq.includes('mancuerna')) return 16;
  if (eq.includes('polea') || eq.includes('máquina')) return 35;
  return 20;
}

interface RoutineModalProps {
  library: ExerciseLibraryItem[];
  initialRoutine: Routine | null;
  onSave: (routine: Routine) => void;
  onClose: () => void;
}

export function RoutineModal({
  library,
  initialRoutine,
  onSave,
  onClose,
}: RoutineModalProps) {
  const [draft, setDraft] = useState<RoutineDraft>(() =>
    initialRoutine
      ? {
          id: initialRoutine.id,
          name: initialRoutine.name,
          split: initialRoutine.split,
          scheduledDay: initialRoutine.scheduledDay,
          estimatedMinutes: initialRoutine.estimatedMinutes,
          intensity: initialRoutine.intensity,
          notes: initialRoutine.notes ?? '',
          exercises: initialRoutine.exercises.map((e) => ({ ...e })),
        }
      : {
          name: '',
          split: 'Empuje',
          scheduledDay: 'Lunes · Jueves',
          estimatedMinutes: 55,
          intensity: 'Alta',
          notes: '',
          exercises: [],
        }
  );
  const [pickerQuery, setPickerQuery] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  const pickerMatches = useMemo(() => {
    const filtered = filterExerciseLibrary(library, {
      query: pickerQuery,
      muscleGroup: 'Todos',
      equipment: 'Todos',
      category: 'Todas',
      onlyWithInstructions: false,
    });
    return filtered.slice(0, 30);
  }, [library, pickerQuery]);

  const handleAddExercise = (item: ExerciseLibraryItem) => {
    const nextExercise: RoutineExercise = {
      id: `re-${Date.now()}-${Math.random()}`,
      exerciseId: item.id,
      name: item.name,
      muscleGroup: item.muscleGroup,
      equipment: item.equipment,
      targetSets: 3,
      targetReps: '8-10',
      suggestedWeightKg: inferDefaultWeight(item.equipment),
      restSeconds: 90,
    };
    setDraft((prev) => ({
      ...prev,
      exercises: [...prev.exercises, nextExercise],
    }));
    setErrors((prev) => {
      const copy = { ...prev };
      delete copy.exercises;
      return copy;
    });
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const validationErrors = validateRoutineDraft(draft);
    if (Object.keys(validationErrors).length > 0) {
      setErrors(validationErrors);
      return;
    }

    onSave({
      id: draft.id ?? `rt-${Date.now()}`,
      name: draft.name.trim(),
      split: draft.split,
      scheduledDay: draft.scheduledDay.trim(),
      estimatedMinutes: Number(draft.estimatedMinutes),
      intensity: draft.intensity,
      notes: draft.notes.trim() || undefined,
      exercises: draft.exercises,
    });
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="routine-modal-title"
      className="fixed inset-0 z-50 bg-black/60 backdrop-blur-md flex items-center justify-center p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-lg max-h-[90vh] overflow-y-auto rounded-2xl lg:rounded-3xl backdrop-blur-3xl bg-white/95 dark:bg-[#0d1424]/95 border border-slate-200/80 dark:border-white/[0.14] shadow-2xl p-5 lg:p-6 space-y-4">
        <div className="flex items-center justify-between gap-3">
          <h2
            id="routine-modal-title"
            className="text-base sm:text-lg font-bold text-slate-900 dark:text-white tracking-tight flex items-center gap-2"
          >
            <Dumbbell className="w-4 h-4 text-cyan-600 dark:text-cyan-400" />
            {initialRoutine ? 'Editar Rutina' : 'Nueva Rutina'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar modal de rutina"
            className="p-2 rounded-xl text-slate-500 hover:text-slate-900 dark:hover:text-white hover:bg-slate-200/70 dark:hover:bg-white/[0.08] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} noValidate className="space-y-4">
          <div className="space-y-1.5">
            <label
              htmlFor="routine-name"
              className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
            >
              Nombre de la rutina
            </label>
            <input
              id="routine-name"
              type="text"
              value={draft.name}
              onChange={(e) => {
                setDraft((prev) => ({ ...prev, name: e.target.value }));
                setErrors((prev) => ({ ...prev, name: '' }));
              }}
              placeholder="Ej. Empuje B — Hipertrofia Superior"
              className="w-full bg-slate-100/90 dark:bg-black/40 border border-slate-200 dark:border-white/10 rounded-xl px-3.5 py-2.5 text-xs sm:text-sm text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:border-cyan-500 focus:ring-2 focus:ring-cyan-500/20"
            />
            {errors.name && (
              <p className="text-xs text-rose-600 dark:text-rose-400">
                {errors.name}
              </p>
            )}
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label
                htmlFor="routine-split"
                className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
              >
                División / Split
              </label>
              <select
                id="routine-split"
                value={draft.split}
                onChange={(e) =>
                  setDraft((prev) => ({
                    ...prev,
                    split: e.target.value as SplitCategory,
                  }))
                }
                className="w-full bg-slate-100/90 dark:bg-black/40 border border-slate-200 dark:border-white/10 rounded-xl px-3.5 py-2.5 text-xs sm:text-sm text-slate-900 dark:text-white focus:outline-none focus:border-cyan-500 focus:ring-2 focus:ring-cyan-500/20"
              >
                {SPLIT_CATEGORIES.map((s) => (
                  <option key={s} value={s} className="bg-white dark:bg-slate-900">
                    {s}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="routine-intensity"
                className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
              >
                Intensidad
              </label>
              <select
                id="routine-intensity"
                value={draft.intensity}
                onChange={(e) =>
                  setDraft((prev) => ({
                    ...prev,
                    intensity: e.target.value as Routine['intensity'],
                  }))
                }
                className="w-full bg-slate-100/90 dark:bg-black/40 border border-slate-200 dark:border-white/10 rounded-xl px-3.5 py-2.5 text-xs sm:text-sm text-slate-900 dark:text-white focus:outline-none focus:border-cyan-500 focus:ring-2 focus:ring-cyan-500/20"
              >
                <option value="Alta" className="bg-white dark:bg-slate-900">
                  Alta
                </option>
                <option value="Media" className="bg-white dark:bg-slate-900">
                  Media
                </option>
                <option value="Recuperación" className="bg-white dark:bg-slate-900">
                  Recuperación
                </option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label
                htmlFor="routine-day"
                className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
              >
                Días programados
              </label>
              <input
                id="routine-day"
                type="text"
                value={draft.scheduledDay}
                onChange={(e) => {
                  setDraft((prev) => ({ ...prev, scheduledDay: e.target.value }));
                  setErrors((prev) => ({ ...prev, scheduledDay: '' }));
                }}
                placeholder="Lunes · Jueves"
                className="w-full bg-slate-100/90 dark:bg-black/40 border border-slate-200 dark:border-white/10 rounded-xl px-3.5 py-2.5 text-xs sm:text-sm text-slate-900 dark:text-white focus:outline-none focus:border-cyan-500 focus:ring-2 focus:ring-cyan-500/20"
              />
              {errors.scheduledDay && (
                <p className="text-xs text-rose-600 dark:text-rose-400">
                  {errors.scheduledDay}
                </p>
              )}
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="routine-minutes"
                className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
              >
                Duración est. (min)
              </label>
              <input
                id="routine-minutes"
                type="number"
                min="10"
                max="240"
                value={draft.estimatedMinutes}
                onChange={(e) => {
                  setDraft((prev) => ({
                    ...prev,
                    estimatedMinutes: Number(e.target.value) || 0,
                  }));
                  setErrors((prev) => ({ ...prev, estimatedMinutes: '' }));
                }}
                className="w-full bg-slate-100/90 dark:bg-black/40 border border-slate-200 dark:border-white/10 rounded-xl px-3.5 py-2.5 text-xs sm:text-sm tabular-nums text-slate-900 dark:text-white focus:outline-none focus:border-cyan-500 focus:ring-2 focus:ring-cyan-500/20"
              />
              {errors.estimatedMinutes && (
                <p className="text-xs text-rose-600 dark:text-rose-400">
                  {errors.estimatedMinutes}
                </p>
              )}
            </div>
          </div>

          {/* Searchable Spanish Library Exercise Picker */}
          <div className="space-y-2">
            <label
              htmlFor="routine-picker-search"
              className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
            >
              Añadir ejercicios desde la biblioteca ({library.length.toLocaleString('es-ES')} disponibles)
            </label>
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                id="routine-picker-search"
                type="text"
                value={pickerQuery}
                onChange={(e) => setPickerQuery(e.target.value)}
                placeholder="Buscar press, sentadilla, remo, dominadas..."
                className="w-full bg-slate-100/90 dark:bg-black/40 border border-slate-200 dark:border-white/10 rounded-xl pl-9 pr-3 py-2 text-xs text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:border-cyan-500 focus:ring-2 focus:ring-cyan-500/20"
              />
            </div>

            <div className="space-y-1.5 max-h-40 overflow-y-auto pr-1">
              {pickerMatches.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleAddExercise(item)}
                  className="w-full text-left rounded-xl bg-slate-100/70 dark:bg-black/30 border border-slate-200/70 dark:border-white/[0.06] hover:border-cyan-500/40 p-2 flex items-center justify-between gap-2.5 text-xs cursor-pointer transition-colors"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <ExerciseThumbnail exerciseId={item.id} name={item.name} size="sm" />
                    <div className="min-w-0">
                      <p className="font-semibold text-slate-900 dark:text-white truncate">
                        {item.name}
                      </p>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                        {item.muscleGroup} · {item.equipment}
                      </p>
                    </div>
                  </div>
                  <span className="text-cyan-700 dark:text-cyan-300 font-semibold shrink-0 inline-flex items-center gap-0.5 pr-1">
                    <Plus className="w-3.5 h-3.5" />
                    Añadir
                  </span>
                </button>
              ))}
            </div>

            {errors.exercises && (
              <p className="text-xs text-rose-600 dark:text-rose-400">
                {errors.exercises}
              </p>
            )}

            {draft.exercises.length > 0 && (
              <div className="pt-1 space-y-1.5">
                <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                  Seleccionados en esta rutina ({draft.exercises.length}):
                </p>
                <div className="space-y-1.5 max-h-36 overflow-y-auto pr-1">
                  {draft.exercises.map((ex) => (
                    <div
                      key={ex.id}
                      className="rounded-xl bg-cyan-500/5 dark:bg-cyan-500/10 border border-cyan-500/20 p-2.5 flex items-center justify-between gap-2 text-xs"
                    >
                      <div className="min-w-0 flex-1">
                        <p className="font-semibold text-slate-900 dark:text-white truncate">
                          {ex.name}
                        </p>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                          {ex.targetSets} series × {ex.targetReps} · {ex.suggestedWeightKg} kg
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          setDraft((prev) => ({
                            ...prev,
                            exercises: prev.exercises.filter((item) => item.id !== ex.id),
                          }))
                        }
                        aria-label={`Quitar ${ex.name}`}
                        className="p-1.5 rounded-lg text-slate-400 hover:text-rose-500 hover:bg-rose-500/10 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="routine-notes"
              className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
            >
              Notas u objetivo (opcional)
            </label>
            <input
              id="routine-notes"
              type="text"
              value={draft.notes}
              onChange={(e) =>
                setDraft((prev) => ({ ...prev, notes: e.target.value }))
              }
              placeholder="Ej. Mantener RIR 1-2 en ejercicios compuestos"
              className="w-full bg-slate-100/90 dark:bg-black/40 border border-slate-200 dark:border-white/10 rounded-xl px-3.5 py-2.5 text-xs sm:text-sm text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:border-cyan-500 focus:ring-2 focus:ring-cyan-500/20"
            />
          </div>

          <div className="flex items-center justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2.5 min-h-[40px] rounded-xl bg-slate-200/80 dark:bg-white/[0.08] text-slate-700 dark:text-slate-200 text-xs font-semibold cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="px-4 py-2.5 min-h-[40px] rounded-2xl bg-gradient-to-r from-cyan-600 to-lime-600 hover:from-cyan-500 hover:to-lime-500 text-white text-xs font-bold shadow-lg shadow-cyan-500/20 active:scale-95 transition-all cursor-pointer"
            >
              Guardar Rutina
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

interface AddExerciseModalProps {
  library: ExerciseLibraryItem[];
  title?: string;
  actionLabel?: string;
  initialMuscle?: MuscleGroup | 'Todos';
  onSelect: (item: ExerciseLibraryItem) => void;
  onClose: () => void;
}

export function AddExerciseModal({
  library,
  title = 'Añadir Ejercicio a la Sesión',
  actionLabel = 'Añadir',
  initialMuscle = 'Todos',
  onSelect,
  onClose,
}: AddExerciseModalProps) {
  const [query, setQuery] = useState('');
  const [muscleFilter, setMuscleFilter] = useState<MuscleGroup | 'Todos'>(
    initialMuscle
  );
  const [customName, setCustomName] = useState('');
  const [customMuscle, setCustomMuscle] = useState<MuscleGroup>(
    initialMuscle === 'Todos' ? 'Pecho' : initialMuscle
  );

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  const filteredAll = useMemo(
    () =>
      filterExerciseLibrary(library, {
        query,
        muscleGroup: muscleFilter,
        equipment: 'Todos',
        category: 'Todas',
        onlyWithInstructions: false,
      }),
    [library, query, muscleFilter]
  );

  const visibleMatches = filteredAll.slice(0, 40);

  const handleAddCustom = (e: React.FormEvent) => {
    e.preventDefault();
    if (!customName.trim()) return;
    onSelect({
      id: `custom-${Date.now()}`,
      name: customName.trim(),
      muscleGroup: customMuscle,
      target: customMuscle,
      bodyPart: customMuscle,
      equipment: 'Mancuernas',
      category: 'Fuerza',
      secondaryMuscles: [],
      instructions: [],
      isCustom: true,
    });
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="add-exercise-modal-title"
      className="fixed inset-0 z-50 bg-black/60 backdrop-blur-md flex items-center justify-center p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-lg max-h-[88vh] overflow-y-auto rounded-2xl lg:rounded-3xl backdrop-blur-3xl bg-white/95 dark:bg-[#0d1424]/95 border border-slate-200/80 dark:border-white/[0.14] shadow-2xl p-5 lg:p-6 space-y-4">
        <div className="flex items-center justify-between gap-3">
          <h2
            id="add-exercise-modal-title"
            className="text-base sm:text-lg font-bold text-slate-900 dark:text-white tracking-tight flex items-center gap-2"
          >
            <Dumbbell className="w-4 h-4 text-cyan-600 dark:text-cyan-400" />
            {title}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar selector de ejercicios"
            className="p-2 rounded-xl text-slate-500 hover:text-slate-900 dark:hover:text-white hover:bg-slate-200/70 dark:hover:bg-white/[0.08] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="space-y-2.5">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <label htmlFor="modal-exercise-search" className="sr-only">
              Buscar ejercicio en el catálogo
            </label>
            <input
              id="modal-exercise-search"
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={`Buscar entre ${library.length.toLocaleString('es-ES')} ejercicios en español...`}
              className="w-full bg-slate-100/90 dark:bg-black/40 border border-slate-200 dark:border-white/10 rounded-xl pl-10 pr-3.5 py-2.5 text-xs sm:text-sm text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:border-cyan-500 focus:ring-2 focus:ring-cyan-500/20"
            />
          </div>

          <div className="flex items-center gap-1 p-1 bg-slate-200/50 dark:bg-black/40 border border-slate-300/40 dark:border-white/[0.06] rounded-2xl overflow-x-auto no-scrollbar">
            {(['Todos', ...MUSCLE_GROUPS] as Array<MuscleGroup | 'Todos'>).map(
              (m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setMuscleFilter(m)}
                  className={`rounded-xl px-2.5 py-1 text-[11px] whitespace-nowrap shrink-0 cursor-pointer transition-all ${
                    muscleFilter === m
                      ? 'bg-gradient-to-r from-cyan-600 to-lime-600 text-white font-bold shadow-sm'
                      : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white font-medium'
                  }`}
                >
                  {m}
                </button>
              )
            )}
          </div>
        </div>

        <div className="space-y-1.5 max-h-60 overflow-y-auto pr-1">
          {visibleMatches.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelect(item)}
              className="w-full text-left rounded-xl bg-slate-100/70 dark:bg-black/30 border border-slate-200/70 dark:border-white/[0.06] hover:border-cyan-500/40 p-2.5 flex items-center justify-between gap-3 transition-all cursor-pointer"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <ExerciseThumbnail exerciseId={item.id} name={item.name} size="sm" />
                <div className="min-w-0">
                  <p className="text-xs sm:text-sm font-semibold text-slate-900 dark:text-white truncate">
                    {item.name}
                  </p>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                    {item.muscleGroup} · {item.equipment}
                  </p>
                </div>
              </div>
              <span className="text-xs font-semibold text-cyan-700 dark:text-cyan-300 shrink-0 inline-flex items-center gap-1 pr-1">
                <Plus className="w-3.5 h-3.5" />
                {actionLabel}
              </span>
            </button>
          ))}
          {filteredAll.length > 40 && (
            <p className="text-[11px] text-center text-slate-500 dark:text-slate-400 pt-1 tabular-nums">
              Mostrando 40 de {filteredAll.length.toLocaleString('es-ES')} coincidencias. Escribe para afinar.
            </p>
          )}
        </div>

        <form
          onSubmit={handleAddCustom}
          className="pt-3 border-t border-slate-200/70 dark:border-white/[0.08] space-y-2.5"
        >
          <p className="text-xs font-semibold text-slate-700 dark:text-slate-300">
            ¿Prefieres crear un ejercicio personalizado?
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-12 gap-2">
            <input
              type="text"
              value={customName}
              onChange={(e) => setCustomName(e.target.value)}
              placeholder="Nombre del ejercicio"
              aria-label="Nombre del ejercicio personalizado"
              className="sm:col-span-6 bg-slate-100/90 dark:bg-black/40 border border-slate-200 dark:border-white/10 rounded-xl px-3 py-2 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-cyan-500 focus:ring-2 focus:ring-cyan-500/20"
            />
            <select
              value={customMuscle}
              onChange={(e) => setCustomMuscle(e.target.value as MuscleGroup)}
              aria-label="Grupo muscular del ejercicio personalizado"
              className="sm:col-span-3 bg-slate-100/90 dark:bg-black/40 border border-slate-200 dark:border-white/10 rounded-xl px-2.5 py-2 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-cyan-500"
            >
              {MUSCLE_GROUPS.map((m) => (
                <option key={m} value={m} className="bg-white dark:bg-slate-900">
                  {m}
                </option>
              ))}
            </select>
            <button
              type="submit"
              disabled={!customName.trim()}
              className="sm:col-span-3 px-3 py-2 min-h-[38px] rounded-xl bg-gradient-to-r from-cyan-600 to-lime-600 disabled:opacity-45 text-white text-xs font-bold cursor-pointer whitespace-nowrap"
            >
              {actionLabel}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

interface CustomExerciseModalProps {
  onSave: (exercise: ExerciseLibraryItem) => void;
  onClose: () => void;
}

export function CustomExerciseModal({ onSave, onClose }: CustomExerciseModalProps) {
  const [name, setName] = useState('');
  const [muscleGroup, setMuscleGroup] = useState<MuscleGroup>('Pecho');
  const [equipment, setEquipment] = useState('Mancuernas');
  const [instructionsText, setInstructionsText] = useState('');

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    const steps = instructionsText
      .split('\n')
      .map((l) => l.trim())
      .filter(Boolean);

    onSave({
      id: `custom-${Date.now()}`,
      name: name.trim(),
      muscleGroup,
      target: muscleGroup,
      bodyPart: muscleGroup,
      equipment,
      category: 'Fuerza',
      venue: equipment === 'Peso Corporal' ? 'no_equipment' : 'gym',
      gender: 'unisex',
      secondaryMuscles: [],
      instructions: steps,
      isCustom: true,
    });
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="custom-ex-modal-title"
      className="fixed inset-0 z-50 bg-black/60 backdrop-blur-md flex items-center justify-center p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-lg rounded-2xl lg:rounded-3xl backdrop-blur-3xl bg-white/95 dark:bg-[#0d1424]/95 border border-slate-200/80 dark:border-white/[0.14] shadow-2xl p-5 lg:p-6 space-y-4">
        <div className="flex items-center justify-between gap-3">
          <h2
            id="custom-ex-modal-title"
            className="text-base sm:text-lg font-bold text-slate-900 dark:text-white tracking-tight flex items-center gap-2"
          >
            <Plus className="w-4 h-4 text-cyan-600 dark:text-cyan-400" />
            Crea tu Propio Ejercicio
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar creador de ejercicio"
            className="p-2 rounded-xl text-slate-500 hover:text-slate-900 dark:hover:text-white hover:bg-slate-200/70 dark:hover:bg-white/[0.08] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3.5">
          <div className="space-y-1.5">
            <label htmlFor="custom-ex-name" className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
              Nombre del ejercicio
            </label>
            <input
              id="custom-ex-name"
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Ej. Remo unilateral en polea baja sentado"
              className="w-full bg-slate-100/90 dark:bg-black/40 border border-slate-200 dark:border-white/10 rounded-xl px-3.5 py-2.5 text-xs sm:text-sm text-slate-900 dark:text-white focus:outline-none focus:border-cyan-500 focus:ring-2 focus:ring-cyan-500/20"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label htmlFor="custom-ex-muscle" className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Grupo muscular
              </label>
              <select
                id="custom-ex-muscle"
                value={muscleGroup}
                onChange={(e) => setMuscleGroup(e.target.value as MuscleGroup)}
                className="w-full bg-slate-100/90 dark:bg-black/40 border border-slate-200 dark:border-white/10 rounded-xl px-3 py-2.5 text-xs sm:text-sm text-slate-900 dark:text-white focus:outline-none focus:border-cyan-500"
              >
                {MUSCLE_GROUPS.map((m) => (
                  <option key={m} value={m} className="bg-white dark:bg-slate-900">
                    {m}
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-1.5">
              <label htmlFor="custom-ex-eq" className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Equipamiento
              </label>
              <select
                id="custom-ex-eq"
                value={equipment}
                onChange={(e) => setEquipment(e.target.value)}
                className="w-full bg-slate-100/90 dark:bg-black/40 border border-slate-200 dark:border-white/10 rounded-xl px-3 py-2.5 text-xs sm:text-sm text-slate-900 dark:text-white focus:outline-none focus:border-cyan-500"
              >
                {['Peso Corporal', 'Mancuernas', 'Barra', 'Polea', 'Máquina', 'Kettlebell', 'Banda Elástica'].map(
                  (eq) => (
                    <option key={eq} value={eq} className="bg-white dark:bg-slate-900">
                      {eq}
                    </option>
                  )
                )}
              </select>
            </div>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="custom-ex-steps" className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
              Indicaciones técnicas (una línea por paso, opcional)
            </label>
            <textarea
              id="custom-ex-steps"
              rows={3}
              value={instructionsText}
              onChange={(e) => setInstructionsText(e.target.value)}
              placeholder="Paso 1: Ajusta la polea a la altura del abdomen.&#10;Paso 2: Tira llevando el codo cerca de la cadera."
              className="w-full bg-slate-100/90 dark:bg-black/40 border border-slate-200 dark:border-white/10 rounded-xl px-3.5 py-2.5 text-xs sm:text-sm text-slate-900 dark:text-white focus:outline-none focus:border-cyan-500 resize-none"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2.5 min-h-[40px] rounded-xl bg-slate-200/80 dark:bg-white/[0.08] text-slate-700 dark:text-slate-200 text-xs font-semibold cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={!name.trim()}
              className="px-4 py-2.5 min-h-[40px] rounded-2xl bg-gradient-to-r from-cyan-600 to-lime-600 hover:from-cyan-500 hover:to-lime-500 disabled:opacity-45 text-white text-xs font-bold shadow-lg shadow-cyan-500/20 cursor-pointer"
            >
              Guardar en Biblioteca
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

interface ExerciseDetailModalProps {
  exercise: ExerciseLibraryItem;
  initialTab?: 'guide' | 'calibrate';
  bodyWeightKg?: number;
  personalRecord?: PersonalRecord | null;
  onAddToWorkout: (
    exercise: ExerciseLibraryItem,
    calibration?: { weightKg: number; sets: number; reps: string; restSeconds: number }
  ) => void;
  onClose: () => void;
}

export function ExerciseDetailModal({
  exercise,
  initialTab = 'guide',
  bodyWeightKg = 78,
  personalRecord,
  onAddToWorkout,
  onClose,
}: ExerciseDetailModalProps) {
  const [tab, setTab] = useState<'guide' | 'calibrate'>(initialTab);
  const [userWeight, setUserWeight] = useState(String(bodyWeightKg));
  const [experience, setExperience] = useState('Intermedio');
  const [goal, setGoal] = useState('Hipertrofia');
  const [bestWeight, setBestWeight] = useState(
    personalRecord ? String(personalRecord.bestWeightKg) : ''
  );
  const [bestReps, setBestReps] = useState(
    personalRecord ? String(personalRecord.repsAtBest) : ''
  );
  const [discomfort, setDiscomfort] = useState('');

  const [isCalibrating, setIsCalibrating] = useState(false);
  const [calError, setCalError] = useState<string | null>(null);
  const [calibration, setCalibration] = useState<AiCalibrationResult | null>(null);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  const exerciseMuscleLoad = useMemo(() => {
    const map = new Map([[exercise.id, exercise]]);
    return computeAnatomicalLoadForExercises(
      [{ exerciseId: exercise.id, muscleGroup: exercise.muscleGroup, setsCount: 4 }],
      map
    );
  }, [exercise]);

  const handleCalibrate = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsCalibrating(true);
    setCalError(null);
    try {
      const response = await fetch('/api/opengym/ai-calibrate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          exerciseName: exercise.name,
          muscleGroup: exercise.muscleGroup,
          target: exercise.target,
          equipment: exercise.equipment,
          bodyWeightKg: Number(userWeight) || 75,
          experience,
          goal,
          currentBestWeightKg: bestWeight ? Number(bestWeight) : undefined,
          currentBestReps: bestReps ? Number(bestReps) : undefined,
          discomfortNotes: discomfort,
        }),
      });
      const rawText = await response.text();
      const data = parseApiJsonResponse<AiCalibrationResult>(
        rawText,
        response.status,
        response.ok,
        'No se pudo calibrar el ejercicio con IA.'
      );
      setCalibration(data);
    } catch (err) {
      setCalError(
        err instanceof Error ? err.message : 'Error al conectar con la IA.'
      );
    } finally {
      setIsCalibrating(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="exercise-detail-modal-title"
      className="fixed inset-0 z-50 bg-black/60 backdrop-blur-md flex items-center justify-center p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-xl max-h-[90vh] overflow-y-auto rounded-2xl lg:rounded-3xl backdrop-blur-3xl bg-white/95 dark:bg-[#0d1424]/95 border border-slate-200/80 dark:border-white/[0.14] shadow-2xl p-5 lg:p-6 space-y-4">
        {/* Header */}
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h2
              id="exercise-detail-modal-title"
              className="text-base sm:text-lg font-bold text-slate-900 dark:text-white tracking-tight flex items-center gap-2"
            >
              <BookOpen className="w-4 h-4 text-cyan-600 dark:text-cyan-400 shrink-0" />
              <span className="leading-snug">{exercise.name}</span>
            </h2>
            <div className="flex flex-wrap items-center gap-1.5 mt-2">
              <span className="text-[11px] font-semibold px-2.5 py-0.5 rounded-xl border bg-cyan-500/15 text-cyan-700 dark:text-cyan-300 border-cyan-500/25">
                {exercise.muscleGroup}
              </span>
              <span className="text-[11px] font-semibold px-2.5 py-0.5 rounded-xl border bg-slate-200/80 dark:bg-white/[0.08] text-slate-700 dark:text-slate-200 border-slate-300/60 dark:border-white/10">
                {exercise.equipment}
              </span>
              <span className="text-[11px] font-semibold px-2.5 py-0.5 rounded-xl border bg-lime-500/15 text-lime-700 dark:text-lime-300 border-lime-500/25">
                {exercise.category}
              </span>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar detalle del ejercicio"
            className="p-2 rounded-xl text-slate-500 hover:text-slate-900 dark:hover:text-white hover:bg-slate-200/70 dark:hover:bg-white/[0.08] cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Segmented Control: Cómo hacerlo | Calibrar con IA */}
        <div className="flex items-center p-1 bg-slate-200/50 dark:bg-black/40 border border-slate-300/40 dark:border-white/[0.06] rounded-2xl">
          <button
            type="button"
            onClick={() => setTab('guide')}
            className={`flex-1 rounded-xl px-3 py-2 text-xs transition-all cursor-pointer inline-flex items-center justify-center gap-1.5 ${
              tab === 'guide'
                ? 'bg-gradient-to-r from-cyan-600 to-lime-600 text-white font-bold shadow-sm'
                : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white font-medium'
            }`}
          >
            <BookOpen className="w-3.5 h-3.5" />
            Animación y Técnica
          </button>
          <button
            type="button"
            onClick={() => setTab('calibrate')}
            className={`flex-1 rounded-xl px-3 py-2 text-xs transition-all cursor-pointer inline-flex items-center justify-center gap-1.5 ${
              tab === 'calibrate'
                ? 'bg-gradient-to-r from-cyan-600 to-lime-600 text-white font-bold shadow-sm'
                : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white font-medium'
            }`}
          >
            <Sparkles className="w-3.5 h-3.5" />
            Calibrar con IA
          </button>
        </div>

        {tab === 'guide' ? (
          <div className="space-y-4">
            {/* Live looping openGym MP4 animation */}
            <ExerciseAnimationPlayer exerciseId={exercise.id} name={exercise.name} />

            {/* Target Muscles + Mini Anatomical Map */}
            <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-center rounded-2xl bg-slate-100/70 dark:bg-black/30 border border-slate-200/70 dark:border-white/[0.06] p-3.5">
              <div className="sm:col-span-7 space-y-2 text-xs">
                <div>
                  <span className="text-[11px] text-slate-500 dark:text-slate-400 block">
                    Músculo principal
                  </span>
                  <span className="font-bold text-slate-900 dark:text-white">
                    {exercise.target}
                  </span>
                </div>
                <div>
                  <span className="text-[11px] text-slate-500 dark:text-slate-400 block">
                    Músculos secundarios
                  </span>
                  <span className="font-semibold text-slate-700 dark:text-slate-200">
                    {exercise.secondaryMuscles.length > 0
                      ? exercise.secondaryMuscles.join(', ')
                      : 'Enfoque principal directo'}
                  </span>
                </div>
              </div>
              <div className="sm:col-span-5 flex justify-center">
                <AnatomicalBodyMap load={exerciseMuscleLoad} compact />
              </div>
            </div>

            {/* Step-by-step instructions */}
            <div className="space-y-2">
              <h3 className="text-xs font-bold text-slate-700 dark:text-slate-200">
                Ejecución paso a paso
              </h3>
              {exercise.instructions.length > 0 ? (
                <ol className="space-y-2">
                  {exercise.instructions.map((step, idx) => (
                    <li
                      key={idx}
                      className="rounded-xl bg-slate-100/70 dark:bg-black/30 border border-slate-200/70 dark:border-white/[0.06] p-3 flex items-start gap-2.5 text-xs text-slate-700 dark:text-slate-200 leading-relaxed"
                    >
                      <span className="w-5 h-5 rounded-lg bg-cyan-500/15 text-cyan-700 dark:text-cyan-300 font-bold text-[11px] flex items-center justify-center shrink-0 tabular-nums mt-0.5">
                        {idx + 1}
                      </span>
                      <span>{step}</span>
                    </li>
                  ))}
                </ol>
              ) : (
                <div className="rounded-xl bg-slate-100/70 dark:bg-black/30 border border-slate-200/70 dark:border-white/[0.06] p-3.5 text-xs text-slate-500 dark:text-slate-400 leading-relaxed space-y-2">
                  <p>
                    Sigue el recorrido de la animación superior manteniendo el core firme y controlando 2–3 segundos la bajada.
                  </p>
                  <button
                    type="button"
                    onClick={() => setTab('calibrate')}
                    className="text-cyan-700 dark:text-cyan-300 font-bold inline-flex items-center gap-1 cursor-pointer hover:underline"
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    Obtener guía técnica y carga calibrada con IA
                  </button>
                </div>
              )}
            </div>
          </div>
        ) : (
          /* AI Calibration Tab */
          <div className="space-y-4">
            {calError && (
              <div className="rounded-2xl bg-rose-500/15 border border-rose-500/30 p-3 flex items-start gap-2 text-xs text-rose-700 dark:text-rose-300">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{calError}</span>
              </div>
            )}

            <form onSubmit={handleCalibrate} className="space-y-3">
              <div className="grid grid-cols-3 gap-2.5">
                <div className="space-y-1">
                  <label htmlFor="cal-bw" className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                    Tu peso (kg)
                  </label>
                  <input
                    id="cal-bw"
                    type="number"
                    step="0.5"
                    value={userWeight}
                    onChange={(e) => setUserWeight(e.target.value)}
                    className="w-full bg-slate-100/90 dark:bg-black/40 border border-slate-200 dark:border-white/10 rounded-xl px-3 py-2 text-xs tabular-nums text-slate-900 dark:text-white focus:outline-none focus:border-cyan-500"
                  />
                </div>
                <div className="space-y-1">
                  <label htmlFor="cal-exp" className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                    Nivel
                  </label>
                  <select
                    id="cal-exp"
                    value={experience}
                    onChange={(e) => setExperience(e.target.value)}
                    className="w-full bg-slate-100/90 dark:bg-black/40 border border-slate-200 dark:border-white/10 rounded-xl px-2.5 py-2 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-cyan-500"
                  >
                    <option value="Principiante" className="bg-white dark:bg-slate-900">Principiante</option>
                    <option value="Intermedio" className="bg-white dark:bg-slate-900">Intermedio</option>
                    <option value="Avanzado" className="bg-white dark:bg-slate-900">Avanzado</option>
                  </select>
                </div>
                <div className="space-y-1">
                  <label htmlFor="cal-goal" className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                    Objetivo
                  </label>
                  <select
                    id="cal-goal"
                    value={goal}
                    onChange={(e) => setGoal(e.target.value)}
                    className="w-full bg-slate-100/90 dark:bg-black/40 border border-slate-200 dark:border-white/10 rounded-xl px-2.5 py-2 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-cyan-500"
                  >
                    <option value="Hipertrofia" className="bg-white dark:bg-slate-900">Hipertrofia</option>
                    <option value="Fuerza" className="bg-white dark:bg-slate-900">Fuerza</option>
                    <option value="Resistencia" className="bg-white dark:bg-slate-900">Resistencia</option>
                    <option value="Técnica" className="bg-white dark:bg-slate-900">Técnica segura</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div className="space-y-1">
                  <label htmlFor="cal-best-w" className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                    Última carga usada (kg, opcional)
                  </label>
                  <input
                    id="cal-best-w"
                    type="number"
                    step="2.5"
                    value={bestWeight}
                    onChange={(e) => setBestWeight(e.target.value)}
                    placeholder="Ej. 60"
                    className="w-full bg-slate-100/90 dark:bg-black/40 border border-slate-200 dark:border-white/10 rounded-xl px-3 py-2 text-xs tabular-nums text-slate-900 dark:text-white focus:outline-none focus:border-cyan-500"
                  />
                </div>
                <div className="space-y-1">
                  <label htmlFor="cal-best-r" className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                    Reps realizadas (opcional)
                  </label>
                  <input
                    id="cal-best-r"
                    type="number"
                    value={bestReps}
                    onChange={(e) => setBestReps(e.target.value)}
                    placeholder="Ej. 8"
                    className="w-full bg-slate-100/90 dark:bg-black/40 border border-slate-200 dark:border-white/10 rounded-xl px-3 py-2 text-xs tabular-nums text-slate-900 dark:text-white focus:outline-none focus:border-cyan-500"
                  />
                </div>
              </div>

              <div className="space-y-1">
                <label htmlFor="cal-discomfort" className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                  Molestias o notas biomecánicas (opcional)
                </label>
                <input
                  id="cal-discomfort"
                  type="text"
                  value={discomfort}
                  onChange={(e) => setDiscomfort(e.target.value)}
                  placeholder="Ej. Siento tensión en muñecas o parte anterior del hombro..."
                  className="w-full bg-slate-100/90 dark:bg-black/40 border border-slate-200 dark:border-white/10 rounded-xl px-3 py-2 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-cyan-500"
                />
              </div>

              <button
                type="submit"
                disabled={isCalibrating}
                className="w-full px-4 py-2.5 min-h-[40px] rounded-2xl bg-gradient-to-r from-cyan-600 to-lime-600 hover:from-cyan-500 hover:to-lime-500 disabled:opacity-60 text-white text-xs font-bold shadow-lg shadow-cyan-500/20 cursor-pointer inline-flex items-center justify-center gap-2"
              >
                {isCalibrating ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    Calibrando carga y técnica con IA...
                  </>
                ) : (
                  <>
                    <Sparkles className="w-4 h-4" />
                    {calibration ? 'Recalibrar con IA' : 'Calcular Calibración con IA'}
                  </>
                )}
              </button>
            </form>

            {calibration && (
              <div className="space-y-3 pt-1">
                {/* Recommended numbers */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  <div className="rounded-xl bg-cyan-500/10 border border-cyan-500/25 p-2.5 text-center">
                    <span className="text-[10px] font-semibold text-slate-500 dark:text-slate-400 block">
                      Carga sugerida
                    </span>
                    <span className="text-sm font-bold text-cyan-700 dark:text-cyan-300 tabular-nums">
                      {calibration.recommendedWeightKg > 0
                        ? `${calibration.recommendedWeightKg} kg`
                        : 'Peso corp.'}
                    </span>
                  </div>
                  <div className="rounded-xl bg-slate-100/80 dark:bg-black/35 border border-slate-200/70 dark:border-white/[0.08] p-2.5 text-center">
                    <span className="text-[10px] font-semibold text-slate-500 dark:text-slate-400 block">
                      Series × Reps
                    </span>
                    <span className="text-sm font-bold text-slate-900 dark:text-white tabular-nums">
                      {calibration.recommendedSets} × {calibration.recommendedReps}
                    </span>
                  </div>
                  <div className="rounded-xl bg-slate-100/80 dark:bg-black/35 border border-slate-200/70 dark:border-white/[0.08] p-2.5 text-center">
                    <span className="text-[10px] font-semibold text-slate-500 dark:text-slate-400 block">
                      RPE / Tempo
                    </span>
                    <span className="text-xs font-bold text-slate-900 dark:text-white tabular-nums">
                      RPE {calibration.targetRpe} · {calibration.tempo}
                    </span>
                  </div>
                  <div className="rounded-xl bg-slate-100/80 dark:bg-black/35 border border-slate-200/70 dark:border-white/[0.08] p-2.5 text-center">
                    <span className="text-[10px] font-semibold text-slate-500 dark:text-slate-400 block">
                      Descanso
                    </span>
                    <span className="text-sm font-bold text-slate-900 dark:text-white tabular-nums">
                      {calibration.restSeconds}s
                    </span>
                  </div>
                </div>

                {/* Warmup Ramp */}
                {calibration.warmupRamp.length > 0 && (
                  <div className="rounded-2xl bg-slate-100/70 dark:bg-black/30 border border-slate-200/70 dark:border-white/[0.06] p-3 space-y-2">
                    <p className="text-xs font-bold text-slate-800 dark:text-slate-100 flex items-center gap-1.5">
                      <Flame className="w-3.5 h-3.5 text-amber-500" />
                      Rampa de calentamiento sugerida
                    </p>
                    <div className="space-y-1">
                      {calibration.warmupRamp.map((step, i) => (
                        <div
                          key={i}
                          className="flex items-center justify-between text-xs py-1 px-2 rounded-lg bg-white/70 dark:bg-white/[0.04]"
                        >
                          <span className="text-slate-700 dark:text-slate-200 font-medium">
                            {step.label}
                          </span>
                          <span className="font-bold text-slate-900 dark:text-white tabular-nums">
                            {step.weightKg > 0 ? `${step.weightKg} kg × ` : ''}
                            {step.reps}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Technique cues & Mistakes */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <div className="rounded-2xl bg-emerald-500/10 border border-emerald-500/20 p-3 space-y-1.5">
                    <p className="text-xs font-bold text-emerald-700 dark:text-emerald-300 flex items-center gap-1">
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      Claves técnicas
                    </p>
                    <ul className="space-y-1 text-[11px] text-slate-700 dark:text-slate-200 leading-relaxed">
                      {calibration.techniqueCues.map((c, i) => (
                        <li key={i}>• {c}</li>
                      ))}
                    </ul>
                  </div>
                  <div className="rounded-2xl bg-amber-500/10 border border-amber-500/20 p-3 space-y-1.5">
                    <p className="text-xs font-bold text-amber-700 dark:text-amber-300">
                      Errores a evitar
                    </p>
                    <ul className="space-y-1 text-[11px] text-slate-700 dark:text-slate-200 leading-relaxed">
                      {calibration.commonMistakes.map((m, i) => (
                        <li key={i}>• {m}</li>
                      ))}
                    </ul>
                  </div>
                </div>

                {/* Progression & Adaptation */}
                <div className="rounded-2xl bg-slate-100/70 dark:bg-black/30 border border-slate-200/70 dark:border-white/[0.06] p-3 space-y-1.5 text-xs text-slate-700 dark:text-slate-200">
                  <p>
                    <span className="font-bold text-cyan-700 dark:text-cyan-300">Progresión: </span>
                    {calibration.progressionRule}
                  </p>
                  {calibration.adaptationNote && (
                    <p>
                      <span className="font-bold text-lime-700 dark:text-lime-300">Adaptación: </span>
                      {calibration.adaptationNote}
                    </p>
                  )}
                </div>
              </div>
            )}
          </div>
        )}

        {/* Footer */}
        <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-200/70 dark:border-white/[0.08]">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2.5 min-h-[40px] rounded-xl bg-slate-200/80 dark:bg-white/[0.08] text-slate-700 dark:text-slate-200 text-xs font-semibold cursor-pointer"
          >
            Cerrar
          </button>
          <button
            type="button"
            onClick={() =>
              onAddToWorkout(
                exercise,
                calibration
                  ? {
                      weightKg: calibration.recommendedWeightKg,
                      sets: calibration.recommendedSets,
                      reps: calibration.recommendedReps,
                      restSeconds: calibration.restSeconds,
                    }
                  : undefined
              )
            }
            className="px-4 py-2.5 min-h-[40px] rounded-2xl bg-gradient-to-r from-cyan-600 to-lime-600 hover:from-cyan-500 hover:to-lime-500 text-white text-xs font-bold shadow-lg shadow-cyan-500/20 active:scale-95 transition-all cursor-pointer inline-flex items-center gap-1.5"
          >
            <Plus className="w-4 h-4" />
            {calibration ? 'Aplicar Calibración al Entreno' : 'Añadir al Entreno'}
          </button>
        </div>
      </div>
    </div>
  );
}

function getPlateVisual(kg: number): { color: string; height: string; width: string } {
  if (kg >= 25) return { color: 'bg-rose-500 border-rose-300/40', height: 'h-20', width: 'w-4' };
  if (kg >= 20) return { color: 'bg-blue-500 border-blue-300/40', height: 'h-20', width: 'w-3.5' };
  if (kg >= 15) return { color: 'bg-amber-400 border-amber-200/40', height: 'h-16', width: 'w-3.5' };
  if (kg >= 10) return { color: 'bg-emerald-500 border-emerald-300/40', height: 'h-14', width: 'w-3' };
  if (kg >= 5) return { color: 'bg-slate-500 border-slate-300/40', height: 'h-11', width: 'w-2.5' };
  if (kg >= 2.5) return { color: 'bg-cyan-500 border-cyan-300/40', height: 'h-9', width: 'w-2.5' };
  return { color: 'bg-lime-500 border-lime-300/40', height: 'h-7', width: 'w-2' };
}

interface PlateCalculatorModalProps {
  initialWeightKg?: number;
  onClose: () => void;
}

export function PlateCalculatorModal({
  initialWeightKg = 80,
  onClose,
}: PlateCalculatorModalProps) {
  const [barType, setBarType] = useState<BarbellType>('olympic');
  const [targetWeight, setTargetWeight] = useState<number>(
    Math.max(20, Math.round(initialWeightKg * 2) / 2)
  );

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  const result = useMemo(
    () => calculatePlateLoading(targetWeight, barType),
    [targetWeight, barType]
  );

  const groupedPlates = useMemo(() => {
    const counts = new Map<number, number>();
    for (const p of result.platesPerSide) {
      counts.set(p, (counts.get(p) ?? 0) + 1);
    }
    return Array.from(counts.entries());
  }, [result.platesPerSide]);

  const presets = [60, 80, 100, 120, 140];

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="plate-calc-modal-title"
      className="fixed inset-0 z-50 bg-black/60 backdrop-blur-md flex items-center justify-center p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-lg max-h-[90vh] overflow-y-auto rounded-2xl lg:rounded-3xl backdrop-blur-3xl bg-white/95 dark:bg-[#0d1424]/95 border border-slate-200/80 dark:border-white/[0.14] shadow-2xl p-5 lg:p-6 space-y-4">
        <div className="flex items-center justify-between gap-3">
          <h2
            id="plate-calc-modal-title"
            className="text-base sm:text-lg font-bold text-slate-900 dark:text-white tracking-tight flex items-center gap-2"
          >
            <Calculator className="w-4 h-4 text-cyan-600 dark:text-cyan-400" />
            Calculadora de Discos en Barra
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar calculadora de discos"
            className="p-2 rounded-xl text-slate-500 hover:text-slate-900 dark:hover:text-white hover:bg-slate-200/70 dark:hover:bg-white/[0.08] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
          {(Object.keys(BARBELL_WEIGHTS_KG) as BarbellType[]).map((key) => {
            const info = BARBELL_WEIGHTS_KG[key];
            const shortNames: Record<BarbellType, string> = {
              olympic: 'Olímpica',
              ez: 'Barra Z',
              trap: 'Hexagonal',
              smith: 'Smith',
            };
            const isSelected = barType === key;
            return (
              <button
                key={key}
                type="button"
                onClick={() => {
                  setBarType(key);
                  if (targetWeight < info.kg) setTargetWeight(info.kg);
                }}
                className={`rounded-xl px-2.5 py-2 text-xs text-center border transition-all cursor-pointer ${
                  isSelected
                    ? 'bg-gradient-to-r from-cyan-600 to-lime-600 text-white border-transparent font-bold shadow-sm'
                    : 'bg-slate-100/80 dark:bg-black/30 border-slate-200/70 dark:border-white/[0.08] text-slate-600 dark:text-slate-300 font-medium'
                }`}
              >
                <span className="block truncate">{shortNames[key]}</span>
                <span className="text-[11px] opacity-85 tabular-nums">
                  {info.kg} kg
                </span>
              </button>
            );
          })}
        </div>

        <div className="rounded-2xl bg-slate-100/70 dark:bg-black/30 border border-slate-200/70 dark:border-white/[0.06] p-4 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <label
              htmlFor="plate-target-weight"
              className="text-xs font-semibold text-slate-700 dark:text-slate-300"
            >
              Peso total objetivo (kg)
            </label>
            <span className="text-xs font-semibold text-cyan-700 dark:text-cyan-300 tabular-nums">
              {result.perSideKg} kg por lado
            </span>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() =>
                setTargetWeight((w) => Math.max(result.barWeightKg, Number((w - 2.5).toFixed(2))))
              }
              aria-label="Restar 2.5 kg"
              className="p-2.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-white/10 text-slate-700 dark:text-slate-200 hover:border-cyan-500/40 cursor-pointer"
            >
              <Minus className="w-4 h-4" />
            </button>
            <input
              id="plate-target-weight"
              type="number"
              step="2.5"
              min={result.barWeightKg}
              value={targetWeight}
              onChange={(e) => setTargetWeight(Number(e.target.value) || result.barWeightKg)}
              className="flex-1 text-center text-lg font-bold tabular-nums bg-white dark:bg-slate-900 border border-slate-200 dark:border-white/10 rounded-xl px-3 py-2 text-slate-900 dark:text-white focus:outline-none focus:border-cyan-500"
            />
            <button
              type="button"
              onClick={() =>
                setTargetWeight((w) => Number((w + 2.5).toFixed(2)))
              }
              aria-label="Sumar 2.5 kg"
              className="p-2.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-white/10 text-slate-700 dark:text-slate-200 hover:border-cyan-500/40 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
            </button>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-1.5">
            {presets.map((kg) => (
              <button
                key={kg}
                type="button"
                onClick={() => setTargetWeight(kg)}
                className={`px-2.5 py-1 rounded-lg text-xs font-semibold tabular-nums border cursor-pointer transition-colors ${
                  targetWeight === kg
                    ? 'bg-cyan-500/15 border-cyan-500/35 text-cyan-700 dark:text-cyan-300'
                    : 'bg-white/70 dark:bg-white/[0.05] border-slate-200/70 dark:border-white/10 text-slate-600 dark:text-slate-300'
                }`}
              >
                {kg} kg
              </button>
            ))}
          </div>
        </div>

        <div className="rounded-2xl bg-slate-100/70 dark:bg-black/30 border border-slate-200/70 dark:border-white/[0.06] p-4 space-y-3">
          <div className="flex items-center justify-center h-24 overflow-hidden">
            <div className="flex items-center flex-row-reverse gap-0.5">
              {result.platesPerSide.map((plate, i) => {
                const v = getPlateVisual(plate);
                return (
                  <div
                    key={`l-${i}`}
                    title={`${plate} kg`}
                    className={`${v.color} ${v.height} ${v.width} rounded-sm border shadow-sm`}
                  />
                );
              })}
            </div>
            <div className="w-2 h-6 bg-slate-400 dark:bg-slate-500 rounded-sm mx-0.5 shrink-0" />
            <div className="h-2.5 w-24 sm:w-32 bg-gradient-to-b from-slate-300 to-slate-500 dark:from-slate-500 dark:to-slate-700 rounded-full shrink-0" />
            <div className="w-2 h-6 bg-slate-400 dark:bg-slate-500 rounded-sm mx-0.5 shrink-0" />
            <div className="flex items-center gap-0.5">
              {result.platesPerSide.map((plate, i) => {
                const v = getPlateVisual(plate);
                return (
                  <div
                    key={`r-${i}`}
                    title={`${plate} kg`}
                    className={`${v.color} ${v.height} ${v.width} rounded-sm border shadow-sm`}
                  />
                );
              })}
            </div>
          </div>

          <div className="text-center space-y-1">
            {groupedPlates.length > 0 ? (
              <div className="flex flex-wrap items-center justify-center gap-1.5">
                {groupedPlates.map(([kg, qty]) => (
                  <span
                    key={kg}
                    className="text-xs font-bold px-2.5 py-1 rounded-xl border bg-white/80 dark:bg-white/[0.06] border-slate-200/80 dark:border-white/10 text-slate-900 dark:text-white tabular-nums"
                  >
                    {qty} × {kg} kg
                  </span>
                ))}
              </div>
            ) : (
              <p className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                Solo barra ({result.barWeightKg} kg) — sin discos adicionales.
              </p>
            )}
            <p className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
              Discos indicados por cada lado · Total cargado: {result.totalLoadedKg} kg
              {result.remainderKg > 0
                ? ` (diferencia mínima: ${result.remainderKg} kg)`
                : ''}
            </p>
          </div>
        </div>

        <div className="flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2.5 min-h-[40px] rounded-2xl bg-gradient-to-r from-cyan-600 to-lime-600 hover:from-cyan-500 hover:to-lime-500 text-white text-xs font-bold shadow-lg shadow-cyan-500/20 cursor-pointer"
          >
            Entendido
          </button>
        </div>
      </div>
    </div>
  );
}

interface BodyMetricModalProps {
  onSave: (metric: BodyMetric) => void;
  onClose: () => void;
}

export function BodyMetricModal({ onSave, onClose }: BodyMetricModalProps) {
  const today = new Date();
  const todayStr = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(
    2,
    '0'
  )}-${String(today.getDate()).padStart(2, '0')}`;

  const [draft, setDraft] = useState<BodyMetricDraft>({
    date: todayStr,
    weightKg: '',
    bodyFatPct: '',
    waistCm: '',
    notes: '',
  });
  const [errors, setErrors] = useState<Record<string, string>>({});

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const validationErrors = validateBodyMetricDraft(draft);
    if (Object.keys(validationErrors).length > 0) {
      setErrors(validationErrors);
      return;
    }

    onSave({
      id: `bm-${Date.now()}`,
      date: draft.date,
      weightKg: Number(draft.weightKg),
      bodyFatPct: draft.bodyFatPct.trim() ? Number(draft.bodyFatPct) : undefined,
      waistCm: draft.waistCm.trim() ? Number(draft.waistCm) : undefined,
      notes: draft.notes.trim() || undefined,
    });
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="body-metric-modal-title"
      className="fixed inset-0 z-50 bg-black/60 backdrop-blur-md flex items-center justify-center p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-lg rounded-2xl lg:rounded-3xl backdrop-blur-3xl bg-white/95 dark:bg-[#0d1424]/95 border border-slate-200/80 dark:border-white/[0.14] shadow-2xl p-5 lg:p-6 space-y-4">
        <div className="flex items-center justify-between gap-3">
          <h2
            id="body-metric-modal-title"
            className="text-base sm:text-lg font-bold text-slate-900 dark:text-white tracking-tight flex items-center gap-2"
          >
            <Scale className="w-4 h-4 text-cyan-600 dark:text-cyan-400" />
            Registrar Medición Corporal
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar modal de medición corporal"
            className="p-2 rounded-xl text-slate-500 hover:text-slate-900 dark:hover:text-white hover:bg-slate-200/70 dark:hover:bg-white/[0.08] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} noValidate className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label
                htmlFor="metric-date"
                className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
              >
                Fecha
              </label>
              <input
                id="metric-date"
                type="date"
                value={draft.date}
                onChange={(e) =>
                  setDraft((prev) => ({ ...prev, date: e.target.value }))
                }
                className="w-full bg-slate-100/90 dark:bg-black/40 border border-slate-200 dark:border-white/10 rounded-xl px-3.5 py-2.5 text-xs sm:text-sm tabular-nums text-slate-900 dark:text-white focus:outline-none focus:border-cyan-500 focus:ring-2 focus:ring-cyan-500/20"
              />
              {errors.date && (
                <p className="text-xs text-rose-600 dark:text-rose-400">
                  {errors.date}
                </p>
              )}
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="metric-weight"
                className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
              >
                Peso corporal (kg)
              </label>
              <input
                id="metric-weight"
                type="number"
                step="0.1"
                value={draft.weightKg}
                onChange={(e) => {
                  setDraft((prev) => ({ ...prev, weightKg: e.target.value }));
                  setErrors((prev) => ({ ...prev, weightKg: '' }));
                }}
                placeholder="78.2"
                className="w-full bg-slate-100/90 dark:bg-black/40 border border-slate-200 dark:border-white/10 rounded-xl px-3.5 py-2.5 text-xs sm:text-sm tabular-nums text-slate-900 dark:text-white focus:outline-none focus:border-cyan-500 focus:ring-2 focus:ring-cyan-500/20"
              />
              {errors.weightKg && (
                <p className="text-xs text-rose-600 dark:text-rose-400">
                  {errors.weightKg}
                </p>
              )}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label
                htmlFor="metric-bf"
                className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
              >
                % Grasa (opcional)
              </label>
              <input
                id="metric-bf"
                type="number"
                step="0.1"
                value={draft.bodyFatPct}
                onChange={(e) => {
                  setDraft((prev) => ({ ...prev, bodyFatPct: e.target.value }));
                  setErrors((prev) => ({ ...prev, bodyFatPct: '' }));
                }}
                placeholder="13.5"
                className="w-full bg-slate-100/90 dark:bg-black/40 border border-slate-200 dark:border-white/10 rounded-xl px-3.5 py-2.5 text-xs sm:text-sm tabular-nums text-slate-900 dark:text-white focus:outline-none focus:border-cyan-500 focus:ring-2 focus:ring-cyan-500/20"
              />
              {errors.bodyFatPct && (
                <p className="text-xs text-rose-600 dark:text-rose-400">
                  {errors.bodyFatPct}
                </p>
              )}
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="metric-waist"
                className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
              >
                Cintura cm (opcional)
              </label>
              <input
                id="metric-waist"
                type="number"
                step="0.1"
                value={draft.waistCm}
                onChange={(e) => {
                  setDraft((prev) => ({ ...prev, waistCm: e.target.value }));
                  setErrors((prev) => ({ ...prev, waistCm: '' }));
                }}
                placeholder="80.0"
                className="w-full bg-slate-100/90 dark:bg-black/40 border border-slate-200 dark:border-white/10 rounded-xl px-3.5 py-2.5 text-xs sm:text-sm tabular-nums text-slate-900 dark:text-white focus:outline-none focus:border-cyan-500 focus:ring-2 focus:ring-cyan-500/20"
              />
              {errors.waistCm && (
                <p className="text-xs text-rose-600 dark:text-rose-400">
                  {errors.waistCm}
                </p>
              )}
            </div>
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="metric-notes"
              className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
            >
              Notas (opcional)
            </label>
            <input
              id="metric-notes"
              type="text"
              value={draft.notes}
              onChange={(e) =>
                setDraft((prev) => ({ ...prev, notes: e.target.value }))
              }
              placeholder="Ej. Medición matutina en ayunas"
              className="w-full bg-slate-100/90 dark:bg-black/40 border border-slate-200 dark:border-white/10 rounded-xl px-3.5 py-2.5 text-xs sm:text-sm text-slate-900 dark:text-white focus:outline-none focus:border-cyan-500 focus:ring-2 focus:ring-cyan-500/20"
            />
          </div>

          <div className="flex items-center justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2.5 min-h-[40px] rounded-xl bg-slate-200/80 dark:bg-white/[0.08] text-slate-700 dark:text-slate-200 text-xs font-semibold cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="px-4 py-2.5 min-h-[40px] rounded-2xl bg-gradient-to-r from-cyan-600 to-lime-600 hover:from-cyan-500 hover:to-lime-500 text-white text-xs font-bold shadow-lg shadow-cyan-500/20 active:scale-95 transition-all cursor-pointer"
            >
              Guardar Medición
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
