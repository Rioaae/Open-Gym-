import test from 'node:test';
import assert from 'node:assert/strict';
import {
  calculateEstimated1RM,
  calculatePlateLoading,
  calculateSessionVolume,
  compute1RMPercentages,
  computeActivityHeatmap,
  computeAnatomicalLoadForExercises,
  computeDashboardMetrics,
  computeMuscleVolumeMap,
  computePersonalRecords,
  computeStructuralBalance,
  computeWarmupRamp,
  computeWeeklyActivity,
  createActiveSessionFromRoutine,
  filterExerciseLibrary,
  filterExercisesByAnatomicalMuscles,
  buildScheduleForImportedPlan,
  clearDaySchedule,
  computeScheduledWeeklyMuscleVolume,
  countPlannedWeeklyWorkouts,
  createDefaultWeeklySchedule,
  filterRoutines,
  finalizeActiveSession,
  formatDuration,
  getAssignedWeekdaysForRoutine,
  getScheduledRoutinesForWeekday,
  parseApiJsonResponse,
  toggleRoutineOnDay,
  validateBodyMetricDraft,
  validateRoutineDraft,
} from './opengymLogic';
import { CORE_EXERCISES_ES, INITIAL_ROUTINES } from './opengymData';
import { WorkoutSession } from './types';

test('calculateEstimated1RM computes Epley formula rounded to 0.5 kg', () => {
  assert.equal(calculateEstimated1RM(100, 1), 100);
  assert.equal(calculateEstimated1RM(100, 6), 120);
  assert.equal(calculateEstimated1RM(85, 6), 102);
  assert.equal(calculateEstimated1RM(0, 10), 0);
});

test('calculatePlateLoading splits Olympic and EZ bar weights accurately', () => {
  const olympic100 = calculatePlateLoading(100, 'olympic');
  assert.equal(olympic100.barWeightKg, 20);
  assert.equal(olympic100.perSideKg, 40);
  assert.deepEqual(olympic100.platesPerSide, [25, 15]);
  assert.equal(olympic100.totalLoadedKg, 100);
  assert.equal(olympic100.remainderKg, 0);

  const ez35 = calculatePlateLoading(35, 'ez');
  assert.equal(ez35.barWeightKg, 10);
  assert.deepEqual(ez35.platesPerSide, [10, 2.5]);
  assert.equal(ez35.totalLoadedKg, 35);
});

test('warm-up sets are excluded from working volume and PR calculation', () => {
  const active = createActiveSessionFromRoutine(INITIAL_ROUTINES[0], '2026-12-02T10:00:00.000Z');
  active.exercises[0].sets[0] = {
    id: 'w1',
    type: 'warmup',
    weightKg: 60,
    reps: 10,
    rpe: 6,
    completed: true,
  };
  active.exercises[0].sets[1] = {
    id: 'n1',
    type: 'normal',
    weightKg: 80,
    reps: 8,
    rpe: 8,
    completed: true,
  };

  assert.equal(calculateSessionVolume(active.exercises, true, false), 640);
  assert.equal(calculateSessionVolume(active.exercises, true, true), 1240);
});

test('finalizeActiveSession detects new personal records accurately', () => {
  const history: WorkoutSession[] = [
    {
      id: 'ws-prev',
      routineId: 'rt-push-a',
      routineName: 'Empuje A',
      split: 'Empuje',
      date: '2026-11-28',
      completedAt: '2026-11-28T18:00:00.000Z',
      durationMinutes: 50,
      totalVolumeKg: 2400,
      completedSets: 4,
      prsAchieved: 0,
      exercises: [
        {
          id: 'ex-1',
          exerciseId: '0025',
          name: 'Press de banca con barra',
          muscleGroup: 'Pecho',
          targetReps: '6-8',
          restSeconds: 120,
          sets: [{ id: 's1', type: 'normal', weightKg: 80, reps: 6, rpe: 8, completed: true }],
        },
      ],
    },
  ];

  const active = createActiveSessionFromRoutine(INITIAL_ROUTINES[0], '2026-12-02T10:00:00.000Z');
  active.elapsedSeconds = 2400;
  active.exercises[0].sets[0] = {
    id: 'ns1',
    type: 'normal',
    weightKg: 90,
    reps: 6,
    rpe: 9,
    completed: true,
  };

  const { session, newPrExercises } = finalizeActiveSession(
    active,
    history,
    '2026-12-02T10:40:00.000Z'
  );

  assert.equal(session.durationMinutes, 40);
  assert.equal(session.totalVolumeKg, 540);
  assert.equal(session.prsAchieved, 1);
  assert.deepEqual(newPrExercises, ['Press de banca con barra']);

  const updatedPrs = computePersonalRecords([session, ...history]);
  assert.equal(updatedPrs[0].exerciseId, '0025');
  assert.equal(updatedPrs[0].bestWeightKg, 90);
});

