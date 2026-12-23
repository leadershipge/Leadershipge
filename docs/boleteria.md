# Boletería propia

Página `public/boletas.html` (en producción `/boletas`) + migración `0009_boleteria`. Sirve para cualquier evento; el primero es Élite Immersion 2027. **Todo nace cerrado**: la venta y la asignación se abren desde la administración, con el visto bueno de Hernán. No hay pasarela: se paga a la llave Bre-B del evento.

## Recorrido
0. **Primera pregunta** (`#<evento>`): «Comprar por primera vez», «Ya pagué y no tengo usuario» o «Ya tengo usuario» (Hernán, 23 dic). De ahí en adelante, un paso por pantalla.
1. **Comprar**: cantidad; después nombre como sale en el banco, correo y clave. Muestra el valor exacto, la llave y el QR del banco. El QR se carga en la pestaña Ajustes con la foto del volante; la base rechaza un QR que no sea de la llave del evento.
2. **Subir el comprobante** (`#compra/<id>`): se guardan los cupos y ya puede poner los nombres. Sin comprobante, el pedido vence a las 48 horas.
3. **Volver a entrar** (`#mis`): correo y clave. Corrige datos o cambia de persona hasta el plazo del evento o hasta que la persona ingrese.
4. **Confirmar el pago**: la fuente es la hoja «Pagos» del archivo de control, que se actualiza cada 30 minutos (Hernán, 23 dic). La función `boletas-pagos` la lee cada 10 minutos con permiso de solo lectura: carga lo nuevo y confirma los pedidos que cuadran. Nunca borra: si un pago cambia o desaparece del archivo, si cambian los títulos o se pierde el permiso, lo avisa en la pestaña Pagos. También se puede pegar a mano. `bol_avisos` (solo servidor) recibe los mismos abonos de un lector automático, sin contarlos dos veces. Si coinciden nombre y valor, el pedido se confirma solo; si no, la administración muestra el abono parecido y el comprobante para decidir. Una foto no prueba el pago: sin abono no hay QR.
5. **Quien pagó antes de la página**: reclama con nombre, valor y hora, o el equipo le crea una invitación. Si más de 10 pagos cayeron en la misma media hora, se pide comprobante.
6. **Entrada** (`#entrada/<llave>`): un enlace por persona, siempre el mismo, con estado Pendiente, Activa, Usada o Inactiva. Se activa solo; el líder lo puede compartir antes de que se verifique el pago. Cada persona tiene su propio QR y puede llegar por su cuenta. Aparece cuando el pago está confirmado, los datos completos y los QR autorizados.
7. **Compartir por WhatsApp** (Hernán, 23 dic): en «Mi portal» cada líder le comparte a cada persona su entrada, con `wa.me`: abre WhatsApp y él elige el contacto, sin costo ni aprobación de Meta. El envío automático es por correo.
   **Envío individual** (función `boletas-envios`, cada minuto): a cada persona le llega su entrada con el QR por correo; el día antes, desde las 9:00 AM, un recordatorio; al comprador, la confirmación del pago. Cada mensaje sale una vez. Si cambian el correo o la persona, sale al nuevo. Tres intentos; después aparece en «QR y puertas» para reintentar. Se enciende por evento (`envios`, apagado al nacer).
8. **Puerta** (`#puerta/<llave>`): lee el QR o busca por nombre. Sigue sin internet y sincroniza. Sin internet, dos puertas pueden aceptar el mismo QR; al sincronizar avisa. Si el evento dura varios días (`dias`), la misma entrada vale una vez cada día.
9. **Administración** (`#equipo`): con la sesión del portal. Los eventos de todas las mesas solo los maneja ROYAL; los de una mesa, su capitán y Finanzas (permiso `boletas_gestionar`).
10. **Pre-registro** (CSV): no es compra ni crea cupos. Da el celular de compradores que no lo tienen (solo si hay una única persona con ese nombre) y la lista de quienes aún no compran.

