# Finanzas Tiki

PWA de control financiero personal: sueldo fijo + bono variable repartido en gastos de vida, inversión y ahorro hacia un objetivo 100% configurable.

## Uso

Abrí la URL publicada en el celular (Safari en iOS, Chrome en Android) y usá "Agregar a pantalla de inicio" — queda instalada como una app nativa, funciona offline después de la primera carga.

## API de Claude (registro por lenguaje natural)

1. Generá una API key en [console.anthropic.com](https://console.anthropic.com).
2. Pegala en **Ajustes → API de Claude** dentro de la app. Se guarda solo en el `localStorage` de tu dispositivo, nunca se sube a ningún servidor.
3. El uso de la API tiene costo por token (no es gratis) — para un texto corto el costo es de fracciones de centavo por movimiento registrado.

## Backup de datos

Todos los datos viven en `localStorage` del navegador. Desde **Ajustes → Backup** podés exportar un JSON y volver a importarlo si cambiás de dispositivo o borrás el sitio.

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
