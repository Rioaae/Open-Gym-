import {
  ActiveSession,
  AnatomicalMuscleSlug,
  BarbellType,
  BodyMetricDraft,
  DashboardMetrics,
  DayActivityPoint,
  ExerciseGender,
  ExerciseLibraryItem,
  ExerciseVenue,
  HeatmapDay,
  LoggedExercise,
  MuscleGroup,
  MuscleRecoveryItem,
  OneRMPercentRow,
  PersonalRecord,
  PlateLoadingResult,
  Routine,
  RoutineDraft,
  SetType,
  SplitCategory,
  StructuralBalanceItem,
  TrainingScheduleMode,
  WarmupStep,
  WeekdayIndex,
  WeeklyScheduleState,
  WorkoutSession,
} from './types';

export const BARBELL_WEIGHTS_KG: Record<BarbellType, { label: string; kg: number }> = {
  olympic: { label: 'Barra Olímpica (20 kg)', kg: 20 },
  ez: { label: 'Barra Z (10 kg)', kg: 10 },
  trap: { label: 'Barra Hexagonal (25 kg)', kg: 25 },
  smith: { label: 'Máquina Smith (15 kg)', kg: 15 },
};

export const STANDARD_PLATES_KG = [25, 20, 15, 10, 5, 2.5, 1.25];

export const SET_TYPE_META: Record<
  SetType,
  { short: string; label: string; badgeClass: string }
> = {
  normal: {
    short: 'N',
    label: 'Efectiva',
    badgeClass:
      'bg-slate-200/80 dark:bg-white/[0.08] text-slate-700 dark:text-slate-200 border-slate-300/60 dark:border-white/10',
  },
  warmup: {
    short: 'C',
    label: 'Calentamiento',
    badgeClass:
      'bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/25',
  },
  drop: {
    short: 'D',
    label: 'Drop Set',
    badgeClass:
      'bg-blue-500/15 text-blue-700 dark:text-blue-300 border-blue-500/25',
  },
  restpause: {
    short: 'RP',
    label: 'Rest-Pause',
    badgeClass:
      'bg-rose-500/15 text-rose-700 dark:text-rose-300 border-rose-500/25',
  },
};

export function describeRpe(rpe: number): string {
  if (rpe >= 10) return 'Al fallo (0 en reserva)';
  if (rpe >= 9.5) return 'Casi al fallo (0–1 en reserva)';
  if (rpe >= 9) return 'Muy exigente (1 rep en reserva)';
  if (rpe >= 8) return 'Sólido (2 reps en reserva)';
  if (rpe >= 7) return 'Moderado (3 reps en reserva)';
  return 'Ligero / técnico (4+ en reserva)';
}

export function calculateEstimated1RM(weightKg: number, reps: number): number {
  if (weightKg <= 0 || reps <= 0) return 0;
  if (reps === 1) return Math.round(weightKg * 2) / 2;
  const raw = weightKg * (1 + reps / 30);
  return Math.round(raw * 2) / 2;
}

export function calculateSetVolume(weightKg: number, reps: number): number {
  if (weightKg <= 0 || reps <= 0) return 0;
  return Math.round(weightKg * reps);
}

export function calculateSessionVolume(
  exercises: LoggedExercise[],
  onlyCompleted = true,
  includeWarmups = false
): number {
  let total = 0;
  for (const ex of exercises) {
    for (const set of ex.sets) {
      if (onlyCompleted && !set.completed) continue;
      if (!includeWarmups && set.type === 'warmup') continue;
      total += calculateSetVolume(set.weightKg, set.reps);
    }
  }
  return Math.round(total);
}

export function countCompletedSets(
  exercises: LoggedExercise[],
  includeWarmups = true
): {
  completed: number;
  total: number;
} {
  let completed = 0;
  let total = 0;
  for (const ex of exercises) {
    for (const set of ex.sets) {
      if (!includeWarmups && set.type === 'warmup') continue;
      total += 1;
      if (set.completed) completed += 1;
    }
  }
  return { completed, total };
}

export function calculatePlateLoading(
  targetWeightKg: number,
  barType: BarbellType = 'olympic',
  availablePlates = STANDARD_PLATES_KG
): PlateLoadingResult {
  const barWeightKg = BARBELL_WEIGHTS_KG[barType].kg;
  const safeTarget = Math.max(barWeightKg, Number(targetWeightKg) || barWeightKg);
  const perSideNeeded = (safeTarget - barWeightKg) / 2;

  const platesPerSide: number[] = [];
  let remaining = perSideNeeded;

  for (const plate of availablePlates) {
    while (remaining + 1e-6 >= plate) {
      platesPerSide.push(plate);
      remaining = Math.max(0, Number((remaining - plate).toFixed(4)));
    }
  }

  const loadedPerSide = platesPerSide.reduce((sum, p) => sum + p, 0);
  const totalLoadedKg = Number((barWeightKg + loadedPerSide * 2).toFixed(2));
  const remainderKg = Number(Math.max(0, safeTarget - totalLoadedKg).toFixed(2));

  return {
    barWeightKg,
    targetWeightKg: safeTarget,
    perSideKg: Number(loadedPerSide.toFixed(2)),
    platesPerSide,
    totalLoadedKg,
    remainderKg,
  };
}

/**
 * Generates an openGym-style progressive warm-up ramp snapped to 2.5 kg increments.
 */
