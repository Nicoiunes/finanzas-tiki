import { signIn, signUp, requestPasswordReset, updatePassword, translateAuthError } from '../auth.js';

const container = document.getElementById('auth-screen');

let mode = 'signin'; // 'signin' | 'signup' | 'reset'

function isValidEmail(value) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
}

const SUBMIT_LABELS = {
  signin: ['Iniciar sesión', 'Ingresando…'],
  signup: ['Crear cuenta', 'Creando cuenta…'],
  reset: ['Mandarme el link', 'Enviando…']
};

function header(subtitle) {
  return `
    <img src="icons/icon-192.png" alt="" class="auth-logo">
    <h1 class="auth-title">Finanpro</h1>
    <p class="auth-subtitle">${subtitle}</p>
  `;
}

export function renderAuthScreen() {
  const isReset = mode === 'reset';
  container.innerHTML = `
    <div class="auth-card">
      ${header(isReset
        ? 'Escribí tu email y te mandamos un link para crear una contraseña nueva.'
        : 'Tu control financiero personal, en la nube.')}

      ${isReset ? '' : `
        <div class="segmented mt-0" id="auth-mode" style="margin-bottom:20px">
          <button type="button" data-mode="signin" class="${mode === 'signin' ? 'is-active' : ''}">Iniciar sesión</button>
          <button type="button" data-mode="signup" class="${mode === 'signup' ? 'is-active' : ''}">Crear cuenta</button>
        </div>
      `}

      <form id="auth-form" novalidate>
        <div class="field mt-0" id="field-email">
          <label for="auth-email">Email</label>
          <input type="text" id="auth-email" inputmode="email" autocomplete="email" placeholder="vos@ejemplo.com">
        </div>
        ${isReset ? '' : `
          <div class="field" id="field-password">
            <label for="auth-password">Contraseña</label>
            <input type="password" id="auth-password" autocomplete="${mode === 'signup' ? 'new-password' : 'current-password'}" placeholder="••••••••">
          </div>
        `}
        <div id="auth-error" class="field-error" style="margin:-6px 0 14px; min-height:16px"></div>
        <div id="auth-info" class="auth-info" hidden></div>
        <button class="btn btn-primary" id="auth-submit" type="submit">${SUBMIT_LABELS[mode][0]}</button>
      </form>

      ${mode === 'signin' ? '<button type="button" class="auth-link" data-go="reset">¿Olvidaste tu contraseña?</button>' : ''}
      ${isReset ? '<button type="button" class="auth-link" data-go="signin">Volver a iniciar sesión</button>' : ''}
    </div>
  `;

  container.querySelectorAll('#auth-mode [data-mode], [data-go]').forEach((btn) => {
    btn.addEventListener('click', () => {
      mode = btn.getAttribute('data-mode') || btn.getAttribute('data-go');
      renderAuthScreen();
    });
  });

  const form = document.getElementById('auth-form');
  const errorEl = document.getElementById('auth-error');
  const infoEl = document.getElementById('auth-info');
  const submitBtn = document.getElementById('auth-submit');
  const [idleLabel, busyLabel] = SUBMIT_LABELS[mode];

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    errorEl.textContent = '';
    infoEl.hidden = true;
    document.getElementById('field-email').classList.remove('has-error');
    document.getElementById('field-password')?.classList.remove('has-error');

    const email = document.getElementById('auth-email').value.trim();
    const password = document.getElementById('auth-password')?.value ?? '';

    if (!isValidEmail(email)) {
      document.getElementById('field-email').classList.add('has-error');
      errorEl.textContent = 'Ingresá un email válido.';
      return;
    }
    if (!isReset && password.length < 6) {
      document.getElementById('field-password').classList.add('has-error');
      errorEl.textContent = 'La contraseña tiene que tener al menos 6 caracteres.';
      return;
    }

    submitBtn.disabled = true;
    submitBtn.textContent = busyLabel;
    try {
      if (mode === 'signin') {
        await signIn(email, password);
      } else if (mode === 'signup') {
        const result = await signUp(email, password);
        if (!result.session) {
          errorEl.textContent = 'Cuenta creada. Revisá tu email para confirmarla antes de entrar.';
          submitBtn.disabled = false;
          submitBtn.textContent = idleLabel;
          return;
        }
      } else {
        await requestPasswordReset(email);
        infoEl.textContent = 'Listo. Si hay una cuenta con ese email, te llega un link para crear una contraseña nueva. Revisá también la carpeta de spam.';
        infoEl.hidden = false;
        submitBtn.disabled = false;
        submitBtn.textContent = idleLabel;
        return;
      }
      // onAuthStateChange en app.js se encarga de mostrar el app-shell
    } catch (err) {
      errorEl.textContent = translateAuthError(err);
      submitBtn.disabled = false;
      submitBtn.textContent = idleLabel;
    }
  });
}

/**
 * Pantalla para elegir una contraseña nueva después de abrir el link del email.
 * onDone se llama cuando la contraseña quedó guardada.
 */
export function renderNewPasswordScreen(onDone) {
  container.innerHTML = `
    <div class="auth-card">
      ${header('Elegí tu contraseña nueva.')}
      <form id="newpass-form" novalidate>
        <div class="field mt-0" id="field-newpass">
          <label for="newpass">Contraseña nueva</label>
          <input type="password" id="newpass" autocomplete="new-password" placeholder="••••••••">
        </div>
        <div class="field" id="field-newpass2">
          <label for="newpass2">Repetila</label>
          <input type="password" id="newpass2" autocomplete="new-password" placeholder="••••••••">
        </div>
        <div id="newpass-error" class="field-error" style="margin:-6px 0 14px; min-height:16px"></div>
        <button class="btn btn-primary" id="newpass-submit" type="submit">Guardar contraseña</button>
      </form>
    </div>
  `;

  const form = document.getElementById('newpass-form');
  const errorEl = document.getElementById('newpass-error');
  const submitBtn = document.getElementById('newpass-submit');

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    errorEl.textContent = '';
    const p1 = document.getElementById('newpass').value;
    const p2 = document.getElementById('newpass2').value;
    if (p1.length < 6) {
      errorEl.textContent = 'La contraseña tiene que tener al menos 6 caracteres.';
      return;
    }
    if (p1 !== p2) {
      errorEl.textContent = 'Las dos contraseñas no coinciden.';
      return;
    }
    submitBtn.disabled = true;
    submitBtn.textContent = 'Guardando…';
    try {
      await updatePassword(p1);
      onDone();
    } catch (err) {
      errorEl.textContent = translateAuthError(err);
      submitBtn.disabled = false;
      submitBtn.textContent = 'Guardar contraseña';
    }
  });
}
