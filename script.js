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
const savedCount = document.querySelector('#saved-count');
const collectionLabel = document.querySelector('#collection-label');
const toast = document.querySelector('#toast');
const lightbox = document.querySelector('#lightbox');
const lightboxImage = document.querySelector('#lightbox-image');
const lightboxCaption = document.querySelector('#lightbox-caption');
const uploadInput = document.querySelector('#photo-upload');
let isCreatingAccount = false;
let activeFilter = 'all';
let lightboxIndex = 0;
let toastTimer;
const savedPhotos = new Set();
const localPhotos = [];

const photos = [
  { title: 'The still morning', location: 'DOLOMITES, ITALY', category: 'LANDSCAPE', url: 'https://images.unsplash.com/photo-1470770841072-f978cf4d019e?auto=format&fit=crop&w=1100&q=85', alt: 'A still alpine lake reflecting mountain peaks' },
  { title: 'Where the light falls', location: 'TUSCANY, ITALY', category: 'LANDSCAPE', url: 'https://images.unsplash.com/photo-1470252649378-9c29740c9fa8?auto=format&fit=crop&w=900&q=85', alt: 'Soft sunrise over a green field' },
  { title: 'A walk among old friends', location: 'OLYMPIC NATIONAL PARK', category: 'NATURE', url: 'https://images.unsplash.com/photo-1441974231531-c6227db76b6e?auto=format&fit=crop&w=900&q=85', alt: 'Sunlight filtering through a quiet forest' },
  { title: 'Blue hour', location: 'THE DOLOMITES', category: 'LANDSCAPE', url: 'https://images.unsplash.com/photo-1519681393784-d120267933ba?auto=format&fit=crop&w=900&q=85', alt: 'Mountain silhouette beneath a deep blue starry sky' },
  { title: 'The long way home', location: 'NORTHERN COAST', category: 'PLACES', url: 'https://images.unsplash.com/photo-1518837695005-2083093ee35b?auto=format&fit=crop&w=1000&q=85', alt: 'Waves rolling gently onto a quiet beach' },
  { title: 'After the rain', location: 'COUNTRYSIDE', category: 'NATURE', url: 'https://images.unsplash.com/photo-1500530855697-b586d89ba3ee?auto=format&fit=crop&w=900&q=85', alt: 'Open landscape under a cloud-filled sky' },
  { title: 'Room to breathe', location: 'THE LAKE DISTRICT', category: 'PLACES', url: 'https://images.unsplash.com/photo-1501785888041-af3ef285b470?auto=format&fit=crop&w=900&q=85', alt: 'A mountain lake tucked among forested hills' },
  { title: 'A softer kind of quiet', location: 'BLACK FOREST', category: 'NATURE', url: 'https://images.unsplash.com/photo-1511497584788-876760111969?auto=format&fit=crop&w=900&q=85', alt: 'Tall trees rising into a sunlit woodland canopy' },
  { title: 'A little golden', location: 'ON THE ROAD', category: 'MOMENTS', url: 'https://images.unsplash.com/photo-1470071459604-3b5ec3a7fe05?auto=format&fit=crop&w=900&q=85', alt: 'Misty hills at first light' }
];

function allPhotos() {
  return [...photos, ...localPhotos];
}

function showToast(message) {
  toast.textContent = message;
  toast.classList.add('is-visible');
  window.clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => toast.classList.remove('is-visible'), 2300);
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

authForm.addEventListener('submit', (event) => {
  event.preventDefault();
  const username = usernameInput.value.trim();
  const password = passwordInput.value;
  if (username.length < 2) {
    authError.textContent = 'Please enter a username with at least two characters.';
    usernameInput.focus();
    return;
  }
  if (!password) {
    authError.textContent = 'Add a demo password to continue.';
    passwordInput.focus();
    return;
  }

  passwordInput.value = '';
  authError.textContent = '';
  document.querySelector('#profile-name').textContent = username;
  document.querySelector('#profile-avatar').textContent = [...username][0].toUpperCase();
  welcome.hidden = true;
  galleryApp.hidden = false;
  renderPhotos();
  showToast(`Welcome to your demo gallery, ${username}.`);
});

document.querySelector('#signout').addEventListener('click', () => {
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
  savedPhotos.clear();
  renderPhotos();
});

