# WhatsApp como interfaz principal · Preparación para producción

Leadership Las Américas · sprint src27. En el prototipo (`src27.html`, ruta `#wa`) todo es simulado: no se envía ningún mensaje real ni se llama a ningún servicio externo. Este documento dice qué hay que montar para que funcione de verdad. La misma información está dentro de la app en `#wa-prod` (portal ROYAL o `?debug=1`).

## 1. Arquitectura (webhook)

1. **WhatsApp Cloud API**: número de Leadership verificado en Meta Business. Cada mensaje entrante llega al webhook.
1. **Supabase Edge Function `wa-webhook`**: verifica la firma `X-Hub-Signature-256` con el App Secret, responde 200 en menos de 5 s y encola el trabajo en la tabla `wa_entrantes` (idempotente por `message.id`). Responde también la verificación `hub.challenge` del alta del webhook.
1. **Identidad = número de teléfono**: el `wa_id` del remitente se busca en `personas.telefono` y `oradores.whatsapp`, normalizados a E.164 (últimos 10 dígitos en Colombia). Número desconocido: respuesta fija «pídele a tu capitán de mesa que te agregue». No hay usuario ni contraseña.
1. **Intención**: los botones y las filas de lista traen su `id` (no necesitan IA). El texto libre pasa por **Claude Haiku** como clasificador (ver sección 6). Si no es del dominio, respuesta fija que redirige al menú.
1. **Acción**: la misma lógica del portal escribe en las mismas tablas (`eventos`, `tareas`, `registros`, `gastos`, `cierres`, `evaluaciones`, `mensajes`) y deja bitácora en `wa_acciones` (quién, qué, por WhatsApp). El portal se actualiza en tiempo real con Supabase Realtime: el portal queda como registro.
1. **Salida**: `POST /{phone-number-id}/messages`. Dentro de la ventana de 24 h: texto libre e interactivos (botones y listas). Fuera de la ventana: solo plantillas aprobadas.
1. **Motor de fechas**: `pg_cron` cada 5 minutos corre los recordatorios (tareas por vencer y vencidas, semáforo de las 7 a. m., ventanilla del orador de las 9 a. m.) aplicando silencio y tope.
1. **Medios**: fotos de comprobantes y evidencias llegan como `media_id`; la función las descarga con el token y las guarda en Supabase Storage (bucket privado; el portal las muestra con URL firmada).
1. **Secretos** (en Supabase, nunca en el HTML): `WA_TOKEN`, `WA_APP_SECRET`, `WA_PHONE_ID`, `WA_VERIFY_TOKEN`, `ANTHROPIC_API_KEY`.

Flujo: `Meta Cloud API → wa-webhook (Edge Function) → wa_entrantes → procesador (identidad → intención → acción) → tablas del portal + wa_acciones → respuesta por Graph API`.

## 2. Reglas de envío

- **Idioma** de todas las plantillas: `es_CO`.
- **Ventana de 24 h**: después de que la persona escribe, el asistente responde gratis con texto o interactivos. Fuera de la ventana solo salen plantillas.
- **Límites de la API** que el prototipo ya respeta: botones de respuesta ≤ 3 de ≤ 20 caracteres; listas ≤ 10 filas, título de fila ≤ 24, descripción ≤ 72, botón de la lista ≤ 20, título de sección ≤ 24; cuerpo interactivo ≤ 1024; texto ≤ 4096.
- **Horario de silencio**: 9:00 p. m. a 7:00 a. m., hora de la mesa. Lo programado en silencio sale a las 7:00 a. m. (excepto el día del evento).
- **Tope**: 3 plantillas por persona al día (no cuentan las respuestas dentro de la ventana ni el día del evento).
- **Ventanilla única del orador**: un solo mensaje combinado al día (9:00 a. m.); nadie más le escribe por lo mismo.
- **Sala del evento**: máximo 8 personas.
- **Opt-in**: cada persona acepta recibir mensajes; las plantillas de marketing llevan «Dejar de recibir».
- **Política de Meta**: desde el **15 de enero de 2026** WhatsApp Business no permite chatbots de IA de propósito general. Este asistente es de tareas: solo eventos de Leadership; cualquier otra cosa se redirige al menú.

## 3. Costos por mensaje (Colombia)

| Tipo | Precio por mensaje entregado |
|---|---|
| Plantilla de utilidad (fuera de la ventana) | US$ 0.0009 |
| Plantilla de marketing | US$ 0.0144 |
| Plantilla de utilidad dentro de la ventana de 24 h | Gratis |
| Respuestas del asistente dentro de la ventana (texto, botones, listas) | Gratis |
| Autenticación | Según tabla vigente de Meta |

Revisar la tabla de precios de Meta antes de lanzar. Como casi todo el trabajo ocurre dentro de la ventana (la persona responde a una plantilla y sigue por chat), el costo principal son las plantillas de utilidad que abren la conversación.

