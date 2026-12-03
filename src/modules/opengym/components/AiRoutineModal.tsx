import { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Dumbbell,
  Loader2,
  Play,
  Sparkles,
  X,
} from 'lucide-react';
import {
  AiRoutinePlanResult,
  ExerciseLibraryItem,
  Routine,
  SplitCategory,
} from '../types';
import { parseApiJsonResponse } from '../opengymLogic';
import { ExerciseThumbnail } from './ExerciseThumbnail';

interface AiRoutineModalProps {
  library: ExerciseLibraryItem[];
  onImportPlan: (routines: Routine[], startFirst?: boolean) => void;
  onClose: () => void;
}

const GOALS = [
  { id: 'Hipertrofia y masa muscular', title: 'Ganar músculo', desc: 'Volumen estructurado y sobrecarga progresiva.' },
  { id: 'Fuerza máxima', title: 'Ganar fuerza', desc: 'Básicos pesados con descansos óptimos.' },
  { id: 'Recomposición y pérdida de grasa', title: 'Perder grasa', desc: 'Mantener fuerza y elevar el gasto metabólico.' },
  { id: 'Fitness general y salud', title: 'Salud y constancia', desc: 'Entrenamiento equilibrado y sostenible.' },
  { id: 'Resistencia y acondicionamiento', title: 'Resistencia', desc: 'Mayor densidad, repeticiones altas y cardio.' },
];

const EXPERIENCE_LEVELS = [
  { id: 'Principiante', title: 'Empezando', desc: 'Primeros meses entrenando o aprendiendo técnica.' },
  { id: 'Retomando tras pausa', title: 'Volviendo tras pausa', desc: 'Conoces los movimientos, retomando cargas progresivas.' },
  { id: 'Intermedio / Constante', title: 'Entreno con regularidad', desc: 'Consistencia semanal buscando progresión sólida.' },
  { id: 'Avanzado', title: 'Avanzado', desc: 'Alto dominio técnico y tolerancia a mayor volumen.' },
];

const EQUIPMENT_PRESETS = [
  { id: 'Todo el gimnasio', label: 'Gimnasio completo' },
  { id: 'Peso Corporal', label: 'Solo peso corporal' },
  { id: 'Mancuernas', label: 'Mancuernas' },
  { id: 'Barra', label: 'Barra y discos' },
  { id: 'Polea', label: 'Poleas' },
  { id: 'Máquina', label: 'Máquinas' },
  { id: 'Kettlebell', label: 'Kettlebell' },
  { id: 'Banda Elástica', label: 'Bandas elásticas' },
];

const VALID_SPLITS: SplitCategory[] = ['Empuje', 'Tirón', 'Pierna', 'Torso', 'Full Body', 'Core'];

