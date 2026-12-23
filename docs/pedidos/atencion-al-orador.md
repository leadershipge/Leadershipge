# Pedido: atención al orador (gustos, vuelos, hotel, recogidas y llegada)

**Pedido por:** Hernán, 22 dic 2026.
**Para:** el Claude que trabaja en este repo.
**Cuándo:** el PR 4 ("WhatsApp real") ya está en main desde el 22 dic, así que se puede construir encima. Coordinar con Daniel antes de empezar.

## Por qué

El acercamiento de los comités al orador es lo que más se siente en un evento. Hoy cada delegado le escribe por su lado. Hernán quiere que la plataforma ordene esa atención sin perder lo humano: **muy formal y a la vez muy familiar**.

## Encaje con el trabajo de Daniel (PR 4 integrado a main el 22 dic)

- **Base:** construir sobre lo que deje el PR 4 "WhatsApp real".
  - El asistente real corre el mismo código del portal en el servidor (`wa-webhook`, `wa-cron`, `supabase/functions/_compartido/`).
  - Todo mensaje nuevo que se agregue al portal sale también por WhatsApp real, con su plantilla.
- **Plantillas para Meta:** hoy son 47, generadas desde `CAT27`. No escribir el catálogo a mano en `docs/whatsapp-produccion.md`, porque se regenera con `node fuente/plantillas-meta.mjs --md`.
- **Visita:** el PR 4 ya cambió el saludo del itinerario en `vsTextoOrador` ("Hola, [nombre]. Este es tu itinerario…"). Respetarlo y ampliarlo; no reescribirlo.
- **Encendido:** el interruptor de WhatsApp (`#admin` → WhatsApp) y los números del piloto ya existen. Los mensajes nuevos deben respetarlos.
- **Esquema:** si hace falta guardar algo fuera de `docs` (no debería), usar una migración nueva después de la 0008.
- **Texto libre:** Claude Haiku sigue pendiente de la decisión de Hernán. Mientras tanto, las respuestas del orador (gustos, retraso del vuelo) deben entrar por botones y listas, o por el reconocedor de palabras actual.

## Qué ya existe (no rehacer)

- **Visita del orador** (`visitas`, funciones `vs*` en `fuente/src27.html`):
  - llegada con medio, detalle del vuelo, fecha, hora, lugar y quién recoge (`recogeId`);
  - hotel con entrada, salida y costo;
  - regreso;
  - espacios paralelos;
  - itinerario con horas AM/PM.
- **Ventanilla única:** el orador recibe un solo mensaje al día. `WA_ITEMS.vuelo` ya le pide "Datos del vuelo y hora de llegada" (responsable: Atención al orador).
- **Plantillas:** ORA-03 (presenta a su encargado de Atención al orador) y ORA-05.
- **Intención `itinerario`:** reconoce hotel, vuelo y recogida.
- **Simulador `#wa`:** el orador confirma, manda material y escribe "voy en camino" y "llegué".

## Lo que dijeron los comités (encuesta del 10 dic, 52 comités de 12 ciudades)

- **Atención al orador** (5 respuestas):
  - Qué hace: coordina llegada, transporte, hotel y comida, y acompaña al orador antes, durante y después del evento.
  - Qué le cuesta: pocos integrantes, falta de vehículos y no saber a tiempo qué necesita el orador.
- **Protocolo** (6 respuestas): atiende el VIP de diamantes y oradores, **sirve el producto (Ganocafé)**, cuida la presentación personal y entrega los reconocimientos.
- **Yopal** propuso un **formulario previo para el orador** con restricciones de comida y producto favorito.

Qué cambia en este pedido:
- **Los gustos se preguntan una sola vez** (el formulario previo de Yopal) y los ven los dos comités, cada uno en lo suyo:
  - Protocolo: producto que sirve (Ganocafé y cómo lo toma), vestuario y lo del VIP.
  - Atención al orador: viaje, transporte, hotel y comida.
- **La pregunta sale apenas el orador confirma**, no a última hora, porque la queja es justo "no sabemos a tiempo".
- **Pocos integrantes y pocos vehículos:**
  - Cada traslado puede asignarse a cualquier persona de la mesa que tenga vehículo, no solo a Atención al orador. En la ficha de la persona se marca "tengo vehículo".
  - Si un traslado queda sin responsable a 48 h, el capitán recibe la alerta.
  - En mesas pequeñas, un solo encargado ve todo junto.