## 4. Catálogo de plantillas para enviar a Meta (54)

Generado con `node fuente/plantillas-meta.mjs --md` desde el catálogo del portal (CAT27). Todas en `es_CO`. Hay una plantilla por cada texto que arma el portal: el servidor saca los valores de {{n}} comparando el texto con el cuerpo, así que **el cuerpo aprobado debe quedar idéntico**. La prueba `pruebas/wa-real.mjs` (paso 14) falla si un texto del portal deja de cuadrar. `la_mensaje_nuevo` es el respaldo para avisos libres: al tocar «Ver mensaje» llega el texto completo. Botones: QR = respuesta rápida, URL = enlace, COPY_CODE = copiar código.

Para crearlas todas en Meta de una vez: `WA_WABA_ID=... WA_TOKEN=... node fuente/plantillas-meta.mjs --enviar`.

| Nombre | Código | Categoría | Cuerpo | Ejemplo de variables | Botones | Cuándo sale |
|---|---|---|---|---|---|---|
| `la_lanzamiento_delegado` | LAN-01 | UTILITY | Hola, {{1}}. Esta semana eres el delegado de {{2}} en «{{3}}» ({{4}}). Tienes {{5}} pendientes. Toca «¿Qué me falta?» para verlas. | {{1}}=Laura · {{2}}=Logística · {{3}}=Super Meeting · Enero · {{4}}=sáb 9 ene · {{5}}=4 tareas | QR:¿Qué me falta? · QR:No puedo esta semana | Al aprobar el evento o al lanzar la semana |
| `la_lanzamiento_aviso` | LAN-01 | UTILITY | Hola, {{1}}, {{2}}: se lanzó «{{3}}» ({{4}}). Tienes {{5}} en la plataforma; la primera, «{{6}}», vence el {{7}}. Revisa los detalles en la plataforma y avísame por aquí si necesitas ayuda. | {{1}}=Laura · {{2}}=delegado de Logística · {{3}}=Super Meeting · Enero · {{4}}=sáb 9 ene, 6:00 p. m., Hotel Tequendama · {{5}}=4 tareas · {{6}}=Lugar reservado · {{7}}=19 dic | QR:¿Qué me falta? · QR:No puedo esta semana | Al aprobar el evento (aviso de lanzamiento a cada delegado) |
| `la_delegado_asignado` | LAN-01 | UTILITY | Hola, {{1}}. Eres delegado de {{2}} en «{{3}}» ({{4}}). Tienes {{5}} pendientes. Toca «¿Qué me falta?» para verlas. | {{1}}=Laura · {{2}}=Logística · {{3}}=Super Meeting · Enero · {{4}}=sáb 9 ene · {{5}}=4 tareas | QR:¿Qué me falta? · QR:No puedo esta semana | Cuando el coordinador asigna un delegado en el portal |
| `la_lanzamiento_copia` | LAN-02 | UTILITY | Hola, {{1}}. Copia: esta semana {{2}} de {{3}} en «{{4}}»; {{5}}. No tienes que hacer nada: te aviso si algo se atrasa. | {{1}}=Mateo · {{2}}=Laura es el delegado · {{3}}=Logística · {{4}}=Super Meeting · Enero · {{5}}=tiene 4 tareas hasta el 8 ene | QR:Ver tablero | Al lanzar el evento (coordinador) |
| `la_presupuesto_aprobar` | FIN-01 | UTILITY | Hola, {{1}}. {{2}} envió a Finanzas el presupuesto de «{{3}}» ({{4}}) para tu revisión. Total: {{5}}. {{6}} ¿Lo apruebas? Toca un botón para responder. | {{1}}=Juan · {{2}}=Paula Gómez · {{3}}=Super Meeting · Enero · {{4}}=sáb 9 ene · {{5}}=COP 7.313.000 · {{6}}=Punto de equilibrio: 183 entradas. La meta cubre los costos. | QR:Aprobar · QR:Devolver | Cuando el capitán envía la ficha |
| `la_orador_invitacion` | ORA-01 | UTILITY | Hola, {{1}}. La mesa de {{2}} te invita como orador en «{{3}}», el {{4}} a las {{5}}. ¿Nos acompañas? | {{1}}=Santiago · {{2}}=Bogotá · {{3}}=Super Meeting · Enero · {{4}}=sáb 9 ene · {{5}}=6:00 p. m. en Hotel Tequendama | QR:Confirmo · QR:No puedo · QR:Hablar con alguien | Al aprobar el evento |
| `la_orador_confirmar` | ORA-01 | UTILITY | Hola, {{1}}, te escribimos de nuevo por «{{2}}» ({{3}}). ¿Puedes confirmarnos con un toque? | {{1}}=Santiago · {{2}}=Super Meeting · Enero · {{3}}=sáb 9 ene | QR:Confirmo · QR:No puedo · QR:Hablar con alguien | 48 h sin respuesta del orador |
| `la_orador_material` | ORA-02 | UTILITY | ¡Gracias por confirmar, {{1}}! Para el flyer y la tarima necesitamos tu foto de medio cuerpo (de frente, de la cabeza a la cintura, con buena luz), el título de tu charla y tus diapositivas, a más tardar el {{2}}. Puedes responder aquí mismo. | {{1}}=Santiago · {{2}}=30 dic | QR:Ya lo envío · QR:Necesito más tiempo | Al confirmar el orador |
| `la_orador_foto` | ORA-02 | UTILITY | Hola, {{1}}. Para el flyer de «{{2}}» necesitamos una foto tuya de medio cuerpo: de frente, de la cabeza a la cintura, con buena luz y fondo liso. La que tenemos solo muestra cara y hombros. Puedes mandarla por aquí. | {{1}}=Santiago · {{2}}=Super Meeting · Enero | QR:Ya lo envío · QR:Necesito más tiempo | Cuando la foto guardada no llega a medio cuerpo |
| `la_orador_encargado` | ORA-03 | UTILITY | Hola, {{1}}. Tu encargado de Atención al orador es {{2}}. Coordina tu llegada, transporte y hospedaje. Lo que pidan los demás comités te llega por este chat, en un solo mensaje al día. | {{1}}=Santiago · {{2}}=Sofía Castillo (WhatsApp +57 300 000 0000) | QR:Recibido | Al confirmar el orador |
| `la_encargado_orador` | ORA-03 | UTILITY | Hola, {{1}}. {{2}} confirmó para «{{3}}». Eres su encargado: escríbele para coordinar llegada y hospedaje. Su WhatsApp: {{4}}. Los demás comités le piden cosas solo por el asistente (ventanilla única). | {{1}}=Sofía · {{2}}=Santiago Montoya · {{3}}=Super Meeting · Enero · {{4}}=+57 300 000 0010 | QR:Recibido | Al confirmar el orador (a su encargado) |
| `la_orador_llegada` | ORA-04 | UTILITY | Hola, {{1}}. Mañana es «{{2}}». Apertura {{3}}, tu intervención {{4}}. Lugar: {{5}} Avísame cuando vayas en camino. | {{1}}=Santiago · {{2}}=Super Meeting · Enero · {{3}}=5:30 p. m. · {{4}}=6:00 p. m. · {{5}}=Hotel Tequendama, Cra. 10 #26-21. Sofía Castillo te espera. | QR:Voy en camino · QR:Llegué | Víspera del evento, 10 a. m. |
| `la_orador_dia` | ORA-04 | UTILITY | Buenos días, {{1}}. Hoy es «{{2}}». Toca un botón cuando salgas y cuando llegues. | {{1}}=Santiago · {{2}}=Super Meeting · Enero | QR:Voy en camino · QR:Llegué | Día del evento, 8 a. m. |
| `la_orador_en_camino` | ORA-04 | UTILITY | Hola, {{1}}. Aviso del asistente: {{2}} va en camino. | {{1}}=Sofía · {{2}}=Santiago Montoya | — | Cuando el orador toca «Voy en camino» (a su encargado) |
| `la_orador_llego` | ORA-04 | UTILITY | Hola, {{1}}. Aviso del asistente: {{2}} ya llegó a {{3}}. Sal a recibirlo y acompáñalo hasta su lugar. | {{1}}=Sofía · {{2}}=Santiago Montoya · {{3}}=Hotel Tequendama | — | Cuando el orador toca «Llegué» (a su encargado) |
| `la_orador_itinerario` | ORA-05 | UTILITY | Hola, {{1}}. Este es tu itinerario para la Visita a {{2}}:<br>{{3}}<br>Cada cambio te llega por aquí. | {{1}}=Santiago · {{2}}=Bogotá · {{3}}=vie 8 ene: llegada · sáb 9 ene, 4:30 p. m.: prueba de sonido · sáb 9 ene, 6:00 p. m.: evento | QR:Recibido · QR:Tengo una pregunta | Día −10 (Visita) |
| `la_orador_cambio` | ORA-06 | UTILITY | Hola, {{1}}. {{2}} no puede estar en «{{3}}» ({{4}}). ¿Puedes tomar el evento? Tienes {{5}} horas para responder. | {{1}}=Mariana · {{2}}=Carolina Vargas · {{3}}=Super Meeting · Enero · {{4}}=sáb 9 ene, 6:00 p. m. · {{5}}=48 | QR:Acepto · QR:No puedo | Cambio de orador (al suplente) |
| `la_orador_pedidos_dia` | ORA-07 | UTILITY | Hola, {{1}}. Para «{{2}}» los comités necesitan:<br>{{3}}<br>Respóndeme por aquí con todo junto; yo se lo entrego a cada comité. Lo que ya enviaste no te lo vuelvo a pedir. | {{1}}=Santiago · {{2}}=Super Meeting · Enero · {{3}}=1) Diapositivas · Audiovisuales · 2) Canción de entrada · Audiovisuales | QR:Envío todo hoy · QR:Necesito ayuda | Ventanilla única: máx. 1 al día, 9 a. m. |
| `la_entrega_orador` | ORA-08 | UTILITY | Hola, {{1}}. {{2}} envió lo que pidió {{3}}: {{4}}. Ya está en la plataforma. | {{1}}=Andrés · {{2}}=Santiago Montoya · {{3}}=Audiovisuales · {{4}}=Diapositivas | — | Cuando el orador responde la ventanilla |
| `la_entrega_orador_chat` | ORA-08 | UTILITY | Hola, {{1}}. {{2}} envió {{3}} por WhatsApp. Ya está en la plataforma. | {{1}}=Andrés · {{2}}=Santiago Montoya · {{3}}=sus diapositivas | — | Cuando el orador manda material por el asistente |
| `la_orador_video` | ORA-10 | UTILITY | Hola, {{1}}. Para invitar a «{{2}}» te pedimos un video corto, de 30 segundos máximo, grabado con tu celular. Es para {{3}}. Nosotros lo editamos y le ponemos los subtítulos. ¿Te digo qué decir? | {{1}}=Santiago · {{2}}=Super Meeting · Enero · {{3}}=socios e invitados | QR:Ver qué decir · QR:No voy a poder | Al día siguiente de confirmar el orador, 10 a. m. |
| `la_orador_video_recordar` | ORA-10 | UTILITY | Hola, {{1}}. ¿Cómo vas con el video de 30 segundos para «{{2}}»? Nos sirve hasta el {{3}}. | {{1}}=Santiago · {{2}}=Super Meeting · Enero · {{3}}=jue 7 ene | QR:Ver qué decir · QR:No voy a poder | 3 días después, si no lo ha enviado |
| `la_orador_video_repetir` | ORA-10 | UTILITY | Hola, {{1}}. Recibimos tu video para «{{2}}», pero necesitamos que lo grabes otra vez: {{3}}. ¿Nos ayudas con otra toma de 30 segundos? | {{1}}=Santiago · {{2}}=Super Meeting · Enero · {{3}}=llegó sin sonido | QR:Ver qué decir · QR:No voy a poder | Si no se oye, o si Comunicaciones pide otra toma |
| `la_video_aprobar` | COM-02 | UTILITY | Hola, {{1}}. El video de {{2}} para «{{3}}» ya está editado y dura {{4}}. {{5}} ¿Lo apruebas para publicar? | {{1}}=Andrés · {{2}}=Santiago Montoya · {{3}}=Super Meeting · Enero · {{4}}=26 segundos · {{5}}=Revisa que los subtítulos estén bien escritos. | QR:Ver video · QR:Aprobar video · QR:Pedir cambio | Cuando termina la edición |
| `la_video_fallo` | COM-02 | UTILITY | Hola, {{1}}. El video de {{2}} para «{{3}}» llegó, pero no se pudo editar solo. El original está en la plataforma, en la pestaña Flyer del evento. | {{1}}=Andrés · {{2}}=Santiago Montoya · {{3}}=Super Meeting · Enero | QR:Ver video · QR:Pedir otra toma | Si la edición falla tres veces |
| `la_video_paquete` | COM-03 | UTILITY | Hola, {{1}}. El video y el flyer de «{{2}}» ya están aprobados. Toca el botón y te los mando con el texto para publicar. | {{1}}=Andrés · {{2}}=Super Meeting · Enero | QR:Recibir todo | Cuando quedan aprobados los dos |
| `la_flyer_aprobar` | COM-01 | UTILITY | Hola, {{1}}. {{2}} confirmó y el flyer de «{{3}}» está listo para revisar. ¿Lo apruebas para publicarlo en la Cartelera? | {{1}}=Andrés · {{2}}=Santiago Montoya · {{3}}=Super Meeting · Enero | QR:Aprobar flyer · QR:Pedir cambio | Al confirmar el orador |
| `la_tarea_recordatorio` | TAR-01 | UTILITY | Hola, {{1}}. Te recuerdo que mañana vence la tarea «{{2}}» del comité {{3}} para «{{4}}». Cuando esté lista, toca Listo. | {{1}}=Laura · {{2}}=Montaje confirmado · {{3}}=Logística · {{4}}=Super Meeting · Enero | QR:Listo · QR:No puedo esta semana · QR:¿Qué me falta? | Día antes del vencimiento |
| `la_tarea_vencida` | TAR-01 | UTILITY | Hola, {{1}}. La tarea *{{2}}* ({{3}}) de «{{4}}» venció el {{5}}. ¿Me confirmas hoy si quedó lista? Responde *listo* o *no puedo*. | {{1}}=Laura · {{2}}=Montaje confirmado · {{3}}=Logística · {{4}}=Super Meeting · Enero · {{5}}=4 ene | QR:Listo · QR:No puedo esta semana · QR:¿Qué me falta? | Cuando un capitán toca «Perseguir atrasadas» |
| `la_tarea_atraso` | TAR-02 | UTILITY | Hola, {{1}}. «{{2}}» de {{3}} venció ayer ({{4}}) y {{5}} no la ha marcado. ¿Le escribes o reasignamos? | {{1}}=Mateo · {{2}}=Montaje confirmado · {{3}}=Logística · {{4}}=4 ene · {{5}}=Laura | QR:Reasignar · QR:Ver tablero | Día +1 al coordinador |
| `la_tarea_atraso_capitan` | TAR-02 | UTILITY | Hola, {{1}}. La tarea «{{2}}» del comité {{3}} para «{{4}}» lleva 2 días vencida. Delegado a cargo: {{5}}. Puedes reasignarla o escribirle. | {{1}}=Paula · {{2}}=Montaje confirmado · {{3}}=Logística · {{4}}=Super Meeting · Enero · {{5}}=Laura; coordinador: Mateo Salazar | QR:Reasignar · QR:Ver tablero | Día +2 al capitán |
| `la_tarea_reemplazo` | TAR-03 | UTILITY | Hola, {{1}}. {{2}} no puede esta semana con {{3}} en «{{4}}». ¿Quién lo reemplaza? | {{1}}=Mateo · {{2}}=Laura · {{3}}=Logística · {{4}}=Super Meeting · Enero | — | Cuando el delegado responde «No puedo» |
| `la_tarea_reemplazo_sin_equipo` | TAR-03 | UTILITY | Hola, {{1}}. {{2}} no puede esta semana con {{3}} en «{{4}}». ¿Quién lo reemplaza? No hay más integrantes: agrégalos en la plataforma. | {{1}}=Mateo · {{2}}=Laura · {{3}}=Logística · {{4}}=Super Meeting · Enero | — | «No puedo» y el comité no tiene más integrantes |
| `la_semaforo_diario` | CAP-01 | UTILITY | Buenos días, {{1}}. Este es el semáforo de hoy para «{{2}}» ({{3}}):<br>{{4}}<br>Escribe *menú* para ver el detalle o toca un botón. | {{1}}=Paula · {{2}}=Super Meeting · Enero · {{3}}=sáb 9 ene · {{4}}=🟢 5 al día · 🔴 1 atrasado (Audiovisuales) · Por aprobar: 3 tareas. · Ventas: 64 de 150. | QR:Aprobar listas · QR:Ver tablero | 7 a. m. al capitán de mesa |
| `la_venta_3_dias` | CAP-01 | UTILITY | Hola, {{1}}. A 3 días de «{{2}}» van {{3}} de {{4}} entradas (faltan {{5}}). Reenvía la tarjeta a los grupos de la mesa. | {{1}}=Paula · {{2}}=Super Meeting · Enero · {{3}}=64 · {{4}}=150 · {{5}}=86 | QR:Aprobar listas · QR:Ver tablero | Día −3 si las ventas van por debajo de la meta |
| `la_sala_resumen` | SAL-01 | UTILITY | Buenos días, equipo de «{{1}}» ({{2}}).<br>{{3}}<br>Escribe *menú* para ver el detalle. | {{1}}=Super Meeting · Enero · {{2}}=faltan 12 días · {{3}}=🟢 5 al día · 🔴 Audiovisuales | — | Grupo oficial (≤8) a las 7 a. m. · la API de Meta no escribe a grupos: queda en el portal |
| `la_dia_minuto` | DIA-01 | UTILITY | Hola, {{1}}. Mañana es «{{2}}». Este es el minuto a minuto del evento:<br>{{3}}<br>Tu hora de llegada ({{4}}): {{5}}. Si tienes una duda, escríbeme por aquí. | {{1}}=Laura · {{2}}=Super Meeting · Enero · {{3}}=5:30 p. m. apertura · 6:00 p. m. bienvenida · 6:15 p. m. orador · {{4}}=Logística · {{5}}=4:30 p. m. | QR:Recibido | Víspera, 6 p. m. |
| `la_dia_bloque` | DIA-01 | UTILITY | En 10 minutos: {{1}} ({{2}}). {{3}}<br>Si algo falla, escribe *ayuda*. | {{1}}=Bienvenida · {{2}}=6:00 p. m. · {{3}}=Micrófono 1 listo y luces de tarima | QR:Recibido | 10 min antes de cada bloque del día |
| `la_encuesta_orador` | CIE-01 | UTILITY | Gracias, {{1}}, por acompañarnos en «{{2}}». ¿Cómo te atendimos? | {{1}}=Santiago · {{2}}=Super Meeting · Enero | QR:5 · Excelente · QR:4 · Bien · QR:3 o menos | Día +1, 10 a. m. (orador) |
| `la_encuesta` | CIE-01 | UTILITY | Gracias por venir a «{{1}}». Califica el evento con un toque. | {{1}}=Super Meeting · Enero | QR:5 · Excelente · QR:4 · Bien · QR:3 o menos | Día +1, 10 a. m. (asistentes; envío a listas: pendiente) |
| `la_informe_evento` | CIE-02 | UTILITY | Hola, {{1}}. Informe de «{{2}}»: {{3}}. Lo vemos en la reunión de mesa. | {{1}}=Paula · {{2}}=Super Meeting · Enero · {{3}}=131 asistentes de una meta de 150 (140 con entrada), recaudo COP 5.240.000, tareas a tiempo 86% | QR:Ver informe | Día +1, 11 a. m. |
| `la_orador_sin_respuesta` | HUM-01 | UTILITY | Hola, {{1}}. {{2}} lleva 48 horas sin responder la invitación a «{{3}}». Le escribí otra vez; si no contesta, conviene llamarlo o pasar al suplente. | {{1}}=Andrés · {{2}}=Santiago Montoya · {{3}}=Super Meeting · Enero | — | 48 h sin respuesta del orador (al coordinador de Oradores) |
| `la_paso_persona` | HUM-01 | UTILITY | Hola, {{1}}. {{2}} pidió hablar con una persona sobre «{{3}}»: «{{4}}». ¿Le escribes? | {{1}}=Mateo · {{2}}=Laura · {{3}}=Super Meeting · Enero · {{4}}=No encuentro el contacto del salón | — | Escalamiento |
| `la_visita_invitacion` | VIS-01 | UTILITY | Hola, {{1}}. Te invitamos a {{2}} con {{3}} durante su Visita: {{4}}. Confirma en Mi día de la plataforma. | {{1}}=Laura · {{2}}=la cena con los Diamantes · {{3}}=Santiago Montoya · {{4}}=dom 10 ene, 7:30 p. m. | QR:Recibido | Visita: invitación a un momento del itinerario |
| `la_mensaje_nuevo` | AVISO | UTILITY | Hola, {{1}}. Tienes un mensaje nuevo sobre «{{2}}» en Leadership Las Américas. Toca «Ver mensaje» para leerlo aquí. | {{1}}=Laura · {{2}}=Super Meeting · Enero | QR:Ver mensaje | Respaldo: cualquier aviso que no cuadra con otra plantilla (cambio de orador por comité, avisos del capitán). Al tocar, llega el texto completo |
| `la_venta_lanzamiento` | VEN-01 | MARKETING | ¡Ya está a la venta! «{{1}}» con {{2}} · {{3}}, {{4}}. Entradas: {{5}}<br>Nos vemos allá. | {{1}}=Super Meeting · Enero · {{2}}=Santiago Montoya · {{3}}=sáb 9 ene · {{4}}=6:00 p. m. · {{5}}=https://…/pagina/… | URL:Comprar entrada · QR:Dejar de recibir | Al aprobar el flyer (lista de difusión, solo suscritos) |
| `la_venta_semana` | VEN-02 | MARKETING | Falta una semana para «{{1}}» con {{2}}. Asegura tu entrada: {{3}}<br>Nos vemos allá. | {{1}}=Super Meeting · Enero · {{2}}=Santiago Montoya · {{3}}=https://… | URL:Comprar entrada · QR:Dejar de recibir | Día −7 |
| `la_venta_cupos` | VEN-03 | MARKETING | Quedan {{1}} cupos para «{{2}}», en 3 días. {{3}}<br>Nos vemos allá. | {{1}}=42 · {{2}}=Super Meeting · Enero · {{3}}=https://… | URL:Comprar entrada · QR:Dejar de recibir | Día −3 |
| `la_venta_manana` | VEN-04 | MARKETING | Mañana es «{{1}}». Última oportunidad: {{2}}<br>Nos vemos allá. | {{1}}=Super Meeting · Enero · {{2}}=https://… | URL:Comprar entrada · QR:Dejar de recibir | Día −1 |
| `la_venta_hoy` | VEN-05 | MARKETING | Hoy es «{{1}}», {{2}}. Te esperamos en {{3}}. Entrada aquí: {{4}}<br>Nos vemos allá. | {{1}}=Super Meeting · Enero · {{2}}=6:00 p. m. · {{3}}=Hotel Tequendama · {{4}}=https://… | URL:Comprar entrada · QR:Dejar de recibir | Día del evento 8 a. m. |
| `la_boleta` | BOL-01 | UTILITY | Hola, {{1}}. Tu boleta para «{{2}}» ({{3}}) es la {{4}}. Muéstrala en la puerta. | {{1}}=Pedro · {{2}}=Super Meeting · Enero · {{3}}=sáb 9 ene · {{4}}=LA-7K2M9Q | URL:Ver boleta | Al emitir una boleta (en línea o venta de Finanzas) |
| `la_caja_cerrada` | CAJ-01 | UTILITY | Hola, {{1}}. Finanzas cerró la caja de «{{2}}»: ingresos {{3}}, gastos {{4}}, resultado {{5}}. El cierre completo quedó en la plataforma. | {{1}}=Paula · {{2}}=Super Meeting · Enero · {{3}}=COP 5.240.000 · {{4}}=COP 4.100.000 · {{5}}=COP 1.140.000 | URL:Ver cierre | Al cerrar la caja |
| `la_gasto_aprobar` | GAS-01 | UTILITY | Hola, {{1}}. Nuevo gasto por aprobar en «{{2}}»: {{3}}, registrado por {{4}}. Revísalo en la plataforma para aprobarlo o devolverlo. | {{1}}=Juan · {{2}}=Super Meeting · Enero · {{3}}=Lugar COP 3.200.000 (Hotel Tequendama) · {{4}}=Mateo Salazar | — | Al registrar un gasto |
| `la_verificar_numero` | AUT-01 | AUTHENTICATION | {{1}} es tu código para vincular este número a Leadership Las Américas. | {{1}}=482913 | COPY_CODE:Copiar código | Alta de un número nuevo (opcional) |

