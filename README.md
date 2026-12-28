# FIT DUO

Aplicación deportiva para dos perfiles que progresan juntos. MVP desarrollado con React, TypeScript, Vite, Tailwind CSS, Dexie/IndexedDB y PWA.

## Ejecutar localmente

```powershell
npm install
npm run dev
```

## Producción

```powershell
npm run build
npm run preview
```

## Publicar en GitHub Pages

1. Publica el repositorio en GitHub desde VS Code con **Publish to GitHub**.
2. En GitHub, abre **Settings > Pages** y selecciona **GitHub Actions** como origen.
3. Cada push a `main` o `master` construirá y publicará la PWA. La URL aparecerá en **Settings > Pages**.

Para habilitar Supabase en la versión publicada, añade `VITE_SUPABASE_URL` y `VITE_SUPABASE_ANON_KEY` como secretos del repositorio en **Settings > Secrets and variables > Actions**. Usa solo la clave pública `anon`; nunca añadas `service_role`.

## Características del MVP

- Asistente inicial y creación de perfiles.
- Avatares de iconos, ilustrados y femeninos.
- Cambio de perfil sin borrar datos.
- Dashboard personalizado.
- Registro offline de entrenamientos con XP y racha básica, sincronizados con Supabase al recuperar conexión.
- Niveles, retos semanales y recompensas progresivas calculadas desde sesiones, tipos, distancia, ritmo y antigüedad.
- Acceso con usuario y contraseña, sin pedir una dirección de correo real.
- Pausa reversible de cuenta y borrado permanente de cuenta y datos asociados.
- Grupos por código de invitación con estadísticas compartidas; se puede salir y la propiedad se transfiere si hace falta. Las sesiones individuales permanecen privadas.
- Persistencia con IndexedDB.
- Calendario, perfil, navegación escritorio/móvil y tema claro/oscuro.
- PWA instalable con service worker.

## Instalación en iPhone

Para instalar la aplicación en un iPhone, sigue estos pasos:

1. Asegúrate de que tu iPhone tenga la última versión de iOS.
2. Abre Safari y navega a la URL de tu aplicación.
3. Toca el botón de compartir (el cuadrado con una flecha hacia arriba).
4. Selecciona "Añadir a pantalla de inicio".
5. Asigna un nombre a la aplicación y toca "Añadir".

## Sincronización remota

Para habilitar Supabase, copia `.env.example` a `.env.local` y añade la URL y la clave anónima pública de tu proyecto. Aplica todas las migraciones en orden desde el SQL Editor o Supabase CLI. En Authentication > Providers > Email, desactiva la confirmación por email: la app convierte el nombre de usuario en un identificador interno y no solicita ni envía correo real.

Cada cuenta usa una contraseña de al menos 12 caracteres con letras y números; no se guarda en FitDuo, la gestiona Supabase Auth. No uses la misma contraseña que en otros servicios. En Supabase, configura también una longitud mínima de 12 y activa la protección contra contraseñas filtradas si está disponible. Las sesiones se guardan localmente y los cambios pendientes se suben al volver a tener conexión.

El formulario bloquea el nombre de usuario durante 15 minutos después de tres contraseñas incorrectas en ese navegador. Para limitar también las llamadas directas a Supabase, configura **Authentication > Rate Limits > Token refresh** en 3. Supabase comparte ese límite por IP entre inicios de sesión y renovaciones de sesión; si muchos usuarios comparten red, un valor tan bajo puede bloquearlos temporalmente.

La migración 008 añade el estado de pausa a RLS. La función `delete-account` requiere JWT, usa la clave administrativa solo en el runtime de Edge Functions y elimina al usuario autenticado; las claves foráneas borran los datos asociados. Nunca añadas una clave `secret` o `service_role` al frontend, al repo ni a `VITE_*`.

No incluyas la clave `service_role` en el frontend.

## Privacidad del compañero

La aplicación permite el registro y seguimiento de entrenamientos en pareja. Asegúrate de que ambos usuarios estén de acuerdo con compartir su información y progreso. La privacidad y el consentimiento son fundamentales.
