# Boletería propia

Página `public/boletas.html` (en producción `/boletas`) + migraciones `0010_boleteria` a `0012_boleteria_administracion`. Sirve para cualquier evento; el primero es Élite Immersion 2027. **Todo nace cerrado**: la venta y la asignación se abren desde la administración, con el visto bueno de Hernán. No hay pasarela: se paga a la llave Bre-B del evento.

## Recorrido
0. **Primera pregunta** (`#<evento>`): «Comprar por primera vez», «Ya pagué y no tengo usuario» o «Ya tengo usuario» (Hernán, 23 dic). De ahí en adelante, un paso por pantalla.
1. **Comprar**: cantidad; después nombre como sale en el banco, correo y clave. Muestra el valor exacto, la llave y el QR del banco. El QR se carga en la pestaña Ajustes con la foto del volante; la base rechaza un QR que no sea de la llave del evento.
2. **Subir el comprobante** (`#compra/<id>`): se guardan los cupos y ya puede poner los nombres. Sin comprobante, el pedido vence a las 48 horas.
3. **Volver a entrar** (`#mis`): correo y clave. Corrige datos o cambia de persona hasta el plazo del evento o hasta que la persona ingrese.
4. **Confirmar el pago**: la fuente es la hoja «Pagos» del archivo de control, que se actualiza cada 30 minutos (Hernán, 23 dic). La función `boletas-pagos` la lee cada 10 minutos con permiso de solo lectura: carga lo nuevo y confirma los pedidos que cuadran. Nunca borra: si un pago cambia o desaparece del archivo, si cambian los títulos o se pierde el permiso, lo avisa en la pestaña Pagos. También se puede pegar a mano. `bol_avisos` (solo servidor) recibe los mismos abonos de un lector automático, sin contarlos dos veces. Si coinciden nombre y valor, el pedido se confirma solo; si no, la administración muestra el abono parecido y el comprobante para decidir. Una foto no prueba el pago: sin abono no hay QR.
5. **Quien pagó antes de la página**: reclama con nombre, valor y hora, o el equipo le crea una invitación. Si más de 10 pagos cayeron en la misma media hora, se pide comprobante.
6. **Entrada** (`#entrada/<llave>`): un enlace por persona, siempre el mismo, con estado Pendiente, Activa, Usada o Inactiva. Se activa solo; el líder lo puede compartir antes de que se verifique el pago. Cada persona tiene su propio QR y puede llegar por su cuenta. Aparece cuando el pago está confirmado, los datos completos y los QR autorizados.
7. **Compartir por WhatsApp** (Hernán, 23 dic): en «Mi portal» cada líder le comparte a cada persona su entrada, con `wa.me`: abre WhatsApp y él elige el contacto, sin costo ni aprobación de Meta. El mensaje cierra con «Esto no es un evento más: es el inicio de una vida extraordinaria. Nos vemos en <lugar>.» **No hay envío automático de QR por correo** (decisión de Hernán): nada sale solo.
8. **Puerta** (`#puerta/<llave>`): lee el QR o busca por nombre. Sigue sin internet y sincroniza. Sin internet, dos puertas pueden aceptar el mismo QR; al sincronizar avisa. Si el evento dura varios días (`dias`), la misma entrada vale una vez cada día.
9. **Administración** (`#equipo`): con la cuenta del portal. Si no hay sesión, se entra ahí mismo con correo y contraseña (sirve igual en `app.` y en `boletas.leadershipamericas.com`). El Resumen muestra recaudo, cupos, ingresos, personas por ciudad y por Diamante Royal. Pestañas: Resumen, Por resolver (mensajes de compradores, contraseñas olvidadas, pagos que no cuadran, pedidos por confirmar, pagos por revisar y errores que vio la gente), Ventas, Pagos, Compradores (ficha «Ver y corregir»), Diamantes Royal, Historial, Pre-registro, QR y puertas, Ajustes. Todo cambio queda en el historial (`bol_registro`, escrito por disparadores). Los eventos de todas las mesas solo los maneja ROYAL; los de una mesa, su capitán y Finanzas (permiso `boletas_gestionar`).
10. **Pre-registro** (CSV): no es compra ni crea cupos. Da el celular de compradores que no lo tienen (solo si hay una única persona con ese nombre) y la lista de quienes aún no compran.

## Seguridad
- Las tablas no se leen desde el navegador, ni con sesión: todo pasa por funciones de la base que revisan permiso.
- Claves con bcrypt; sesiones de 60 días; freno a intentos por correo y por origen.
- Los eventos no se crean en la boletería (Hernán, 23 dic): nacen en la plataforma, con los comités. La plataforma llama a `bol_evento_guardar` cuando un evento lleva boletería con QR; esa conexión está pendiente.
- Datos de cada asistente (Hernán, 23 dic): los mismos del pre-registro de leadershipamericas.com (cargo, mesa A/B/C, nombre, correo, ciudad, rango) más línea de auspicio. No se pide documento (11:27 AM) ni celular (11:45 AM) a los asistentes; al comprador sí se le pide su WhatsApp (12:04 PM): el correo identifica a la persona, uno por entrada. Cada QR va marcado con el correo tapado (her•••dez@hotmail.com) y la puerta lo ve igual. Todos obligatorios. Quien ya pagó entra de nuevo y los completa por cada persona. El equipo descarga la lista en Compradores.
- Avisos de demanda en la portada (Hernán, 23 dic): «Andrea, de Pereira, acaba de asegurar 2 entradas». Salen solo de pagos confirmados de los últimos 3 días; el nombre, solo si la persona marcó que se puede mostrar (si no, «Una persona de Pereira»). «Se están agotando» aparece desde el 70 % vendido y «quedan pocos cupos» desde el 90 %: decirlo antes sería publicidad engañosa (Ley 1480 de 2011). Se apagan en la pestaña Ajustes.
- El público no ve cuántos cupos hay ni cuántos quedan, solo si está agotado (Hernán, 23 dic: «estar en demanda, no en oferta»). La página ni siquiera recibe esos números.
- Las llaves de los enlaces van después del `#`, así no quedan en registros de servidores.
- El QR es un código al azar del servidor y la base no admite dos iguales. Corregir el nombre conserva el QR; cambiar el correo, poner un nombre sin ninguna palabra en común o «Cambiar de persona» anula el QR y el enlace anteriores y crea otros. Probado en Postgres real (23 dic): 560 compradores a la vez para 2.000 cupos, 2.000 QR distintos, ninguno en la persona equivocada y ningún cupo de más. La lista de la puerta lleva su huella, no el código.

