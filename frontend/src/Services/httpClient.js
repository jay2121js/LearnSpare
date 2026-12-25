import axios from 'axios';

const configuredApi = (import.meta.env.VITE_BACKEND_URI || '').trim().replace(/\/+$/, '');
export const backendUri = import.meta.env.DEV ? '/api' : configuredApi;
export const sessionEnded = 'learnspare:unauthorized';

// Use a separate request for the session so the interceptor never rechecks itself.
export async function readSession(signal) {
  const response = await fetch(`${backendUri}/Public/session`, {
    credentials: 'include',
    cache: 'no-store',
    signal,
  });
  if (response.status === 401 || response.status === 403) return null;
  if (!response.ok) throw new Error('Unable to reach the session service.');
  const account = await response.json();
  return account?.role ? account : null;
}

let pendingCheck;
function confirmSession() {
  if (!pendingCheck) {
    pendingCheck = readSession().finally(() => { pendingCheck = undefined; });
  }
  return pendingCheck;
}

const client = axios.create({ baseURL: backendUri, withCredentials: true });
client.interceptors.response.use(undefined, async error => {
  const status = error.response?.status;
  if (error.config?.signal?.aborted) throw error;
  let expired = status === 401;
  if (status === 403) {
    // Older API builds also return 403 for a missing cookie. Keep valid sessions signed in.
    try {
      expired = (await confirmSession()) === null;
    } catch {
      // A failed connection cannot establish that the user is signed out.
    }
  }
  if (expired && !error.config?.signal?.aborted) {
    error.sessionExpired = true;
    window.dispatchEvent(new Event(sessionEnded));
  }
  throw error;
});

export default client;