## La lógica según de dónde viene el orador

**Al elegir al orador para el evento se marca si es de la ciudad o de otra ciudad** (decisión de Hernán, 23 dic). La plataforma lo propone comparando la ciudad del orador con la de la mesa, pero lo que manda es lo que se marca. Internacional queda como tercera opción para cuando llegue:

| Tipo | Cuándo | Qué gestiona la mesa |
|---|---|---|
| **Internacional** | Otro país | Todo: vuelos de ida y regreso con confirmación, migración e información del país si aplica, recogida en el aeropuerto, hotel, traslados, información general del viaje, moneda y clima. |
| **Nacional** | Otra ciudad del mismo país | Todo lo anterior menos lo de otro país: vuelos o bus, recogida, hotel y traslados. |
| **Local** | Misma ciudad | Solo Atención al orador. **Primero se le pregunta si cuenta con transporte.** |

**Orador local:**
- **Si tiene transporte:** se le envía la *instrucción de llegada*: dirección con link de mapa, hora a la que debe estar (antes del inicio), parqueadero, por dónde entra, quién lo recibe con nombre y celular, y horario del evento.
- **Si no tiene:** se agenda la recogida, con hora, lugar, responsable y vehículo.

## Lo que hay que construir

1. **Gustos del orador**, guardados en su ficha para no preguntar cada vez:
   - bebida (café Gano negro o con leche, con o sin azúcar, aromática, agua al clima o fría);
   - comida y restricciones o alergias;
   - qué necesita en tarima (micrófono de mano o solapa, atril, agua en tarima, pantalla de confianza);
   - acompañantes;
   - vestuario: lo consulta Protocolo (ver abajo);
   - notas.

   **Protocolo atiende al orador y le consulta el vestuario** (decisión de Hernán, 23 dic): le pregunta qué piensa usar y le recomienda según el tipo de evento y el código de la mesa. El bot hace la pregunta y le pasa la respuesta al delegado de Protocolo de la semana, que recomienda o interviene si hace falta.

   Si ya tiene gustos de un evento anterior, solo se le pregunta "¿Sigue igual?". Los ven Atención al orador y, en la parte que les toca, Protocolo y Logística. Nunca salen en páginas públicas. **No mezclar** con la calificación A/B/C interna.
2. **Vuelos (nacional e internacional):**
   - Ida y regreso, cada uno con aerolínea y número, fecha, hora de salida y llegada, código de reserva y quién compra (la mesa o el orador).
   - Estados: *Por comprar → Comprado → Confirmado con el orador → Verificado el día anterior*.
   - Alerta a Atención al orador si a 5 días del evento no está confirmado, y tarea de "verificar vuelo" el día antes de la llegada.
   - Si el orador escribe que su vuelo cambió o se retrasó, se actualiza la llegada y se avisa a quien lo recoge.
3. **Hotel:** confirmación de reserva y datos que recibe el orador (dirección, entrada y salida, a nombre de quién).
4. **Recogidas**, separadas de la hora de llegada. Lista de traslados, cada uno con responsable, vehículo opcional y estado (*Asignado / Confirmado / Hecho*):
   - Aeropuerto → hotel: el responsable debe estar en el aeropuerto a la hora de llegada.
   - Hotel → evento: inicio del evento − tiempo de viaje − 60 min, para que llegue con tiempo.
   - Evento → hotel.
   - Hotel → aeropuerto: salida del vuelo − 2 h − tiempo de viaje. En internacional, 3 h.

   Los minutos se pueden editar. Recordatorios al responsable el día antes y 1 h antes. El orador recibe "Te recoge [nombre] a las [hora] en [lugar]".
5. **Pregunta de transporte para locales** y mensaje de instrucción de llegada.
6. **Semáforo de Atención al orador** en el tablero del evento:
   - Gustos ✔;
   - Transporte resuelto ✔;
   - Vuelo ida ✔ y vuelo regreso ✔ (solo si viaja);
   - Hotel ✔ (solo si viaja);
   - Recogidas asignadas ✔.

## Cómo se le escribe al orador (tono)

Ejemplo real de una delegada de Protocolo, de un audio transcrito:
1. Saludo cálido.
2. Se presenta con su rol ("vengo en calidad de delegada de Protocolo").
3. Agradece **en nombre de toda la mesa** el liderazgo del orador y que se ponga al servicio de la ciudad.
4. Se pone a disposición ("tienes una aliada más dentro del comité").
5. Pregunta su gusto concreto para mañana (qué producto quiere tomar).
6. Cierra agradeciendo otra vez.

