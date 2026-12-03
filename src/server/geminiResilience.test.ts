import test from 'node:test';
import assert from 'node:assert/strict';
import {
  classifyGeminiError,
  isTransientGeminiError,
  runWithModelFallback,
  STRUCTURED_TEXT_MODEL_CHAIN,
} from './geminiResilience';

const HIGH_DEMAND_503 = new Error(
  '{"error":{"code":503,"message":"This model is currently experiencing high demand. Spikes in demand are usually temporary. Please try again later.","status":"UNAVAILABLE"}}'
);

test('detects 503 UNAVAILABLE high demand and timeouts as transient errors', () => {
  assert.equal(isTransientGeminiError(HIGH_DEMAND_503), true);
  assert.equal(isTransientGeminiError(new Error('ATTEMPT_TIMEOUT after 20000ms')), true);
  assert.equal(isTransientGeminiError(new Error('429 RESOURCE_EXHAUSTED')), true);
  assert.equal(isTransientGeminiError(new Error('API_KEY_INVALID')), false);
  assert.equal(isTransientGeminiError(new Error('GEMINI_API_KEY_MISSING')), false);
});

test('fails over immediately to secondary active Gemini model on 503 without extra delay', async () => {
  const calls: string[] = [];
  const delays: number[] = [];

  const result = await runWithModelFallback(
    async (spec) => {
      calls.push(spec.model);
      if (spec.model === 'gemini-4-hydrogen') {
        throw HIGH_DEMAND_503;
      }
      return { ok: true, model: spec.model };
    },
    {
      rounds: 2,
      baseDelayMs: 100,
      attemptTimeoutMs: 5000,
      sleepFn: async (ms) => {
        delays.push(ms);
      },
    }
  );

  assert.deepEqual(result, { ok: true, model: 'gemini-3.1-flash-lite' });
  assert.deepEqual(calls, ['gemini-4-hydrogen', 'gemini-3.1-flash-lite']);
  assert.deepEqual(delays, []);
});

test('retries a second round with backoff when all models transiently fail on round 1', async () => {
  let count = 0;
  const delays: number[] = [];

  const result = await runWithModelFallback(
    async (spec) => {
      count += 1;
      if (count <= 2) {
        throw HIGH_DEMAND_503;
      }
      return { ok: true, model: spec.model, count };
    },
    {
      rounds: 2,
      baseDelayMs: 150,
      attemptTimeoutMs: 5000,
      sleepFn: async (ms) => {
        delays.push(ms);
      },
    }
  );

  assert.deepEqual(result, { ok: true, model: 'gemini-4-hydrogen', count: 3 });
  assert.deepEqual(delays, [150]);
});

test('does not retry non-transient auth errors', async () => {
  const calls: string[] = [];
  await assert.rejects(
    () =>
      runWithModelFallback(
        async (spec) => {
          calls.push(spec.model);
          throw new Error('API_KEY_INVALID');
        },
        {
          rounds: 2,
          attemptTimeoutMs: 5000,
          sleepFn: async () => {},
        }
      ),
    /API_KEY_INVALID/
  );
  assert.deepEqual(calls, [STRUCTURED_TEXT_MODEL_CHAIN[0].model]);
});

test('classifies 503 UNAVAILABLE into friendly Spanish message without raw JSON or HTTP 503', () => {
  const payload = classifyGeminiError(HIGH_DEMAND_503);
  assert.equal(payload.httpStatus, 429);
  assert.equal(payload.code, 'MODEL_OVERLOADED');
  assert.equal(payload.error.includes('{"error"'), false);
  assert.equal(payload.error.toLowerCase().includes('alta demanda'), true);
});

test('sanitizes raw JSON error wrappers in generic 500 responses', () => {
  const payload = classifyGeminiError(
    new Error('{"error":{"code":500,"message":"Backend timeout"}}')
  );
  assert.equal(payload.httpStatus, 500);
  assert.equal(payload.error.includes('{"error"'), false);
  assert.equal(payload.error.includes('Backend timeout'), true);
});