test('computeStructuralBalance evaluates Poliquin ratios against bench anchor', () => {
  const prs = [
    { exerciseId: '0025', exerciseName: 'Press de banca con barra', muscleGroup: 'Pecho' as const, bestWeightKg: 100, repsAtBest: 1, estimated1RM: 100, achievedDate: '2026-12-01' },
    { exerciseId: '0047', exerciseName: 'Press de banca inclinado con barra', muscleGroup: 'Pecho' as const, bestWeightKg: 92, repsAtBest: 1, estimated1RM: 92, achievedDate: '2026-12-01' },
    { exerciseId: '0091', exerciseName: 'Press militar sentado con barra', muscleGroup: 'Hombros' as const, bestWeightKg: 55, repsAtBest: 1, estimated1RM: 55, achievedDate: '2026-12-01' },
  ];
  const balance = computeStructuralBalance(prs, 'poliquin', 78);
  const incline = balance.find((b) => b.id === 'incline');
  const ohp = balance.find((b) => b.id === 'ohp');
  assert.equal(incline?.status, 'equilibrado');
  assert.equal(ohp?.status, 'debil');
});

test('computeMuscleVolumeMap and computeActivityHeatmap aggregate recovery and 12-week grid', () => {
  const ref = new Date('2026-12-02T18:00:00.000Z');
  const sampleHistory: WorkoutSession[] = [
    {
      id: 'w1',
      routineId: null,
      routineName: 'Empuje',
      split: 'Empuje',
      date: '2026-12-02',
      completedAt: '2026-12-02T12:00:00.000Z',
      durationMinutes: 50,
      totalVolumeKg: 6000,
      completedSets: 4,
      prsAchieved: 1,
      exercises: [
        {
          id: 'e1',
          exerciseId: '0025',
          name: 'Press de banca con barra',
          muscleGroup: 'Pecho',
          targetReps: '6-8',
          restSeconds: 120,
          sets: [{ id: 's1', type: 'normal', weightKg: 80, reps: 8, rpe: 8, completed: true }],
        },
      ],
    },
  ];

  const muscles = computeMuscleVolumeMap(sampleHistory, ref);
  const chest = muscles.find((m) => m.muscleGroup === 'Pecho');
  assert.equal(chest?.status, 'recuperando');
  assert.equal(chest?.setsLast7Days, 1);

  const heatmap = computeActivityHeatmap(sampleHistory, 12, ref);
  assert.equal(heatmap.length, 84);
  assert.equal(heatmap[83].intensityLevel, 3);
});

test('compute1RMPercentages and filterExerciseLibrary work accurately', () => {
  const pcts = compute1RMPercentages(100);
  assert.equal(pcts[0].weightKg, 100);
  assert.equal(pcts[3].percent, 85);
  assert.equal(pcts[3].weightKg, 85);

  const benchOnly = filterExerciseLibrary(CORE_EXERCISES_ES, {
    query: 'banca',
    muscleGroup: 'Pecho',
    equipment: 'Barra',
    category: 'Todas',
    onlyWithInstructions: true,
  });
  assert.ok(benchOnly.length >= 2);
});

test('dashboard metrics, routine filters, validation, and duration formatting', () => {
  const ref = new Date(2026, 11, 2);
  const weekly = computeWeeklyActivity([], ref);
  assert.equal(weekly.length, 7);
  const metrics = computeDashboardMetrics([], 5, ref);
  assert.equal(metrics.sessionsThisWeek, 0);
  assert.equal(filterRoutines(INITIAL_ROUTINES, 'sentadilla', 'Todas').length, 1);
  assert.ok(
    validateRoutineDraft({
      name: 'A',
      split: 'Empuje',
      scheduledDay: '',
      estimatedMinutes: 5,
      intensity: 'Alta',
      notes: '',
      exercises: [],
    }).name
  );
  assert.ok(
    validateBodyMetricDraft({
      date: '',
      weightKg: '10',
      bodyFatPct: '',
      waistCm: '',
      notes: '',
    }).weightKg
  );
  assert.equal(formatDuration(90), '01:30');
});

