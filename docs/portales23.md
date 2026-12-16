# src23 · Cuatro portales separados

> «Debe haber una división del portal y va en el inicio, entre el Portal Administrativo ROYAL, el portal de capitán de mesa, el portal de capitán de comité y el portal de delegado de comité. Así no se vuelve algo tan denso.»

**Qué cambió:** la entrada, la navegación y qué pantallas y acciones ve cada quien. **Qué no cambió:** datos, reglas, flujos, acciones (`data-a`), módulos, rutas públicas. src22 no se toca.

## Cómo se construye

```
python3 tools/portales23.py            # app/src22.html → app/src23.html
```

- `tools/portales23.css` se inserta como `<style id="portales23">` al final del `<head>` (después de simple22).
- `tools/portales23.js` se inserta dentro del módulo principal, justo antes de `addEventListener('hashchange',render)`: es la **última envoltura de `render()`** (por fuera de simple22). Reemplaza `renderGate`, `masHTML18`, `tabbar22`, `nav22`; envuelve `A.portal`, `A.salirPortal`, `A.noSoyYo`, `A.demoSim`, `dmIr`, `dmRestaurar`, `dmPanel`.
- Un reemplazo exacto con conteo: el aviso «Inicia sesión…» ya no sale en la pantalla de entrada.
- La línea de arranque `genDemo();…mix();render();` queda idéntica (la usan `mk.sh` / `reg.sh`). Se niega si la base ya tiene portales23.

## La entrada

4 tarjetas grandes, cada una con ícono, nombre y una línea (ROYAL arriba, dorada y a todo el ancho en escritorio):

| Portal | Flujo de entrada | Llega a |
|---|---|---|
| **Portal Administrativo ROYAL** | un toque | Resumen continental |
| **Capitán de mesa** | mesa (buscar ciudad) → ¿quién eres? (capitán, subcapitanes, diamante responsable) | Hoy |
| **Capitán de comité** | mesa → comité (con el nombre de su capitán) → ¿quién eres? (el coordinador; si el comité no tiene, sus integrantes «a cargo») | Hoy de su comité |
| **Delegado de comité** | mesa → busca tu nombre | Lo que te toca hoy |

- Cada paso dice «Paso N de M», tiene «← Atrás» y la etiqueta del portal elegido.
- La elección se guarda en el navegador (`la-portal`, `la-tipo23`, `la-com23`, `la-yo-<mesa>`): al recargar se entra directo.
- «Cambiar de portal» (hoja «Más», menú del avatar, barra lateral y Ajustes) vuelve a la entrada. «Cambiar» / «No soy …» vuelve al paso «¿Quién eres?» del mismo portal y mesa.
- Pie: «Prototipo: aquí eliges tu portal. En producción cada persona entra con su usuario y la plataforma la lleva directo al suyo.»
- Enlace discreto a la cartelera pública.

## Cada portal, su navegación y solo sus pantallas

| Portal | Barra inferior (celular) | Barra lateral (escritorio) / «Más» |
|---|---|---|
| **ROYAL** | Resumen · Mesas · Eventos · Más | Resumen continental, Mesas, Eventos · Herramientas: Oradores y niveles, Lugares y proveedores, Aprender, Asistente y costos, Ajustes |
| **Capitán de mesa** | Hoy · Eventos · Equipo · Más | Tablero completo, Malla, Oradores de la mesa, Lugares y proveedores, Finanzas y caja, Cartelera, Mensajes de WhatsApp, Manual · Modo demostración |
| **Capitán de comité** | Hoy · Evento · Equipo · Más | Herramientas de su comité (abajo) + Checklist del comité |
| **Delegado** | Hoy · Mis tareas · Evento (3 pestañas) | Nada más: el avatar abre «No soy …», Tema claro y Cambiar de portal |

Herramientas por comité: **Oradores** → Malla, Banco de oradores, Evaluar al orador (informe del último evento) · **Comunicaciones** → Flyer del próximo evento, Cartelera · **Logística** → Escáner de la puerta, Entradas y check-in, Lugares y proveedores · **Finanzas** → Aprobaciones, Finanzas y caja, Entradas · **Atención al orador** y **Protocolo** → Visita del orador · todos → Checklist del comité.

### Pantallas

