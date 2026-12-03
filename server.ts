import 'dotenv/config';
import express from 'express';
import fs from 'fs';
import http from 'http';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI, ThinkingLevel, Type, type Schema } from '@google/genai';
import {
  classifyGeminiError,
  runWithModelFallback,
} from './src/server/geminiResilience.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const isProd = process.env.NODE_ENV === 'production';

function resolveServerPort(): number {
  const portFlagIdx = process.argv.indexOf('--port');
  if (portFlagIdx !== -1 && process.argv[portFlagIdx + 1]) {
    const cliPort = Number(process.argv[portFlagIdx + 1]);
    if (Number.isFinite(cliPort) && cliPort > 0) return cliPort;
  }
  const envPort = Number(process.env.PORT);
  const nginxPort = Number(process.env.NGINX_PORT);
  const defaultAppPort = Number(process.env.DEFAULT_APP_PORT) || 3000;
  // Never collide with nginx's reverse proxy port in dev environments
  if (!isProd && Number.isFinite(envPort) && envPort > 0 && envPort === nginxPort) {
    return defaultAppPort;
  }
  return Number.isFinite(envPort) && envPort > 0 ? envPort : defaultAppPort;
}

const PORT = resolveServerPort();

function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    throw new Error('GEMINI_API_KEY_MISSING');
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function parseModelJson<T = Record<string, unknown>>(rawText: string | undefined): T {
  const cleaned = (rawText ?? '{}')
    .trim()
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();
  return JSON.parse(cleaned || '{}') as T;
}

async function generateStructuredJson(
  ai: GoogleGenAI,
  prompt: string,
  responseSchema: Schema
) {
  return runWithModelFallback(
    async (spec) => {
      const response = await ai.models.generateContent({
        model: spec.model,
        contents: prompt,
        config: {
          ...(spec.useLowThinking
            ? { thinkingConfig: { thinkingLevel: ThinkingLevel.LOW } }
            : {}),
          responseMimeType: 'application/json',
          responseSchema,
        },
      });
      return parseModelJson(response.text);
    },
    { rounds: 2, baseDelayMs: 750, attemptTimeoutMs: 20_000 }
  );
}