## Estado en producción (23 dic 2026)
- Las migraciones 0010, 0011 y 0012 **ya están aplicadas** en el proyecto de Supabase (versiones `20261223172201`, `20261223172434`, `20261223172559`). No se editan: cualquier cambio va en un archivo nuevo.
- **Falta aplicar la 0013** (`20261223180000_0013_boleteria_revision.sql`): solo reemplaza dos funciones (`bol_reclamar` y `bol_evento`), no toca tablas ni permisos. Hay que aplicarla antes de abrir la asignación.
- El evento `elite-2027` existe con **venta y asignación cerradas**. Están cargados los pagos del archivo de control con corte del 23 de diciembre, 12:27 PM: 190 pagos, $23.710.000, 393 cupos y 154 nombres. La carga se puede repetir: solo agrega lo nuevo.
- No hay funciones desplegadas, secretos ni tareas programadas de la boletería. La página no está publicada.

## Para poner en marcha
1. Publicar `public/` (la página es `boletas.html`) y apuntar `boletas.leadershipamericas.com` a ella. 2. Cargar el QR de pago y el pre-registro, y poner auditorio, hora y plazo. 3. Encender la lectura de pagos o cargar el archivo a mano en la pestaña Pagos. 4. Abrir asignación y venta en Ajustes (solo con el visto bueno de Hernán).

**Encender la lectura de pagos**
1. En Google Cloud: activar Google Sheets API y crear una cuenta de servicio con su clave JSON.
2. Compartir el archivo de control con el correo de esa cuenta, como Lector.
3. Guardar el JSON como secreto `GOOGLE_CUENTA_SERVICIO` en Supabase (nunca en el repo ni por chat).
4. Desplegar `boletas-pagos`, correr `supabase/boletas-cron.sql` y pegar el enlace del archivo en la pestaña Ajustes.

**«Olvidé mi contraseña»**
- Sin configurar nada funciona así: la petición aparece en «Por resolver» y el equipo crea el enlace y lo envía al WhatsApp que el comprador registró.
- Para que además llegue solo por correo: desplegar `boletas-clave` con los secretos `RESEND_API_KEY` y `BOLETAS_CORREO_DE` (cuenta de Resend con el dominio verificado). Es un gasto: solo con el visto bueno de Hernán.

**Ensayo antes del evento**: 20 personas, 3 o 4 celulares distintos, un QR repetido y el internet apagado. Lista impresa como respaldo. Quien sale no vuelve a entrar con el QR ese día: usar manilla.

Pruebas: `node pruebas/boletas.mjs` (242), `node pruebas/boletas-pagina.mjs` (98) y `node pruebas/boletas-pagos.mjs` (18).

**Sin probar todavía**: celulares reales, el internet del auditorio, el despliegue de las funciones en Deno, la cuenta de servicio de Google, la puerta sin internet en iPhone y el correo real.

## Decisiones del 23 de diciembre (Hernán)
- **Tres entradas**: «Comprar por primera vez», «Ya pagué y no tengo usuario» y «Ya tengo usuario».
- **Solo correo para los asistentes**: ni celular ni cédula. Al **comprador** sí se le pide su WhatsApp, solo para ayudarle con su compra. Si el correo parece mal escrito (gmial.com), la página propone la corrección.
- **Entrada en vivo**: cada persona tiene un enlace con su estado (Pendiente, Activa, Usada o Inactiva). Se activa sola cuando se confirma el pago y están los datos completos.
- **Dinero incompleto**: el comprador ve cuánto llegó, cuánto falta y si su pago ya fue verificado.
- **Desde «Mi portal»**: comprar más entradas o registrar otro pago con la misma cuenta, sin repetir correo ni clave.
- **Cambio de persona o de correo**: anula el QR y el enlace anteriores y crea otros, que hay que compartir de nuevo.
- **Puerta**: sigue sin internet (`boletas-sw.js`), permite deshacer un ingreso y antes del día del evento funciona en modo ensayo, sin gastar entradas.
- **Sin envío de QR por correo**: el líder comparte cada entrada desde su portal.
- **Mensajes**: el comprador escribe sus dudas en «Mi portal» y el equipo responde desde «Por resolver».
- **Diamante Royal**: la línea de auspicio es el Diamante Royal. Si en Ajustes se carga la lista, la persona elige; si no, lo escribe. Falta que Hernán envíe los nombres.
- **Datos personales** (`#datos`): se usan solo para el evento y solo los ven los directivos de Leadership Las Américas (Ley 1581 de 2012). El comprador y cada asistente lo autorizan.
- **Contraseña olvidada**: el usuario es el correo; ver arriba cómo se recupera.
