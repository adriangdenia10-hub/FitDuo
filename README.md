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

## Características del MVP

- Asistente inicial y creación de perfiles.
- Cambio de perfil sin borrar datos.
- Dashboard personalizado.
- Registro offline de entrenamientos con XP y racha básica.
- Persistencia con IndexedDB.
- Cola local de sincronización preparada.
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

El MVP funciona localmente sin claves. Para habilitar Supabase, copia `.env.example` a `.env.local`, añade la URL y la clave anónima públicas de tu proyecto gratuito y aplica las migraciones desde el SQL Editor o Supabase CLI.

No incluyas la clave `service_role` en el frontend.

## Privacidad del compañero

La aplicación permite el registro y seguimiento de entrenamientos en pareja. Asegúrate de que ambos usuarios estén de acuerdo con compartir su información y progreso. La privacidad y el consentimiento son fundamentales.
