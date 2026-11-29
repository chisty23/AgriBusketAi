function identityEndpoint(method) {
  const apiKey = process.env.FIREBASE_WEB_API_KEY;
  if (!apiKey) throw new Error('FIREBASE_WEB_API_KEY must be configured for email/password authentication.');
  return `https://identitytoolkit.googleapis.com/v1/accounts:${method}?key=${encodeURIComponent(apiKey)}`;
}

async function requestIdentity(method, body) {
  const response = await fetch(identityEndpoint(method), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    signal: AbortSignal.timeout(10000),
    body: JSON.stringify(body)
  });
  const payload = await response.json();
  if (!response.ok) {
    const code = payload.error && payload.error.message;
    const error = new Error(
      code === 'EMAIL_EXISTS' ? 'An account with this email already exists.'
        : code === 'INVALID_LOGIN_CREDENTIALS' || code === 'EMAIL_NOT_FOUND' || code === 'INVALID_PASSWORD'
          ? 'Invalid email or password.'
          : code === 'OPERATION_NOT_ALLOWED'
            ? 'Email/Password sign-up is disabled in Firebase Authentication.'
            : code && code.startsWith('WEAK_PASSWORD')
              ? 'Password is too weak. Use at least 8 characters.'
              : `Firebase Authentication request failed (${code || 'unknown'}).`
    );
    error.status = code === 'EMAIL_EXISTS' ? 409
      : code === 'INVALID_LOGIN_CREDENTIALS' || code === 'EMAIL_NOT_FOUND' || code === 'INVALID_PASSWORD' ? 401
      : (code === 'OPERATION_NOT_ALLOWED' || (code && code.startsWith('WEAK_PASSWORD'))) ? 400 : 502;
    throw error;
  }
  return payload;
}

function signIn(email, password) {
  return requestIdentity('signInWithPassword', { email, password, returnSecureToken: true });
}

function signUp(email, password) {
  return requestIdentity('signUp', { email, password, returnSecureToken: true });
}

async function refresh(refreshToken) {
  const apiKey = process.env.FIREBASE_WEB_API_KEY;
  if (!apiKey) throw new Error('FIREBASE_WEB_API_KEY must be configured for email/password authentication.');
  const response = await fetch(`https://securetoken.googleapis.com/v1/token?key=${encodeURIComponent(apiKey)}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    signal: AbortSignal.timeout(10000),
    body: new URLSearchParams({ grant_type: 'refresh_token', refresh_token: refreshToken })
  });
  if (!response.ok) {
    const error = new Error('Firebase refresh token is invalid or expired.');
    error.status = 401;
    throw error;
  }
  const result = await response.json();
  return {
    idToken: result.id_token,
    refreshToken: result.refresh_token,
    uid: result.user_id
  };
}

module.exports = { refresh, signIn, signUp };