- **ROYAL · Resumen continental:** el inicio central de simple22 (4 cifras, mapa, «Necesitan atención», análisis completo plegado), con título «Resumen continental». **Mesas** (nueva, `#mesas`): una tarjeta por mesa (tipo, ciudad, país, etapa, salud, próximo evento, vendidas/cupo, ingresos), críticas y en atención primero, filtro por país; tocar abre el tablero de esa mesa. **Eventos** = flujo regional. **Ajustes** (nueva, `#ajustes`): abrir mesa nueva, manual de apertura, modo demostración, cartelera, tema, cambiar de portal.
- **Capitán de mesa · Hoy:** los 3 números + botón + «Lo que falta» de simple22. **Eventos** = túnel de la mesa con «Crear evento» y «↻ Repetir <Academia> · <fecha>». **Equipo** = organigrama compacto (7 puntos de color, se abre al tocar) arriba de las personas de la mesa.
- **Capitán de comité · Hoy:** línea de estado + «Lo que sigue» (Finanzas: la bandeja «Por aprobar»). **Evento** = el próximo evento en el que participa su comité, visto desde su lado: sin «Cancelar evento», sin cambiar capitán del evento, sin aprobar tareas, sin WhatsApp de la mesa, sin presupuesto (salvo Finanzas), solo la fila de su comité en Equipo (abierta) y solo su delegado en la tabla; «Ventas» solo para Comunicaciones (Flyer), Finanzas y Logística (Entradas); «Acciones» sin escáner (salvo Logística), sin entradas (salvo Finanzas/Logística), sin visita (salvo Atención al orador, Protocolo y Oradores). **Equipo** = su comité (sin las pestañas de los otros comités) con la tarjeta **«Delegado de la semana»** del próximo evento y su botón Asignar/Cambiar.
- **Delegado · Hoy:** «Lo que te toca hoy» (máximo 3 tarjetas grandes) + «Ver mis tareas (N)». **Mis tareas** (nueva, `#tareas`): todas sus tareas en filas con su botón, por grupo (Vencidas, Esta semana, Más adelante, Compromisos e invitaciones, Oradores); sin aprobaciones ni gastos. **Evento** (`#evento` en este portal): solo lo esencial del próximo evento de su comité: fecha (en N días), hora (apertura e inicio), lugar con «Abrir en el mapa», «A quién llamar» (capitán de su comité y capitán del evento, con WhatsApp), aviso si es delegado de la semana, enlace a sus tareas y los 2 eventos siguientes.

### Qué no se puede abrir

Cada portal tiene una lista de rutas permitidas; cualquier otra (por enlace, historial o escribiendo el `#`) lleva a su inicio:

- **ROYAL:** todo menos `#yo` y `#tareas` (puede bajar a una mesa: tablero, equipo, evento, visita).
- **Capitán de mesa:** todo lo de su mesa menos `#mesas`, `#ajustes`, `#tareas`.
- **Capitán de comité:** `#yo`, `#evento`, `#comite` (solo el suyo), `#manual` + las rutas de su comité (Oradores: `#malla`, `#oradores`; Logística: `#escaner`, `#lugares`; Atención al orador y Protocolo: `#visita`; Comunicaciones: `#cartelera`). En el evento solo abre las pestañas de su comité.
- **Delegado:** `#yo`, `#tareas`, `#evento`. Nunca ve presupuestos, aprobaciones, otros comités ni calificaciones.
- El aislamiento por mesa sigue igual que antes (cada portal de mesa solo ve su mesa).
- **Rutas públicas intactas:** `#cartelera` (sin portal), `#pagina/<id>`, `#boleta/<token>`, `#encuesta/<id>`, `#registro-orador`, `#asistente-publico`.

### Compatibilidad

- El camino viejo `A.portal` (data-a="portal") sigue funcionando: entra a la mesa en modo «automático», donde el portal se deduce del cargo de la persona elegida (capitán/subcapitán/diamante → capitán de mesa; coordinador o Finanzas → capitán de comité; integrante → delegado), como lo haría el login.
- `P23.como(personaId[, tipo])` entra como una persona a su portal sin cambiar de pantalla (lo usan las pruebas).

## Modo demostración

Sigue recorriendo los 10 pasos, pero **cambia de portal a medida que avanza**: Ficha → capitán de mesa; Finanzas aprueba → capitán de comité de Finanzas; Oradores → Oradores; Visita → Atención al orador; Flyer y venta → Comunicaciones; Boletas → Finanzas; Comités → capitán de mesa; Día del evento → Logística; Cierre → Finanzas; Portal central → ROYAL. El panel muestra «Ahora en: <portal>». Mientras corre, no se aplican los bloqueos de ruta (muestra también el teléfono simulado de WhatsApp). Al cerrar vuelve al portal de donde se lanzó. Se lanza desde ROYAL (Resumen y Ajustes) y desde «Más» del capitán de mesa.

