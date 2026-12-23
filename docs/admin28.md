# admin28 · administración, entrada y páginas públicas

Fecha: 18 dic 2026. Continúa [`supabase28.md`](supabase28.md).

## 1. Cómo se entra

Hay tres formas de entrar. El admin prende o apaga cada una en **#admin → Formas de entrar**. Si hay más de una prendida, la persona escoge en la pantalla de entrada.

| Forma | Cómo funciona | Qué necesita |
|---|---|---|
| **Correo y clave** (prendida) | El admin crea el usuario y la plataforma genera una clave temporal. El admin se la pasa a la persona, por ejemplo con el botón «Enviar por WhatsApp». Al entrar por primera vez, la plataforma le pide escoger su propia clave. Si la olvida, «Olvidé mi clave» le manda un enlace al correo. | Nada más. Funciona desde ya. |
| **Código por WhatsApp** (apagada) | La persona escribe su celular y le llega un código de 6 dígitos por WhatsApp. Lo escribe y entra. No necesita clave. | El número de Leadership verificado en Meta, la plantilla `la_verificar_numero` (AUTHENTICATION) aprobada y el hook configurado (ver la sección 4). |
| **Enlace al correo** (apagada) | Le llega un enlace al correo y entra con un toque. | Nada más, pero los correos gratuitos de Supabase son pocos por hora. Para muchas personas conviene configurar un SMTP propio. |

Reglas que aplican siempre:

- **Nadie se registra solo.** Solo entran las personas que el admin creó (`shouldCreateUser:false`).
- **Al entrar, cada persona va directo a su mesa, su rol y su comité.** Se toma de `mesas_miembros`. Si el admin la enlazó con una persona de la mesa, el portal ya sabe quién es y no pregunta «¿Quién eres?».
- **Si un usuario no tiene mesa**, entra pero no ve datos, y la plataforma le dice que pida acceso.
- **«Mostrar ejemplos a quien no ha entrado»** (prendido) deja ver la demostración sin entrar. Si se apaga, la plataforma pide entrar antes de mostrar algo; las páginas públicas siguen abiertas.

## 2. Páginas públicas y links de WhatsApp

**Cómo está pensado:** el asistente y las plantillas de WhatsApp mandan links como `https://app.leadershipamericas.com/#pagina/<evento>` (comprar o ver el evento), `#encuesta/<evento>` y `#registro-orador`. Quien abre el link **no necesita entrar**.

**Cómo funciona por dentro:**

1. El público no puede leer la base de la mesa (`docs`).
2. Cuando un miembro de la mesa con sesión abre el portal, el portal guarda una **copia limpia** de cada evento aprobado en `public.publicos`.
   - Si el evento está en venta, la copia lleva nombre, fecha, hora, lugar, orador confirmado, entradas y flyer.
   - Si todavía no está en venta, solo lleva nombre, fecha y estado; su página dice «aún no está disponible».
   - El servidor vuelve a filtrar los campos con una lista fija. Una copia **nunca** lleva teléfonos, correos, presupuesto, tareas ni finanzas.
3. El visitante solo lee esas copias y solo puede enviar dos cosas con `publico_enviar()`:
   - la **encuesta**, que queda en la mesa del evento;
   - el **registro de orador**, que llega al banco nacional marcado como «pendiente».
4. El admin puede apagar cada página en **#admin → Páginas públicas**.

**Límite conocido:** la copia se actualiza cuando alguien de la mesa abre el portal después del cambio. En la operación normal eso pasa solo, porque quien aprueba el flyer o confirma al orador lo hace desde el portal. Cuando llegue el WhatsApp real, la función del webhook hará lo mismo en el servidor.

## 3. Módulo #admin

Lo abre cualquier usuario de la tabla `public.admins` desde el botón de cuenta (abajo a la derecha) → «Administración», o en `/#admin`.

- **Usuarios:**
  - crear (nombre, correo o celular, clave temporal opcional, admin sí o no);
  - darle una o varias mesas, cada una con rol, comité y la persona del portal;
  - editar;
  - «Nueva clave temporal»;
  - desactivar o activar.
  - Lo hace la función `admin-usuarios`, porque necesita la llave secreta y esa llave no puede ir al navegador.
- **Permisos:** quién puede agregar, editar o borrar oradores del banco nacional, quién ve la calificación A/B/C y quién publica eventos. Cada permiso es una lista de roles o de «Comité de…». La base lo aplica con RLS (`privado.puede`), no solo la pantalla.
- **Formas de entrar** y **Páginas públicas:** ver las secciones 1 y 2.

Valores por defecto (migración `0004`):

| Permiso | Quién |
|---|---|
| Agregar y editar oradores | ROYAL, capitán de mesa y comité de Oradores |
| Borrar oradores | ROYAL |
| Ver calificaciones | ROYAL, capitán de mesa y comité de Oradores (igual que antes) |
| Publicar eventos | ROYAL, capitán de mesa, capitán de comité y delegado |

## 4. Puesta en marcha (una sola vez, con acceso a Supabase)

```bash
supabase login
supabase link --project-ref rgcuaaxsmdiuuwjcfwjo
supabase db push                                   # aplica 0004
supabase functions deploy admin-usuarios
# Primer admin (la llave secreta solo en la terminal; está en Settings → API Keys → secret / service_role):
$env:SUPABASE_SERVICE_ROLE_KEY="..."; node supabase/crear-admin.mjs correo@dominio.com "Nombre Apellido"
```

Después:

1. Pegar la clave pública en `LA_SB.key` (ver `supabase28.md`), correr `npm run publicar` y hacer merge.
2. En **Auth → URL Configuration**, poner Site URL `https://app.leadershipamericas.com` y la misma URL en Redirect URLs.

Para el código por WhatsApp (cuando Meta apruebe):

```bash
supabase functions deploy auth-whatsapp --no-verify-jwt
supabase secrets set WA_TOKEN=... WA_PHONE_ID=... AUTH_WA_HOOK_SECRET="v1,whsec_..."
```

Después, en Supabase:

1. **Auth → Hooks → Send SMS hook (HTTP):** apuntar a `https://rgcuaaxsmdiuuwjcfwjo.supabase.co/functions/v1/auth-whatsapp`. Supabase muestra el secreto que va en `AUTH_WA_HOOK_SECRET`.
2. **Auth → Providers → Phone:** activarlo.
3. Prender «Código por WhatsApp» en #admin.

## 5. Pruebas

| Prueba | Qué cubre | Resultado |
|---|---|---|
| `node pruebas/base.js` | Migraciones 0001 a 0004 y RLS en un Postgres real embebido (PGlite) | 46 de 46 |
| `node pruebas/admin.js` | Entrada, cambio de clave, portal por rol, páginas públicas, copia pública y #admin | 58 de 58 |
| `node pruebas/admin-usuarios.mjs` | La función de usuarios | 24 de 24 |
| `node pruebas/auth-whatsapp.mjs` | El hook del código por WhatsApp (firma y mensaje de Meta) | 10 de 10 |
| Las 5 suites originales y `supabase.js` | Lo que ya existía | 380 + 28 |

`npm run pruebas` corre todo.