function renderPhotos() {
  const currentPhotos = allPhotos();
  const visiblePhotos = currentPhotos
    .map((photo, index) => ({ ...photo, index }))
    .filter((photo) => activeFilter !== 'saved' || savedPhotos.has(photo.index));
  photoGrid.replaceChildren();
  photoCount.textContent = String(currentPhotos.length).padStart(2, '0');
  savedCount.textContent = String(savedPhotos.size);
  collectionLabel.textContent = activeFilter === 'saved' ? 'KEEPSAKES' : 'ALL MOMENTS';
  visibleCount.textContent = `${String(visiblePhotos.length).padStart(2, '0')} MOMENTS`;

  if (!visiblePhotos.length) {
    photoGrid.classList.add('is-empty');
    const empty = document.createElement('p');
    empty.className = 'empty-state';
    empty.textContent = 'Your keepsakes will find a home here.';
    photoGrid.append(empty);
    return;
  }

  photoGrid.classList.remove('is-empty');
  visiblePhotos.forEach((photo, displayIndex) => {
    const card = document.createElement('article');
    card.className = 'photo-card';
    card.style.setProperty('--index', String(displayIndex));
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
    const favorite = document.createElement('button');
    favorite.type = 'button';
    favorite.className = `favorite-button${savedPhotos.has(photo.index) ? ' is-saved' : ''}`;
    favorite.setAttribute('aria-label', savedPhotos.has(photo.index) ? 'Remove from keepsakes' : 'Save to keepsakes');
    favorite.setAttribute('aria-pressed', String(savedPhotos.has(photo.index)));
    favorite.textContent = savedPhotos.has(photo.index) ? '♥' : '♡';
    favorite.addEventListener('click', (clickEvent) => {
      clickEvent.stopPropagation();
      if (savedPhotos.has(photo.index)) savedPhotos.delete(photo.index);
      else savedPhotos.add(photo.index);
      renderPhotos();
    });
    meta.append(caption, favorite);
    card.append(image, meta);
    card.addEventListener('click', () => openLightbox(photo.index));
    card.addEventListener('keydown', (keyEvent) => {
      if (keyEvent.key === 'Enter' || keyEvent.key === ' ') {
        keyEvent.preventDefault();
        openLightbox(photo.index);
      }
    });
    photoGrid.append(card);
  });
}

document.querySelectorAll('.filter-button').forEach((button) => {
  button.addEventListener('click', () => {
    activeFilter = button.dataset.filter;
    document.querySelectorAll('.filter-button').forEach((item) => item.classList.toggle('is-active', item === button));
    renderPhotos();
  });
});

document.querySelector('#upload-trigger').addEventListener('click', () => uploadInput.click());
uploadInput.addEventListener('change', () => {
  const files = [...uploadInput.files].filter((file) => file.type.startsWith('image/'));
  files.forEach((file) => {
    const url = URL.createObjectURL(file);
    localPhotos.unshift({ title: file.name.replace(/\.[^.]+$/, ''), location: 'JUST ADDED', category: 'YOUR PHOTO', url, alt: `Uploaded photo: ${file.name}`, local: true });
  });
  uploadInput.value = '';
  if (files.length) {
    activeFilter = 'all';
    document.querySelectorAll('.filter-button').forEach((button) => button.classList.toggle('is-active', button.dataset.filter === 'all'));
    renderPhotos();
    showToast(`${files.length} photo${files.length === 1 ? '' : 's'} added in this tab only.`);
  }
});

function openLightbox(index) {
  lightboxIndex = index;
  updateLightbox();
  lightbox.showModal();
}

function updateLightbox() {
  const photo = allPhotos()[lightboxIndex];
  if (!photo) return;
  lightboxImage.src = photo.url;
  lightboxImage.alt = photo.alt;
  lightboxCaption.textContent = `${photo.title} · ${photo.location}`;
}

function stepLightbox(direction) {
  const count = allPhotos().length;
  lightboxIndex = (lightboxIndex + direction + count) % count;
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

document.querySelector('#today-label').textContent = new Intl.DateTimeFormat('en', { month: 'long', year: 'numeric' }).format(new Date()).toUpperCase() + '  /  A COLLECTION OF LITTLE THINGS';