function handleGeminiError(res: express.Response, err: unknown) {
  const payload = classifyGeminiError(err);
  res.status(payload.httpStatus).json({
    code: payload.code,
    error: payload.error,
  });
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '1mb' }));

  // 1. AI Routine Builder ("Crear rutina con IA" — openGym Coach Intake flow)
  app.post('/api/opengym/ai-routine', async (req, res) => {
    try {
      const {
        goal,
        experience,
        daysPerWeek,
        sessionMinutes,
        equipment,
        limitations,
        notes,
        candidates,
      } = req.body ?? {};

      if (!goal || !experience || !Array.isArray(candidates) || candidates.length === 0) {
        res.status(400).json({
          error: 'Faltan parámetros del cuestionario o ejercicios candidatos para crear la rutina.',
        });
        return;
      }

      const ai = getGeminiClient();
      const safeCandidates = candidates
        .slice(0, 48)
        .map(
          (c: Record<string, unknown>) =>
            `${String(c.id ?? '')} | ${String(c.name ?? '')} | ${String(c.muscleGroup ?? '')} | ${String(c.equipment ?? '')}`
        )
        .join('\n');

      const prompt = [
        'Eres el entrenador de fuerza y acondicionamiento de OpenGym. Responde SIEMPRE en español natural y claro.',
        `Perfil del atleta:`,
        `- Objetivo principal: ${String(goal)}`,
        `- Experiencia: ${String(experience)}`,
        `- Días por semana: ${Number(daysPerWeek) || 3}`,
        `- Duración por sesión: ${Number(sessionMinutes) || 50} minutos`,
        `- Equipamiento disponible: ${Array.isArray(equipment) && equipment.length ? equipment.join(', ') : 'Todo el gimnasio'}`,
        `- Limitaciones o lesiones: ${limitations ? String(limitations) : 'Ninguna'}`,
        `- Preferencias / notas adicionales: ${notes ? String(notes) : 'Sin preferencias especiales'}`,
        '',
        'REGLAS ESTRICTAS:',
        '1. Diseña un plan semanal equilibrado con exactamente la cantidad de días solicitada (entre 2 y 6 sesiones).',
        '2. CADA ejercicio debe usar EXCLUSIVAMENTE un `exerciseId` presente en la lista inferior (primera columna antes de |).',
        '3. Incluye entre 4 y 6 ejercicios por sesión adecuados a la duración solicitada.',
        '4. Respeta las limitaciones/lesiones evitando ejercicios que agraven la molestia.',
        '5. Sugiere cargas iniciales realistas en kg (0 si es peso corporal o banda elástica).',
        '',
        'Lista de ejercicios candidatos de openGym (id | nombre | músculo | equipo):',
        safeCandidates,
      ].join('\n');

      const parsed = await generateStructuredJson(ai, prompt, {
        type: Type.OBJECT,
        properties: {
          planTitle: { type: Type.STRING, description: 'Título corto y motivador del plan en español' },
          summary: { type: Type.STRING, description: 'Resumen de 2 frases explicando la lógica del plan y cómo progresar' },
          calibrationTips: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
            description: '3 consejos breves para calibrar cargas y RPE en la primera semana',
          },
          routines: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                name: { type: Type.STRING },
                split: {
                  type: Type.STRING,
                  description: 'Debe ser uno de: Empuje, Tirón, Pierna, Torso, Full Body, Core',
                },
                scheduledDay: { type: Type.STRING, description: 'Ej. Lunes, Miércoles, Día 1' },
                estimatedMinutes: { type: Type.INTEGER },
                intensity: {
                  type: Type.STRING,
                  description: 'Debe ser uno de: Alta, Media, Recuperación',
                },
                notes: { type: Type.STRING },
                exercises: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      exerciseId: { type: Type.STRING },
                      targetSets: { type: Type.INTEGER },
                      targetReps: { type: Type.STRING },
                      suggestedWeightKg: { type: Type.NUMBER },
                      restSeconds: { type: Type.INTEGER },
                    },
                    required: [
                      'exerciseId',
                      'targetSets',
                      'targetReps',
                      'suggestedWeightKg',
                      'restSeconds',
                    ],
                  },
                },
              },
              required: [
                'name',
                'split',
                'scheduledDay',
                'estimatedMinutes',
                'intensity',
                'notes',
                'exercises',
              ],
            },
          },
        },
        required: ['planTitle', 'summary', 'calibrationTips', 'routines'],
      });
      res.json(parsed);
    } catch (err) {
      handleGeminiError(res, err);
    }
  });

  // 2. AI Exercise Calibration ("Calibrar ejercicio con IA")
  app.post('/api/opengym/ai-calibrate', async (req, res) => {
    try {
      const {
        exerciseName,
        muscleGroup,
        target,
        equipment,
        bodyWeightKg,
        experience,
        goal,
        currentBestWeightKg,
        currentBestReps,
        discomfortNotes,
      } = req.body ?? {};

      if (!exerciseName) {
        res.status(400).json({ error: 'Falta el nombre del ejercicio a calibrar.' });
        return;
      }

      const ai = getGeminiClient();
      const prompt = [
        'Eres un especialista en biomecánica y calibración de cargas de OpenGym. Responde SIEMPRE en español claro, cercano y práctico.',
        `Ejercicio a calibrar: ${String(exerciseName)}`,
        `- Grupo muscular: ${String(muscleGroup ?? 'General')} (Objetivo: ${String(target ?? 'General')})`,
        `- Equipamiento: ${String(equipment ?? 'Libre')}`,
        `- Peso corporal del atleta: ${Number(bodyWeightKg) || 75} kg`,
        `- Nivel de experiencia: ${String(experience ?? 'Intermedio')}`,
        `- Objetivo de entrenamiento: ${String(goal ?? 'Hipertrofia')}`,
        currentBestWeightKg
          ? `- Marca reciente conocida: ${Number(currentBestWeightKg)} kg × ${Number(currentBestReps) || 8} reps`
          : '- Sin marca previa registrada en este ejercicio (calibración inicial segura)',
        `- Molestias o limitaciones articulares: ${discomfortNotes ? String(discomfortNotes) : 'Ninguna'}`,
        '',
        'Calcula la calibración exacta de carga, rampa de calentamiento (2 a 3 series de aproximación), tempo, claves técnicas de ejecución, errores comunes a evitar y regla de progresión.',
        'Si es un ejercicio de peso corporal puro sin lastre, usa 0 kg para el peso recomendado y enfócate en repeticiones, tempo y progresión técnica.',
      ].join('\n');

      const parsed = await generateStructuredJson(ai, prompt, {
        type: Type.OBJECT,
        properties: {
          recommendedWeightKg: { type: Type.NUMBER },
          recommendedSets: { type: Type.INTEGER },
          recommendedReps: { type: Type.STRING },
          targetRpe: { type: Type.NUMBER },
          tempo: { type: Type.STRING, description: 'Ej. 3-1-1-0 (excéntrica-pausa-concéntrica-arriba)' },
          restSeconds: { type: Type.INTEGER },
          warmupRamp: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                label: { type: Type.STRING },
                weightKg: { type: Type.NUMBER },
                reps: { type: Type.STRING },
              },
              required: ['label', 'weightKg', 'reps'],
            },
          },
          techniqueCues: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
          },
          commonMistakes: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
          },
          progressionRule: { type: Type.STRING },
          adaptationNote: { type: Type.STRING },
        },
        required: [
          'recommendedWeightKg',
          'recommendedSets',
          'recommendedReps',
          'targetRpe',
          'tempo',
          'restSeconds',
          'warmupRamp',
          'techniqueCues',
          'commonMistakes',
          'progressionRule',
          'adaptationNote',
        ],
      });
      res.json(parsed);
    } catch (err) {
      handleGeminiError(res, err);
    }
  });

  // Mount Vite middleware in dev or serve built dist in production
  app.get('/api/health', (_req, res) => {
    res.json({ ok: true });
  });

  const httpServer = http.createServer(app);
  let viteClose: (() => Promise<void>) | null = null;

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const disableHmr = process.env.DISABLE_HMR === 'true';
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: disableHmr ? false : { server: httpServer },
        ws: disableHmr ? false : undefined,
        watch: disableHmr ? null : {},
      },
      appType: 'spa',
    });
    viteClose = () => vite.close();
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      const indexFile = path.join(distDir, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Build not found');
      }
    });
  }

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`OpenGym server running on http://0.0.0.0:${PORT}`);
  });

  const shutdown = () => {
    httpServer.close(() => {
      if (viteClose) {
        viteClose().finally(() => process.exit(0));
      } else {
        process.exit(0);
      }
    });
  };
  process.once('SIGTERM', shutdown);
  process.once('SIGINT', shutdown);
}

startServer().catch((err) => {
  console.error('Failed to start OpenGym server:', err);
  process.exit(1);
});