export function computeWarmupRamp(
  workingWeightKg: number,
  barWeightKg = 20
): WarmupStep[] {
  const target = Math.max(0, Number(workingWeightKg) || 0);
  if (target <= barWeightKg) {
    return [
      { label: 'Activación ligera', percent: 50, weightKg: Math.max(0, Math.round(target * 0.5)), reps: '10–12 reps' },
      { label: 'Serie efectiva', percent: 100, weightKg: target, reps: 'Según objetivo' },
    ];
  }

  const snap = (w: number) => Math.max(barWeightKg, Math.round(w / 2.5) * 2.5);
  return [
    { label: 'Barra vacía / técnica', percent: Math.round((barWeightKg / target) * 100), weightKg: barWeightKg, reps: '10 reps' },
    { label: 'Aproximación 1', percent: 55, weightKg: snap(target * 0.55), reps: '6 reps' },
    { label: 'Aproximación 2', percent: 75, weightKg: snap(target * 0.75), reps: '3–4 reps' },
    { label: 'Potenciación', percent: 88, weightKg: snap(target * 0.88), reps: '1–2 reps' },
  ];
}

export function compute1RMPercentages(estimated1RM: number): OneRMPercentRow[] {
  const safe = Math.max(0, estimated1RM);
  const rows: Array<{ percent: number; estReps: string; zone: string }> = [
    { percent: 100, estReps: '1 rep', zone: 'Máximo' },
    { percent: 95, estReps: '2 reps', zone: 'Fuerza pico' },
    { percent: 90, estReps: '3–4 reps', zone: 'Fuerza máxima' },
    { percent: 85, estReps: '5–6 reps', zone: 'Fuerza' },
    { percent: 80, estReps: '7–8 reps', zone: 'Fuerza / Hipertrofia' },
    { percent: 75, estReps: '9–10 reps', zone: 'Hipertrofia' },
    { percent: 70, estReps: '11–12 reps', zone: 'Hipertrofia' },
    { percent: 65, estReps: '14–15 reps', zone: 'Resistencia muscular' },
    { percent: 60, estReps: '16–20 reps', zone: 'Técnica / Descarga' },
  ];

  return rows.map((r) => ({
    ...r,
    weightKg: Math.round(((safe * r.percent) / 100) * 2) / 2,
  }));
}

function parseDefaultReps(targetReps: string): number {
  const match = targetReps.match(/\d+/);
  return match ? Number(match[0]) : 8;
}

export function createActiveSessionFromRoutine(
  routine: Routine,
  nowIso = new Date().toISOString()
): ActiveSession {
  const exercises: LoggedExercise[] = routine.exercises.map((ex, idx) => {
    const defaultReps = parseDefaultReps(ex.targetReps);
    const sets = Array.from({ length: Math.max(1, ex.targetSets) }, (_, sIdx) => ({
      id: `set-${idx}-${sIdx}-${Date.now()}`,
      type: 'normal' as SetType,
      weightKg: ex.suggestedWeightKg,
      reps: defaultReps,
      rpe: 8,
      completed: false,
    }));

    return {
      id: `active-ex-${idx}-${Date.now()}`,
      exerciseId: ex.exerciseId,
      name: ex.name,
      muscleGroup: ex.muscleGroup,
      equipment: ex.equipment,
      targetReps: ex.targetReps,
      restSeconds: ex.restSeconds,
      sets,
    };
  });

  return {
    id: `session-${Date.now()}`,
    routineId: routine.id,
    routineName: routine.name,
    split: routine.split,
    startedAt: nowIso,
    elapsedSeconds: 0,
    isRunning: true,
    notes: '',
    exercises,
  };
}

export function computePersonalRecords(history: WorkoutSession[]): PersonalRecord[] {
  const map = new Map<string, PersonalRecord>();

  for (const session of history) {
    for (const ex of session.exercises) {
      for (const set of ex.sets) {
        if (!set.completed || set.type === 'warmup' || set.weightKg <= 0 || set.reps <= 0) {
          continue;
        }
        const est1RM = calculateEstimated1RM(set.weightKg, set.reps);
        const existing = map.get(ex.exerciseId);
        if (!existing || est1RM > existing.estimated1RM) {
          map.set(ex.exerciseId, {
            exerciseId: ex.exerciseId,
            exerciseName: ex.name,
            muscleGroup: ex.muscleGroup,
            bestWeightKg: set.weightKg,
            repsAtBest: set.reps,
            estimated1RM: est1RM,
            achievedDate: session.date,
          });
        }
      }
    }
  }

  return Array.from(map.values()).sort((a, b) => b.estimated1RM - a.estimated1RM);
}

