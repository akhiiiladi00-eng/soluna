const encoder = new TextEncoder();
const AUTH_ITERATIONS = 100000;
const SESSION_SECONDS = 30 * 24 * 60 * 60;
const MAX_PHOTO_BYTES = 5 * 1024 * 1024;
const MAX_ACCOUNT_BYTES = 50 * 1024 * 1024;
const MAX_ACCOUNT_PHOTOS = 100;
const MIME_EXTENSIONS = new Map([
  ['image/jpeg', 'jpg'],
  ['image/png', 'png'],
  ['image/webp', 'webp'],
  ['image/gif', 'gif'],
  ['image/avif', 'avif']
]);

function jsonResponse(data, status, origin) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
      'X-Content-Type-Options': 'nosniff',
      'Access-Control-Allow-Origin': origin,
      'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
      'Access-Control-Allow-Headers': 'Authorization, Content-Type',
      'Vary': 'Origin'
    }
  });
}

function base64(bytes) {
  let binary = '';
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary);
}

function fromBase64(value) {
  const binary = atob(value.replace(/\s/g, ''));
  return Uint8Array.from(binary, (character) => character.charCodeAt(0));
}

function base64Url(bytes) {
  return base64(bytes).replace(/=/g, '').replace(/\+/g, '-').replace(/\//g, '_');
}

function fromBase64Url(value) {
  const normalized = value.replace(/-/g, '+').replace(/_/g, '/');
  return fromBase64(normalized + '='.repeat((4 - normalized.length % 4) % 4));
}

async function pbkdf2(password, salt) {
  const material = await crypto.subtle.importKey('raw', encoder.encode(password), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', salt, iterations: AUTH_ITERATIONS, hash: 'SHA-256' }, material, 256);
  return new Uint8Array(bits);
}

async function hmac(value) {
  const key = await crypto.subtle.importKey('raw', encoder.encode(value), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return new Uint8Array(await crypto.subtle.sign('HMAC', key, encoder.encode(value.split('\n').slice(1).join('\n'))));
}

async function accountVerifier(username, salt, password, pepper) {
  const derived = await pbkdf2(password, fromBase64(salt));
  const key = await crypto.subtle.importKey('raw', encoder.encode(pepper), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const message = encoder.encode(`soluna-password-v1\n${username}\n${salt}\n${base64Url(derived)}`);
  return base64Url(new Uint8Array(await crypto.subtle.sign('HMAC', key, message)));
}

function constantTimeEqual(left, right) {
  if (left.length !== right.length) return false;
  let difference = 0;
  for (let index = 0; index < left.length; index += 1) difference |= left.charCodeAt(index) ^ right.charCodeAt(index);
  return difference === 0;
}

async function createToken(username, pepper) {
  const payload = base64Url(encoder.encode(JSON.stringify({ username, expires: Math.floor(Date.now() / 1000) + SESSION_SECONDS, nonce: base64Url(crypto.getRandomValues(new Uint8Array(12))) })));
  const key = await crypto.subtle.importKey('raw', encoder.encode(pepper), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const signature = new Uint8Array(await crypto.subtle.sign('HMAC', key, encoder.encode(`soluna-session-v1\n${payload}`)));
  return `${payload}.${base64Url(signature)}`;
}

async function authenticate(request, env) {
  const authorization = request.headers.get('Authorization') || '';
  const match = authorization.match(/^Bearer ([A-Za-z0-9_.-]+)$/);
  if (!match) return null;
  const [payload, signature] = match[1].split('.');
  if (!payload || !signature) return null;
  const key = await crypto.subtle.importKey('raw', encoder.encode(env.AUTH_PEPPER), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const expected = base64Url(new Uint8Array(await crypto.subtle.sign('HMAC', key, encoder.encode(`soluna-session-v1\n${payload}`))));
  if (!constantTimeEqual(signature, expected)) return null;
  try {
    const claims = JSON.parse(new TextDecoder().decode(fromBase64Url(payload)));
    if (!/^[a-z0-9_-]{3,24}$/.test(claims.username) || claims.expires < Math.floor(Date.now() / 1000)) return null;
    return claims.username;
  } catch {
    return null;
  }
}

function githubPath(path) {
  return path.split('/').map(encodeURIComponent).join('/');
}

async function githubRequest(path, env, options = {}) {
  const response = await fetch(`https://api.github.com/repos/${env.GITHUB_OWNER}/${env.GITHUB_REPO}/contents/${githubPath(path)}?ref=${encodeURIComponent(env.GITHUB_BRANCH)}`, {
    ...options,
    headers: {
      Accept: 'application/vnd.github+json',
      Authorization: `Bearer ${env.GITHUB_TOKEN}`,
      'X-GitHub-Api-Version': '2022-11-28',
      'User-Agent': 'Soluna-Private-Gallery',
      ...(options.body ? { 'Content-Type': 'application/json' } : {}),
      ...options.headers
    }
  });
  return response;
}

async function readAccount(username, env) {
  const response = await githubRequest(`${username}/.soluna-account.json`, env);
  if (response.status === 404) return null;
  if (!response.ok) throw new Error('The account service could not read account data.');
  const file = await response.json();
  try {
    return JSON.parse(new TextDecoder().decode(fromBase64(file.content)));
  } catch {
    throw new Error('Account data is unavailable.');
  }
}

async function writeRepositoryFile(path, contentBase64, message, env, sha) {
  const response = await githubRequest(path, env, {
    method: 'PUT',
    body: JSON.stringify({ message, content: contentBase64, branch: env.GITHUB_BRANCH, ...(sha ? { sha } : {}) })
  });
  if (!response.ok) {
    if (response.status === 409 || response.status === 422) throw new Error('That item already exists or changed. Please retry.');
    throw new Error('The repository could not save this encrypted photo.');
  }
  return response.json();
}

async function accountContent(account) {
  return base64(encoder.encode(JSON.stringify(account)));
}

function normalizedUsername(value) {
  return typeof value === 'string' ? value.trim().toLowerCase() : '';
}

function validUsername(value) {
  return /^[a-z0-9_-]{3,24}$/.test(value);
}

async function rateLimit(request, env) {
  const address = request.headers.get('CF-Connecting-IP') || 'unknown';
  const result = await env.AUTH_LIMITER.limit({ key: address });
  return result.success;
}

async function handleAuth(request, env, action) {
  if (!await rateLimit(request, env)) return { error: 'Too many sign-in attempts. Wait a minute and try again.', status: 429 };
  let body;
  try {
    body = await request.json();
  } catch {
    return { error: 'Invalid request.', status: 400 };
  }
  const username = normalizedUsername(body.username);
  const password = body.password;
  if (!validUsername(username) || typeof password !== 'string' || password.length < 1 || password.length > 256) {
    return { error: 'Enter a valid username and password.', status: 400 };
  }
  if (action === 'register' && password.length < 12) return { error: 'Choose a password with at least 12 characters.', status: 400 };

  if (action === 'register') {
    const existing = await readAccount(username, env);
    if (existing) return { error: 'That username is already taken.', status: 409 };
    const authSaltBytes = crypto.getRandomValues(new Uint8Array(16));
    const encryptionSaltBytes = crypto.getRandomValues(new Uint8Array(16));
    const authSalt = base64(authSaltBytes);
    const encryptionSalt = base64(encryptionSaltBytes);
    const verifier = await accountVerifier(username, authSalt, password, env.AUTH_PEPPER);
    const account = { version: 1, authSalt, encryptionSalt, verifier, createdAt: new Date().toISOString() };
    await writeRepositoryFile(`${username}/.soluna-account.json`, await accountContent(account), `Create encrypted Soluna account ${username}`, env);
    return { token: await createToken(username, env.AUTH_PEPPER), encryptionSalt };
  }

  const account = await readAccount(username, env);
  if (!account || account.version !== 1) return { error: 'Incorrect username or password.', status: 401 };
  const verifier = await accountVerifier(username, account.authSalt, password, env.AUTH_PEPPER);
  if (!constantTimeEqual(verifier, account.verifier)) return { error: 'Incorrect username or password.', status: 401 };
  return { token: await createToken(username, env.AUTH_PEPPER), encryptionSalt: account.encryptionSalt };
}

async function listPhotos(username, env) {
  const response = await githubRequest(username, env);
  if (response.status === 404) return [];
  if (!response.ok) throw new Error('Could not read this gallery from the repository.');
  const items = await response.json();
  if (!Array.isArray(items)) throw new Error('Gallery contents are unavailable.');
  return items.filter((item) => item.type === 'file' && /^[0-9a-f-]{36}\.(jpg|png|webp|gif|avif)\.soluna$/.test(item.name));
}

async function handlePhotos(request, env, username, origin) {
  if (request.method === 'GET') {
    const items = await listPhotos(username, env);
    const photos = items.map((item) => {
      const match = item.name.match(/^([0-9a-f-]{36})\.(jpg|png|webp|gif|avif)\.soluna$/);
      const mime = { jpg: 'image/jpeg', png: 'image/png', webp: 'image/webp', gif: 'image/gif', avif: 'image/avif' }[match[2]];
      return { id: match[1], mime, size: item.size, url: `https://raw.githubusercontent.com/${env.GITHUB_OWNER}/${env.GITHUB_REPO}/${encodeURIComponent(env.GITHUB_BRANCH)}/${encodeURIComponent(username)}/${encodeURIComponent(item.name)}` };
    });
    return jsonResponse({ photos }, 200, origin);
  }

  let body;
  try {
    body = await request.json();
  } catch {
    return jsonResponse({ error: 'Invalid upload request.' }, 400, origin);
  }
  if (!/^[0-9a-f-]{36}$/.test(body.id || '') || !MIME_EXTENSIONS.has(body.mime) || typeof body.data !== 'string' || !/^[A-Za-z0-9+/]+={0,2}$/.test(body.data)) {
    return jsonResponse({ error: 'Invalid encrypted photo.' }, 400, origin);
  }
  const encryptedSize = Math.floor(body.data.length * 3 / 4);
  if (encryptedSize <= 12 || encryptedSize > MAX_PHOTO_BYTES + 28) return jsonResponse({ error: 'Photos must be 5 MB or smaller.' }, 413, origin);
  const items = await listPhotos(username, env);
  const currentSize = items.reduce((total, item) => total + item.size, 0);
  if (items.length >= MAX_ACCOUNT_PHOTOS || currentSize + encryptedSize > MAX_ACCOUNT_BYTES) {
    return jsonResponse({ error: 'This gallery has reached its storage limit.' }, 413, origin);
  }
  const extension = MIME_EXTENSIONS.get(body.mime);
  const name = `${body.id}.${extension}.soluna`;
  await writeRepositoryFile(`${username}/${name}`, body.data, `Add encrypted photo to ${username} gallery`, env);
  return jsonResponse({ ok: true, id: body.id }, 201, origin);
}

export default {
  async fetch(request, env) {
    const origin = request.headers.get('Origin');
    const allowedOrigin = env.APP_ORIGIN;
    if (!origin || origin !== allowedOrigin) return new Response('Forbidden', { status: 403, headers: { 'Cache-Control': 'no-store' } });
    if (request.method === 'OPTIONS') return new Response(null, {
      status: 204,
      headers: {
        'Access-Control-Allow-Origin': allowedOrigin,
        'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
        'Access-Control-Allow-Headers': 'Authorization, Content-Type',
        'Access-Control-Max-Age': '600',
        'Vary': 'Origin'
      }
    });

    const url = new URL(request.url);
    try {
      if (request.method === 'POST' && (url.pathname === '/api/register' || url.pathname === '/api/login')) {
        const result = await handleAuth(request, env, url.pathname.endsWith('register') ? 'register' : 'login');
        if (result.error) return jsonResponse({ error: result.error }, result.status, allowedOrigin);
        return jsonResponse(result, 200, allowedOrigin);
      }
      if (url.pathname === '/api/photos') {
        const username = await authenticate(request, env);
        if (!username) return jsonResponse({ error: 'Your session expired. Sign in again.' }, 401, allowedOrigin);
        if (request.method === 'GET' || request.method === 'POST') return handlePhotos(request, env, username, allowedOrigin);
      }
      return jsonResponse({ error: 'Not found.' }, 404, allowedOrigin);
    } catch (error) {
      return jsonResponse({ error: error instanceof Error ? error.message : 'The request could not be completed.' }, 500, allowedOrigin);
    }
  }
};