test('computeWarmupRamp, anatomical filters, venue/gender filters, and duration heatmap', () => {
  const ramp = computeWarmupRamp(100, 20);
  assert.equal(ramp.length, 4);
  assert.equal(ramp[0].weightKg, 20);
  assert.equal(ramp[1].weightKg, 55);
  assert.equal(ramp[2].weightKg, 75);
  assert.equal(ramp[3].weightKg, 87.5);

  const mockLib = [
    {
      id: '0001',
      name: 'Flexiones',
      muscleGroup: 'Pecho' as const,
      target: 'Pectoral',
      bodyPart: 'Pecho',
      equipment: 'Peso Corporal',
      category: 'Fuerza',
      venue: 'no_equipment' as const,
      gender: 'unisex' as const,
      primaryMuscles: ['chest' as const],
      muscles: ['chest' as const, 'triceps' as const],
      secondaryMuscles: ['Tríceps'],
      instructions: [],
    },
    {
      id: '0002',
      name: 'Press con barra',
      muscleGroup: 'Pecho' as const,
      target: 'Pectoral',
      bodyPart: 'Pecho',
      equipment: 'Barra',
      category: 'Fuerza',
      venue: 'gym' as const,
      gender: 'male' as const,
      primaryMuscles: ['chest' as const],
      muscles: ['chest' as const, 'front-delts' as const],
      secondaryMuscles: ['Hombros'],
      instructions: [],
    },
  ];

  assert.equal(
    filterExerciseLibrary(mockLib, {
      query: '',
      muscleGroup: 'Todos',
      equipment: 'Todos',
      category: 'Todas',
      onlyWithInstructions: false,
      venueFilter: 'no_gym',
    }).length,
    1
  );

  assert.equal(
    filterExerciseLibrary(mockLib, {
      query: '',
      muscleGroup: 'Todos',
      equipment: 'Todos',
      category: 'Todas',
      onlyWithInstructions: false,
      genderFilter: 'male',
    }).length,
    1
  );

  assert.equal(
    filterExercisesByAnatomicalMuscles(mockLib, ['chest', 'triceps'], 'all').length,
    1
  );
  assert.equal(
    filterExercisesByAnatomicalMuscles(mockLib, ['triceps', 'front-delts'], 'any').length,
    2
  );

  const libMap = new Map(mockLib.map((x) => [x.id, x]));
  const load = computeAnatomicalLoadForExercises(
    [{ exerciseId: '0001', muscleGroup: 'Pecho', setsCount: 4 }],
    libMap
  );
  assert.equal(load.chest, 4);
  assert.ok((load.triceps ?? 0) > 0);

  const ref = new Date(2026, 11, 2);
  const durHeatmap = computeActivityHeatmap(
    [
      {
        id: 'd1',
        routineId: null,
        routineName: 'Largo',
        split: 'Full Body',
        date: '2026-12-02',
        completedAt: '2026-12-02T12:00:00.000Z',
        durationMinutes: 80,
        totalVolumeKg: 1000,
        completedSets: 4,
        prsAchieved: 0,
        exercises: [],
      },
    ],
    52,
    ref,
    'duration'
  );
  assert.equal(durHeatmap.length, 364);
  assert.equal(durHeatmap[363].intensityLevel, 4);
  assert.equal(durHeatmap[363].durationMinutes, 80);
});

test('parseApiJsonResponse handles JSON payloads, API errors, and HTML proxy pages cleanly', () => {
  const okData = parseApiJsonResponse<{ ok: boolean }>('{"ok":true}', 200, true, 'fallback');
  assert.equal(okData.ok, true);

  assert.throws(
    () =>
      parseApiJsonResponse(
        '{"error":"Falta GEMINI_API_KEY en Settings > Secrets."}',
        400,
        false,
        'fallback'
      ),
    /Settings > Secrets/
  );

  assert.throws(
    () =>
      parseApiJsonResponse(
        '<html><head><title>403 Forbidden</title></head><body><h1>403 Forbidden</h1></body></html>',
        403,
        false,
        'fallback'
      ),
    /Settings > Secrets/
  );

  assert.throws(
    () =>
      parseApiJsonResponse(
        '<html><head><title>504 Gateway Time-out</title></head></html>',
        504,
        false,
        'fallback'
      ),
    /tardó demasiado/
  );
});

test('weekly schedule supports fixed days, multi-routine per day, rest days, rotation, and weekly volume', () => {
  let sched = createDefaultWeeklySchedule(INITIAL_ROUTINES, 'fixed');
  // INITIAL_ROUTINES[0] is "Lunes · Jueves" -> days 0 and 3
  assert.ok(sched.days[0].includes(INITIAL_ROUTINES[0].id));
  assert.ok(sched.days[3].includes(INITIAL_ROUTINES[0].id));

  // Assign a second routine onto Monday (two routines on one day)
  sched = toggleRoutineOnDay(sched, 0, INITIAL_ROUTINES[1].id);
  const mondayRoutines = getScheduledRoutinesForWeekday(sched, INITIAL_ROUTINES, 0);
  assert.equal(mondayRoutines.length, 2);

  // Mark Tuesday as rest day
  sched = clearDaySchedule(sched, 1);
  assert.equal(getScheduledRoutinesForWeekday(sched, INITIAL_ROUTINES, 1).length, 0);

  // Check reverse lookup of assigned weekdays for routine 0
  const r0Days = getAssignedWeekdaysForRoutine(sched, INITIAL_ROUTINES[0].id);
  assert.deepEqual(r0Days, [0, 3]);

  // Planned weekly muscle volume sums across scheduled routines
  const vol = computeScheduledWeeklyMuscleVolume(sched, INITIAL_ROUTINES);
  assert.ok(vol.totalSets > 0);
  assert.ok(vol.byMuscle.length > 0);
  assert.ok(countPlannedWeeklyWorkouts(sched) >= 2);

  // Imported plan auto-distributes across week and works in rotation mode
  const imported = buildScheduleForImportedPlan(INITIAL_ROUTINES.slice(0, 2), 3, 'rotation');
  assert.equal(imported.mode, 'rotation');
  assert.equal(getScheduledRoutinesForWeekday(imported, INITIAL_ROUTINES, 2)[0].id, INITIAL_ROUTINES[0].id);
});


