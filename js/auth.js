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
  'Password should be at least 6 characters': 'La contraseña tiene que tener al menos 6 caracteres.'
};

export function translateAuthError(error) {
  return AUTH_ERROR_MESSAGES[error?.message] || 'No se pudo completar la operación. Intentá de nuevo.';
}
