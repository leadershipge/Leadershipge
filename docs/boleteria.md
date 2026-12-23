# Boletería propia

Página `public/boletas.html` (en producción `/boletas`) + migración `0009_boleteria`. Sirve para cualquier evento; el primero es Élite Immersion 2027. **Todo nace cerrado**: la venta y la asignación se abren desde la administración, con el visto bueno de Hernán. No hay pasarela: se paga a la llave Bre-B del evento.

## Recorrido
0. **Primera pregunta** (`#<evento>`): «Quiero comprar» o «Ya hice mi compra». De ahí en adelante, un paso por pantalla.
1. **Comprar**: cantidad; después nombre como sale en el banco, celular y clave. Muestra el valor exacto, la llave y el QR del banco. El QR se carga en la pestaña Evento con la foto del volante; la base rechaza un QR que no sea de la llave del evento.
2. **Subir el comprobante** (`#compra/<id>`): se guardan los cupos y ya puede poner los nombres. Sin comprobante, el pedido vence a las 48 horas.
3. **Volver a entrar** (`#mis`): celular y clave. Corrige datos o cambia de persona hasta el plazo del evento o hasta que la persona ingrese.
4. **Confirmar el pago**: la fuente es la hoja «Pagos» del archivo de control, que se actualiza cada 30 minutos (Hernán, 23 dic). Hoy se pega en la administración; repetirla solo agrega lo nuevo. `bol_avisos` (solo servidor) recibe los mismos abonos de un lector automático, sin contarlos dos veces. Si coinciden nombre y valor, el pedido se confirma solo; si no, la administración muestra el abono parecido y el comprobante para decidir. Una foto no prueba el pago: sin abono no hay QR.
5. **Quien pagó antes de la página**: reclama con nombre, valor y hora, o el equipo le crea una invitación. Si más de 10 pagos cayeron en la misma media hora, se pide comprobante.
6. **Entrada** (`#entrada/<llave>`): cada invitado llena sus datos. El QR aparece cuando se autoriza.
7. **Puerta** (`#puerta/<llave>`): lee el QR o busca por nombre. Sigue sin internet y sincroniza. Sin internet, dos puertas pueden aceptar el mismo QR; al sincronizar avisa. Si el evento dura varios días (`dias`), la misma entrada vale una vez cada día.
8. **Administración** (`#equipo`): con la sesión del portal. Los eventos de todas las mesas solo los maneja ROYAL; los de una mesa, su capitán y Finanzas (permiso `boletas_gestionar`).
9. **Pre-registro** (CSV): no es compra ni crea cupos. Da el celular de compradores que no lo tienen (solo si hay una única persona con ese nombre) y la lista de quienes aún no compran.

## Seguridad
- Las tablas no se leen desde el navegador, ni con sesión: todo pasa por funciones de la base que revisan permiso.
- Claves con bcrypt; sesiones de 60 días; freno a intentos por celular y por origen.
- Las llaves de los enlaces van después del `#`, así no quedan en registros de servidores.
- El QR es un código al azar del servidor. La lista de la puerta lleva su huella, no el código.

## Para poner en marcha
1. Aplicar la migración 0009. 2. Publicar `public/`. 3. Pegar el archivo de control. 4. Cargar el QR de pago y el pre-registro, y poner auditorio, hora y plazo. 5. Abrir asignación y venta.

Pruebas: `node pruebas/boletas.mjs` (151) y `node pruebas/boletas-pagina.mjs` (39).

## Pendiente
- Lector automático de la hoja «Pagos» cada 30 minutos: necesita una cuenta de servicio de Google con permiso de lectura sobre el archivo y, como secreto, su credencial en Supabase. Se monta al aprobar la salida.
