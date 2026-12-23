# WhatsApp real · cómo está armado y cómo encenderlo

Leadership Las Américas · 22 dic 2026. Complementa a `docs/whatsapp-produccion.md` (reglas, costos, catálogo, intenciones).

## La idea en una línea

El asistente de WhatsApp real corre **el mismo código del portal** que el simulador `#wa`. No es una copia reescrita: el servidor carga `fuente/src27.html` sin navegador y le pasa cada mensaje que llega. Por eso lo que pasa en las 94 pruebas de `wa27` es lo que va a pasar con WhatsApp de verdad.

```
Meta (WhatsApp Cloud API)
   │  POST firmado (X-Hub-Signature-256)
   ▼
wa-webhook (Edge Function) ── guarda en wa_entrantes (una sola vez por mensaje)
   │
   ▼
motor del portal (src27 sin navegador + datos de public.docs)
   │  identidad por celular → intención → acción (mismas colecciones del portal)
   ▼
lo que el asistente «envió» → wa_envios (una sola vez) → Graph API → la persona
                                   ▲
wa-cron (cada minuto, pg_cron) ────┘  recordatorios, semáforo 7 a. m., ventanilla del orador
```

## Piezas

| Pieza | Qué hace |
|---|---|
| `supabase/functions/wa-webhook` | URL que se registra en Meta. Verifica la firma, responde 200 de inmediato y procesa en segundo plano. |
| `supabase/functions/wa-cron` | Motor de fechas. Lo llama `pg_cron` cada minuto (`supabase/wa-cron.sql`). Con `{"salud":true}` solo arranca el motor y cuenta datos. |
| `supabase/functions/_compartido/motor.ts` | Carga el portal sin navegador (linkedom) con una base en memoria que guarda cada cambio en `public.docs`. |
| `supabase/functions/_compartido/meta.ts` | Firma, lectura del webhook y armado de lo que sale: texto, botones, listas y plantillas. |
| `supabase/functions/_compartido/servidor.ts` | Une todo: interruptor, ventana de 24 h, idempotencia, fotos a Storage, sesiones. |
| `supabase/functions/_compartido/portal.js` | Copia del código del portal para el servidor. **Se genera** con `npm run publicar`. |
| Migración `0008_whatsapp_real` | Tablas `wa_entrantes`, `wa_envios`, `wa_sesiones`; `ajustes.whatsapp` (apagado); bucket `mesa` acepta documentos. |
| `#admin` → pestaña **WhatsApp** | Interruptor, números del piloto y últimos envíos con su estado (entregado, leído, error). |
| `fuente/plantillas-meta.mjs` | Crea en Meta las 47 plantillas del catálogo de una vez. |

## Reglas que ya cumple

- **Interruptor general apagado.** Mientras `envio_real` esté apagado no se procesa ni se envía nada. Se enciende desde `#admin` → WhatsApp, y pide confirmación.
- **Números del piloto.** Si hay números en la lista, solo esas personas usan el asistente y solo a ellas les sale algo. Sirve para el número de prueba de Meta (máximo 5 destinatarios) y para el piloto de Cali y Pereira.
- **Ventana de 24 h.** Si la persona escribió hace menos de 24 h, la respuesta sale como mensaje normal (gratis). Si no, sale con su plantilla aprobada.
- **Plantillas.** Cada texto del portal tiene su plantilla. Si un aviso no cuadra con ninguna (por ejemplo, un cambio de orador escrito para un comité), sale `la_mensaje_nuevo`: «Tienes un mensaje nuevo… Toca *Ver mensaje*». Al tocar, llega el texto completo.
- **Una sola vez.** Meta reintenta los webhooks y el cron corre cada minuto. Cada mensaje entra y sale una sola vez.
- **Botones.** Los botones de las plantillas (Aprobar, Confirmo, Listo…) hacen la misma acción que en el simulador.
- **Fotos y documentos.** Se bajan de Meta y se guardan en Storage, en `mesa/whatsapp/<mesa>/`. El portal recibe un link firmado por un año.
- **Número desconocido.** Responde una vez al día: «pídele a tu capitán de mesa que te agregue».
- **Las mesas de ejemplo no existen en el servidor.** El celular de una persona de ejemplo no entra.
- **Sin doble despacho.** Con Supabase conectado, el navegador ya no «despacha» mensajes programados. Solo el servidor envía, para que no se pierda ninguno.
- **Grupos y listas de difusión no salen.** La API de Meta no escribe a grupos: el resumen de la sala (SAL-01) y las ventas a listas (VEN-xx) quedan en el portal.

## Para encenderlo (en orden)

1. **Meta**
   1. Crear el Business Manager con `info@leadershipgeamericas.com`.
   1. Crear la app en developers.facebook.com, de tipo Empresa, y agregarle el producto **WhatsApp**.
   1. Anotar el **Phone number ID**, el **WhatsApp Business Account ID** y el **App Secret** (Configuración de la app → Básica).
   1. Crear un **usuario del sistema** con token permanente y permisos `whatsapp_business_messaging` y `whatsapp_business_management`.