## Seguridad
- Las tablas no se leen desde el navegador, ni con sesión: todo pasa por funciones de la base que revisan permiso.
- Claves con bcrypt; sesiones de 60 días; freno a intentos por correo y por origen.
- Los eventos no se crean en la boletería (Hernán, 23 dic): nacen en la plataforma, con los comités. La plataforma llama a `bol_evento_guardar` cuando un evento lleva boletería con QR; esa conexión está pendiente.
- Datos de cada asistente (Hernán, 23 dic): los mismos del pre-registro de leadershipamericas.com (cargo, mesa A/B/C, nombre, correo, ciudad, rango) más línea de auspicio. No se pide documento (11:27 AM) ni celular (11:45 AM), tampoco al comprador: el correo identifica a la persona, uno por entrada. Cada QR va marcado con el correo tapado (her•••dez@hotmail.com) y la puerta lo ve igual. Todos obligatorios. Quien ya pagó entra de nuevo y los completa por cada persona. El equipo descarga la lista en Compradores.
- Avisos de demanda en la portada (Hernán, 23 dic): «Andrea, de Pereira, acaba de asegurar 2 entradas». Salen solo de pagos confirmados de los últimos 3 días; el nombre, solo si la persona marcó que se puede mostrar (si no, «Una persona de Pereira»). «Se están agotando» aparece desde el 70 % vendido y «quedan pocos cupos» desde el 90 %: decirlo antes sería publicidad engañosa (Ley 1480 de 2011). Se apagan en la pestaña Ajustes.
- El público no ve cuántos cupos hay ni cuántos quedan, solo si está agotado (Hernán, 23 dic: «estar en demanda, no en oferta»). La página ni siquiera recibe esos números.
- Las llaves de los enlaces van después del `#`, así no quedan en registros de servidores.
- El QR es un código al azar del servidor y la base no admite dos iguales. Corregir el nombre conserva el QR; cambiar el correo, poner un nombre sin ninguna palabra en común o «Cambiar de persona» anula el QR y el enlace anteriores y crea otros. Probado en Postgres real (23 dic): 560 compradores a la vez para 2.000 cupos, 2.000 QR distintos, ninguno en la persona equivocada y ningún cupo de más. La lista de la puerta lleva su huella, no el código.

## Para poner en marcha
1. Aplicar la migración 0009. 2. Publicar `public/`. 3. Pegar el archivo de control. 4. Cargar el QR de pago y el pre-registro, y poner auditorio, hora y plazo. 5. Abrir asignación y venta.

**Encender la lectura de pagos**
1. En Google Cloud: activar Google Sheets API y crear una cuenta de servicio con su clave JSON.
2. Compartir el archivo de control con el correo de esa cuenta, como Lector.
3. Guardar el JSON como secreto `GOOGLE_CUENTA_SERVICIO` en Supabase (nunca en el repo ni por chat).
4. Desplegar `boletas-pagos`, correr `supabase/boletas-cron.sql` y pegar el enlace del archivo en la pestaña Ajustes.

**Encender los envíos** (cuestan y salen a personas reales: solo con el visto bueno de Hernán)
1. Correo: cuenta de Resend con el dominio verificado; secretos `RESEND_API_KEY` y `BOLETAS_CORREO_DE`. El plan gratis permite 100 al día; para 2.000 personas hace falta uno pago.
2. WhatsApp no sale solo (Hernán, 23 dic): el líder comparte el enlace si quiere, desde su portal.
3. Desplegar `boletas-envios` y correr `supabase/boletas-cron.sql`.
4. Encender «Enviar las entradas solas» en la pestaña Ajustes.

**Ensayo antes del evento**: 20 personas, 3 o 4 celulares distintos, un QR repetido y el internet apagado. Lista impresa como respaldo. Quien sale no vuelve a entrar con el QR ese día: usar manilla.

Pruebas: `node pruebas/boletas-envios.mjs` (28), `node pruebas/boletas-pagos.mjs` (18), `node pruebas/boletas.mjs` (193) y `node pruebas/boletas-pagina.mjs` (69).

## Decisiones del 23 de diciembre (Hernán)
- **Tres entradas**: «Comprar por primera vez», «Ya pagué y no tengo usuario» y «Ya tengo usuario».
- **Solo correo**: ni celular ni cédula en ningún formulario. Si el correo parece mal escrito (gmial.com), la página propone la corrección.
- **Entrada en vivo**: cada persona tiene un enlace con su estado (Pendiente, Activa, Usada o Inactiva). Se activa sola cuando se confirma el pago y están los datos completos.
- **Dinero incompleto**: el comprador ve cuánto llegó, cuánto falta y si su pago ya fue verificado.
- **Desde «Mi portal»**: comprar más entradas o registrar otro pago con la misma cuenta, sin repetir correo ni clave.
- **Cambio de persona o de correo**: anula el QR y el enlace anteriores y crea otros, que hay que compartir de nuevo.
- **Puerta**: sigue sin internet (`boletas-sw.js`), permite deshacer un ingreso y antes del día del evento funciona en modo ensayo, sin gastar entradas.
