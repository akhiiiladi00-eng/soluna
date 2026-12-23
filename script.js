const API_BASE = String(window.SOLUNA_API_URL || '').replace(/\/$/, '');
const SESSION_STORAGE_KEY = 'soluna.session.v1';
const VAULT_DB_NAME = 'soluna-vault';
const VAULT_STORE_NAME = 'device-keys';
const welcome = document.querySelector('#welcome');
const galleryApp = document.querySelector('#gallery-app');
const authForm = document.querySelector('#auth-form');
const authSwitch = document.querySelector('#auth-switch');
const usernameInput = document.querySelector('#username');
const passwordInput = document.querySelector('#password');
const authError = document.querySelector('#form-error');
const authTitle = document.querySelector('#auth-title');
const authSubtitle = document.querySelector('#auth-subtitle');
const authSubmit = document.querySelector('#auth-submit');
const authKicker = document.querySelector('#auth-kicker');
const switchCopy = document.querySelector('#switch-copy');
const photoGrid = document.querySelector('#photo-grid');
const photoCount = document.querySelector('#photo-count');
const visibleCount = document.querySelector('#visible-count');
const toast = document.querySelector('#toast');
const lightbox = document.querySelector('#lightbox');
const lightboxImage = document.querySelector('#lightbox-image');
const lightboxCaption = document.querySelector('#lightbox-caption');
const uploadInput = document.querySelector('#photo-upload');
let isCreatingAccount = false;
let sessionToken = null;
let encryptionKey = null;
let currentUsername = null;
let photos = [];
let lightboxIndex = 0;
let toastTimer;

const MAX_PHOTO_BYTES = 5 * 1024 * 1024;
const MIME_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'image/avif']);
const encoder = new TextEncoder();

function showToast(message) {
  toast.textContent = message;
  toast.classList.add('is-visible');
  window.clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => toast.classList.remove('is-visible'), 2600);
}

function updateAuthMode() {
  isCreatingAccount = !isCreatingAccount;
  authTitle.textContent = isCreatingAccount ? 'Make this space yours' : 'Welcome back';
  authSubtitle.textContent = isCreatingAccount ? 'Choose a name for your little corner of Soluna.' : 'Sign in to your little corner of Soluna.';
  authKicker.textContent = isCreatingAccount ? 'A NEW LITTLE CORNER' : 'YOUR PERSONAL GALLERY';
  authSubmit.innerHTML = isCreatingAccount ? 'Create your gallery <span aria-hidden="true">→</span>' : 'Enter your gallery <span aria-hidden="true">→</span>';
  switchCopy.textContent = isCreatingAccount ? 'Already have a space?' : 'New to Soluna?';
  authSwitch.textContent = isCreatingAccount ? 'Sign in' : 'Create an account';
  passwordInput.autocomplete = isCreatingAccount ? 'new-password' : 'current-password';
  authError.textContent = '';
}

authSwitch.addEventListener('click', updateAuthMode);

async function apiRequest(path, { method = 'GET', body, authenticated = true } = {}) {
  if (!API_BASE) throw new Error('The secure gallery service is not configured yet.');
  const headers = {};
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  if (authenticated && sessionToken) headers.Authorization = `Bearer ${sessionToken}`;
  let response;
  try {
    response = await fetch(`${API_BASE}/api${path}`, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
      cache: 'no-store'
    });
  } catch {
    throw new Error('Could not reach Soluna. Check your connection and try again.');
  }
  const result = await response.json().catch(() => ({}));
  if (!response.ok) {
    const error = new Error(result.error || 'Soluna could not complete that request.');
    error.status = response.status;
    throw error;
  }
  return result;
}

function openVault() {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(VAULT_DB_NAME, 1);
    request.onupgradeneeded = () => {
      if (!request.result.objectStoreNames.contains(VAULT_STORE_NAME)) {
        request.result.createObjectStore(VAULT_STORE_NAME, { keyPath: 'username' });
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(new Error('This browser could not open Soluna’s secure local vault.'));
    request.onblocked = () => reject(new Error('Close other Soluna tabs to finish setting up this browser.'));
  });
}

async function readDeviceKey(username) {
  const database = await openVault();
  return new Promise((resolve, reject) => {
    const transaction = database.transaction(VAULT_STORE_NAME, 'readonly');
    const request = transaction.objectStore(VAULT_STORE_NAME).get(username);
    request.onsuccess = () => resolve(request.result?.key || null);
    request.onerror = () => reject(new Error('Could not read the encryption key saved on this browser.'));
    transaction.oncomplete = () => database.close();
    transaction.onerror = () => {
      database.close();
      reject(new Error('Could not read the encryption key saved on this browser.'));
    };
  });
}