1. **Secretos en Supabase** (Edge Functions → Secrets, o `supabase secrets set`):
   - `WA_TOKEN`: el token permanente.
   - `WA_PHONE_ID`: el Phone number ID.
   - `WA_APP_SECRET`: el App Secret, para verificar la firma.
   - `WA_VERIFY_TOKEN`: una palabra larga inventada, que se usa en el paso 3.
   - `WA_CRON_SECRETO`: otra palabra larga inventada.
1. **Webhook en Meta** (WhatsApp → Configuración):
   - URL: `https://rgcuaaxsmdiuuwjcfwjo.supabase.co/functions/v1/wa-webhook`
   - Token de verificación: el mismo `WA_VERIFY_TOKEN`.
   - Suscribirse al campo **messages**.
1. **Plantillas:** `WA_WABA_ID=... WA_TOKEN=... node fuente/plantillas-meta.mjs --enviar`. Meta las revisa, normalmente en minutos u horas.
1. **Cron:** correr `supabase/wa-cron.sql` en el SQL Editor (con el mismo `WA_CRON_SECRETO` en Vault).
1. **Probar:** en `#admin` → WhatsApp, poner los números de prueba y encender. Escribir «hola» al número de prueba de Meta.
1. **Piloto:** cargar a las personas de Cali y Pereira con su celular y pasar sus números a la lista.

### Estado al 23 de diciembre de 2026

- Hechos los pasos 1 a 5. La app de Meta se llama **Leadership Asistente**, porque Meta no permite la palabra «WhatsApp» en el nombre. Está en el portafolio **Leader Ship Las Americas** y usa el número de prueba de Meta.
- El usuario del sistema es `leadership-servidor`. Necesita acceso **total** a la cuenta de WhatsApp y a la **cuenta de mensajes** (la de prueba). Con acceso solo a plantillas, Meta responde «You do not have WhatsApp granular permission for sending messages».
- Ya están los secretos en Supabase, el webhook verificado y la app suscrita a la cuenta. El cron corre cada minuto y responde `envio_real apagado`.
- **Plantillas:**
  - Meta rechaza los cuerpos con «demasiadas variables para su longitud». Por eso nueve textos se alargaron con una frase fija.
  - `la_verificar_numero` (AUTHENTICATION) solo se puede crear cuando Meta verifique el negocio.
- **Falta publicar la app.** Mientras no esté publicada, Meta solo entrega al webhook los mensajes de prueba del panel, no los que escriben las personas. Para publicarla se pide la política de privacidad, que está en `/privacidad` (`public/privacidad.html`).

## Pruebas

- `node pruebas/wa-real.mjs`: 53 pruebas, sin Meta ni red. Cubre firma, idempotencia, interruptor, lista del piloto, sesiones que sobreviven a un reinicio, plantillas y sus botones, respaldo, fotos, estados de entrega, cron, y que cada texto del portal cuadre con su plantilla en 40 días simulados.
- `node pruebas/base.js`: tablas nuevas con su seguridad. Solo la administración ve los envíos y los celulares del piloto.
- `node pruebas/admin.js`: pestaña WhatsApp.

## Pendiente

- **Darse de baja desde el chat.** Hoy no hay una palabra para dejar de recibir mensajes. La política de privacidad dice que se pide al capitán o por correo.

- **Claude Haiku para texto libre.** Hoy entiende por palabras clave (el mismo emparejador del simulador). Para agregar Haiku hace falta `ANTHROPIC_API_KEY` y la decisión de Hernán.
- **Copia pública de eventos creados por WhatsApp.** Un evento creado desde el chat aparece en la cartelera cuando un miembro abre el portal.
- **Listas de difusión** (ventas VEN-xx, encuesta a asistentes) y **grupos de sala**.
- **Fotos en el portal:** hoy reciben un link firmado por un año. Cuando el portal lea Storage directo (migración 0007), se guardará solo la ruta.

### Dominio propio (23 de diciembre de 2026)
- La plataforma abre en `https://app.leadershipamericas.com` (CNAME en GoDaddy → Vercel). `boletas.leadershipamericas.com` también apunta al proyecto, reservado para la boletería.
- `leadershipge.vercel.app` redirige (308) al dominio nuevo. **No quitar esa redirección**: los botones de enlace de las plantillas ya enviadas a Meta tienen fija la URL `https://leadershipge.vercel.app/#cartelera`, y Meta no deja cambiarla sin crear plantillas nuevas.
- Secreto `LA_APP_URL=https://app.leadershipamericas.com/`; Supabase Auth: Site URL al dominio nuevo y las dos URLs en Redirect URLs.
