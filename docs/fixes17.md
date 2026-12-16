# src17 · correcciones del revisor de flujo

Base: `src16.html` (src15 + boletería + flyers). `src17.html` se genera con
`python3 tools/fix17.py app/src16.html app/src17.html` (reemplazos exactos con conteo verificado; src16 no se toca).

Prueba de humo de src16: Chromium headless, portales central y demo-bog, todas las vistas y los comités: 0 errores JS nuevos (solo los conocidos de LOGO_B64 y las CDN sin red). Boletería y flyers conviven sin errores de integración, así que no hubo que corregir nada de la integración.

## Críticos
| # | Función / lugar | Cambio |
|---|---|---|
| 1 | `evAjeno(e)` (nuevo) | Devuelve verdadero cuando estás en un portal de mesa y el evento es de otra mesa. |
| 1 | `renderEvento` | Si `evAjeno(e)` (por la Cartelera o por un `la-evento` guardado viejo), muestra «Evento no encontrado» y el botón «Volver a mi mesa». |
| 1 | `renderEscaner` | Usa la misma protección: «Evento no encontrado». |
| 1 | `renderPagina` | «Volver al panel» solo aparece si hay un portal y el evento es de esa mesa (o el portal es central). Si no, aparece «← Cartelera». Ahora va por `irEvento` con el id, no por el evento abierto. |
| 1 | `fichaOrador` | La lista «Eventos» ya no muestra eventos de otras mesas. |
| 2 | `flyerOK` (de flyers.js) | Comprobado: exige la tarea aprobada y `!flyPend(e)` (sin cambio de orador pendiente). |
| 2 | `reabrirTareaFlyer(e)` (nuevo), `cambioOrador` | El cambio de orador reabre también «Flyer del evento listo». |
| 2 | `A7.pkSel` | Si se cambia el titular desde el banco y ya había flyer aprobado o hecho, se marca `flyerRehacer` y se reabre la tarea del flyer (antes solo pasaba con un flyer subido a mano). |
| 2 | `A7.mlFly` | Antes «Flyer regenerado» ponía `flyerRehacer:false` sin aprobar nada, y por ahí se colaba el flyer viejo. Ahora solo lleva a la pestaña Flyer del evento. Los botones dicen «Revisar flyer» (malla) y «Revisar» (Mi día). |
| 2 | `demoFlyers` | En los eventos de ejemplo con cambio de orador, la tarea del flyer queda pendiente y no hecha. |
| 3 | `view()` | Toma solo la primera parte del hash, así `#pagina/<id>` se lee como la vista `pagina`. |
| 3 | `render()` | Lee el id de `#pagina/<id>` y lo guarda en `S.pagId`; al cambiar de evento reinicia la entrada elegida y la compra anterior. `#pagina` sin id sigue funcionando con el evento abierto. |
| 3 | `pagURL(e)`, `pagEv()` (nuevos) | `pagURL` arma el enlace público con el id; `pagEv` devuelve el evento de la página pública. |
| 3 | Lugares que usan el enlace con id | `A.copiar` (por id), WhatsApp del encabezado del evento, `flyData.link` (QR del flyer), botones «Comprar entrada» y «Compartir» de la Cartelera (ahora son `<a href="#pagina/<id>">`), `A2.irPagina` y `A_BOL.bolSalir`. |
| 3 | Compra (submit de `bolBuy` y del `buy` heredado) | Usan `pagEv()` en vez de `evento()`. |
| 4 | `render()` → `pubV` | `#cartelera` sin portal es pública (sin pantalla de entrada y con `body.pub`). `#pagina/<id>`, `#registro-orador` y `#boleta/<token>` ya eran públicas. |
| 4 | `renderCartelera` | Sin portal: encabezado de marca, enlace «Entrar al panel» y sin barra de ejemplo ni botón «Crear evento». Estilos `.cpub`, `.cpubh` y `.cpubb`. |