async function saveDeviceSession(username, token, key) {
  const database = await openVault();
  await new Promise((resolve, reject) => {
    const transaction = database.transaction(VAULT_STORE_NAME, 'readwrite');
    const store = transaction.objectStore(VAULT_STORE_NAME);
    store.clear();
    store.put({ username, key });
    transaction.oncomplete = resolve;
    transaction.onerror = () => reject(new Error('Could not keep this device signed in.'));
    transaction.onabort = () => reject(new Error('Could not keep this device signed in.'));
  }).finally(() => database.close());

  try {
    localStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify({ username, token }));
  } catch {
    await deleteDeviceKey(username);
    throw new Error('This browser could not save your sign-in. Check its storage settings and try again.');
  }
}

async function deleteDeviceKey(username) {
  const database = await openVault();
  return new Promise((resolve, reject) => {
    const transaction = database.transaction(VAULT_STORE_NAME, 'readwrite');
    transaction.objectStore(VAULT_STORE_NAME).delete(username);
    transaction.oncomplete = () => {
      database.close();
      resolve();
    };
    transaction.onerror = () => {
      database.close();
      reject(new Error('Could not remove the saved encryption key from this browser.'));
    };
    transaction.onabort = () => {
      database.close();
      reject(new Error('Could not remove the saved encryption key from this browser.'));
    };
  });
}

async function clearDeviceSession(username = currentUsername) {
  localStorage.removeItem(SESSION_STORAGE_KEY);
  if (username) await deleteDeviceKey(username);
}

function decodeBase64(value) {
  const binary = atob(value);
  const bytes = new Uint8Array(binary.length);
  for (let index = 0; index < binary.length; index += 1) bytes[index] = binary.charCodeAt(index);
  return bytes;
}

function encodeBase64(bytes) {
  let binary = '';
  const chunkSize = 0x8000;
  for (let start = 0; start < bytes.length; start += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(start, start + chunkSize));
  }
  return btoa(binary);
}

async function deriveEncryptionKey(password, saltBase64) {
  const material = await crypto.subtle.importKey('raw', encoder.encode(password), 'PBKDF2', false, ['deriveKey']);
  return crypto.subtle.deriveKey(
    { name: 'PBKDF2', salt: decodeBase64(saltBase64), iterations: 600000, hash: 'SHA-256' },
    material,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt']
  );
}

function openGallery(username) {
  currentUsername = username;
  document.querySelector('#profile-name').textContent = username;
  document.querySelector('#profile-avatar').textContent = [...username][0].toUpperCase();
  welcome.hidden = true;
  galleryApp.hidden = false;
  renderPhotos();
}

authForm.addEventListener('submit', async (event) => {
  event.preventDefault();
  const username = usernameInput.value.trim().toLowerCase();
  const password = passwordInput.value;
  if (!/^[a-z0-9_-]{3,24}$/.test(username)) {
    authError.textContent = 'Use 3–24 lowercase letters, numbers, underscores, or hyphens.';
    usernameInput.focus();
    return;
  }
  if (isCreatingAccount && password.length < 12) {
    authError.textContent = 'Choose a password with at least 12 characters.';
    passwordInput.focus();
    return;
  }
  if (!password) {
    authError.textContent = 'Enter your password to continue.';
    passwordInput.focus();
    return;
  }

  authSubmit.disabled = true;
  authSubmit.textContent = isCreatingAccount ? 'Creating your encrypted space…' : 'Unlocking your gallery…';
  authError.textContent = '';
  let loadedPhotos = [];
  try {
    const result = await apiRequest(isCreatingAccount ? '/register' : '/login', {
      method: 'POST',
      authenticated: false,
      body: { username, password }
    });
    const key = await deriveEncryptionKey(password, result.encryptionSalt);
    sessionToken = result.token;
    encryptionKey = key;
    loadedPhotos = await loadPhotos();
    await saveDeviceSession(username, sessionToken, encryptionKey);
    photos = loadedPhotos;
    openGallery(username);
    showToast(isCreatingAccount ? 'Your encrypted gallery is ready on this device.' : 'You’ll stay signed in on this browser.');
  } catch (error) {
    loadedPhotos.forEach((photo) => URL.revokeObjectURL(photo.url));
    sessionToken = null;
    encryptionKey = null;
    currentUsername = null;
    authError.textContent = error.message;
  } finally {
    passwordInput.value = '';
    authSubmit.disabled = false;
    authSubmit.innerHTML = isCreatingAccount ? 'Create your gallery <span aria-hidden="true">→</span>' : 'Enter your gallery <span aria-hidden="true">→</span>';
  }
});