## 5. Intenciones del asistente (36)

Los botones y las filas de lista llevan su intención en el `id`. El texto libre se clasifica en una de estas intenciones (sin tildes y tolerante a errores de tipeo). La misma palabra cambia según el rol (por ejemplo «validar» es check-in para Logística).

| Intención | Quién | Qué hace | Frases de ejemplo |
|---|---|---|---|
| `menu` | Todos | Menú del rol (lista de hasta 10 filas) | hola · menu · buenas · buenos dias · buenas tardes · buenas noches |
| `cancelar` | Todos | Sale del paso guiado en curso | cancelar · cancela · salir · olvidalo · dejalo asi |
| `faltan` | Delegado, capitán de comité | Tareas pendientes del evento, con fecha | que me falta · me falta · mis tareas · pendientes · que tengo pendiente · que debo hacer |
| `listo` | Delegado, capitán de comité | Marcar una tarea como lista (coordinador: hecho; miembro: en revisión) | listo · ya termine · ya esta · marcar tarea · termine · tarea lista |
| `evid` | Delegado, capitán de comité | Adjuntar foto de evidencia a una tarea | enviar foto · mandar foto · evidencia · prueba de la tarea · subir foto · adjuntar foto |
| `ayuda` | Todos | Pasar a una persona (capitán de mesa o encargado) | necesito ayuda · hablar con alguien · hablar con una persona · escalar · ayudenme · tengo un problema |
| `noPuedo` | Delegado, orador | Avisar que no puede; se pide reemplazo | no puedo · no alcanzo · no voy a poder · me toca cancelar |
| `estado` | Capitán de comité, capitán de mesa | Avance del comité | como vamos · como va · estado del comite · avance · como esta el comite |
| `semaforo` | Capitán de mesa | Semáforo de los 7 comités | semaforo · semaforo de comites · como van los comites |
| `crear` | Capitán de mesa | Crear evento guiado (tipo, fecha, hora AM/PM, lugar, orador, entrada, presupuesto) | crear evento · nuevo evento · evento nuevo · programar evento · armar evento · crear un evento |
| `venta` | Finanzas | Registrar venta (efectivo, Nequi, Daviplata) y emitir boleta | registrar venta · vender entrada · venta · vendi · vendimos una · vender boleta |
| `gasto` | Finanzas, capitanes | Registrar gasto; comprobante obligatorio sobre el umbral | registrar gasto · gasto · factura · pague · recibo de pago · comprobante |
| `caja` | Finanzas | Cierre de caja con conteo de efectivo y motivo de la diferencia | cerrar caja · cierre de caja · arqueo · contar la plata · cuadre de caja |
| `gastosOk` | Finanzas | Aprobar gastos de otra persona (no los propios) | aprobar gastos · gastos pendientes · gastos por aprobar |
| `presupuesto` | Finanzas | Aprobar o devolver la ficha del evento | aprobar presupuesto · presupuesto |
| `checkin` | Logística | Validar boleta por código, documento o nombre | validar entrada · validar boleta · check in · checkin · codigo de la boleta · escanear |
| `asistencia` | Logística, capitán de mesa | Asistentes registrados frente a entradas | asistencia · cuantos llegaron · cuantos han entrado · aforo · cuantos entraron |
| `flyer` | Comunicaciones | Ver y aprobar el flyer | flyer · afiche · aprobar flyer · ver flyer · pieza grafica |
| `compartir` | Comunicaciones, todos | Recibir el flyer para reenviar a grupos y estados | compartir flyer · compartir · difundir · reenviar flyer |
| `orador` | Oradores | Estado del orador y confirmación | orador · confirmar orador · conferencista · speaker |
| `cambiarOrador` | Oradores, capitán de mesa | Proponer cambio de orador | cambiar orador · cambio de orador · otro orador |
| `calificar` | Oradores, capitán de mesa | Calificación interna A/B/C (nunca se le muestra al orador) | calificar orador · calificar · evaluar orador · evaluar · calificacion |
| `informe` | Capitán de mesa | Informe posterior al evento | informe · reporte · como nos fue · resultado del evento |
| `delegado` | Capitán de comité | Asignar el delegado de la semana | asignar delegado · delegado de la semana · cambiar delegado |
| `perseguir` | Capitán de comité, capitán de mesa | Recordar tareas vencidas (respeta silencio y tope) | perseguir · recordatorio · atrasadas · atrasados · vencidas · recordarle |
| `aprobar` | Capitán de comité, capitán de mesa | Aprobar tareas en revisión | aprobar listas · aprobar tareas · por aprobar |
| `ventas` | Finanzas, capitán de mesa | Resumen de ventas y recaudo | ventas · cuanto vendimos · recaudo · como van las ventas · cuantas boletas |
| `itinerario` | Orador | Itinerario del orador | itinerario · agenda · a que hora · hotel · vuelo · recogida |
| `pedidos` | Orador | Lo que la mesa necesita del orador (ventanilla única) | que necesitan · que me piden · pedidos · que necesitan de mi · que les envio |
| `material` | Orador | Enviar foto, título o diapositivas | te envio · aqui va · adjunto · material · diapositivas · presentacion |
| `camino` | Orador | Aviso «voy en camino» | en camino · voy saliendo · ya salgo · voy para alla |
| `llegue` | Orador | Aviso «llegué al lugar» al encargado y Logística | llegue · ya estoy aqui · ya llegue · estoy en el lugar |
| `confirmo` | Orador | Confirmar participación | confirmo · si acepto · alla estare · cuenten conmigo · acepto · si voy |
| `eventos` | Todos | Cambiar de evento activo | cambiar de evento · otro evento · mis eventos |
| `gracias` | Todos | Cortesía; respuesta breve | gracias · muchas gracias · ok · perfecto · vale · listo gracias |
| `datos` | Todos | Pedir datos personales de otra persona: se niega por privacidad | telefono de · celular de · numero de · correo de · cedula de · donde vive |
| `fuera` | Todos | No es del dominio: respuesta fija y menú | «¿quién ganó el partido?», «escríbeme un poema» |

