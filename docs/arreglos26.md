# src26: arreglos de la revisión de experiencia (UX)

Base: `src25.html` (no se modifica). Se genera con:

```
python3 /home/claude/la/tools/arreglos26.py
```

Lee `src25.html` + `tools/arreglos26.js` + `tools/arreglos26.css` y escribe `app/src26.html`. Se puede volver a correr cuando se quiera: cada reemplazo exacto revisa cuántas veces aparece y se detiene si algo no coincide.

## 1. Plata: una moneda por mesa, validación de gastos y cierre de caja
- Cada mesa tiene **una moneda fija**. Sale del país (CO→COP, MX→MXN, PE→PEN, EC/PA/SV→USD, etc.) y el capitán de mesa o ROYAL la cambia en *Ajustes de la mesa › Moneda de la mesa*; para el capitán también está en la hoja «Más». El cambio aplica a los eventos nuevos.
- Todo lo que tiene que ver con plata dentro de la mesa usa esa moneda: gastos, venta manual, boletería, el precio del flyer, la caja y el presupuesto. En el asistente, la moneda se muestra como solo lectura («Moneda de la mesa: pesos colombianos»). ROYAL sigue viendo los totales convertidos a US$ (`usdR`).
- Los datos de ejemplo (eventos, registros, gastos y cierres), que venían en US$, se pasan a la moneda de la mesa al cargarlos (`norm26`, con la marca `_mon26`). A los eventos reales que no tienen `moneda` se les asigna la de su mesa.
- **Gasto**: el campo dice «Valor en pesos colombianos (COP)», tiene el prefijo COP y repite lo que escribiste ya formateado («Vas a registrar COP 150.000.000»).
  - Si el valor pasa de 3 veces el promedio de la ciudad para ese rubro, o de 3 veces la línea del presupuesto, sale un aviso rojo («¿Lo escribiste bien? Revisa los ceros») y no deja guardar hasta marcar «Revisé el valor: es correcto».
  - Si solo pasa la línea del presupuesto, el aviso es amarillo.
  - Desde unos US$20 en la moneda de la mesa (por ejemplo COP 80.000) pide **foto del comprobante**.
- **Cerrar caja**:
  - Primero hay que contar la plata: se escribe el efectivo contado y la app muestra la diferencia con lo registrado. Si hay diferencia, pide una nota.
  - Si las cifras no tienen sentido, no deja cerrar hasta escribir el motivo y confirmar. Cuenta como absurdo: que el punto de equilibrio pase de 5 veces la capacidad, que los gastos pasen de 5 veces los ingresos (y además superen 1,5 veces el presupuesto), o que los gastos pasen de 5 veces el presupuesto.
  - Se guardan `efectivo`, `alertas` y `motivoAlertas`.
  - Botón con indicador de carga.

## 2. ROYAL › Mesas mostraba el Resumen
El envoltorio de R25 trataba `#mesas` como si fuera «interno». Ahora solo actúa cuando el hash es exactamente `interno` (o está vacío). Se probó desde el menú, desde la pestaña del celular y desde «Todas las mesas».

## 3. Búsqueda sin tildes ni mayúsculas
`fold26` (NFD, sin marcas diacríticas, en minúsculas) se aplica a todos los buscadores: personas, oradores, lugares, mesas, eventos y el buscador de la puerta. «medellin» encuentra «Medellín».

## 4. Flyer de Comunicaciones sin callejón sin salida
- Si quien mira es capitán de Comunicaciones o capitán de mesa, ve **«Aprobar flyer»** ahí mismo.
- Si es otro integrante, ve **«Pedir aprobación por WhatsApp»**, con un mensaje ya escrito para la capitana.
- Si el orador no ha confirmado, lo dice y ofrece **«Avisar a Oradores»** con un WhatsApp ya escrito.
- Si hay otros bloqueos, ofrece avisar al capitán.

## 5. Compartir la IMAGEN del flyer
«Compartir imagen del flyer» usa Web Share con archivos (`navigator.canShare({files})`) y manda el PNG junto con el texto. Si el teléfono no lo permite, descarga el PNG, abre wa.me con el texto y explica: «Adjunta la imagen que se descargó».

