# src21 · Sprint 8 · correcciones del operador simulador + modo demostración

Base: `src20.html` (src17 + design18 + lugares + WhatsApp + Visita). `src21.html` se genera con
`python3 tools/fix21.py app/src20.html app/src21.html` (reemplazos exactos con conteo verificado; si algo no calza, aborta
sin escribir; se niega a aplicarse dos veces; src20 no se toca). El modo demostración vive en `app/demo21.js` y
`app/demo21.css`, y `fix21.py` los inserta.

Recorrido de prueba: `/tmp/op/sim.js` (un Super Meeting nuevo en la mesa de ejemplo de Bogotá, de la ficha al portal
central). Resultado: src20 → 155 PASS / 7 FAIL (+2 notas); src21 → 161 PASS / 0 FAIL. Modo demostración: `/tmp/op/demo.js`, 14 PASS / 0 FAIL. Informe completo: `/tmp/op/informe.md`.

## Críticos
| # | Función / lugar | Cambio |
|---|---|---|
| C1 | `usdR(r)` (nuevo) | Pasa a US$ el valor de una boleta según su moneda (o la de su evento), con `lgConv` y las tasas de `LG_TASA`. |
| C1 | `metricas()` | Los ingresos de la mesa, del país y de la región suman en US$ con `usdR`. Antes un evento en COP sumaba sus pesos como dólares: 4 boletas de COP 40.000 subían Bogotá de US$ 17.750 a US$ 177.750 y la región de US$ 82.454 a US$ 242.454. |
| C1 | Serie mensual del portal central (`ing` por mes) | Suma con `usdR`. Antes diciembre marcaba «▲ 1704 %». |
| C1 | Tablero de la mesa · «Recaudo por evento» | Las barras suman con `usdR`, porque el formato es en US$. |
| C1 | `monEv(e,n)` (nuevo) | Muestra un monto de UN evento en su moneda: `monE` si el evento tiene moneda y `money` si no. |
| C1 | Pestaña Entradas (KPI «Recaudo»), próximo evento del tablero del capitán, `informeTab` (KPI «Recaudo» y tabla por tipo de entrada) | Usan `monEv`. Antes mostraban «US$ 160.000» en un evento en COP. |

## Importantes
| # | Función / lugar | Cambio |
|---|---|---|
| C2 | `estadoEv` | El estado depende de la fecha. Antes de la fecha del evento nunca es «Día del evento», «Cierre» ni «Cerrado», aunque el equipo haya hecho antes las tareas del día. Antes, con «Registro en puerta» y «Check-in con QR» hechos el día −1, el evento pasaba a DÍA. Si además se hacían las del cierre, pasaba a CIERRE y salía de la Cartelera antes del evento. Ahora DÍA es solo el día del evento y CERRADO solo desde ese día. |
| C3 | `A.asignar` | Usa `needM(mesa)` en vez de `need()`. En la mesa de ejemplo, «Asignar delegados» mostraba «Inicia sesión…» y no hacía nada. Era un callejón sin salida, porque el aviso «Sin delegado… asigna delegados en el checklist» mandaba justo ahí. |
| C3 | `A.asignar` (guardar) | Cada delegado nuevo de un evento aprobado recibe su LAN-01 por WhatsApp («Eres delegado de X en …, tienes N tareas»), igual que cuando el reemplazo se hace por WhatsApp (`reemp`). Antes no le llegaba nada y no tenía conversación con el asistente. |
| C4 | `bolEntrar` (en línea) | Si el celular ya descargó la lista sin internet, también marca ahí la entrada. Antes, una boleta que entraba en línea y luego se volvía a escanear sin señal salía VÁLIDA y entraba dos veces. |
| C4 | Interruptor «sin internet» del escáner | Antes de quedar sin señal, vuelve a descargar la lista si ya había una. Así recoge las entradas registradas por otras puertas. |
| C5 | `waSync` (envoltura) | Cuando el asistente ENVÍA el ORA-05 (el itinerario de la Visita, día −10), la tarea «Agenda del orador enviada» pasa a «Por aprobar» y queda como `por: Asistente de WhatsApp (ORA-05)`. Antes seguía pendiente y solo avanzaba si alguien tocaba «Copiar» o «Compartir» en la Visita. |

