let toastRoot = null;

function getRoot() {
  if (!toastRoot) toastRoot = document.getElementById('toast-root');
  return toastRoot;
}

export function showToast(message, type = 'info') {
  const root = getRoot();
  if (!root) return;
  const el = document.createElement('div');
  el.className = type === 'error' ? 'toast toast-error' : 'toast';
  el.textContent = message;
  root.appendChild(el);
  setTimeout(() => {
    el.style.transition = 'opacity .25s ease';
    el.style.opacity = '0';
    setTimeout(() => el.remove(), 250);
  }, 3200);
}
