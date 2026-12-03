export interface GeminiErrorPayload {
  httpStatus: number;
  code: string;
  error: string;
}

export interface ModelAttemptSpec {
  model: string;
  useLowThinking: boolean;
}

export const STRUCTURED_TEXT_MODEL_CHAIN: ModelAttemptSpec[] = [
  { model: 'gemini-4-hydrogen', useLowThinking: true },
  { model: 'gemini-3.1-flash-lite', useLowThinking: false },
];

export function extractErrorMessage(err: unknown): string {
  if (err instanceof Error) return err.message;
  return String(err ?? 'Unknown error');
}

export function extractErrorStatus(err: unknown): number | null {
  if (typeof err === 'object' && err !== null && 'status' in err) {
    const val = (err as { status?: unknown }).status;
    if (typeof val === 'number' && Number.isFinite(val)) return val;
  }
  const msg = extractErrorMessage(err);
  const codeMatch = msg.match(/"code"\s*:\s*(\d{3})/);
  if (codeMatch) return Number(codeMatch[1]);
  return null;
}

export function isTransientGeminiError(err: unknown): boolean {
  const status = extractErrorStatus(err);
  if (status === 429 || status === 500 || status === 502 || status === 503 || status === 504) {
    return true;
  }
  const msg = extractErrorMessage(err).toLowerCase();
  return (
    msg.includes('503') ||
    msg.includes('unavailable') ||
    msg.includes('high demand') ||
    msg.includes('overloaded') ||
    msg.includes('temporarily unavailable') ||
    msg.includes('resource_exhausted') ||
    msg.includes('429') ||
    msg.includes('attempt_timeout') ||
    msg.includes('timed out') ||
    msg.includes('econnreset') ||
    msg.includes('etimedout') ||
    msg.includes('fetch failed') ||
    msg.includes('socket hang up')
  );
}

export function sanitizeRawErrorMessage(raw: string): string {
  const trimmed = raw.trim();
  const jsonStart = trimmed.indexOf('{');
  if (jsonStart !== -1) {
    try {
      const parsed = JSON.parse(trimmed.slice(jsonStart)) as {
        error?: { message?: string };
        message?: string;
      };
      const inner = parsed?.error?.message ?? parsed?.message;
      if (typeof inner === 'string' && inner.trim()) {
        return inner.trim();
      }
    } catch {
      // Not valid JSON; continue with plain string cleanup
    }
  }
  return trimmed;
}

export function classifyGeminiError(err: unknown): GeminiErrorPayload {
  const rawMessage = extractErrorMessage(err);
  const lower = rawMessage.toLowerCase();
  const status = extractErrorStatus(err);

  if (rawMessage === 'GEMINI_API_KEY_MISSING') {
    // Use 400 (never 403/503) so reverse proxies do not replace JSON with HTML error pages.
    return {
      httpStatus: 400,
      code: 'GEMINI_API_KEY_MISSING',
      error:
        'Falta configurar una clave válida en GEMINI_API_KEY. Abre el panel Settings > Secrets para seleccionar o añadir tu clave de Gemini y vuelve a intentarlo.',
    };
  }

  if (
    rawMessage.includes('PERMISSION_DENIED') ||
    rawMessage.includes('API_KEY_INVALID') ||
    lower.includes('api key not valid') ||
    status === 403
  ) {
    return {
      httpStatus: 400,
      code: 'API_KEY_INVALID',
      error:
        'La clave de Gemini no es válida o no tiene permisos. Revisa o selecciona tu clave en Settings > Secrets y vuelve a intentarlo.',
    };
  }

  if (
    status === 503 ||
    lower.includes('503') ||
    lower.includes('unavailable') ||
    lower.includes('high demand') ||
    lower.includes('overloaded') ||
    lower.includes('attempt_timeout')
  ) {
    // Return 429 rather than 503 so reverse proxies preserve our JSON payload.
    return {
      httpStatus: 429,
      code: 'MODEL_OVERLOADED',
      error:
        'El servicio de IA tiene alta demanda temporal en este momento. Espera unos segundos y vuelve a intentarlo.',
    };
  }

  if (status === 429 || rawMessage.includes('RESOURCE_EXHAUSTED') || lower.includes('429')) {
    return {
      httpStatus: 429,
      code: 'RESOURCE_EXHAUSTED',
      error:
        'Se alcanzó temporalmente el límite de solicitudes de la IA. Espera unos segundos o revisa tu clave en Settings > Secrets.',
    };
  }

  const cleaned = sanitizeRawErrorMessage(rawMessage);
  return {
    httpStatus: 500,
    code: 'GEMINI_ERROR',
    error: `No se pudo completar la consulta con la IA de entrenamiento (${cleaned}). Inténtalo nuevamente en unos segundos.`,
  };
}

async function withTimeout<T>(promise: Promise<T>, timeoutMs: number): Promise<T> {
  if (timeoutMs <= 0) return promise;
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      promise,
      new Promise<never>((_, reject) => {
        timer = setTimeout(() => {
          reject(new Error(`ATTEMPT_TIMEOUT after ${timeoutMs}ms`));
        }, timeoutMs);
      }),
    ]);
  } finally {
    if (timer !== undefined) clearTimeout(timer);
  }
}

export async function runWithModelFallback<T>(
  invoke: (spec: ModelAttemptSpec) => Promise<T>,
  options?: {
    chain?: ModelAttemptSpec[];
    rounds?: number;
    baseDelayMs?: number;
    attemptTimeoutMs?: number;
    sleepFn?: (ms: number) => Promise<void>;
  }
): Promise<T> {
  const chain = options?.chain ?? STRUCTURED_TEXT_MODEL_CHAIN;
  const rounds = options?.rounds ?? 2;
  const baseDelayMs = options?.baseDelayMs ?? 750;
  const attemptTimeoutMs = options?.attemptTimeoutMs ?? 20_000;
  const sleepFn =
    options?.sleepFn ??
    ((ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms)));

  let lastError: unknown;

  for (let round = 1; round <= rounds; round += 1) {
    for (let mIdx = 0; mIdx < chain.length; mIdx += 1) {
      const spec = chain[mIdx];
      try {
        return await withTimeout(invoke(spec), attemptTimeoutMs);
      } catch (err) {
        lastError = err;
        if (!isTransientGeminiError(err)) {
          throw err;
        }
        // On transient error, fail over to the next model immediately within the round.
      }
    }

    if (round < rounds) {
      await sleepFn(baseDelayMs * round);
    }
  }

  throw lastError;
}