## Pruebas

- Entradas y pantallas: `/tmp/portales/flows.js` (capturas en `/tmp/portales/`, 390×844 y ROYAL también 1440×900). Bloqueos verificados (p. ej. delegado → `#capitan`, `#malla`, `#comite`, `#asistente`… vuelven a `#yo`; Logística → `#lugares` y `#escaner` sí). Recargar mantiene el portal; «Cambiar de portal» vuelve a la entrada. 0 errores JS.
- `/tmp/op/sim.js src23`: **161/161** (con `LA_OFF` a las 04:40 UTC, como en simple22). Ajustes a la prueba (funcionan igual con src22; originales en `sim.js.bak22`): `soy()` entra con `P23.como` al portal de la persona; la bandeja de WhatsApp y los botones del teléfono simulado se usan desde el portal del capitán de mesa; si la tarea no está entre las 3 de «Hoy» del delegado, se busca en «Mis tareas»; el flyer, el escáner, los gastos y la calificación los hace el **capitán de comité** de Comunicaciones/Logística/cada comité desde su portal (antes los hacía el delegado de la semana, que ahora solo ve su día).
- `/tmp/op/demo.js`: 14/14 + 1 nueva («la demostración cambia de portal a medida que avanza»).

## Pendiente / decisiones para revisar

- En producción, el login reemplaza la entrada: el portal sale del cargo de la persona (o de una elección si tiene dos cargos).
- El delegado de la semana ya no opera el escáner ni registra gastos desde su celular: lo hace el capitán de su comité. Si se quiere que el delegado de Logística escanee en la puerta, basta con agregar `escaner` a sus rutas y un botón en su tarea «Check-in con QR listo».

---

# src24 · Delegado: ciudad + comité y directo a su labor

> «Marca delegado de qué comité y ciudad y ya entra directo a su labor.» «No tiene que ver mil cosas.»

`python3 tools/delegado24.py` (app/src23.html → app/src24.html; src23 no se toca). Inserta `tools/delegado24.css` (`<style id="delegado24">`) y `tools/delegado24.js` como **última envoltura de `render()`**, y ajusta el bloque portales23 con reemplazos exactos con conteo. Los otros 3 portales no cambian.

- **Entrada:** Paso 1 «¿De qué ciudad?» (botones grandes con buscador) → Paso 2 «¿De qué comité eres?» (7 botones grandes con ícono) → entra directo. Sin paso de nombre. Se guarda `la-tipo23`, `la-portal`, `la-com23`: al volver abre directo la labor.
- **Nombre opcional:** si el comité tiene delegado de la semana en ese evento, «Hoy eres: <nombre> · No soy yo». Si no (o tocó «No soy yo»), un «¿Cómo te llamas?» liviano con los integrantes del comité y «Saltar». Sin nombre, las tareas quedan `por: 'delegado de <comité>'`. Se guarda en `la-d24-<mesa>-<comité>` (id, `-` = saltó, `?` = preguntar) y se copia a `la-yo-<mesa>` para que las acciones existentes (tareas, gasto, compromisos) usen esa persona.
- **Hoy = «Tu labor hoy»** del próximo evento del comité: cabecera ciudad · comité · evento · fecha; UNA herramienta del comité; tareas pendientes de ese evento + compromisos del comité como tarjetas grandes (máx. 3, la primera con botón dorado) y «Ver todas (N)» (`#tareas`: vencidas, esta semana, más adelante, compromisos, invitaciones si dijo su nombre, otros eventos, enviadas esperando aprobación).
- **Herramienta por comité:** Logística → «Abrir escáner» el día del evento / «Registro en puerta» antes (`#escaner/<id>`; «Volver» regresa a Hoy) · Comunicaciones → «Ver flyer y compartir» (`#labor/flyer`: flyer, WhatsApp, copiar enlace, descargar feed/historia; si no está aprobado, avisa que lo aprueba el capitán de Comunicaciones; nunca aprueba) · Oradores → «Confirmar orador / recordatorio» (`#labor/orador`) · Atención al orador → «Itinerario del orador» (`#labor/itinerario`, solo lectura, solo si hay visita) · Audiovisuales → «Presentación y equipos» (`#labor/equipos`: sus tareas + qué poner en cada momento) · Protocolo → «Minuto a minuto» (`#labor/minuto`) · Finanzas → «Registrar venta en efectivo/Nequi» (si está a la venta) y «Registrar gasto».
- **Barra:** Hoy · Evento · Cambiar (sin «Más»). Evento = fecha, hora, lugar con mapa y contacto del capitán de su comité (WhatsApp y Llamar). Cambiar = vuelve al paso 1 (y desde ahí «← Portales»).
- **Rutas del delegado:** `#yo`, `#tareas`, `#evento` + solo la herramienta de su comité (`#labor/<la suya>`, Logística también `#escaner`). Lo demás vuelve a `#yo`. Sin presupuestos, aprobaciones ni otros comités.
- **Pruebas:** `/tmp/delegado/flow.js` 31/31 + `extra.js` 2/2 (capturas en `/tmp/delegado/`), `/tmp/op/sim.js src24` **161/161** sin cambios a la prueba, `/tmp/op/demo.js` 15/15, 0 errores JS (con `LA_OFF` a las 04:40 UTC).

