import axios from 'axios';

// Access tokens last 60 minutes; the refresh token keeps the staff session
// alive (1 day, rotated on every refresh). When a request comes back 401 we
// get a new access token once and replay the request.

export const SESSION_EXPIRED_EVENT = 'lakbay:session-expired';

let pendingRefresh = null;

const isAuthRoute = (url = '') => /(token\/refresh|login)\/?$/.test(url.split('?')[0]);

export function clearTokens() {
  localStorage.removeItem('accessToken');
  localStorage.removeItem('refreshToken');
}

// One refresh at a time, shared by every request that hit a 401 together.
export function refreshAccessToken() {
  if (pendingRefresh) return pendingRefresh;
  const refresh = localStorage.getItem('refreshToken');
  if (!refresh) return Promise.reject(new Error('No refresh token'));

  const url = new URL('token/refresh/', import.meta.env.VITE_API_BASE_URL).toString();
  pendingRefresh = axios
    .post(url, { refresh }, { headers: { 'ngrok-skip-browser-warning': 'true' }, _skipRefresh: true })
    .then(({ data }) => {
      localStorage.setItem('accessToken', data.access);
      if (data.refresh) localStorage.setItem('refreshToken', data.refresh);
      return data.access;
    })
    .catch((err) => {
      // Only a rejected refresh token ends the session; a sleeping or
      // unreachable server keeps the tokens so the next try can still work.
      const status = err.response?.status;
      if (status === 401 || status === 400) {
        clearTokens();
        window.dispatchEvent(new Event(SESSION_EXPIRED_EVENT));
      }
      throw err;
    })
    .finally(() => {
      pendingRefresh = null;
    });
  return pendingRefresh;
}

export function attachTokenRefresh(client) {
  client.interceptors.response.use(
    (response) => response,
    async (error) => {
      const original = error.config;
      const shouldRetry = error.response?.status === 401
        && original
        && !original._retried
        && !original._skipRefresh
        && !isAuthRoute(original.url)
        && localStorage.getItem('refreshToken');
      if (!shouldRetry) return Promise.reject(error);

      original._retried = true;
      let access;
      try {
        access = await refreshAccessToken();
      } catch {
        return Promise.reject(error);
      }
      original.headers.Authorization = `Bearer ${access}`;
      return client(original);
    },
  );
}

attachTokenRefresh(axios);