## 6. Claude Haiku como clasificador (con guardas)

- Solo clasifica: devuelve JSON cerrado `{"intent": "<una de la lista>", "args": {...}}`, temperatura 0, instrucciones en caché.
- Lista blanca de intenciones según el rol de quien escribe; si la intención no está permitida para ese rol, se responde «eso lo hace…» y el menú.
- Sin herramientas de propósito general, sin navegación, sin datos de otras personas (teléfonos, cédulas, direcciones): la intención `datos` siempre se niega.
- Entrada recortada a 300 caracteres; si no es del dominio, `fuera`.
- Las respuestas al usuario las arma el código (plantillas de texto), no el modelo.
- Respaldo sin red: el emparejador por palabras del prototipo (`int27` en `whatsapp27.js`).

## 7. Qué hace cada rol por chat (resumen)

- **Delegado**: ¿Qué me falta?, marcar lista, enviar foto de evidencia, no puedo (reemplazo), hablar con alguien, compartir flyer.
- **Capitán de comité**: Estado del comité, asignar delegado, perseguir atrasadas, aprobar tareas. Comunicaciones: ver, aprobar y compartir el flyer. Oradores: confirmar, cambiar y calificar A/B/C (interno).
- **Finanzas**: Aprobar o devolver presupuesto, registrar venta (efectivo, Nequi, Daviplata, en COP) con boleta, ver ventas, registrar gasto (comprobante sobre el umbral), aprobar gastos de otros, cierre de caja con conteo.
- **Logística**: Validar entradas en la puerta (código, documento o nombre: VÁLIDA, YA USADA, INVÁLIDA) y ver asistencia.
- **Capitán de mesa**: Crear evento guiado (AM/PM, lugar de la lista de lugares, orador), semáforo, aprobar tareas, ventas, informe posterior y calificación.
- **Orador**: Ventanilla única (todo lo que se le pide en un mensaje), confirmar, enviar material, itinerario, «voy en camino» y «llegué».

## 8. Pendiente antes de lanzar

1. Verificar el negocio en Meta Business y registrar el número (no puede estar activo en la app de WhatsApp).
1. Enviar las 30 plantillas y esperar aprobación (normalmente 24 a 48 h).
1. Crear la Edge Function `wa-webhook`, las tablas `wa_entrantes` y `wa_acciones` y el cron del motor de fechas.
1. Cargar los números de todas las personas y oradores en E.164 y registrar su aceptación (opt-in).
1. Probar con el número de prueba de Meta antes del número real.
1. Medir costos del primer mes contra la tabla de la sección 3.