## Importantes
| # | Función / lugar | Cambio |
|---|---|---|
| 5 | `envioMio`, `noAprueba`, `puedeAprobar`, `conIdentidad` (nuevos) | Solo aprueba Finanzas de la mesa, y nunca la persona que envió la ficha (se compara por `envioFinanzas.porId` y, en fichas viejas, por nombre). La identidad es la misma de Mi día (`la-yo-<mesa>`). Si nadie se ha identificado, sale una sola vez «¿Quién eres?» y queda guardado. |
| 5 | `A6.aprobarEv`, `A6.devolverEv` | Ya no existe «¿Quién lo hace?». El diálogo dice «Apruebas como X (Finanzas)» y ofrece «Cambiar de persona» (acción nueva `noSoyYoM`). Si la persona no puede aprobar, sale un aviso y no pasa nada. |
| 5 | `estadoCard`, `finanzasCard`, `yoAcciones` | Los botones Aprobar y Devolver se ocultan si la persona identificada no es de Finanzas o fue quien envió la ficha. En Mi día solo los ve Finanzas, ya no el capitán ni el subcapitán. El texto dice que lo aprueba Finanzas de la mesa. |
| 5 | `wzEnviar` | Guarda también `envioFinanzas.porId`. |
| 6 | `flyChecks` | Si el orador no ha confirmado, el chequeo bloquea (antes solo avisaba), así que «Aprobar flyer» queda deshabilitado. |
| 6 | `flyBloq` (nuevo), `A.tarea`, `A5.yoTarea`, `AFLY.flyListo` | La tarea «Flyer del evento listo» no se puede marcar lista ni aprobar sin orador confirmado. |
| 6 | `renderEvento` | «Copiar enlace» y «Compartir por WhatsApp» solo aparecen si `publicable(e)`. Si no, el botón dice «Vista previa de la página». `A.copiar` también lo comprueba. |
| 6 | `renderPagina` | Si el evento no es publicable y quien lo ve es público u otra mesa, solo sale «Este evento aún no está disponible» con enlace a la Cartelera. Internamente se ve la vista previa con un aviso neutro. Ya no se muestran razones internas («Falta: …»). |
| 7 | `publicable` | En el estado DÍA también se exige la compuerta (orador confirmado y flyer aprobado). VENTA ya la exigía. |
| 7 | `EST_FASE`, `faseVis` (nuevos), `eventoTunel`, `tunelEv`, `renderFlujo` | La fase que se pinta sale del mismo estado que la píldora. En el panel se ve «Fase actual · X», lo que falta para Venta y las entregas pendientes de fases anteriores («Quedan entregas de Producción…»). |
| 8 | `venceTarea` (nuevo), `crearTareas` | Si faltan menos días que el mayor plazo del checklist del evento, los plazos negativos se comprimen en proporción entre hoy y la fecha del evento, nunca antes de hoy. El id de la tarea conserva el plazo estándar, así que `tareaId` sigue funcionando. |
| 8 | `cadF` (nuevo), `cadencia`, `oraEst`, mensajes de invitación y recordatorio en `renderMalla` | La cadencia de la malla se comprime igual, contando desde `e.creado` cuando hay menos de 30 días. Las etiquetas D-n muestran el plazo real. |
| 9 | `destAviso`, `textoCapitan` (nuevos), `textoAviso(e,c,sin)`, `aprobarEv` | Al lanzar el evento también se avisa al capitán del evento. Si un comité no tiene delegado en el evento, el aviso va al coordinador con copia al capitán y lleva la marca `sinDelegado`. El evento guarda `sinDelegado:[…]`. |
| 9 | `cambioOrador`, `textoCambio(…,sin)` | Avisa también a Atención al orador y al capitán del evento, cada uno con su propio texto. Usa el mismo destinatario cuando no hay delegado. |
| 9 | `avisosCard`, `estadoCard`, `renderMalla`, `A7.mlNo` | Se muestra a quién va cada aviso y con copia a quién, más la etiqueta «Sin delegado». En el estado aparece «Sin delegado: …» (calculado en vivo). Los textos dicen a quién se avisó. |
| 10 | `verNivel`, `editaOrador` (nuevos) | El nivel se ve en central o, en una mesa, si la persona identificada es de Oradores, capitán o subcapitán. La ficha del banco la edita central o el comité de Oradores de la mesa del líder (`o.mesaRef`). |
| 10 | `nivelBadge`, `histEval` | Si no hay permiso, no se pinta nada. Desde una mesa solo se ve el detalle (nota, evaluador, evento) de las evaluaciones de esa mesa. De las otras mesas solo sale cuántas son; el promedio se oculta y queda la letra. |
| 10 | `renderOradores`, ayuda del orador en el wizard (paso 7) | Si no hay permiso: no se muestran el filtro ni el indicador de nivel, ni el nivel en la lista de sugeridos o en los nombres. «Por evaluar» cuenta solo la mesa. |
| 10 | `fichaOrador`, `A4/A7.editarOrador` | «Editar ficha» se oculta y la acción se bloquea si no hay permiso. |

## Menores
| # | Función / lugar | Cambio |
|---|---|---|
| 11 | CSS (bloque `/* Fix17 */`) y `renderMalla` (`.kpis.mlk`) | En 390 px las cifras de la malla quedan en 3 columnas (antes se desplazaban de lado). Los nombres se cortan en 2 líneas. El enlace del evento mide al menos 40 px de alto. Las letras pequeñas de la malla (`.eb`, `.mld span`, `.nv i`) pasan a 12 px. |
| 12 | CSS `button.mdw, a.mdw`, `.mdsec a.mdlk` | «Confirmar», «Ver malla» y «Malla» en Mi día miden al menos 40 px de alto. El rótulo «Próximo evento» pasa a 12 px. |
| 13 | `wzOrg` (nuevo), `wzBody` paso 2, `wzLeer` | El organizador ya no viene marcado en una ficha nueva: tocar una opción avanza, igual que en el paso de formato. |
| 15 | `vencioCambio` (nuevo), `renderMalla`, `yoOradores` | Si se vencen las 2 h del suplente, aparece «Buscar en el banco» (abre el buscador del titular) y un aviso en la malla y en Mi día. |

## No cambiado / notas
- `quienForm` y `aprobadores` quedan definidos pero ya nadie los usa.
- La Cartelera del portal de mesa sigue mostrando eventos de todas las mesas: es la cartelera pública, a propósito.
- `#escaner/<id>` sigue sin pantalla de entrada cuando no hay portal (ya era así). Solo se agregó la protección por mesa.
