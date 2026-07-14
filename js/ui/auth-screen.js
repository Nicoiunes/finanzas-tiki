import { signIn, signUp, translateAuthError } from '../auth.js';

const container = document.getElementById('auth-screen');

let mode = 'signin';

function isValidEmail(value) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
}

export function renderAuthScreen() {
  container.innerHTML = `
    <div class="auth-card">
      <img src="icons/icon-192.png" alt="" class="auth-logo">
      <h1 class="auth-title">Finanzas Tiki</h1>
      <p class="auth-subtitle">Tu control financiero personal, en la nube.</p>

      <div class="segmented mt-0" id="auth-mode" style="margin-bottom:20px">
        <button type="button" data-mode="signin" class="${mode === 'signin' ? 'is-active' : ''}">Iniciar sesión</button>
        <button type="button" data-mode="signup" class="${mode === 'signup' ? 'is-active' : ''}">Crear cuenta</button>
      </div>

      <form id="auth-form" novalidate>
        <div class="field mt-0" id="field-email">
          <label for="auth-email">Email</label>
          <input type="text" id="auth-email" inputmode="email" autocomplete="email" placeholder="vos@ejemplo.com">
        </div>
        <div class="field" id="field-password">
          <label for="auth-password">Contraseña</label>
          <input type="password" id="auth-password" autocomplete="${mode === 'signup' ? 'new-password' : 'current-password'}" placeholder="••••••••">
        </div>
        <div id="auth-error" class="field-error" style="margin:-6px 0 14px; min-height:16px"></div>
        <button class="btn btn-primary" id="auth-submit" type="submit">
          ${mode === 'signin' ? 'Iniciar sesión' : 'Crear cuenta'}
        </button>
      </form>
    </div>
  `;

  document.querySelectorAll('#auth-mode [data-mode]').forEach((btn) => {
    btn.addEventListener('click', () => {
      mode = btn.getAttribute('data-mode');
      renderAuthScreen();
    });
  });

  const form = document.getElementById('auth-form');
  const errorEl = document.getElementById('auth-error');
  const submitBtn = document.getElementById('auth-submit');

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    errorEl.textContent = '';
    document.getElementById('field-email').classList.remove('has-error');
    document.getElementById('field-password').classList.remove('has-error');

    const email = document.getElementById('auth-email').value.trim();
    const password = document.getElementById('auth-password').value;

    if (!isValidEmail(email)) {
      document.getElementById('field-email').classList.add('has-error');
      errorEl.textContent = 'Ingresá un email válido.';
      return;
    }
    if (password.length < 6) {
      document.getElementById('field-password').classList.add('has-error');
      errorEl.textContent = 'La contraseña tiene que tener al menos 6 caracteres.';
      return;
    }

    submitBtn.disabled = true;
    submitBtn.textContent = mode === 'signin' ? 'Ingresando…' : 'Creando cuenta…';
    try {
      if (mode === 'signin') {
        await signIn(email, password);
      } else {
        const result = await signUp(email, password);
        if (!result.session) {
          errorEl.textContent = 'Cuenta creada. Revisá tu email para confirmarla antes de entrar.';
          submitBtn.disabled = false;
          submitBtn.textContent = 'Crear cuenta';
          return;
        }
      }
      // onAuthStateChange en app.js se encarga de mostrar el app-shell
    } catch (err) {
      errorEl.textContent = translateAuthError(err);
      submitBtn.disabled = false;
      submitBtn.textContent = mode === 'signin' ? 'Iniciar sesión' : 'Crear cuenta';
    }
  });
}