async function loadPhotos() {
  const result = await apiRequest('/photos');
  const decryptedPhotos = [];
  try {
    for (const [index, item] of result.photos.entries()) {
      const response = await fetch(item.url, { cache: 'no-store' });
      if (!response.ok) throw new Error('A saved photo could not be loaded from the repository.');
      const encrypted = new Uint8Array(await response.arrayBuffer());
      if (encrypted.byteLength <= 12) throw new Error('A saved photo is damaged and cannot be decrypted.');
      const iv = encrypted.subarray(0, 12);
      const ciphertext = encrypted.subarray(12);
      let plaintext;
      try {
        plaintext = await crypto.subtle.decrypt({ name: 'AES-GCM', iv }, encryptionKey, ciphertext);
      } catch {
        throw new Error('This password cannot decrypt the saved photos. Check your password and try again.');
      }
      const blob = new Blob([plaintext], { type: item.mime });
      decryptedPhotos.push({ id: item.id, title: `A little moment ${String(index + 1).padStart(2, '0')}`, location: 'YOUR PRIVATE COLLECTION', url: URL.createObjectURL(blob), alt: 'A photo from your private collection', mime: item.mime });
    }
    return decryptedPhotos;
  } catch (error) {
    decryptedPhotos.forEach((photo) => URL.revokeObjectURL(photo.url));
    throw error;
  }
}

function clearPhotoUrls() {
  photos.forEach((photo) => URL.revokeObjectURL(photo.url));
  photos = [];
}

async function signOut({ notify = true } = {}) {
  const username = currentUsername;
  clearPhotoUrls();
  sessionToken = null;
  encryptionKey = null;
  currentUsername = null;
  galleryApp.hidden = true;
  welcome.hidden = false;
  authForm.reset();
  authError.textContent = '';
  isCreatingAccount = false;
  authTitle.textContent = 'Welcome back';
  authSubtitle.textContent = 'Sign in to your little corner of Soluna.';
  authKicker.textContent = 'YOUR PERSONAL GALLERY';
  authSubmit.innerHTML = 'Enter your gallery <span aria-hidden="true">→</span>';
  switchCopy.textContent = 'New to Soluna?';
  authSwitch.textContent = 'Create an account';
  if (notify) {
    try {
      await clearDeviceSession(username);
    } catch (error) {
      authError.textContent = error.message;
      return;
    }
  }
}

document.querySelector('#signout').addEventListener('click', () => signOut());

function renderPhotos() {
  photoGrid.replaceChildren();
  photoCount.textContent = String(photos.length).padStart(2, '0');
  visibleCount.textContent = `${String(photos.length).padStart(2, '0')} MOMENTS`;
  if (!photos.length) {
    photoGrid.classList.add('is-empty');
    const empty = document.createElement('p');
    empty.className = 'empty-state';
    empty.textContent = 'Your gallery is ready for its first moment. Add a photo to begin.';
    photoGrid.append(empty);
    return;
  }
  photoGrid.classList.remove('is-empty');
  photos.forEach((photo, index) => {
    const card = document.createElement('article');
    card.className = 'photo-card';
    card.style.setProperty('--index', String(index));
    card.tabIndex = 0;
    card.setAttribute('role', 'button');
    card.setAttribute('aria-label', `Open ${photo.title}`);
    const image = document.createElement('img');
    image.src = photo.url;
    image.alt = photo.alt;
    image.loading = 'lazy';
    image.decoding = 'async';
    const meta = document.createElement('div');
    meta.className = 'photo-meta';
    const caption = document.createElement('div');
    const title = document.createElement('p');
    title.className = 'photo-title';
    title.textContent = photo.title;
    const location = document.createElement('span');
    location.className = 'photo-location';
    location.textContent = photo.location;
    caption.append(title, location);
    meta.append(caption);
    card.append(image, meta);
    card.addEventListener('click', () => openLightbox(index));
    card.addEventListener('keydown', (keyEvent) => {
      if (keyEvent.key === 'Enter' || keyEvent.key === ' ') {
        keyEvent.preventDefault();
        openLightbox(index);
      }
    });
    photoGrid.append(card);
  });
}