## 6. «Hoy» según la fase del evento
- Después del evento sale arriba el bloque **«Primero · cierre del evento»**: cerrar caja (Finanzas), evaluar al orador (Oradores), calificar el lugar (Logística) y encuesta/resumen (capitán). Aplica a capitán de comité, capitán de mesa y delegado.
- Ninguna tarea vencida o que vence hoy queda escondida en «Ver todo lo demás»: aparecen en «También vence(n)».
- En Finanzas, «Nada por aprobar» ya no tapa el «Cerrar caja».

## 7. Botones desactivados con el motivo
Los botones desactivados dicen por qué y quién los desbloquea. Por ejemplo, «Registrar venta» antes de abrir la venta: «Se abre cuando el capitán aprueba la ficha y Finanzas publica la boletería». Lo mismo con la boletería que todavía no se puede publicar y con las herramientas de Logística.

## 8. Evento rápido en 3 pasos
- Botón «⚡ Evento rápido · 3 pasos» en el Hoy del capitán y donde estaba «Nuevo evento»; ese botón ahora se llama «Ficha completa».
- Los pasos son:
  1. Tipo, fecha y hora. Primero salen los tipos que se usan cada semana y al final los de empresa; incluye el aviso de plazo.
  2. Lugar. Queda marcado el de la última vez.
  3. Orador. Las sugerencias son filas de 56 px y no aparece quien acaba de rechazar.
- Lo demás se copia del último evento del mismo tipo o toma valores por defecto: Presencial, capitán del evento = quien lo crea, moneda de la mesa. «Lo demás se copia de…» se puede desplegar y lleva a la ficha completa.
- Si falta algo, se abre el asistente completo en el paso que falta.
- Se envía a Finanzas en 5 toques.

## 9. Jerga
- «Exportar WebM», la línea de Remotion y «Simular sin internet» solo aparecen con `?debug=1`.
- «Túnel de procesos» → «Avance del evento».
- «Malla» → «Oradores por evento» (la ruta sigue igual).
- «D-30» → «30 días antes» (y «El día», «N días después»).
- Nivel A/B/C solo con su rótulo («Nivel A», «Tipo A»).
- Se quitaron las letras junto a las ciudades en la puerta (ahora un ícono de ubicación).
- El ejemplo «Panel de salud» → «Charla de bienestar» (también el título del flyer y las plantillas de WhatsApp).
- Las pestañas del evento son «Entradas y flyer» y «Flyer y difusión».

## 10. Tamaños para tocar, carga y perseguir al comité
- En los 3 portales de celular:
  - Botones y enlaces de al menos 44 px.
  - Los íconos de WhatsApp llevan texto.
  - Casillas de 24–26 px con área de toque de 44 px.
  - Rótulos de al menos 13 px.
  - Se ocultó el código técnico de la plantilla.
- Indicador de carga (`.busy26`) en «Aprobar y lanzar», «Cerrar caja» y «Emitir boleta».
- «Aprobar y lanzar» es más rápido: hace un solo `mix`/`render` y, con datos reales, un solo batch de Firestore.
- En el comité, cada tarea vencida tiene **«Perseguir por WhatsApp»** con un mensaje ya escrito: «Hola X, el *T* venció el …».

## Puerta (menores)
- Buscar por nombre o por documento (`pedro perez`, los últimos dígitos) muestra la lista de coincidencias. Si no hay ninguna, dice «No encontramos a nadie con…» en lugar de «No dejes pasar».
- La librería de QR (jsQR) se guarda en `localStorage` la primera vez para que funcione sin internet; si el teléfono tiene `BarcodeDetector`, se usa ese primero.

## Pruebas
- `/tmp/arreglos26/flows.js`: reproduce los 10 problemas y la puerta. **87 PASS · 0 FAIL**, sin errores de JS.
- `/tmp/op/sim.js src26`: **161 PASS · 0 FAIL**. Tuvo dos ajustes:
  - el total de ingresos de ejemplo se pasa con `usdR` porque ahora viene en COP;
  - la página se abre con `?debug=1` para que exista el interruptor «sin internet» (respaldo en `/tmp/op/sim.js.bak25`).
- `/tmp/royal/t.js`: 23/23. `/tmp/op/demo.js`: 15/15.
- Capturas a 390×844 en `/tmp/arreglos26/*.png`.
