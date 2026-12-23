# Boletería propia

Página `public/boletas.html` (en producción `/boletas`) + migración `0009_boleteria`. Sirve para cualquier evento; el primero es Élite Immersion 2027. **Todo nace cerrado**: la venta y la asignación se abren desde la administración, con el visto bueno de Hernán. No hay pasarela: se paga a la llave Bre-B del evento.

## Recorrido
1. **Comprar** (`#<evento>`): nombre como sale en el banco, celular, clave y cantidad. Muestra la llave y el valor exacto.
2. **Subir el comprobante** (`#compra/<id>`): se guardan los cupos y ya puede poner los nombres. Sin comprobante, el pedido vence a las 48 horas.
3. **Volver a entrar** (`#mis`): celular y clave. Corrige datos o cambia de persona hasta el plazo del evento o hasta que la persona ingrese.
4. **Confirmar el pago**: los abonos entran por el correo de la wallet (función `bol_avisos`, solo servidor) o pegando la hoja «Pagos» del archivo de control. El mismo abono por las dos vías cuenta una vez. Si coinciden nombre y valor, el pedido se confirma solo; si no, la administración muestra el abono parecido y el comprobante para decidir. Una foto no prueba el pago: sin abono no hay QR.
5. **Quien pagó antes de la página**: reclama con nombre, valor y hora, o el equipo le crea una invitación. Si más de 10 pagos cayeron en la misma media hora, se pide comprobante.
6. **Entrada** (`#entrada/<llave>`): cada invitado llena sus datos. El QR aparece cuando se autoriza.
7. **Puerta** (`#puerta/<llave>`): lee el QR o busca por nombre. Sigue sin internet y sincroniza. Sin internet, dos puertas pueden aceptar el mismo QR; al sincronizar avisa.
8. **Administración** (`#equipo`): con la sesión del portal. Los eventos de todas las mesas solo los maneja ROYAL; los de una mesa, su capitán y Finanzas (permiso `boletas_gestionar`).

## Seguridad
- Las tablas no se leen desde el navegador, ni con sesión: todo pasa por funciones de la base que revisan permiso.
- Claves con bcrypt; sesiones de 60 días; freno a intentos por celular y por origen.
- Las llaves de los enlaces van después del `#`, así no quedan en registros de servidores.
- El QR es un código al azar del servidor. La lista de la puerta lleva su huella, no el código.

## Para poner en marcha
1. Aplicar la migración 0009. 2. Publicar `public/`. 3. Pegar el archivo de control. 4. Poner fecha, lugar y plazo. 5. Abrir asignación y venta.

Pruebas: `node pruebas/boletas.mjs` (130) y `node pruebas/boletas-pagina.mjs` (36).

## Pendiente
- Lector del correo de la wallet: falta un aviso real reenviado para saber su formato y desde qué cuenta llega. Debe aceptar solo el remitente autorizado y entregar los abonos a `bol_avisos`.
