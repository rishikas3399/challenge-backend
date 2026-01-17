// utils/circuitBreaker.js

const WINDOW_MS = 30_000;          // 30 seconds
const FAILURE_THRESHOLD = 3;       // 3 failures within the window
const BASE_BACKOFF_MS = 5_000;     // initial backoff (5s)
const MAX_BACKOFF_MS = 30_000;     // cap backoff (30s)

const state = {
  mode: 'CLOSED',        // CLOSED | OPEN | HALF_OPEN
  failures: [],          // timestamps (ms)
  nextTryAt: 0,          // when OPEN can move to HALF_OPEN
  backoffMs: BASE_BACKOFF_MS,
  halfOpenInFlight: false
};

function pruneFailures(now) {
  state.failures = state.failures.filter((t) => now - t <= WINDOW_MS);
}

function canRequest() {
  const now = Date.now();

  if (state.mode === 'OPEN') {
    if (now >= state.nextTryAt) {
      state.mode = 'HALF_OPEN';
      state.halfOpenInFlight = false;
      return true;
    }
    return false;
  }

  if (state.mode === 'HALF_OPEN') {
    if (state.halfOpenInFlight) return false;
    state.halfOpenInFlight = true;
    return true;
  }

  return true;
}

function onSuccess() {
  state.failures = [];
  state.mode = 'CLOSED';
  state.nextTryAt = 0;
  state.backoffMs = BASE_BACKOFF_MS;
  state.halfOpenInFlight = false;
}

function onFailure() {
  const now = Date.now();
  state.halfOpenInFlight = false;

  state.failures.push(now);
  pruneFailures(now);

  if (state.mode === 'HALF_OPEN') {
    state.mode = 'OPEN';
    state.nextTryAt = now + state.backoffMs;
    state.backoffMs = Math.min(state.backoffMs * 2, MAX_BACKOFF_MS);
    return;
  }

  if (state.failures.length >= FAILURE_THRESHOLD) {
    state.mode = 'OPEN';
    state.nextTryAt = now + state.backoffMs;
    state.backoffMs = Math.min(state.backoffMs * 2, MAX_BACKOFF_MS);
  }
}

module.exports = { canRequest, onSuccess, onFailure };