export function finalizeActiveSession(
  activeSession: ActiveSession,
  history: WorkoutSession[],
  nowIso = new Date().toISOString()
): { session: WorkoutSession; newPrExercises: string[] } {
  const priorPrs = computePersonalRecords(history);
  const priorPrMap = new Map(priorPrs.map((pr) => [pr.exerciseId, pr.estimated1RM]));

  const prExerciseNames = new Set<string>();
  for (const ex of activeSession.exercises) {
    let bestInSession = 0;
    for (const set of ex.sets) {
      if (!set.completed || set.type === 'warmup' || set.weightKg <= 0 || set.reps <= 0) {
        continue;
      }
      const est = calculateEstimated1RM(set.weightKg, set.reps);
      if (est > bestInSession) bestInSession = est;
    }
    if (bestInSession > 0) {
      const prev = priorPrMap.get(ex.exerciseId) ?? 0;
      if (bestInSession > prev) {
        prExerciseNames.add(ex.name);
      }
    }
  }

  const totalVolumeKg = calculateSessionVolume(activeSession.exercises, true, false);
  const { completed } = countCompletedSets(activeSession.exercises, false);
  const dateObj = new Date(nowIso);
  const dateStr = `${dateObj.getFullYear()}-${String(dateObj.getMonth() + 1).padStart(2, '0')}-${String(
    dateObj.getDate()
  ).padStart(2, '0')}`;

  const durationMinutes = Math.max(1, Math.round(activeSession.elapsedSeconds / 60) || 15);

  const session: WorkoutSession = {
    id: `ws-${Date.now()}`,
    routineId: activeSession.routineId,
    routineName: activeSession.routineName,
    split: activeSession.split,
    date: dateStr,
    completedAt: nowIso,
    durationMinutes,
    totalVolumeKg,
    completedSets: completed,
    prsAchieved: prExerciseNames.size,
    notes: activeSession.notes.trim() || undefined,
    exercises: activeSession.exercises
      .map((ex) => ({
        ...ex,
        sets: ex.sets.filter((s) => s.completed),
      }))
      .filter((ex) => ex.sets.length > 0),
  };

  return {
    session,
    newPrExercises: Array.from(prExerciseNames),
  };
}

const SHORT_DAYS_ES = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'];

