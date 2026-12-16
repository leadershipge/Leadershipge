# src22 · Sprint de simplificación

> «Está muy completo, el problema es que se ve pesado para la experiencia de manejo y visual.»
> 12 de 15 capitanes y 11 de 19 comités no lo usarían si es complicado; 26 de 52 comités tienen 1–2 personas; casi todos trabajan desde el celular.

**Qué cambió:** lo que se muestra y cuándo, y la velocidad. **Qué no cambió:** datos, reglas, flujos, acciones (`data-a`) ni módulos.
Todo lo que existía sigue ahí; lo secundario quedó detrás de «Ver más» / «Ver todo», en «Herramientas» o detrás de un «?».

## Cómo se construye

```
python3 tools/simple22.py            # app/src21.html → app/src22.html (src21 no se toca)
```

- `tools/simple22.css`: se inserta como `<style id="simple22">` al final del `<head>`.
- `tools/simple22.js`: se inserta dentro del módulo principal, justo antes de `addEventListener('hashchange',render)`: es la **última envoltura de `render()`** y reemplaza `renderYo`, `renderCapitan`, `masHTML18`, `wzPintar`, `vsTendCard` y memoriza `metricas/alertas/semaforo/tzLabel/usdR`.
- `tools/simple22.py` además hace 4 reemplazos exactos con conteo verificado (si algo no calza, no escribe): índice de registros por evento en `lgRegs`, memoria de `addDays` y `diff`, y el aviso «Inicia sesión…» que ya no sale dentro de una mesa de ejemplo.
- La línea de arranque `genDemo();…mix();render();` queda idéntica (la usan los ganchos de prueba `mk.sh` / `reg.sh`).
- Se puede correr las veces que haga falta: siempre parte de src21 y se niega si la base ya tiene simple22.

## Principios aplicados

1. **Una pregunta por pantalla, según el rol.** La persona elegida en «¿Quién eres?» define su inicio.
2. **Lo urgente arriba, lo demás detrás de «Ver más».** Los `<details>` se pintan cerrados (sin layout); lo pesado se arma solo al abrirlo.
3. **Un solo acento por pantalla:** el dorado queda para el botón principal y la cifra clave. Menos bordes (`--b` más tenue), sin sombras en tarjetas, más aire.
4. **Menos palabras:** títulos de ≤ 4 palabras, sin párrafos explicativos en pantallas principales (pasan a un botón «?» que muestra el texto), sin subtítulos en la hoja «Más».
5. **Estados vacíos que dicen qué hacer** («Nada por aprobar · Cuando el capitán envíe una ficha… llega aquí»).

## Por rol (celular)

| Rol | Antes | Ahora («Hoy») |
|---|---|---|
| **Delegado** (miembro de comité) | Mi día de 2,5 pantallas: aviso, héroe, 3 atajos con emoji, 4–6 listas | **«Lo que te toca hoy»**: máximo 3 tarjetas grandes, cada una con un botón («Ya la hice», «Confirmar», «Voy»…). Prioridad: por aprobar → para mover → vencidas → compromisos/invitaciones → oradores → esta semana → más adelante. Lo demás en «Ver todo lo demás». |
| **Coordinador** | igual que el delegado + tareas del comité | 1 línea de estado (`Logística: 2 de 4 listas · Panel de salud en 7 días`, punto rojo si hay atrasadas) + **«Lo que sigue»** (3 tarjetas) + fila de avatares del equipo que abre el comité. |
| **Finanzas** | Mi día genérico con «Eventos por mover» | Solo la **bandeja «Por aprobar»**: presupuestos (Aprobar), tareas listas y gastos pendientes (Revisar). Vacía = «Nada por aprobar». |
| **Capitán / subcapitán / diamante** | Tablero de 9 pantallas y Mi día de 5,7 | **3 números** (días para el evento — la cifra grande —, vendidas / meta, comités al día) + **un botón** («Abrir <evento>» o «Crear evento») + **organigrama plegado** en una fila de 7 puntos de color con iniciales del coordinador (al tocar se abre el organigrama completo de design18) + **«Lo que falta»** (máx. 5: aprobar presupuestos/tareas, confirmar orador, comités atrasados, comités sin delegado, ventas bajas, cargos vacantes). Enlaces discretos «+ Crear evento» y «↻ Repetir Academia…». En «Hoy» sus tareas quedan en «Mis tareas y aprobaciones»; en «Tablero de la mesa» el tablero completo (ventas, alertas, cargos, movimiento, bot, cumplimiento, historial) se arma **solo al abrir** «Ver tablero completo». |
| **Central (escritorio)** | 5,7 pantallas, 891 palabras | Cabecera con «Simular un evento» y «Abrir mesa» + filtros por país + **4 cifras** (ingresos, personas con entrada, asistencia, mesas activas) + **mapa** al lado de **«Necesitan atención»** (mesas con salud ≠ bien; rojas primero; 6 visibles). Gráficas, tabla de 13 mesas, embudo, cumplimiento, líderes, alertas, próximos, WhatsApp y aviso de ejemplos en **«Ver análisis completo»**; las tendencias se arman al abrirlas. |

## Navegación

