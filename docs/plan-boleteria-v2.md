# Plan: boletería para cualquier evento (pendiente)

Anotado el 24 de diciembre de 2026, a pedido de Daniel. **Se hace después de Élite Immersion 2027.** Hoy la boletería funciona, pero está hecha alrededor de un solo evento.

## Qué queremos

### 1. Una sola entrada para comprar
1. La persona entra a **boletas.leadershipamericas.com** y ve los eventos con boletería. Puede **filtrar por ciudad**.
2. Escoge el evento y la boleta.
3. Le pregunta: **"¿Ya compraste o vas a comprar?"**
   - **Ya compré:** sigue el camino de "Ya pagué y no tengo usuario" (encontrar el pago y poner los nombres).
   - **Voy a comprar:** sigue a la compra.
4. Para seguir, **inicia sesión o se registra**. Muchos ya van a tener usuario, así que primero se ofrece "Entrar" y después "Registrarme".
5. Desde su portal puede comprar boletas de **cualquier evento** y ver todas sus compras y QR juntos.

### 2. Los eventos de las mesas también venden boletas
- Al crear un evento en la plataforma (módulo de eventos), el capitán de mesa elige: **boletería digital o física**.
- **Digital:** se crea de una vez la boletería del evento (precio, cupos, llave de pago, fechas), lista para ajustar. No hay que crearla aparte.
- **Física:** no se crea nada en la boletería digital; el evento solo registra que es con boletas físicas.
- El evento de una mesa aparece en boletas.leadershipamericas.com dentro de su ciudad.
- Lo maneja la mesa: el capitán y Finanzas ven su panel de boletería; administración y Royal ven todos.

### 3. Una sola cuenta
- Hoy las cuentas de compradores de la boletería van **aparte** de las de la plataforma (decisión temporal).
- En la versión nueva hay que decidir si un comprador y un miembro de mesa comparten la misma cuenta. Recomendación: una sola cuenta por persona; el rol decide qué ve.

## Lo que ya existe y se reutiliza
- Precio por etapas y fecha de cierre (Ajustes).
- QR al completar datos, con "Pago pendiente" o "Pago confirmado"; la puerta solo deja entrar con pago confirmado.
- Lectura automática del archivo de control de pagos de Google cada 10 minutos.
- Puertas por enlace, sin usuario, que funcionan sin internet.
- Permisos por evento: los eventos sin mesa son de administración y Royal; los de mesa, del capitán y Finanzas.

## Pasos propuestos
1. Página de inicio con la lista de eventos y el filtro por ciudad.
2. Flujo "escoge boleta → ¿ya compraste? → entrar o registrarte".
3. Portal del comprador con todas sus compras de todos los eventos.
4. En el módulo de eventos de la plataforma: la opción "boletería digital o física", que crea la boletería del evento.
5. Unir cuentas de compradores y de la plataforma (si se decide).
6. Pruebas de punta a punta con dos eventos a la vez (uno nacional y uno de mesa).
