// Bind the redirect to the tab and action that initiated it. Consume state only once.
export function beginGoogle(clientId, redirectUri, setError) {
  if (!clientId) {
    setError('Google sign-in is unavailable. Use your email and password.');
    return;
  }
  const state = crypto.randomUUID();
  sessionStorage.setItem('oauth:' + redirectUri, state);
  const query = new URLSearchParams({
    client_id: clientId,
    redirect_uri: redirectUri,
    response_type: 'code',
    scope: 'openid email profile',
    state,
  });
  window.location.assign(
    'https://accounts.google.com/o/oauth2/v2/auth?' + query,
  );
}

export function acceptGoogle(redirectUri, query) {
  const key = 'oauth:' + redirectUri;
  const state = sessionStorage.getItem(key);
  sessionStorage.removeItem(key);
  window.history.replaceState(
    window.history.state,
    '',
    window.location.pathname,
  );
  return Boolean(state && state === query.get('state'));
}