- **Barra inferior de 4:** Hoy · Evento · Equipo · Más. «Evento» abre el próximo evento de la persona (de su comité si no es líder; si no hay, el flujo). «Equipo» lleva al comité propio (coordinador/delegado/Finanzas) o a Equipo y eventos (líderes). En el portal central: Inicio · Evento · Mesas · Más.
- **Hoja «Más»:** «Tu mesa» (Tablero, Equipo y eventos, Comités, Cartelera) · **«Herramientas»** (Oradores, Malla, Lugares y proveedores, Aprender, Asistente de WhatsApp (plantillas, reglas y costos), Asistente público, Manual) · Modo demostración · Cuenta. Sin subtítulos: 130 → 44 palabras.
- **Barra lateral (escritorio):** Tableros arriba; el resto en un grupo plegable «Herramientas».

## Evento

- **4 pestañas:** Resumen · Equipo · Ventas · Cierre (antes 6). Ventas tiene un submenú Entradas / Flyer; Cierre, Gastos y caja / Informe (si el evento ya pasó, Cierre abre en Informe). Las claves internas (`S.evTab`: checklist, flyer, entradas, gastos, informe, datos) no cambian.
- **Al entrar** se abre **Resumen** (antes: la lista de 28 tareas): estado con barra delgada de 7 tramos (la pastilla dice la etapa) y el siguiente paso, compromisos de la reunión anterior, visita; «Mensajes de WhatsApp» y «Ficha del evento» plegados.
- **Acciones rápidas** (copiar enlace, WhatsApp, página, entradas, escáner, visita, informe, encuesta, mensajes): un solo menú «Acciones» plegado, en todas las pestañas.
- **Equipo:** cada comité es una fila plegable con su avance; se abre sola si tiene algo vencido o por aprobar. «Delegados por comité» plegado. Compromisos visibles.
- **Ventas › Entradas:** 3 cifras (recaudo, personas con entrada, ya llegaron) + check-in; la lista de asistentes queda plegada y **se abre sola al escribir en el buscador**. (Antes 27 pantallas.)
- En Equipo, Ventas y Cierre el estado queda como franja con el siguiente paso (sin título ni barra).
- Héroe más tranquilo en el celular (sin chips de fecha y hora, que ya están en la línea dorada).

## Ficha (wizard)

- Mismos 10 pasos, una decisión por paso. Paso 1: descripciones de una línea («Lo organiza Gano Excel» / «Mínimo N días»): 160 → 95 palabras.
- **«↻ Repetir <Academia/Open> una semana después»** arriba del paso 1 (eventos semanales): un toque crea el borrador con tipo, organizador, formato, horas, lugar, capacidad, boletería, orador, comités, capitán y presupuesto del último, con fecha +7 días (o la siguiente semana futura), y abre directo en «Revisar y enviar». También desde el inicio del capitán.
- **«Usar lo de la última vez»** en Fecha y hora, Lugar, Meta y boletería, Orador y Presupuesto: copia del último evento del mismo tipo en la mesa. Las horas se prellenan si están vacías.

## Comité

3 cifras (por hacer, vencidas, por aprobar), integrantes en filas (no tarjetas), tablero de tareas sin columnas vacías y con «Hechas» plegada; eventos y estadísticas en «Más del comité».

## Velocidad

- `metricas`, `alertas`, `semaforo`: memoria por versión de datos (sube con cada `mix()` y con cada clic/envío/cambio/escritura del usuario) y por día.
- `tzLabel`: un `Intl.DateTimeFormat` por zona horaria y hora (antes uno por llamada).
- `lgRegs`: índice de registros por evento (se rehace si cambia la lista); `usdR`: índice de eventos por id.
- `addDays`, `diff`: memorias de funciones puras.
- Carga perezosa: tablero completo del capitán y tendencias del central se arman al abrirse (y se recuerdan abiertos entre renders).
- Contenido plegado = sin layout ni pintura hasta abrirlo.
- No se difirieron los datos de ejemplo ni el arranque de módulos: la primera pantalla de cualquier rol los necesita (invitaciones, gastos, borradores) y diferirlos produciría un segundo render visible; el objetivo (< 1,5 s con CPU 4×) se cumple sin eso.

Resultados (mediana de 7–9 cargas, `/tmp/simple/despues.md`), interactivo con CPU 4× en celular: delegado 1,06 → 0,91 s; capitán 1,09 → 1,02 s; portal central 2,10 → 1,14 s. Central en escritorio 0,61 → 0,46 s. Render del central ya cargado con CPU 4×: 394 → 97 ms.

## Pruebas

- `/tmp/op/sim.js src22`: 161/161 (src21: 161/161 en las mismas condiciones). Ajuste a la prueba: en el paso 10 abre los `<details data-lazy>` antes de leer las tendencias (lo que haría el usuario) y busca Bogotá dentro de la tarjeta de tendencias.
- `/tmp/op/demo.js`: 14/14.
- Suites viejas (`/tmp/op/reg.sh src22`, 39 scripts): mismas salidas que src21. Tres scripts tocaban o fotografiaban algo que ahora está plegado y se ajustaron para abrir el «Ver más» primero: `r17/mob2.js`, `r18/mob2.js`, `wa/e2e.js` (originales en `*.bak21`).
- Ojo: la simulación depende de la hora real del día (tope diario de WhatsApp al orador con los datos de ejemplo): a las 13:00 UTC src21 y src22 dan las mismas 10 fallas; con el reloj en 04:40 UTC (`LA_OFF`, opción nueva y opcional de `/tmp/op/lib.js`) ambas pasan 161/161.

## Lo que no se tocó (a propósito)

Oradores, Malla, Lugares, Aprender, Asistente y Cartelera conservan su contenido (ahora están en «Herramientas»); solo pierden el párrafo explicativo de cabecera (pasa a «?»). Son pantallas de trabajo para quien las abre a propósito.