document.querySelector('#upload-trigger').addEventListener('click', () => uploadInput.click());
uploadInput.addEventListener('change', async () => {
  const files = [...uploadInput.files];
  uploadInput.value = '';
  if (!files.length) return;
  const unsupported = files.find((file) => !MIME_TYPES.has(file.type));
  if (unsupported) {
    showToast('Use JPEG, PNG, WebP, GIF, or AVIF photos.');
    return;
  }
  const tooLarge = files.find((file) => file.size > MAX_PHOTO_BYTES);
  if (tooLarge) {
    showToast('Each photo must be 5 MB or smaller.');
    return;
  }

  const uploadButton = document.querySelector('#upload-trigger');
  uploadButton.disabled = true;
  try {
    for (const file of files) {
      const iv = crypto.getRandomValues(new Uint8Array(12));
      const ciphertext = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, encryptionKey, await file.arrayBuffer()));
      const encrypted = new Uint8Array(iv.length + ciphertext.length);
      encrypted.set(iv);
      encrypted.set(ciphertext, iv.length);
      const id = crypto.randomUUID();
      await apiRequest('/photos', { method: 'POST', body: { id, mime: file.type, data: encodeBase64(encrypted) } });
      photos.unshift({ id, title: `A little moment ${String(photos.length + 1).padStart(2, '0')}`, location: 'YOUR PRIVATE COLLECTION', url: URL.createObjectURL(file), alt: 'A photo from your private collection', mime: file.type });
      renderPhotos();
    }
    showToast(`${files.length} encrypted photo${files.length === 1 ? '' : 's'} synced to your gallery.`);
  } catch (error) {
    showToast(error.message);
  } finally {
    uploadButton.disabled = false;
  }
});

function openLightbox(index) {
  lightboxIndex = index;
  updateLightbox();
  lightbox.showModal();
}

function updateLightbox() {
  const photo = photos[lightboxIndex];
  if (!photo) return;
  lightboxImage.src = photo.url;
  lightboxImage.alt = photo.alt;
  lightboxCaption.textContent = `${photo.title} · ${photo.location}`;
}

function stepLightbox(direction) {
  if (!photos.length) return;
  lightboxIndex = (lightboxIndex + direction + photos.length) % photos.length;
  updateLightbox();
}

document.querySelector('#lightbox-close').addEventListener('click', () => lightbox.close());
document.querySelector('#lightbox-prev').addEventListener('click', () => stepLightbox(-1));
document.querySelector('#lightbox-next').addEventListener('click', () => stepLightbox(1));
lightbox.addEventListener('click', (event) => {
  if (event.target === lightbox) lightbox.close();
});
window.addEventListener('keydown', (event) => {
  if (!lightbox.open) return;
  if (event.key === 'ArrowLeft') stepLightbox(-1);
  if (event.key === 'ArrowRight') stepLightbox(1);
});

async function restoreDeviceSession() {
  let savedSession;
  try {
    savedSession = JSON.parse(localStorage.getItem(SESSION_STORAGE_KEY) || 'null');
  } catch {
    localStorage.removeItem(SESSION_STORAGE_KEY);
  }
  if (!savedSession || typeof savedSession.username !== 'string' || typeof savedSession.token !== 'string') return;

  authSubtitle.textContent = 'Restoring your gallery on this browser…';
  try {
    const savedKey = await readDeviceKey(savedSession.username);
    if (!savedKey) throw new Error('The saved encryption key is missing. Sign in again to restore this browser.');
    sessionToken = savedSession.token;
    encryptionKey = savedKey;
    const loadedPhotos = await loadPhotos();
    photos = loadedPhotos;
    openGallery(savedSession.username);
  } catch (error) {
    sessionToken = null;
    encryptionKey = null;
    currentUsername = null;
    if (error.status === 401 || error.message.includes('encryption key is missing') || error.message.includes('cannot decrypt')) {
      try {
        await clearDeviceSession(savedSession.username);
      } catch {
        localStorage.removeItem(SESSION_STORAGE_KEY);
      }
    }
    authSubtitle.textContent = 'Sign in to your little corner of Soluna.';
    authError.textContent = error.status === 401
      ? 'Your saved sign-in expired. Sign in again to continue.'
      : `Could not restore this browser’s sign-in. ${error.message}`;
  }
}

document.querySelector('#today-label').textContent = new Intl.DateTimeFormat('en', { month: 'long', year: 'numeric' }).format(new Date()).toUpperCase() + '  /  A COLLECTION OF LITTLE THINGS';
restoreDeviceSession();