export function toDateKey(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
    d.getDate()
  ).padStart(2, '0')}`;
}

export function computeWeeklyActivity(
  history: WorkoutSession[],
  referenceDate = new Date()
): DayActivityPoint[] {
  const points: DayActivityPoint[] = [];
  const todayKey = toDateKey(referenceDate);

  for (let i = 6; i >= 0; i -= 1) {
    const d = new Date(
      referenceDate.getFullYear(),
      referenceDate.getMonth(),
      referenceDate.getDate() - i
    );
    const key = toDateKey(d);
    const matching = history.filter((s) => s.date === key);
    const volumeKg = matching.reduce((acc, s) => acc + s.totalVolumeKg, 0);

    points.push({
      date: key,
      dayLabel: SHORT_DAYS_ES[d.getDay()],
      volumeKg,
      sessionsCount: matching.length,
      isToday: key === todayKey,
    });
  }

  return points;
}

export function computeActivityHeatmap(
  history: WorkoutSession[],
  weeks = 12,
  referenceDate = new Date(),
  mode: 'volume' | 'duration' = 'volume'
): HeatmapDay[] {
  const totalDays = weeks * 7;
  const byDate = new Map<string, { volumeKg: number; durationMinutes: number; count: number }>();

  for (const s of history) {
    const prev = byDate.get(s.date) ?? { volumeKg: 0, durationMinutes: 0, count: 0 };
    byDate.set(s.date, {
      volumeKg: prev.volumeKg + s.totalVolumeKg,
      durationMinutes: prev.durationMinutes + s.durationMinutes,
      count: prev.count + 1,
    });
  }

  const days: HeatmapDay[] = [];
  for (let i = totalDays - 1; i >= 0; i -= 1) {
    const d = new Date(
      referenceDate.getFullYear(),
      referenceDate.getMonth(),
      referenceDate.getDate() - i
    );
    const key = toDateKey(d);
    const entry = byDate.get(key);
    const vol = entry?.volumeKg ?? 0;
    const dur = entry?.durationMinutes ?? 0;
    const count = entry?.count ?? 0;
    let level: 0 | 1 | 2 | 3 | 4 = 0;

    if (count > 0) {
      if (mode === 'duration') {
        if (dur >= 75) level = 4;
        else if (dur >= 55) level = 3;
        else if (dur >= 35) level = 2;
        else level = 1;
      } else {
        if (vol >= 10000) level = 4;
        else if (vol >= 6000) level = 3;
        else if (vol >= 3000) level = 2;
        else level = 1;
      }
    }

    days.push({
      date: key,
      volumeKg: vol,
      durationMinutes: dur,
      sessionsCount: count,
      intensityLevel: level,
    });
  }

  return days;
}

const TRACKED_MUSCLES: MuscleGroup[] = [
  'Pecho',
  'Espalda',
  'Hombros',
  'Cuádriceps',
  'Isquiotibiales',
  'Glúteos',
  'Bíceps',
  'Tríceps',
  'Core',
];

const GROUP_TO_SLUGS: Record<MuscleGroup, AnatomicalMuscleSlug[]> = {
  Pecho: ['chest'],
  Espalda: ['lats', 'upper-back', 'trapezius', 'lower-back'],
  Hombros: ['front-delts', 'side-delts', 'rear-delts'],
  Cuádriceps: ['quadriceps'],
  Isquiotibiales: ['hamstring'],
  Glúteos: ['gluteal'],
  Bíceps: ['biceps'],
  Tríceps: ['triceps'],
  Antebrazos: ['forearm'],
  Gemelos: ['calves'],
  Core: ['abs', 'obliques'],
  Cardio: ['quadriceps', 'calves'],
  'Cuerpo Completo': ['chest', 'lats', 'quadriceps', 'abs'],
  Cuello: ['trapezius'],
};

/**
 * Computes anatomical SVG heat map load (sets per anatomical slug) for BodyMap rendering.
 */
export function computeAnatomicalLoadForExercises(
  exercises: Array<{ exerciseId: string; muscleGroup: MuscleGroup; setsCount?: number }>,
  libraryById?: Map<string, ExerciseLibraryItem>
): Partial<Record<AnatomicalMuscleSlug, number>> {
  const load: Partial<Record<AnatomicalMuscleSlug, number>> = {};

  for (const ex of exercises) {
    const sets = Math.max(1, ex.setsCount ?? 3);
    const meta = libraryById?.get(ex.exerciseId);
    const primaries = meta?.primaryMuscles?.length
      ? meta.primaryMuscles
      : GROUP_TO_SLUGS[ex.muscleGroup] ?? [];
    const secondaries = (meta?.muscles ?? []).filter((m) => !primaries.includes(m));

    for (const slug of primaries) {
      load[slug] = (load[slug] ?? 0) + sets;
    }
    for (const slug of secondaries) {
      load[slug] = (load[slug] ?? 0) + sets * 0.4;
    }
  }

  return load;
}

export function computeMuscleVolumeMap(
  history: WorkoutSession[],
  referenceDate = new Date()
): MuscleRecoveryItem[] {
  const refMs = referenceDate.getTime();
  const sevenDaysMs = 7 * 24 * 60 * 60 * 1000;

  return TRACKED_MUSCLES.map((muscleGroup) => {
    let setsLast7Days = 0;
    let volumeLast7Days = 0;
    let latestMs: number | null = null;

    for (const session of history) {
      const sessionMs = new Date(session.completedAt).getTime();
      const ageMs = refMs - sessionMs;
      for (const ex of session.exercises) {
        if (ex.muscleGroup !== muscleGroup) continue;
        const workingSets = ex.sets.filter((s) => s.completed && s.type !== 'warmup');
        if (workingSets.length === 0) continue;

        if (latestMs === null || sessionMs > latestMs) {
          latestMs = sessionMs;
        }
        if (ageMs >= 0 && ageMs <= sevenDaysMs) {
          setsLast7Days += workingSets.length;
          for (const set of workingSets) {
            volumeLast7Days += calculateSetVolume(set.weightKg, set.reps);
          }
        }
      }
    }

    const hoursSinceLast =
      latestMs !== null ? Math.max(0, Math.round((refMs - latestMs) / (1000 * 60 * 60))) : null;

    let status: MuscleRecoveryItem['status'] = 'sin_entrenar';
    if (hoursSinceLast !== null && hoursSinceLast < 48) {
      status = 'recuperando';
    } else if (setsLast7Days > 0) {
      status = 'listo';
    }

    return {
      muscleGroup,
      setsLast7Days,
      volumeLast7Days,
      hoursSinceLast,
      status,
    };
  });
}

export function computeStructuralBalance(
  personalRecords: PersonalRecord[],
  template: 'poliquin' | 'thibaudeau' = 'poliquin',
  bodyWeightKg = 78
): StructuralBalanceItem[] {
  const prById = new Map(personalRecords.map((pr) => [pr.exerciseId, pr]));

  const poliquinAnchor = prById.get('0025')?.estimated1RM ?? prById.get('0030')?.estimated1RM ?? null;
  const thibaudeauAnchor = prById.get('0043')?.estimated1RM ?? null;

  if (template === 'poliquin') {
    const roles = [
      { id: 'bench', label: 'Press de banca (Base 100%)', ids: ['0025', '0030'], targetPct: 100, addBw: false },
      { id: 'incline', label: 'Press inclinado con barra', ids: ['0047'], targetPct: 91, addBw: false },
      { id: 'ohp', label: 'Press militar con barra', ids: ['0091'], targetPct: 68, addBw: false },
      { id: 'row', label: 'Remo inclinado con barra', ids: ['0027'], targetPct: 95, addBw: false },
      { id: 'pullup', label: 'Dominadas lastradas (PC + carga)', ids: ['0841', '0652'], targetPct: 87, addBw: true },
      { id: 'curl', label: 'Curl de bíceps con barra', ids: ['0031'], targetPct: 48, addBw: false },
    ];

    return roles.map((role) => {
      const found = role.ids.map((id) => prById.get(id)).find(Boolean);
      const current1RM = found
        ? Math.round((found.estimated1RM + (role.addBw ? bodyWeightKg : 0)) * 2) / 2
        : null;
      const target1RM =
        poliquinAnchor !== null
          ? Math.round(((poliquinAnchor * role.targetPct) / 100) * 2) / 2
          : null;
      const actualPct =
        current1RM !== null && poliquinAnchor && poliquinAnchor > 0
          ? Math.round((current1RM / poliquinAnchor) * 100)
          : null;

      let status: StructuralBalanceItem['status'] = 'sin_datos';
      if (actualPct !== null) {
        if (actualPct >= role.targetPct) status = 'equilibrado';
        else if (actualPct >= role.targetPct - 6) status = 'limite';
        else status = 'debil';
      }

      return {
        id: role.id,
        label: role.label,
        exerciseName: found?.exerciseName ?? 'Sin registro aún',
        targetPct: role.targetPct,
        actualPct,
        current1RM,
        target1RM,
        status,
      };
    });
  }

  const roles = [
    { id: 'squat', label: 'Sentadilla trasera (Base 100%)', ids: ['0043'], targetPct: 100 },
    { id: 'front-squat', label: 'Sentadilla frontal', ids: ['0042'], targetPct: 85 },
    { id: 'deadlift', label: 'Peso muerto convencional', ids: ['0032'], targetPct: 120 },
    { id: 'rdl', label: 'Peso muerto rumano', ids: ['0085'], targetPct: 80 },
    { id: 'bench-rel', label: 'Press de banca vs Sentadilla', ids: ['0025'], targetPct: 75 },
  ];

  return roles.map((role) => {
    const found = role.ids.map((id) => prById.get(id)).find(Boolean);
    const current1RM = found ? found.estimated1RM : null;
    const target1RM =
      thibaudeauAnchor !== null
        ? Math.round(((thibaudeauAnchor * role.targetPct) / 100) * 2) / 2
        : null;
    const actualPct =
      current1RM !== null && thibaudeauAnchor && thibaudeauAnchor > 0
        ? Math.round((current1RM / thibaudeauAnchor) * 100)
        : null;

    let status: StructuralBalanceItem['status'] = 'sin_datos';
    if (actualPct !== null) {
      if (actualPct >= role.targetPct) status = 'equilibrado';
      else if (actualPct >= role.targetPct - 6) status = 'limite';
      else status = 'debil';
    }

    return {
      id: role.id,
      label: role.label,
      exerciseName: found?.exerciseName ?? 'Sin registro aún',
      targetPct: role.targetPct,
      actualPct,
      current1RM,
      target1RM,
      status,
    };
  });
}

export function computeDashboardMetrics(
  history: WorkoutSession[],
  weeklyGoal = 5,
  referenceDate = new Date()
): DashboardMetrics {
  const refDayStart = new Date(
    referenceDate.getFullYear(),
    referenceDate.getMonth(),
    referenceDate.getDate()
  ).getTime();
  const dayMs = 24 * 60 * 60 * 1000;

  let sessionsThisWeek = 0;
  let weeklyVolumeKg = 0;
  let prevWeekVolumeKg = 0;
  let monthlyPrs = 0;

  const uniqueDates = new Set<string>();

  for (const session of history) {
    uniqueDates.add(session.date);
    const [y, m, d] = session.date.split('-').map(Number);
    const sessionMs = new Date(y, m - 1, d).getTime();
    const diffDays = Math.floor((refDayStart - sessionMs) / dayMs);

    if (diffDays >= 0 && diffDays < 7) {
      sessionsThisWeek += 1;
      weeklyVolumeKg += session.totalVolumeKg;
    } else if (diffDays >= 7 && diffDays < 14) {
      prevWeekVolumeKg += session.totalVolumeKg;
    }

    if (diffDays >= 0 && diffDays < 30) {
      monthlyPrs += session.prsAchieved;
    }
  }

  const volumeDeltaPct =
    prevWeekVolumeKg > 0
      ? Math.round(((weeklyVolumeKg - prevWeekVolumeKg) / prevWeekVolumeKg) * 100)
      : weeklyVolumeKg > 0
      ? 100
      : 0;

  let streakDays = 0;
  let consecutiveRestDays = 0;
  for (let offset = 0; offset < 60; offset += 1) {
    const d = new Date(
      referenceDate.getFullYear(),
      referenceDate.getMonth(),
      referenceDate.getDate() - offset
    );
    const key = toDateKey(d);
    if (uniqueDates.has(key)) {
      streakDays += 1;
      consecutiveRestDays = 0;
    } else {
      consecutiveRestDays += 1;
      if (offset === 0) continue;
      if (consecutiveRestDays > 1) break;
    }
  }

  return {
    sessionsThisWeek,
    weeklyGoal,
    weeklyVolumeKg,
    volumeDeltaPct,
    streakDays,
    monthlyPrs,
  };
}

export function filterRoutines(
  routines: Routine[],
  searchQuery: string,
  splitFilter: SplitCategory | 'Todas'
): Routine[] {
  const normalized = searchQuery.trim().toLowerCase();
  return routines.filter((routine) => {
    const matchesSplit = splitFilter === 'Todas' || routine.split === splitFilter;
    if (!matchesSplit) return false;
    if (!normalized) return true;
    const inName = routine.name.toLowerCase().includes(normalized);
    const inDay = routine.scheduledDay.toLowerCase().includes(normalized);
    const inExercises = routine.exercises.some(
      (ex) =>
        ex.name.toLowerCase().includes(normalized) ||
        ex.muscleGroup.toLowerCase().includes(normalized)
    );
    return inName || inDay || inExercises;
  });
}

export function filterExerciseLibrary(
  library: ExerciseLibraryItem[],
  opts: {
    query: string;
    muscleGroup: MuscleGroup | 'Todos';
    equipment: string;
    category: string;
    onlyWithInstructions: boolean;
    venueFilter?: 'all' | 'no_gym' | ExerciseVenue;
    genderFilter?: 'all' | ExerciseGender;
  }
): ExerciseLibraryItem[] {
  const q = opts.query.trim().toLowerCase();
  return library.filter((item) => {
    if (opts.muscleGroup !== 'Todos' && item.muscleGroup !== opts.muscleGroup) {
      return false;
    }
    if (opts.equipment !== 'Todos' && item.equipment !== opts.equipment) {
      return false;
    }
    if (opts.category !== 'Todas' && item.category !== opts.category) {
      return false;
    }
    if (opts.onlyWithInstructions && item.instructions.length === 0) {
      return false;
    }
    if (opts.venueFilter && opts.venueFilter !== 'all') {
      const v = item.venue ?? 'gym';
      if (opts.venueFilter === 'no_gym') {
        if (v !== 'no_equipment' && v !== 'home_adaptable') return false;
      } else if (v !== opts.venueFilter) {
        return false;
      }
    }
    if (opts.genderFilter && opts.genderFilter !== 'all') {
      const g = item.gender ?? 'unisex';
      if (g !== opts.genderFilter) return false;
    }
    if (!q) return true;
    return (
      item.name.toLowerCase().includes(q) ||
      (item.enName?.toLowerCase().includes(q) ?? false) ||
      item.target.toLowerCase().includes(q) ||
      item.muscleGroup.toLowerCase().includes(q) ||
      item.equipment.toLowerCase().includes(q)
    );
  });
}

/**
 * Multi-muscle anatomical filter matching openGym's MuscleExplorer ("Todos" vs "Cualquiera").
 */
export function filterExercisesByAnatomicalMuscles(
  library: ExerciseLibraryItem[],
  selectedMuscles: AnatomicalMuscleSlug[],
  matchMode: 'all' | 'any' = 'all',
  opts?: { query?: string; equipment?: string; bodyPart?: string }
): ExerciseLibraryItem[] {
  const q = (opts?.query ?? '').trim().toLowerCase();
  const eq = opts?.equipment ?? 'Todos';
  const bp = opts?.bodyPart ?? 'Todos';

  return library.filter((item) => {
    if (selectedMuscles.length > 0) {
      const exMuscles = item.muscles ?? [];
      const matches =
        matchMode === 'all'
          ? selectedMuscles.every((m) => exMuscles.includes(m))
          : selectedMuscles.some((m) => exMuscles.includes(m));
      if (!matches) return false;
    }
    if (eq !== 'Todos' && item.equipment !== eq) return false;
    if (bp !== 'Todos' && item.bodyPart !== bp) return false;
    if (!q) return true;
    return (
      item.name.toLowerCase().includes(q) ||
      (item.enName?.toLowerCase().includes(q) ?? false) ||
      item.target.toLowerCase().includes(q) ||
      item.equipment.toLowerCase().includes(q)
    );
  });
}

export function validateRoutineDraft(draft: RoutineDraft): Record<string, string> {
  const errors: Record<string, string> = {};
  if (!draft.name.trim() || draft.name.trim().length < 3) {
    errors.name = 'Ingresa un nombre de rutina de al menos 3 caracteres.';
  }
  if (!draft.scheduledDay.trim()) {
    errors.scheduledDay = 'Indica los días programados (ej. Lunes · Jueves).';
  }
  if (
    !Number.isFinite(draft.estimatedMinutes) ||
    draft.estimatedMinutes < 10 ||
    draft.estimatedMinutes > 240
  ) {
    errors.estimatedMinutes = 'La duración debe estar entre 10 y 240 minutos.';
  }
  if (draft.exercises.length === 0) {
    errors.exercises = 'Agrega al menos un ejercicio a la rutina.';
  }
  return errors;
}

export function validateBodyMetricDraft(draft: BodyMetricDraft): Record<string, string> {
  const errors: Record<string, string> = {};
  if (!draft.date.trim()) {
    errors.date = 'Selecciona una fecha válida.';
  }
  const weight = Number(draft.weightKg);
  if (!draft.weightKg.trim() || !Number.isFinite(weight) || weight < 30 || weight > 250) {
    errors.weightKg = 'Ingresa un peso válido entre 30 y 250 kg.';
  }
  if (draft.bodyFatPct.trim()) {
    const bf = Number(draft.bodyFatPct);
    if (!Number.isFinite(bf) || bf < 3 || bf > 60) {
      errors.bodyFatPct = 'El % de grasa debe estar entre 3% y 60%.';
    }
  }
  if (draft.waistCm.trim()) {
    const waist = Number(draft.waistCm);
    if (!Number.isFinite(waist) || waist < 40 || waist > 180) {
      errors.waistCm = 'La cintura debe estar entre 40 y 180 cm.';
    }
  }
  return errors;
}

export function formatDuration(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const hrs = Math.floor(safe / 3600);
  const mins = Math.floor((safe % 3600) / 60);
  const secs = safe % 60;
  const pad = (n: number) => String(n).padStart(2, '0');
  if (hrs > 0) {
    return `${hrs}:${pad(mins)}:${pad(secs)}`;
  }
  return `${pad(mins)}:${pad(secs)}`;
}

export function formatWeight(kg: number): string {
  return new Intl.NumberFormat('es-ES', {
    maximumFractionDigits: 1,
  }).format(kg);
}

/**
 * Safely parses JSON from backend API routes so HTML proxy responses (e.g. 403/502/504)
 * produce a clear Spanish error message instead of an unhandled JSON syntax error.
 */
export function parseApiJsonResponse<T = Record<string, unknown>>(
  rawText: string,
  status: number,
  ok: boolean,
  fallbackError: string
): T {
  const trimmed = rawText.trim();
  const looksLikeHtml =
    trimmed.startsWith('<') ||
    trimmed.toLowerCase().startsWith('<!doctype');

  if (!trimmed) {
    throw new Error(fallbackError);
  }

  if (looksLikeHtml) {
    if (status === 403) {
      throw new Error(
        'La clave de Gemini no es válida o no tiene permisos. Revisa GEMINI_API_KEY en Settings > Secrets.'
      );
    }
    if (status === 504 || status === 502 || status === 503) {
      throw new Error(
        'El servidor tardó demasiado o se estaba reiniciando. Intenta nuevamente en unos segundos.'
      );
    }
    throw new Error(
      `El servidor devolvió una respuesta inesperada (HTTP ${status}). Verifica la conexión o tu clave en Settings > Secrets.`
    );
  }

  let data: unknown;
  try {
    data = JSON.parse(trimmed);
  } catch {
    throw new Error(fallbackError);
  }

  if (!ok) {
    const errMsg =
      typeof data === 'object' &&
      data !== null &&
      'error' in data &&
      typeof (data as { error: unknown }).error === 'string'
        ? (data as { error: string }).error
        : fallbackError;
    throw new Error(errMsg);
  }

  return data as T;
}

export const WEEKDAY_META: ReadonlyArray<{
  index: WeekdayIndex;
  short: string;
  full: string;
}> = [
  { index: 0, short: 'Lu', full: 'Lunes' },
  { index: 1, short: 'Ma', full: 'Martes' },
  { index: 2, short: 'Mi', full: 'Miércoles' },
  { index: 3, short: 'Ju', full: 'Jueves' },
  { index: 4, short: 'Vi', full: 'Viernes' },
  { index: 5, short: 'Sá', full: 'Sábado' },
  { index: 6, short: 'Do', full: 'Domingo' },
];

export function getWeekdayIndex(date = new Date()): WeekdayIndex {
  return ((date.getDay() + 6) % 7) as WeekdayIndex;
}

function createEmptyDaysMap(): Record<WeekdayIndex, string[]> {
  return { 0: [], 1: [], 2: [], 3: [], 4: [], 5: [], 6: [] };
}

function extractWeekdaysFromText(text: string): WeekdayIndex[] {
  const normalized = text
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
  const found: WeekdayIndex[] = [];
  const patterns: Array<[WeekdayIndex, RegExp]> = [
    [0, /\b(lunes|lun|lu)\b/],
    [1, /\b(martes|mar|ma)\b/],
    [2, /\b(miercoles|mie|mi)\b/],
    [3, /\b(jueves|jue|ju)\b/],
    [4, /\b(viernes|vie|vi)\b/],
    [5, /\b(sabado|sab|sa)\b/],
    [6, /\b(domingo|dom|do)\b/],
  ];
  for (const [idx, rx] of patterns) {
    if (rx.test(normalized)) found.push(idx);
  }
  return found;
}

const DEFAULT_DAY_SLOTS: Record<number, WeekdayIndex[]> = {
  1: [0],
  2: [0, 3],
  3: [0, 2, 4],
  4: [0, 1, 3, 4],
  5: [0, 1, 2, 4, 5],
  6: [0, 1, 2, 3, 4, 5],
  7: [0, 1, 2, 3, 4, 5, 6],
};

export function createDefaultWeeklySchedule(
  routines: Routine[],
  mode: TrainingScheduleMode = 'fixed'
): WeeklyScheduleState {
  const days = createEmptyDaysMap();
  let assignedFromText = false;

  for (const rt of routines) {
    const parsedDays = extractWeekdaysFromText(rt.scheduledDay || '');
    if (parsedDays.length > 0) {
      assignedFromText = true;
      for (const dayIdx of parsedDays) {
        if (!days[dayIdx].includes(rt.id)) {
          days[dayIdx].push(rt.id);
        }
      }
    }
  }

  if (!assignedFromText && routines.length > 0) {
    const count = Math.min(7, routines.length);
    const slots = DEFAULT_DAY_SLOTS[count] ?? [0, 2, 4];
    slots.forEach((dayIdx, i) => {
      const rt = routines[i % routines.length];
      if (rt && !days[dayIdx].includes(rt.id)) {
        days[dayIdx].push(rt.id);
      }
    });
  }

  return {
    mode,
    days,
    rotationOrder: routines.map((r) => r.id),
    rotationCursor: 0,
  };
}

export function buildScheduleForImportedPlan(
  planRoutines: Routine[],
  daysPerWeek: number,
  mode: TrainingScheduleMode = 'fixed'
): WeeklyScheduleState {
  const days = createEmptyDaysMap();
  const safeDaysCount = Math.max(1, Math.min(7, daysPerWeek || planRoutines.length || 3));

  let usedExplicit = false;
  for (const rt of planRoutines) {
    const parsed = extractWeekdaysFromText(rt.scheduledDay || '');
    if (parsed.length > 0) {
      usedExplicit = true;
      for (const d of parsed) {
        if (!days[d].includes(rt.id)) days[d].push(rt.id);
      }
    }
  }

  if (!usedExplicit && planRoutines.length > 0) {
    const slots = DEFAULT_DAY_SLOTS[safeDaysCount] ?? [0, 2, 4];
    slots.forEach((dayIdx, idx) => {
      const rt = planRoutines[idx % planRoutines.length];
      if (rt && !days[dayIdx].includes(rt.id)) {
        days[dayIdx].push(rt.id);
      }
    });
  }

  return {
    mode,
    days,
    rotationOrder: planRoutines.map((r) => r.id),
    rotationCursor: 0,
  };
}

export function toggleRoutineOnDay(
  schedule: WeeklyScheduleState,
  dayIndex: WeekdayIndex,
  routineId: string
): WeeklyScheduleState {
  const current = schedule.days[dayIndex] ?? [];
  const exists = current.includes(routineId);
  const nextForDay = exists
    ? current.filter((id) => id !== routineId)
    : [...current, routineId];

  return {
    ...schedule,
    days: {
      ...schedule.days,
      [dayIndex]: nextForDay,
    },
  };
}

export function clearDaySchedule(
  schedule: WeeklyScheduleState,
  dayIndex: WeekdayIndex
): WeeklyScheduleState {
  return {
    ...schedule,
    days: {
      ...schedule.days,
      [dayIndex]: [],
    },
  };
}

export function sanitizeScheduleRoutines(
  schedule: WeeklyScheduleState,
  validRoutineIds: Set<string>
): WeeklyScheduleState {
  const nextDays = createEmptyDaysMap();
  for (const meta of WEEKDAY_META) {
    nextDays[meta.index] = (schedule.days[meta.index] ?? []).filter((id) =>
      validRoutineIds.has(id)
    );
  }
  const nextRotation = (schedule.rotationOrder ?? []).filter((id) =>
    validRoutineIds.has(id)
  );
  const nextCursor =
    nextRotation.length > 0
      ? ((schedule.rotationCursor % nextRotation.length) + nextRotation.length) %
        nextRotation.length
      : 0;
  return {
    ...schedule,
    days: nextDays,
    rotationOrder: nextRotation,
    rotationCursor: nextCursor,
  };
}

export function getScheduledRoutinesForWeekday(
  schedule: WeeklyScheduleState,
  routines: Routine[],
  dayIndex: WeekdayIndex
): Routine[] {
  const byId = new Map(routines.map((r) => [r.id, r]));
  if (schedule.mode === 'rotation') {
    const order = schedule.rotationOrder
      .map((id) => byId.get(id))
      .filter((r): r is Routine => Boolean(r));
    if (order.length === 0) return routines[0] ? [routines[0]] : [];
    const cursor =
      ((schedule.rotationCursor % order.length) + order.length) % order.length;
    return [order[cursor]];
  }
  return (schedule.days[dayIndex] ?? [])
    .map((id) => byId.get(id))
    .filter((r): r is Routine => Boolean(r));
}

export function getAssignedWeekdaysForRoutine(
  schedule: WeeklyScheduleState,
  routineId: string
): WeekdayIndex[] {
  return WEEKDAY_META.filter((m) =>
    (schedule.days[m.index] ?? []).includes(routineId)
  ).map((m) => m.index);
}

export function countPlannedWeeklyWorkouts(
  schedule: WeeklyScheduleState,
  validRoutineIds?: Set<string>
): number {
  if (schedule.mode === 'rotation') {
    const count = validRoutineIds
      ? schedule.rotationOrder.filter((id) => validRoutineIds.has(id)).length
      : schedule.rotationOrder.length;
    return Math.max(1, Math.min(7, count || 3));
  }
  let total = 0;
  for (const m of WEEKDAY_META) {
    const ids = schedule.days[m.index] ?? [];
    const valid = validRoutineIds
      ? ids.filter((id) => validRoutineIds.has(id))
      : ids;
    total += valid.length;
  }
  return total;
}

export function computeScheduledWeeklyMuscleVolume(
  schedule: WeeklyScheduleState,
  routines: Routine[],
  libraryById?: Map<string, ExerciseLibraryItem>
): {
  totalSets: number;
  byMuscle: Array<{ muscleGroup: MuscleGroup; sets: number }>;
  anatomicalLoad: Partial<Record<AnatomicalMuscleSlug, number>>;
} {
  const byId = new Map(routines.map((r) => [r.id, r]));
  const plannedRoutines: Routine[] = [];

  if (schedule.mode === 'rotation') {
    for (const id of schedule.rotationOrder) {
      const rt = byId.get(id);
      if (rt) plannedRoutines.push(rt);
    }
  } else {
    for (const m of WEEKDAY_META) {
      for (const id of schedule.days[m.index] ?? []) {
        const rt = byId.get(id);
        if (rt) plannedRoutines.push(rt);
      }
    }
  }

  const muscleTotals = new Map<MuscleGroup, number>();
  const flatExercises: Array<{
    exerciseId: string;
    muscleGroup: MuscleGroup;
    setsCount: number;
  }> = [];
  let totalSets = 0;

  for (const rt of plannedRoutines) {
    for (const ex of rt.exercises) {
      totalSets += ex.targetSets;
      muscleTotals.set(
        ex.muscleGroup,
        (muscleTotals.get(ex.muscleGroup) ?? 0) + ex.targetSets
      );
      flatExercises.push({
        exerciseId: ex.exerciseId,
        muscleGroup: ex.muscleGroup,
        setsCount: ex.targetSets,
      });
    }
  }

  const byMuscle = Array.from(muscleTotals.entries())
    .map(([muscleGroup, sets]) => ({ muscleGroup, sets }))
    .sort((a, b) => b.sets - a.sets);

  const anatomicalLoad = computeAnatomicalLoadForExercises(
    flatExercises,
    libraryById
  );

  return { totalSets, byMuscle, anatomicalLoad };
}