---

# src25 · ROYAL: tamaño y alcance de la red en el inicio

> «Adm Royal debería mostrar es número de países, ciudades con evento, etc.»

`python3 tools/royal25.py` (app/src24.html → app/src25.html; src24 no se toca). Inserta `tools/royal25.css` (`<style id="royal25">`) y `tools/royal25.js` como **última envoltura de `render()`**: en el portal ROYAL, vista `#interno`, reemplaza el contenido por el resumen nuevo. Los otros portales no cambian.

- **Período:** Esta semana (lunes a domingo) · Este mes · Este año (calendario). Se recuerda en `la-per25`. Al lado, las fechas del período y el país filtrado (✕ lo quita).
- **Fila 1 (titular, cifras grandes):** Países · Ciudades · Mesas (N activas) · **Ciudades con evento** «X / total» (dorada) · Eventos del período · Personas en comités (+ líderes registrados del banco).
- **Fila 2 (actividad):** Próximos eventos (siempre los próximos 30 días) · Entradas vendidas (registros creados en el período) · Asistentes (check-in de los eventos del período, `bolEntraron`) · Ingresos en US$ (`usdR`, COP convertidos como en el resto de la app).
- **Reglas:** «evento» = evento no BORRADOR ni CANCELADO (`aprobadoEv`) con fecha en el período. Ciudad = ciudad + país de la mesa. Personas en comités = personas de esas mesas con comité; líderes = `S.oradores` (filtrados por país si hay filtro). Todo sale de `S.*`, que ya respeta el interruptor «Ejemplo» (`mix()`); sin ejemplos y sin mesas reales se ve la pantalla vacía de siempre.
- **Mapa:** las mesas como puntos dorados; **brillantes** (con pulso) = con evento en el período, **tenues** = sin evento; leyenda con los conteos. Se ajusta a las mesas (o al país filtrado). Tocar un punto abre la mesa.
- **Por país:** país, ciudades, mesas, ciudades con evento, eventos, asistentes (del período); se ordena tocando la cabecera (otra vez = invierte). Tocar un país filtra todo (cifras, mapa, atención; usa `S.pais`, el mismo filtro de «Mesas»); tocarlo de nuevo o ✕ vuelve a toda la región. En celular se oculta la columna Ciudades (va en «X / total»).
- **Mesas que necesitan atención** (críticas primero, máx. 6, «y N más en Mesas») y **Ver más**: Mesas, Eventos, Oradores y niveles, Lugares, Asistente y costos, Aprender, Ajustes.
- Se quitó del inicio: Universo, ingresos por mes, embudo, cumplimiento, líderes que más traen, alertas, tabla de mesas, WhatsApp y tendencias. Siguen a un toque al final en «Análisis completo» (plegado) y en sus secciones. «Simular un evento» y «Abrir mesa» siguen arriba en escritorio (en celular están en Más/Ajustes).
- **Pruebas:** `/tmp/royal/t.js` 23/23: cada cifra, el mapa (brillantes = mesas con evento) y cada fila de «Por país» se comparan con un cálculo independiente en los 3 períodos, a 1440×900 y 390×844, con filtro de país y sin ejemplos; orden de la tabla; sin desplazamiento horizontal; 0 errores JS. Capturas en `/tmp/royal/` (`royal_1440_<semana|mes|anio>.png`, `royal_390_*.png`, `*_full.png`, `royal_1440_colombia.png`). `/tmp/op/sim.js src25` **161/161** sin cambios a la prueba; `/tmp/op/demo.js` 15/15 (con `LA_OFF` a las 04:40 UTC).