Reglas:
- **El bot hace el contacto con el orador** (decisión de Hernán, 22 dic). Le escribe, lo confirma, le pregunta horarios y gustos, y le confirma vuelo, hotel y recogida, siempre en este tono. Todo va por la ventanilla única: un mensaje al día, con lo práctico junto.
- **El delegado de la semana de cada comité recibe lo que le toca**, para que conozca la información aunque no haya hablado con el orador:
  - Protocolo: qué toma el orador (Ganocafé y cómo), su vestuario y lo del VIP.
  - Atención al orador: si hay que recogerlo o no, dónde, a qué hora, vuelo y hotel.
  - Logística: lo que necesita en tarima.
- **El bot le dice al delegado si todo va bien o si le toca intervenir.** Por ejemplo: "Todo listo: el orador confirmó, toma café negro sin azúcar y llega en su carro a las 4:30 p. m." o "Necesito tu ayuda: el orador no ha respondido sus gustos y faltan 2 días. Llámalo tú." Sin respuesta en el plazo, o con un cambio que el bot no puede resolver (vuelo retrasado, sin vehículo para la recogida), pasa a manos del delegado con el dato y el teléfono, y el capitán ve la alerta si el delegado tampoco responde.
- **Contacto humano opcional:** el delegado puede saludar con su nombre o mandar un audio de bienvenida si quiere, porque eso se valora, pero no es un requisito para que el flujo avance.
- Trato con su rango ("Diamante Laura"). Formal, cálido, sin tecnicismos. Horas siempre con AM/PM.

Ejemplo de mensaje de gustos:

> Buenos días, Diamante Laura. Es un honor saludarte. Te escribe María, delegada de Atención al orador de la mesa de Cali. En nombre de toda la mesa, gracias por poner tu liderazgo al servicio de nuestra ciudad este sábado. Queremos que te sientas en casa: ¿qué te gustaría tomar antes de tu charla? ¿Un café Gano (negro, con leche, con o sin azúcar), una aromática o agua? Y si hay algo que no comes o que necesitas en tarima, cuéntanos. Aquí estamos para servirte.

Ejemplo de instrucción de llegada (local con transporte):

> Diamante Laura, todo listo para recibirte este sábado. Te esperamos a las 4:30 p. m. en el Hotel X, Calle 00 # 00-00 (mapa: link). Puedes parquear en el sótano; entra por el lobby principal y allí te recibe Andrés, de Protocolo (celular). El evento empieza a las 5:30 p. m. Gracias por acompañarnos; es un honor tenerte en casa.

Las plantillas nuevas (gustos, instrucción de llegada, confirmación de vuelo, "te recoge") se agregan **al catálogo del portal (`CAT27`)**, que es de donde salen las plantillas de Meta con `fuente/plantillas-meta.mjs` (PR 4). Van como *utility* en es_CO, sin empezar ni terminar con variable, y deben pasar `pruebas/wa-real.mjs`.

## Malla trimestral (la trabaja Daniel, no duplicar)

Hernán quiere que el comité de Oradores programe sus oradores por trimestre en un tablero, y que los delegados de cada comité también queden programados por trimestre, con confirmación automática a cada uno. Esa malla la va a trabajar Daniel. **Este pedido toma de ahí quién es el orador del evento y quién es el delegado de la semana de cada comité**; no construye la malla.

## Cómo saber que está listo

- Una prueba nueva (`pruebas/atencion.js`) recorre tres oradores:
  - **local con transporte:** recibe la instrucción de llegada;
  - **local sin transporte:** se le agenda la recogida;
  - **nacional con vuelo:** gustos por WhatsApp, vuelos que avanzan de estado, recogidas calculadas con AM/PM, retraso que avisa al conductor y semáforo en verde.
- Los gustos no se ven en rutas públicas ni desde otra mesa.
- Todas las pruebas existentes siguen pasando.

## Nota de alcance

La propuesta de la versión 1 dejaba la Visita para después. **Hernán confirmó (23 dic) que el piloto de Cali y Pereira arranca con oradores locales y de otra ciudad**, así que todo este pedido entra al piloto, vuelos y hotel incluidos. Lo internacional (migración, moneda, clima) puede esperar.
