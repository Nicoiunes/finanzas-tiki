# Finanzas Tiki

PWA de control financiero personal multiusuario: sueldo fijo + bono variable repartido en gastos de vida, inversión (con portafolio real) y ahorro hacia un objetivo 100% configurable. Cada usuario tiene sus datos privados en Supabase (Postgres + Auth + RLS).

## Uso

Abrí la URL publicada en el celular (Safari en iOS, Chrome en Android), creá una cuenta con email + contraseña, y usá "Agregar a pantalla de inicio" — queda instalada como una app nativa. El shell de la app carga offline, pero cargar o editar datos requiere conexión (todo vive en Supabase, no en este dispositivo).

## Backend (Supabase)

- Schema completo (tablas, RLS, funciones) en [`supabase/schema.sql`](supabase/schema.sql) — se corre una sola vez en el SQL Editor del proyecto.
- Credenciales (Project URL + anon key) están en `js/supabase-client.js`. La anon key es segura de commitear en un repo público: la protección real es Row Level Security a nivel de base de datos, no el secreto de la key.
- Auth: email + contraseña únicamente (sin confirmación de email, pensado para un grupo cerrado de usuarios conocidos). Google OAuth queda para una iteración futura.
- Migración desde la versión vieja (`localStorage`): si un usuario tiene datos de antes guardados en su navegador, Ajustes le ofrece un botón para importarlos una sola vez a su cuenta nueva.

## Backup de datos

Los datos viven en Supabase, sincronizados entre dispositivos. Desde **Ajustes → Backup** podés igual descargar una copia en JSON como respaldo manual.

## Actualizar el deploy

```bash
git add -A
git commit -m "Describir el cambio"
git push
```

GitHub Pages se actualiza solo a los pocos minutos de cada push a `main`.

## Desarrollo local

```bash
npx serve -l 8811 .
```

Sin build step: HTML/CSS/JS plano con ES modules nativos.
