# supabase28 · el portal conectado a Supabase

Fecha: 18 dic 2026. Es el paso 2 del plan del brief: un adaptador de datos.

## Qué cambia

- `fuente/modulos/supabase28.js` imita la base del prototipo sobre la tabla `public.docs`:
  - `collection(col).onSnapshot`, `doc(id).set/update/delete` y `batch()`;
  - lectura en páginas de 1.000 filas;
  - tiempo real con un solo canal, que recarga al reconectar.
- El portal no se reescribió. `fuente/armado/supabase28.py` lo inserta en `src27.html` y cambia el arranque: primero intenta Supabase y, si no puede, sigue en modo demostración igual que antes.
- **A qué mesa queda cada documento** (`docs.mesa_id`), en este orden:
  1. su `mesaId`;
  2. en `mesas`, su propio id;
  3. la mesa de su evento (`eventoId`);
  4. si no hay ninguno, global (`null`), como el banco de oradores.
- Entrada provisional por enlace al correo en `#entrar`, mientras Hernán decide la entrada por WhatsApp.
  - Solo entran correos que ya existen en Supabase Auth (`shouldCreateUser:false`). Nadie se registra solo.
- `node fuente/publicar.js` (o `npm run publicar`) regenera `public/index.html` desde `src27.html` y `fuente/logo.b64`.

## Cuándo se conecta

Solo cuando se cumplen las tres condiciones:

1. `LA_SB.key` tiene la clave pública (publishable o anon) del proyecto.
2. La página corre en la web, no en `file://`. Por eso las pruebas siguen en demostración.
3. Hay sesión iniciada.

Hoy `LA_SB.key` está vacía: la versión publicada sigue en modo demostración hasta que se pegue la clave.

## Pruebas

- `node pruebas/supabase.js` cubre el adaptador con un Supabase falso en memoria: 28 de 28.
- Las 5 suites de siempre siguen en 380 de 380.

## Para activarlo (Daniel, con acceso a Supabase)

1. **Clave:** Supabase → Project Settings → API Keys → copiar la *publishable* (o *anon*). Pegarla en `LA_SB.key` de `fuente/src27.html` y en `fuente/modulos/supabase28.js`. Luego correr `npm run publicar`. Esta clave es pública por diseño; la *secret* o *service_role* **nunca** va en el repo.
2. **Auth → URL Configuration:**
   - Site URL: `https://app.leadershipamericas.com`.
   - Redirect URLs: la misma URL y `http://localhost:*` para pruebas.
3. **Usuarios del piloto:** se crean desde `#admin` con su mesa, rol y comité (ver `admin28.md`). Sin mesa, la persona entra pero no ve nada (RLS).
4. **Verificar:** entrar en dos navegadores con usuarios de la misma mesa, crear un evento en uno y comprobar que aparece en el otro. Con un usuario de otra mesa no debe aparecer.

## Pendientes que salen de esto

Resueltos en [`admin28.md`](admin28.md):

- **Banco de oradores:** quién puede agregar, editar o borrar oradores se configura en #admin (migración `0004`).
- **Páginas públicas:** usan una copia limpia (`public.publicos`) y `publico_enviar()`.
- **Entrada:** correo y clave por defecto; código por WhatsApp y enlace al correo se prenden en #admin.

Sigue pendiente:

- **Fotos:** siguen en base64 dentro de los documentos. Hay que pasarlas a Storage antes de cargar muchas.
