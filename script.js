const menuButton = document.querySelector('.menu-toggle');
const navigation = document.querySelector('#main-nav');

menuButton.addEventListener('click', () => {
  const isExpanded = menuButton.getAttribute('aria-expanded') === 'true';
  menuButton.setAttribute('aria-expanded', String(!isExpanded));
  menuButton.setAttribute('aria-label', isExpanded ? 'Open navigation' : 'Close navigation');
  navigation.classList.toggle('is-open', !isExpanded);
});

navigation.addEventListener('click', (event) => {
  if (event.target.closest('a')) {
    menuButton.setAttribute('aria-expanded', 'false');
    menuButton.setAttribute('aria-label', 'Open navigation');
    navigation.classList.remove('is-open');
  }
});

const taskForm = document.querySelector('#task-form');
const taskInput = document.querySelector('#task-input');
const taskList = document.querySelector('#task-list');
const taskCount = document.querySelector('#task-count');
const toast = document.querySelector('#toast');
let toastTimeout;

function updateTaskCount() {
  const tasks = [...taskList.querySelectorAll('input[type="checkbox"]')];
  const completed = tasks.filter((task) => task.checked).length;
  taskCount.textContent = `${String(completed).padStart(2, '0')} / ${String(tasks.length).padStart(2, '0')}`;
}

function showToast(message) {
  toast.textContent = message;
  toast.classList.add('is-visible');
  window.clearTimeout(toastTimeout);
  toastTimeout = window.setTimeout(() => toast.classList.remove('is-visible'), 2200);
}

taskList.addEventListener('change', (event) => {
  if (event.target.matches('input[type="checkbox"]')) {
    event.target.nextElementSibling.nextElementSibling.classList.toggle('completed', event.target.checked);
    updateTaskCount();
  }
});

taskForm.addEventListener('submit', (event) => {
  event.preventDefault();
  const text = taskInput.value.trim();
  if (!text) {
    taskInput.focus();
    return;
  }

  const item = document.createElement('li');
  const label = document.createElement('label');
  const checkbox = document.createElement('input');
  checkbox.type = 'checkbox';
  const checkmark = document.createElement('span');
  checkmark.className = 'custom-check';
  checkmark.setAttribute('aria-hidden', 'true');
  const taskText = document.createElement('span');
  taskText.className = 'task-text';
  taskText.textContent = text;
  const time = document.createElement('span');
  time.className = 'task-time';
  time.textContent = 'today';
  label.append(checkbox, checkmark, taskText);
  item.append(label, time);
  taskList.append(item);
  taskInput.value = '';
  updateTaskCount();
  showToast('A little intention, just for you.');
});

updateTaskCount();
