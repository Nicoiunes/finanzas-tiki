import { supabase } from './supabase-client.js';

export async function signUp(email, password) {
  const { data, error } = await supabase.auth.signUp({ email, password });
  if (error) throw error;
  return data;
}

export async function signIn(email, password) {
  const { data, error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) throw error;
  return data;
}

export function appUrl() {
  return window.location.origin + window.location.pathname;
}

export async function requestPasswordReset(email) {
  const { error } = await supabase.auth.resetPasswordForEmail(email, { redirectTo: appUrl() });
  if (error) throw error;
}

export async function updatePassword(password) {
  const { error } = await supabase.auth.updateUser({ password });
  if (error) throw error;
}

export async function signOut() {
  const { error } = await supabase.auth.signOut();
  if (error) throw error;
}

export function currentUser() {
  return supabase.auth.getUser();
}

let currentEmail = null;

export function getCurrentEmail() {
  return currentEmail;
}

export function setCurrentEmail(email) {
  currentEmail = email;
}

const AUTH_ERROR_MESSAGES = {
  'Invalid login credentials': 'Email o contraseña incorrectos.',
  'User already registered': 'Ya existe una cuenta con ese email.',
  'Password should be at least 6 characters': 'La contraseña tiene que tener al menos 6 caracteres.',
  'New password should be different from the old password.': 'La contraseña nueva tiene que ser distinta de la anterior.'
};

export function translateAuthError(error) {
  const msg = error?.message || '';
  if (AUTH_ERROR_MESSAGES[msg]) return AUTH_ERROR_MESSAGES[msg];
  if (error?.code === 'email_not_confirmed' || /email not confirmed/i.test(msg)) {
    return 'Tu email todavía no está confirmado. Revisá tu correo y tocá el link de confirmación.';
  }
  if (error?.status === 429 || /rate limit|too many/i.test(msg)) {
    return 'Hubo demasiados intentos seguidos. Esperá unos minutos y probá de nuevo.';
  }
  if (error?.name === 'AuthRetryableFetchError' || /failed to fetch|load failed|network/i.test(msg) || error?.status === 0 || error?.status >= 500) {
    return 'No se pudo conectar con el servidor de la app. Puede estar pausado o sin conexión.';
  }
  return 'No se pudo completar la operación. Intentá de nuevo.';
}
