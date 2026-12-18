# Leadership Las Américas · plataforma de las mesas

Plataforma para que cada mesa de liderazgo (por ciudad) organice sus eventos con sus 7 comités: Oradores, Comunicaciones, Audiovisuales, Logística, Protocolo, Finanzas y Atención al orador.

- **Entrada principal:** asistente de WhatsApp (cada rol trabaja desde el chat; hoy simulado en `#wa`).
- **Registro y tableros:** 4 portales web: Administrativo ROYAL, Capitán de mesa, Capitán de comité, Delegado.
- **Mapa de cómo está armada:** [`docs/arquitectura.html`](docs/arquitectura.html).
- **Brief completo para quien continúa el desarrollo:** [`docs/BRIEF.md`](docs/BRIEF.md).

## Qué hay en el repo

| Carpeta | Qué es |
|---|---|
| `public/index.html` | La plataforma completa en un archivo (lo que publica Vercel). Hoy corre en **modo demostración** con datos de ejemplo. |
| `fuente/` | Cómo se arma: `src27.html` (fuente sin logo), `modulos/` (un .js/.css por área) y `armado/` (scripts en Python que se aplicaron en orden, sprint por sprint). |
| `pruebas/` | Pruebas automáticas con Playwright: evento completo solo por WhatsApp (94), simulación de operador (161), flujos (87), ROYAL (23), demostración (15). |
| `supabase/migrations/` | Esquema de la base con seguridad por mesa (aplicado en Supabase, ver `supabase/PRUEBA-RLS.md`). |
| `docs/` | Catálogo de WhatsApp para Meta (30 plantillas, 37 intenciones), notas de cada sprint y el mapa de arquitectura. |

## Plan de paso a producción

1. **Hecho:** código en GitHub y publicación automática en Vercel (`vercel.json` publica la carpeta `public`).
2. **Hecho · base de datos:** migraciones 0001 a 0003 aplicadas. Es una tabla de documentos con la misma forma que la base del prototipo y seguridad por mesa (RLS), para que el portal funcione sin reescribirse.
3. **Hecho en código · conectar el portal** (ver [`docs/supabase28.md`](docs/supabase28.md); falta pegar la clave pública y crear usuarios): el portal solo usa `collection(col).onSnapshot`, `doc(id).set/update/delete` y `batch()`. Se reemplaza esa capa por un adaptador de Supabase (con tiempo real) y se corren las mismas pruebas.
4. **Hecho en código · entrada y administración** (ver [`docs/admin28.md`](docs/admin28.md)): correo y clave (con clave temporal que se cambia al entrar), código por WhatsApp y enlace al correo, configurables en `#admin`. Cada persona entra directo a su mesa y rol. Páginas públicas por link de WhatsApp con una copia limpia de cada evento.
5. **WhatsApp real:** función de Supabase como webhook de WhatsApp Cloud API, plantillas aprobadas por Meta y Claude Haiku para entender el texto libre (solo tareas de la mesa). Ver `docs/whatsapp-produccion.md`.
6. **Fase 2:** boletería con QR firmado en el servidor, pasarela de pago (Wompi o Mercado Pago) y envío de la boleta al WhatsApp y al correo.

## Reglas

- Nunca subir claves: van en las variables de entorno de Vercel y en los secretos de Supabase.
- La calificación de oradores (A/B/C) es interna: solo la ve el comité de Oradores de la mesa, el capitán y ROYAL.
- Un capitán solo ve su mesa; solo ROYAL ve todas.

## Correr las pruebas

```bash
npm install
npx playwright-core install chromium   # si no tienes Chromium
npm run pruebas
```

Cada prueba prepara su copia en `pruebas/.salida/` y fija el reloj a las 04:40 UTC (horario de silencio de WhatsApp). Resultado del 18 dic 2026: 380 de 380 en las 5 suites, más las pruebas de Supabase: adaptador 28, entrada y admin 58, base con RLS 46, función de usuarios 24, código por WhatsApp 10. Para la base se usa PGlite (`npm install` lo trae).