export function AiRoutineModal({
  library,
  onImportPlan,
  onClose,
}: AiRoutineModalProps) {
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [goal, setGoal] = useState(GOALS[0].id);
  const [experience, setExperience] = useState(EXPERIENCE_LEVELS[2].id);
  const [daysPerWeek, setDaysPerWeek] = useState(4);
  const [sessionMinutes, setSessionMinutes] = useState(50);
  const [selectedEquipment, setSelectedEquipment] = useState<string[]>([
    'Todo el gimnasio',
  ]);
  const [limitations, setLimitations] = useState('');
  const [notes, setNotes] = useState('');

  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [generatedPlan, setGeneratedPlan] = useState<AiRoutinePlanResult | null>(
    null
  );

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  const libraryById = useMemo(
    () => new Map(library.map((ex) => [ex.id, ex])),
    [library]
  );

  const toggleEquipment = (eq: string) => {
    if (eq === 'Todo el gimnasio') {
      setSelectedEquipment(['Todo el gimnasio']);
      return;
    }
    setSelectedEquipment((prev) => {
      const cleaned = prev.filter((item) => item !== 'Todo el gimnasio');
      if (cleaned.includes(eq)) {
        const next = cleaned.filter((item) => item !== eq);
        return next.length ? next : ['Todo el gimnasio'];
      }
      return [...cleaned, eq];
    });
  };

  const pickCandidatesForAi = () => {
    const useAll = selectedEquipment.includes('Todo el gimnasio');
    const pool = library.filter((ex) => {
      if (useAll) return ex.instructions.length > 0;
      const eqMatch = selectedEquipment.some((sel) =>
        ex.equipment.toLowerCase().includes(sel.toLowerCase())
      );
      return eqMatch && (ex.instructions.length > 0 || library.length < 200);
    });

    const fallbackPool = pool.length >= 25 ? pool : library;
    // Stratified selection across muscle groups so Gemini has rich variety
    const byGroup = new Map<string, ExerciseLibraryItem[]>();
    for (const ex of fallbackPool) {
      const arr = byGroup.get(ex.muscleGroup) ?? [];
      if (arr.length < 7) {
        arr.push(ex);
        byGroup.set(ex.muscleGroup, arr);
      }
    }

    const picked: ExerciseLibraryItem[] = [];
    for (const arr of byGroup.values()) {
      picked.push(...arr);
    }
    return picked.slice(0, 72).map((ex) => ({
      id: ex.id,
      name: ex.name,
      muscleGroup: ex.muscleGroup,
      equipment: ex.equipment,
    }));
  };

  const handleGenerate = async () => {
    setIsLoading(true);
    setError(null);

    try {
      const candidates = pickCandidatesForAi();
      const response = await fetch('/api/opengym/ai-routine', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          goal,
          experience,
          daysPerWeek,
          sessionMinutes,
          equipment: selectedEquipment,
          limitations,
          notes,
          candidates,
        }),
      });

      const rawText = await response.text();
      const data = parseApiJsonResponse<Record<string, unknown>>(
        rawText,
        response.status,
        response.ok,
        'No se pudo generar la rutina con IA.'
      );

      const rawRoutines = Array.isArray(data.routines) ? data.routines : [];
      const mappedRoutines: Routine[] = rawRoutines.map(
        (r: Record<string, unknown>, rIdx: number) => {
          const splitRaw = String(r.split ?? 'Full Body');
          const safeSplit: SplitCategory = VALID_SPLITS.includes(splitRaw as SplitCategory)
            ? (splitRaw as SplitCategory)
            : 'Full Body';
          const intensityRaw = String(r.intensity ?? 'Media');
          const safeIntensity: Routine['intensity'] =
            intensityRaw === 'Alta' || intensityRaw === 'Recuperación'
              ? intensityRaw
              : 'Media';

          const rawExercises = Array.isArray(r.exercises) ? r.exercises : [];
          const exercises = rawExercises
            .map((e: Record<string, unknown>, eIdx: number) => {
              const exId = String(e.exerciseId ?? '');
              const candidateFallback = candidates[eIdx % Math.max(1, candidates.length)];
              const catalogMatch =
                libraryById.get(exId) ??
                (candidateFallback ? libraryById.get(candidateFallback.id) : undefined) ??
                library[eIdx];
              if (!catalogMatch) return null;
              return {
                id: `ai-re-${Date.now()}-${rIdx}-${eIdx}`,
                exerciseId: catalogMatch.id,
                name: catalogMatch.name,
                muscleGroup: catalogMatch.muscleGroup,
                equipment: catalogMatch.equipment,
                targetSets: Math.max(1, Math.min(8, Number(e.targetSets) || 3)),
                targetReps: String(e.targetReps || '8-12'),
                suggestedWeightKg: Math.max(0, Number(e.suggestedWeightKg) || 0),
                restSeconds: Math.max(30, Math.min(240, Number(e.restSeconds) || 90)),
              };
            })
            .filter((item): item is NonNullable<typeof item> => item !== null);

          return {
            id: `ai-rt-${Date.now()}-${rIdx}`,
            name: String(r.name || `Sesión IA ${rIdx + 1}`),
            split: safeSplit,
            scheduledDay: String(r.scheduledDay || `Día ${rIdx + 1}`),
            estimatedMinutes: Math.max(15, Math.min(180, Number(r.estimatedMinutes) || sessionMinutes)),
            intensity: safeIntensity,
            notes: r.notes ? String(r.notes) : undefined,
            exercises,
          };
        }
      );

      if (mappedRoutines.length === 0) {
        throw new Error('La IA no devolvió sesiones válidas. Intenta generar nuevamente.');
      }

      setGeneratedPlan({
        planTitle: String(data.planTitle || 'Plan Personalizado OpenGym IA'),
        summary: String(data.summary || ''),
        calibrationTips: Array.isArray(data.calibrationTips)
          ? data.calibrationTips.map(String)
          : [],
        routines: mappedRoutines,
      });
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Error inesperado al conectar con la IA.'
      );
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="ai-routine-modal-title"
      className="fixed inset-0 z-50 bg-black/60 backdrop-blur-md flex items-center justify-center p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget && !isLoading) onClose();
      }}
    >
      <div className="w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-2xl lg:rounded-3xl backdrop-blur-3xl bg-white/95 dark:bg-[#0d1424]/95 border border-slate-200/80 dark:border-white/[0.14] shadow-2xl p-5 lg:p-6 space-y-5">
        {/* Header */}
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-gradient-to-tr from-cyan-500 to-lime-600 text-white flex items-center justify-center shadow-lg shadow-cyan-500/25 shrink-0">
              <Sparkles className="w-5 h-5" />
            </div>
            <div>
              <h2
                id="ai-routine-modal-title"
                className="text-base sm:text-lg font-bold text-slate-900 dark:text-white tracking-tight"
              >
                Crear Rutina y Calibrar Plan con IA
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Diseña sesiones con los ejercicios reales de openGym adaptadas a tu objetivo y equipo.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={isLoading}
            aria-label="Cerrar creador de rutina con IA"
            className="p-2 rounded-xl text-slate-500 hover:text-slate-900 dark:hover:text-white hover:bg-slate-200/70 dark:hover:bg-white/[0.08] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Error banner */}
        {error && (
          <div className="rounded-2xl bg-rose-500/15 border border-rose-500/30 p-3.5 flex items-start gap-2.5 text-xs text-rose-700 dark:text-rose-300">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}

        {/* Result Screen */}
        {generatedPlan ? (
          <div className="space-y-4">
            <div className="rounded-2xl bg-gradient-to-br from-cyan-500/10 via-lime-500/10 to-transparent border border-cyan-500/25 p-4 space-y-2">
              <div className="flex items-center gap-2 text-xs font-bold text-cyan-700 dark:text-cyan-300">
                <CheckCircle2 className="w-4 h-4" />
                Plan calibrado listo para importar
              </div>
              <h3 className="text-base font-bold text-slate-900 dark:text-white">
                {generatedPlan.planTitle}
              </h3>
              <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                {generatedPlan.summary}
              </p>
              {generatedPlan.calibrationTips.length > 0 && (
                <div className="pt-2 border-t border-cyan-500/15 space-y-1">
                  <p className="text-[11px] font-bold text-slate-700 dark:text-slate-200">
                    Claves de calibración inicial:
                  </p>
                  <ul className="space-y-1">
                    {generatedPlan.calibrationTips.map((tip, i) => (
                      <li
                        key={i}
                        className="text-xs text-slate-600 dark:text-slate-300 flex items-start gap-1.5"
                      >
                        <span className="text-lime-600 dark:text-lime-400 font-bold">•</span>
                        <span>{tip}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>

            <div className="space-y-3 max-h-72 overflow-y-auto pr-1">
              {generatedPlan.routines.map((rt) => (
                <div
                  key={rt.id}
                  className="rounded-2xl bg-slate-100/75 dark:bg-black/35 border border-slate-200/80 dark:border-white/[0.08] p-3.5 space-y-2.5"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <p className="text-sm font-bold text-slate-900 dark:text-white">
                        {rt.name}
                      </p>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                        {rt.scheduledDay} · {rt.estimatedMinutes} min · {rt.split}
                      </p>
                    </div>
                    <span className="text-[11px] font-semibold px-2 py-0.5 rounded-lg border bg-cyan-500/15 text-cyan-700 dark:text-cyan-300 border-cyan-500/25">
                      {rt.exercises.length} ejercicios
                    </span>
                  </div>

                  <div className="space-y-1.5">
                    {rt.exercises.map((ex) => (
                      <div
                        key={ex.id}
                        className="flex items-center justify-between gap-2.5 text-xs bg-white/70 dark:bg-slate-900/50 rounded-xl p-2 border border-slate-200/60 dark:border-white/[0.05]"
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <ExerciseThumbnail
                            exerciseId={ex.exerciseId}
                            name={ex.name}
                            size="sm"
                          />
                          <div className="min-w-0">
                            <p className="font-semibold text-slate-900 dark:text-white truncate">
                              {ex.name}
                            </p>
                            <p className="text-[11px] text-slate-500 dark:text-slate-400">
                              {ex.muscleGroup} · {ex.equipment}
                            </p>
                          </div>
                        </div>
                        <span className="font-bold text-slate-700 dark:text-slate-200 tabular-nums shrink-0">
                          {ex.targetSets}×{ex.targetReps}
                          {ex.suggestedWeightKg > 0 ? ` · ${ex.suggestedWeightKg} kg` : ''}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-200/70 dark:border-white/[0.08]">
              <button
                type="button"
                onClick={() => setGeneratedPlan(null)}
                className="px-3.5 py-2.5 min-h-[40px] rounded-xl bg-slate-200/80 dark:bg-white/[0.08] text-slate-700 dark:text-slate-200 text-xs font-semibold cursor-pointer"
              >
                Ajustar respuestas
              </button>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => onImportPlan(generatedPlan.routines, false)}
                  className="px-3.5 py-2.5 min-h-[40px] rounded-xl bg-cyan-500/10 hover:bg-cyan-500/20 border border-cyan-500/25 text-cyan-700 dark:text-cyan-300 text-xs font-bold cursor-pointer"
                >
                  Guardar en Rutinas
                </button>
                <button
                  type="button"
                  onClick={() => onImportPlan(generatedPlan.routines, true)}
                  className="px-4 py-2.5 min-h-[40px] rounded-2xl bg-gradient-to-r from-cyan-600 to-lime-600 hover:from-cyan-500 hover:to-lime-500 text-white text-xs font-bold shadow-lg shadow-cyan-500/20 active:scale-95 transition-all cursor-pointer inline-flex items-center gap-1.5"
                >
                  <Play className="w-3.5 h-3.5 fill-current" />
                  Guardar y Empezar Día 1
                </button>
              </div>
            </div>
          </div>
        ) : (
          /* Questionnaire Steps */
          <div className="space-y-4">
            {/* Step progress bar */}
            <div className="flex items-center gap-2">
              {[1, 2, 3].map((n) => (
                <div
                  key={n}
                  className={`h-1.5 flex-1 rounded-full transition-all ${
                    n <= step
                      ? 'bg-gradient-to-r from-cyan-500 to-lime-500'
                      : 'bg-slate-200 dark:bg-white/10'
                  }`}
                />
              ))}
              <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 tabular-nums">
                Paso {step}/3
              </span>
            </div>

            {step === 1 && (
              <div className="space-y-4">
                <div className="space-y-2">
                  <p className="text-xs font-bold text-slate-800 dark:text-slate-100">
                    1. ¿Cuál es tu objetivo principal?
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {GOALS.map((g) => (
                      <button
                        key={g.id}
                        type="button"
                        onClick={() => setGoal(g.id)}
                        className={`text-left rounded-2xl p-3 border transition-all cursor-pointer ${
                          goal === g.id
                            ? 'bg-cyan-500/15 border-cyan-500/45 shadow-sm'
                            : 'bg-slate-100/70 dark:bg-black/30 border-slate-200/70 dark:border-white/[0.06] hover:border-cyan-500/30'
                        }`}
                      >
                        <p className="text-xs font-bold text-slate-900 dark:text-white">
                          {g.title}
                        </p>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                          {g.desc}
                        </p>
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-2">
                  <p className="text-xs font-bold text-slate-800 dark:text-slate-100">
                    2. ¿Cuál es tu nivel de experiencia?
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {EXPERIENCE_LEVELS.map((exp) => (
                      <button
                        key={exp.id}
                        type="button"
                        onClick={() => setExperience(exp.id)}
                        className={`text-left rounded-2xl p-3 border transition-all cursor-pointer ${
                          experience === exp.id
                            ? 'bg-lime-500/15 border-lime-500/45 shadow-sm'
                            : 'bg-slate-100/70 dark:bg-black/30 border-slate-200/70 dark:border-white/[0.06] hover:border-lime-500/30'
                        }`}
                      >
                        <p className="text-xs font-bold text-slate-900 dark:text-white">
                          {exp.title}
                        </p>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                          {exp.desc}
                        </p>
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {step === 2 && (
              <div className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="rounded-2xl bg-slate-100/70 dark:bg-black/30 border border-slate-200/70 dark:border-white/[0.06] p-4 space-y-2.5">
                    <p className="text-xs font-bold text-slate-800 dark:text-slate-100 flex items-center gap-1.5">
                      <Dumbbell className="w-3.5 h-3.5 text-cyan-600 dark:text-cyan-400" />
                      Días por semana
                    </p>
                    <div className="flex items-center gap-1.5">
                      {[2, 3, 4, 5, 6].map((d) => (
                        <button
                          key={d}
                          type="button"
                          onClick={() => setDaysPerWeek(d)}
                          className={`flex-1 py-2 rounded-xl text-xs font-bold tabular-nums border cursor-pointer transition-all ${
                            daysPerWeek === d
                              ? 'bg-gradient-to-r from-cyan-600 to-lime-600 text-white border-transparent shadow-sm'
                              : 'bg-white/70 dark:bg-white/[0.05] border-slate-200/70 dark:border-white/10 text-slate-600 dark:text-slate-300'
                          }`}
                        >
                          {d}d
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="rounded-2xl bg-slate-100/70 dark:bg-black/30 border border-slate-200/70 dark:border-white/[0.06] p-4 space-y-2.5">
                    <p className="text-xs font-bold text-slate-800 dark:text-slate-100 flex items-center gap-1.5">
                      <Clock className="w-3.5 h-3.5 text-lime-600 dark:text-lime-400" />
                      Duración por sesión
                    </p>
                    <div className="flex items-center gap-1.5">
                      {[30, 45, 60, 75].map((min) => (
                        <button
                          key={min}
                          type="button"
                          onClick={() => setSessionMinutes(min)}
                          className={`flex-1 py-2 rounded-xl text-xs font-bold tabular-nums border cursor-pointer transition-all ${
                            sessionMinutes === min
                              ? 'bg-gradient-to-r from-cyan-600 to-lime-600 text-white border-transparent shadow-sm'
                              : 'bg-white/70 dark:bg-white/[0.05] border-slate-200/70 dark:border-white/10 text-slate-600 dark:text-slate-300'
                          }`}
                        >
                          {min}m
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                <div className="space-y-2">
                  <p className="text-xs font-bold text-slate-800 dark:text-slate-100">
                    ¿Qué equipamiento tienes disponible?
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {EQUIPMENT_PRESETS.map((eq) => {
                      const active = selectedEquipment.includes(eq.id);
                      return (
                        <button
                          key={eq.id}
                          type="button"
                          onClick={() => toggleEquipment(eq.id)}
                          className={`px-3 py-2 rounded-xl text-xs font-semibold border transition-all cursor-pointer ${
                            active
                              ? 'bg-cyan-500/15 border-cyan-500/40 text-cyan-700 dark:text-cyan-300'
                              : 'bg-slate-100/70 dark:bg-black/30 border-slate-200/70 dark:border-white/[0.08] text-slate-600 dark:text-slate-300'
                          }`}
                        >
                          {eq.label}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}

            {step === 3 && (
              <div className="space-y-3.5">
                <div className="space-y-1.5">
                  <label
                    htmlFor="ai-limitations"
                    className="block text-xs font-bold text-slate-800 dark:text-slate-100"
                  >
                    Molestias, lesiones o límites articulares (opcional)
                  </label>
                  <input
                    id="ai-limitations"
                    type="text"
                    value={limitations}
                    onChange={(e) => setLimitations(e.target.value)}
                    placeholder="Ej. Molestia en hombro derecho en press trasnuca, evitar impacto en rodillas..."
                    className="w-full bg-slate-100/90 dark:bg-black/40 border border-slate-200 dark:border-white/10 rounded-xl px-3.5 py-2.5 text-xs sm:text-sm text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:border-cyan-500 focus:ring-2 focus:ring-cyan-500/20"
                  />
                </div>

                <div className="space-y-1.5">
                  <label
                    htmlFor="ai-notes"
                    className="block text-xs font-bold text-slate-800 dark:text-slate-100"
                  >
                    Enfoque muscular o preferencias (opcional)
                  </label>
                  <textarea
                    id="ai-notes"
                    rows={3}
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="Ej. Quiero priorizar glúteos y espalda alta, me gustan los ejercicios compuestos con barra..."
                    className="w-full bg-slate-100/90 dark:bg-black/40 border border-slate-200 dark:border-white/10 rounded-xl px-3.5 py-2.5 text-xs sm:text-sm text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:border-cyan-500 focus:ring-2 focus:ring-cyan-500/20 resize-none"
                  />
                </div>

                <div className="rounded-2xl bg-slate-100/70 dark:bg-black/30 border border-slate-200/70 dark:border-white/[0.06] p-3.5 text-xs text-slate-600 dark:text-slate-300 space-y-1">
                  <p className="font-bold text-slate-800 dark:text-slate-100">
                    Resumen para calibración IA:
                  </p>
                  <p className="tabular-nums">
                    {goal} · {experience} · {daysPerWeek} días/semana ({sessionMinutes} min) ·{' '}
                    {selectedEquipment.join(', ')}
                  </p>
                </div>
              </div>
            )}

            {/* Footer Controls */}
            <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-200/70 dark:border-white/[0.08]">
              {step > 1 ? (
                <button
                  type="button"
                  disabled={isLoading}
                  onClick={() => setStep((s) => (s - 1) as 1 | 2 | 3)}
                  className="px-3.5 py-2.5 min-h-[40px] rounded-xl bg-slate-200/80 dark:bg-white/[0.08] text-slate-700 dark:text-slate-200 text-xs font-semibold cursor-pointer inline-flex items-center gap-1"
                >
                  <ChevronLeft className="w-3.5 h-3.5" />
                  Anterior
                </button>
              ) : (
                <button
                  type="button"
                  onClick={onClose}
                  className="px-3.5 py-2.5 min-h-[40px] rounded-xl bg-slate-200/80 dark:bg-white/[0.08] text-slate-700 dark:text-slate-200 text-xs font-semibold cursor-pointer"
                >
                  Cancelar
                </button>
              )}

              {step < 3 ? (
                <button
                  type="button"
                  onClick={() => setStep((s) => (s + 1) as 1 | 2 | 3)}
                  className="px-4 py-2.5 min-h-[40px] rounded-2xl bg-gradient-to-r from-cyan-600 to-lime-600 hover:from-cyan-500 hover:to-lime-500 text-white text-xs font-bold shadow-lg shadow-cyan-500/20 cursor-pointer inline-flex items-center gap-1"
                >
                  Siguiente
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              ) : (
                <button
                  type="button"
                  disabled={isLoading}
                  onClick={handleGenerate}
                  className="px-5 py-2.5 min-h-[40px] rounded-2xl bg-gradient-to-r from-cyan-600 to-lime-600 hover:from-cyan-500 hover:to-lime-500 disabled:opacity-60 text-white text-xs font-bold shadow-lg shadow-cyan-500/25 cursor-pointer inline-flex items-center gap-2"
                >
                  {isLoading ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      Calibrando plan con IA...
                    </>
                  ) : (
                    <>
                      <Sparkles className="w-4 h-4" />
                      Generar Rutina con IA
                    </>
                  )}
                </button>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