## Menores corregidos de paso
| # | Función / lugar | Cambio |
|---|---|---|
| M1 | `lgUsarLugar` | Al elegir un lugar del directorio con precio de referencia en la misma moneda, el rubro «Lugar» del presupuesto viene lleno con ese precio. Antes quedaba vacío y solo se sugería el promedio de la ciudad. |
| M2 | `A.tarea` | Quien aprueba una tarea en el checklist queda registrado con su nombre (identidad de Mi día). Antes siempre quedaba el capitán de la mesa. |

## Parte D · Modo demostración: simular un evento completo
| Lugar | Qué hace |
|---|---|
| Portal central (`#interno`) | Arriba del tablero hay una tarjeta con el botón «Modo demostración: simular un evento completo». La agrega una envoltura de `render`. |
| Hoja «Más» (cualquier portal) | Grupo «Demostración» con el mismo acceso. Envuelve `masHTML18` y cierra la hoja al tocarlo. |
| `A.demoSim` / `dmCorrer` | Recorre los 10 pasos sobre la mesa de ejemplo de Bogotá, con un evento nuevo `demo-sim…`: la ficha (se ve la revisión real del asistente y se envía con `wzIr`), la aprobación de Finanzas (`aprobarEv`), el «No puedo» del titular y el «Acepto» del suplente por los botones reales de WhatsApp (`A.waBtn`), la Visita (`vsGuardar` y `vsAvisar`: cena con Diamantes y reunión privada), el flyer (`A.flyAprobar`) que lleva el evento a VENTA, la Cartelera, la página pública, 3 boletas en línea y 1 por Nequi (`bolEmitir`), los comités (una tarea tarde), el día del evento (escáner: 2 válidas, YA USADA, INVÁLIDA y una sin internet que se sincroniza), el cierre (gastos aprobados, caja cerrada, calificación del lugar, 5 encuestas, evaluación interna, informe, reunión con 2 compromisos y el próximo evento mostrándolos) y el portal central (tendencias, costos de WhatsApp y Aprender). En cada paso navega a la pantalla que corresponde. |
| Panel `#dm21` | Lista de pasos con ✓, el paso actual animado y una línea con lo que acaba de pasar. Botones «Pausar» / «Seguir» y «Detener». Al final muestra «Ver el informe» y «Cerrar y borrar». En el celular va como hoja inferior sobre la barra de pestañas. |
| Seguridad de datos | Todo usa ids `demo-…` y la mesa de ejemplo, así que `put`, `upd`, `lgPut` y `waSet` lo guardan en la memoria `D`, nunca en la base. No mueve el reloj: para el día del evento y el cierre corre la fecha del evento de ejemplo, y sus tareas, a hoy y luego a ayer. Los mensajes de ejemplo programados (horario de silencio) se entregan al tocar el botón solo si su id es de ejemplo. Al cerrar o detener: borra de `D` todo lo que tenga el id del evento, borra su lista sin internet y restaura portal, mesa, evento abierto, pestañas, «ver ejemplos» y la identidad de la mesa de ejemplo. |
| Estilos | `demo21.css`: `.dm21-cta`, `.dm21`, `.dm-*`. Botones de 44 px y `prefers-reduced-motion`. |

## Lo que queda (Menor, sin corregir)
- La tarea «Página del evento publicada» (Comunicaciones) se marca a mano, aunque la plataforma ya sabe que el evento está en la Cartelera.
- Los gastos planeados de la Visita (hotel, transporte, cena) siguen como «planeado» después de registrar el gasto real. No suman doble en la caja, pero en la lista parecen repetidos.
- En la mesa de ejemplo hay nombres repetidos entre personas distintas (dos «Juan Quintero», dos «Andrés Navarro»). Eso confunde al elegir «¿Quién eres?» y en la bandeja del asistente.
- La encuesta pública admite una respuesta por celular (`la-enc-<evento>`). Es así a propósito.
