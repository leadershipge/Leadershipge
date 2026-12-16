# Brief completo · Plataforma de las mesas de Leadership Las Américas

Para: Daniel y su Claude, que continúan el desarrollo.
Escrito el 16 de diciembre de 2026 por el Claude que construyó el prototipo con Hernán.
**Léelo completo antes de tocar código.** Cada sección dice qué está hecho, qué está verificado y qué falta.

---

## 0. Resumen en 10 líneas

1. **Qué es:** la plataforma para que cada **mesa de liderazgo** (una por ciudad) organice sus eventos con sus **7 comités**.
2. **Interfaz principal:** un **asistente de WhatsApp**. Cada rol hace su trabajo desde el chat y la web queda como **registro y tableros**.
3. **Estado:** hay un **prototipo completo y probado** en un solo HTML (`public/index.html` = `fuente/src27.html` + logo). Hoy corre en **modo demostración**, con datos de ejemplo.
4. **Pruebas:** 5 suites de Playwright, **380 de 380 verificaciones pasan** desde este repo. La última corrida fue el 16 dic 2026.
5. **Supabase:** está creado, con 3 migraciones aplicadas: una tabla de documentos y **seguridad por mesa (RLS) probada**.
6. **Lo que falta para producción:**
   - adaptador del portal a Supabase;
   - login;
   - páginas públicas;
   - WhatsApp real;
   - Vercel.
7. **Fase 2:** la boletería con QR (pago en línea, QR firmado en servidor, envío por WhatsApp y correo).
8. **Piloto propuesto:** enero, Cali y Pereira. Eventos: Academia, Open y Super Meeting.
9. **Quién decide:** Hernán decide alcance y prioridades. No hagan cambios irreversibles (producción, envíos reales, gastos) sin su visto bueno.
10. **Idioma:** español de Colombia en todo, incluido el código de la interfaz.

---

## 1. La organización (contexto de negocio)

- **Leadership Las Américas** es la unidad de liderazgo más grande de **Gano Excel**. Su visión es una mesa por ciudad en toda América.
- **Mesas**
  - Una ciudad puede tener más de una mesa.
  - Según la ciudad hay mesa de Diamantes, mesa de Oros y Platinos, o una mesa mixta. En el código este campo se llama `segmento`.
  - **Tipo A:** ciudades donde Gano Excel hace **Súper Sábado** y **Open**.
  - **Tipo B y C:** la compañía no hace eventos ahí y la mesa los hace sola (Super Meeting, Coffee grupal, Academias). Hernán aún no ha definido la diferencia entre B y C.
- **7 comités por mesa:** Oradores, Comunicaciones, Audiovisuales, Logística, Protocolo, Finanzas y Atención al orador.
- **Roles en la plataforma (4 portales + orador):**
  - **Administrativo ROYAL:** central. Ve todas las mesas, países y ciudades con eventos. Tablero de escritorio.
  - **Capitán de mesa:** crea eventos, nombra al capitán del evento, aprueba y ve el semáforo de comités.
  - **Capitán (coordinador) de comité:** fijo. Ve a sus integrantes y nombra al **delegado** de cada evento o semana.
  - **Delegado de comité:** rota. Marca comité y ciudad y entra directo a su labor. Trabaja desde el celular.
  - **Orador:** no entra a la web. Recibe un solo mensaje al día por WhatsApp ("ventanilla única").
- **Rangos Gano Excel, de menor a mayor:** Bronce, Plata, Oro, Platino, Diamante, Diamante Ejecutivo, Diamante Premier, Diamante Royal.
- **Eventos:**
  - Academia de liderazgo y Open: **semanales**.
  - Super Meeting.
  - Seminario de inducción y duplicación.
  - Coffee grupal: raro.
  - Súper Sábado: lo organiza Gano Excel y la mesa solo aporta (malla de oradores, Oradores, Atención al orador y parte de Logística y Audiovisuales).
  - Faltan en el catálogo: Básicos, Master class y "Charla de bienestar".
- **Dinero:** en pesos colombianos (entradas de COP 5.000 a 25.000), en efectivo, Nequi o Daviplata. **Cada mesa es autónoma con su dinero**: aprueba su comité de Finanzas, sin firma externa. Aun así, todo gasto queda registrado para aprender: referencias por ciudad, costo por asistente y proveedores.
- **Encuesta real (dic 10):** 52 comités y 17 capitanes de 12 ciudades de Colombia respondieron. Los hallazgos ya están aplicados en el prototipo. El más importante: el Open lo hace casi todo la mesa.

## 2. Decisiones de Hernán (en orden; la más reciente manda)

| Fecha | Decisión |
|---|---|
| 8 dic | Portales individuales por mesa: **un capitán no ve otras mesas**; solo el portal central ve todo. |
| 8 dic | Celular primero para comités y delegados. El portal central es tablero de escritorio. |
| 8 dic | Modelo de trabajo: el capitán crea el evento, cada comité marca a sus delegados y el ritmo por comité es Listo, A ritmo o Atrasado. |
| 10 dic | Calificación del orador **A/B/C interna**. La hace el comité de Oradores después de cada participación; **nunca la ve el orador ni el público**. Umbrales propuestos sin confirmar: A ≥ 4,3; B de 3,5 a 4,2; C < 3,5 o nuevo, con el promedio de las últimas 5. |
| 10 dic | Banco nacional de fotos profesionales de Diamantes, Platinos y Oros, con ciudad, que ellos llenan por link. |
| 10 dic | Motor propio de flyers (sin Canva). Para videos ya tienen HyperFrames y Remotion. **Preferir no depender de terceros.** |
| 10 dic | Construir todo primero en el prototipo y luego pasar a Supabase y GitHub. |
| 10 dic | Diseño **oscuro con dorado**, celular primero, barra inferior y menú "Más". Tema claro opcional. |
| 11 dic | Se veía "pesado", así que se simplificó por rol. |
| 13 dic | **4 portales desde la entrada**: ROYAL, Capitán de mesa, Capitán de comité y Delegado. |
| 14 dic | **Todo debe correr por WhatsApp como asistente.** La web es el registro. |
| 16 dic | **Boletería con QR: fase 2.** En fase 1, Finanzas registra las ventas y el check-in se hace por nombre o cédula. |
| 16 dic | Áreas clave a destacar: ciclo post evento (reunión de mesa, **test de preguntas por comité**, el asistente recopila y propone mejoras), **base de oradores** (foto, edificación, etc.) y **creación gráfica** de eventos. |
| 16 dic | Las mesas hacen **mallas de varios meses** (oradores y delegados) con **colores por semana** y **ciclos de Gano Excel**. Pidió pensar qué es una semana y mejorar la forma. Ver la sección 9. |

Reglas de privacidad y forma:
- No publicar nombres, teléfonos ni correos reales de personas en demos, capturas ni en el repo, que hoy es público.
- En los cuestionarios no se pide el código de distribuidor de Gano Excel ni se sugieren listas de tareas.
- Las horas siempre van con AM/PM.
- Las direcciones se validan por ciudad: en los flyers viejos se copiaban direcciones de otra ciudad.

## 3. Cómo está el código hoy

- **Un solo HTML** con JavaScript simple, sin frameworks ni compilación. La entrada es `public/index.html`, lo que publica Vercel.
  - `fuente/src27.html` es el mismo archivo sin el logo. El logo va en base64 en el lugar de `LOGO_B64`.
- **`fuente/modulos/`:** un `.js` y un `.css` por área. Se aplicaron sobre el núcleo con los scripts de **`fuente/armado/`**, uno por sprint y en este orden:
  1. ficha (`merge15.py`)
  2. líderes
  3. boletería y flyers (`merge_boleteria.py`, `merge_flyers.py`)
  4. `fix17.py`
  5. `design18.py`
  6. lugares y whatsapp (`merge_lugares.py`, `merge_whatsapp.py`)
  7. `merge_visita.py`
  8. `fix21.py`
  9. `simple22.py`
  10. `portales23.py`
  11. `delegado24.py`
  12. `royal25.py`
  13. `arreglos26.py`
  14. `whatsapp27.py`
- **Hoy la fuente de verdad es `fuente/src27.html`**, no los módulos sueltos: los módulos son el historial de cómo se armó. Si refactorizan a Vite con carpetas por área, partan de `src27.html` y verifiquen con las 5 pruebas.
- **Rutas (hash):**
  - Internas: `#interno`, `#capitan`, `#comite`, `#yo` ("Mi día" del delegado), `#evento`, `#oradores`, `#lugares`, `#manual`, `#flujo`, `#labor/...`, `#escaner/<id>` y `#visita/<id>`.
  - Simulador de WhatsApp: **`#wa`**, y **`#wa-prod`** para la preparación de producción (ROYAL o `?debug=1`).
  - Públicas: `#cartelera`, `#pagina/<id>`, `#boleta/<token>`, `#encuesta/<id>`, `#registro-orador` y `#asistente-publico`.
- **Capa de datos (clave para migrar):** el portal llama `claude.use('db')`, la base compartida del entorno donde vivía el prototipo. Si no existe, como en Vercel o en un archivo local, arranca en modo demostración.
  - Solo usa:
    - `db.collection(col).onSnapshot(cb, err)`
    - `db.collection(col).doc(id).set(obj)`, `.update(obj)` y `.delete()`
    - `db.batch()` con `.set(ref, obj)` y `.commit()`
  - **Colecciones (25):**
    - mesas, personas, eventos, tareas, registros, oradores, avisos, evaluaciones
    - llaves, rechazos
    - lugares, proveedores, gastos, calificaciones, cierres
    - mensajes, pedidosOrador
    - visitas, encuestas, reuniones, compromisos
    - waAcciones
  - Los datos de ejemplo tienen ids `demo-*` y viven solo en memoria. Funciones como `isDemo`, `put`, `upd` y `waSet` deciden si un dato va a la base o a memoria.
- **Escribir un adaptador** que imite esa API sobre Supabase basta para que el portal funcione **sin reescribirlo**: `onSnapshot` con Realtime y `set`, `update` y `delete` como upsert o delete en `public.docs`. Es el siguiente paso técnico.

## 4. Pruebas (verificado el 16 dic 2026 desde este repo)

```bash
npm install          # instala playwright-core
npx playwright-core install chromium   # si no tienes Chromium
node pruebas/wa27.js   # evento completo SOLO por WhatsApp → 94 PASS · 0 FAIL
node pruebas/sim.js    # operador: Super Meeting de punta a punta → 161 PASS · 0 FAIL
node pruebas/flows.js  # flujos por rol (revisión crítica) → 87 PASS · 0 FAIL
node pruebas/royal.js  # tablero continental ROYAL → 23 PASS · 0 FAIL
node pruebas/demo.js   # modo demostración → 15 PASS · 0 FAIL
```

- Las pruebas copian `fuente/src27.html` a `pruebas/.salida/` con un gancho `window.__ev` y la abren en Chromium a 390×844.
- **El reloj se fija solo a las 04:40 UTC** con `pruebas/preparar.js`. Sin eso, el horario de silencio de WhatsApp (9 p. m. a 7 a. m.) y el tope de 3 mensajes por persona al día bloquean la simulación según la hora en que se corra. La variable `LA_OFF` lo cambia.
- Ignoren los errores de consola de CDNs bloqueados (cdnjs, jsdelivr) y de `LOGO_B64`: `lib.js` ya los filtra.
- **Regla:** ningún cambio entra si alguna de las 5 baja.

## 5. Supabase (estado real)

- **Organización y proyecto:** los de Daniel. El proyecto es `rgcuaaxsmdiuuwjcfwjo` (URL `https://rgcuaaxsmdiuuwjcfwjo.supabase.co`). Hernán es miembro.
- **Migraciones aplicadas** (están en `supabase/migrations/`):
  1. `0001_base`: tablas `public.docs` (col, id, mesa_id, data jsonb, actualizado, actualizado_por) y `public.mesas_miembros` (mesa_id, user_id, rol, comite).
     - Activa RLS.
     - `mesa_id null` es dato global.
     - Una política restrictiva hace que `calificaciones` solo la vean el capitán de la mesa, el comité de Oradores y ROYAL.
     - `docs` queda en Realtime.
  2. `0002_funciones_privadas`: mueve `es_royal()` y `en_mesa(text)` al esquema `privado` para que no queden expuestas por la API.
  3. `0003_permisos`: da permisos de tabla a `authenticated`. Los proyectos nuevos de Supabase **no los dan por defecto**, por eso falló la primera prueba. `anon` no tiene acceso.
- **Prueba de RLS** (`supabase/PRUEBA-RLS.md`):
  - El capitán de comité de Cali solo ve Cali y no ve las calificaciones.
  - El capitán de mesa de Pereira ve Pereira con sus calificaciones.
  - Un usuario anónimo no ve nada.
  - El asesor de seguridad no da alertas.
- **Ojo:** como `anon` no tiene acceso, las páginas públicas (cartelera, página del evento, encuesta, registro de orador y asistente público) **no funcionarán en producción** hasta que exista una vía pública. La propuesta es una Edge Function o una vista que exponga solo lo publicado, sin datos personales.
- **Pendiente de decisión de Hernán:** cómo se entra en el piloto. Hay una tarjeta abierta y la recomendación es código por WhatsApp, con enlace al correo mientras Meta aprueba el número.
  - El rol se toma de `mesas_miembros`.
  - La identidad del asistente es el número de celular.

## 6. Plan de trabajo recomendado (en orden, cada paso con su prueba)

1. **Vercel:** importar el repo. `vercel.json` ya publica `public/` sin compilar. Criterio: abre en modo demostración y `#wa` funciona.
2. **Adaptador de datos:** crear un `db` compatible sobre supabase-js y cargarlo antes del arranque, en lugar de `claude.use('db')`.
   - Ojo: el cliente debe resolver `mesa_id` de cada documento. Hoy casi todos traen `mesaId` en sus datos; los de `mesas` usan su propio `id`.
   - Criterio: las 5 pruebas siguen pasando en modo demostración y un evento real se guarda y se ve en otro navegador.
3. **Login** según lo que decida Hernán. Al entrar, cada persona va directo a su mesa y su rol.
4. **Carga inicial:** mesas, capitanes y comités. Hernán debe dar el visto bueno para cargar los capitanes de comité de 10 mesas que salieron de la encuesta. **No suban esos datos al repo público.**
5. **Vía pública:** cartelera, página del evento, encuesta y registro de orador, solo con lo publicado.
6. **Fotos a Storage.** Hoy van incrustadas en base64 en los documentos.
7. **WhatsApp real** (ver `docs/whatsapp-produccion.md`):
   - Edge Function como webhook de Cloud API.
   - 30 plantillas para aprobar en Meta (es_CO).
   - 37 intenciones.
   - Claude Haiku como clasificador limitado a las tareas de la mesa.
   - Requiere la verificación de negocio en Meta y un número dedicado.
   - **Regla de Meta desde el 15 de enero de 2026:** prohíbe bots de IA de propósito general, así que el asistente debe quedarse en tareas específicas.
   - Primero con una mesa piloto.
8. **Fase 2, boletería:**
   - Pasarela Wompi (REST directo) o Mercado Pago (SDK). Lo decide Hernán.
   - QR firmado **en el servidor**: hoy la llave HMAC está en la colección `llaves` y en el navegador, y eso **no puede ir a producción**.
   - Un solo uso, envío por WhatsApp y correo, escáner en la puerta.

## 7. Lo que está construido (en el prototipo)

- **Mesas, personas y comités:** ficha de la mesa, alta de capitanes y subcapitanes con foto y teléfono, y semáforo de comités.
- **Eventos con 5 fases y puertas:** Planeación, Producción, Venta, Día del evento y Cierre.
  - Las tareas por comité se crean solas y nacen con vencimientos sensatos.
  - "Evento rápido" en 3 pasos.
  - "Hoy" se ordena por fase.
- **Oradores:**
  - Banco con registro público por link: foto, edificación, perfil, rango, producto favorito, temas, redes, WhatsApp y autorización de imagen.
  - Malla con titular y suplente.
  - Nada se publica sin confirmación.
  - Cambio rápido de orador, que retira el flyer viejo.
  - Calificación interna.
  - "Visita" del orador: itinerario de varios días con espacios paralelos como cenas o reuniones.
- **Flyers:** motor propio por tipo de evento. Comunicaciones los aprueba y se comparten con Web Share.
- **Finanzas:**
  - Una sola moneda por mesa.
  - Validación de montos.
  - Foto del recibo obligatoria sobre un umbral.
  - Gastos con aprobación de otra persona.
  - Cierre de caja con conteo y bloqueo de cierres absurdos.
  - Directorio de lugares y proveedores con historial.
- **Después del evento:** informe automático, encuesta al público, reunión de mesa y compromisos.
- **WhatsApp (simulado):**
  - Plantillas y motor de avisos por fechas.
  - Horario de silencio y tope diario.
  - Ventanilla única del orador.
  - Sala del evento de hasta 8 personas.
  - Asistente público.
  - Simulador `#wa` donde **cada rol trabaja completo por chat**, con menús de hasta 10 filas y botones de hasta 3 con títulos de 20 caracteres o menos.
  - Lo que se hace por chat queda en el portal como "Hecho por WhatsApp".
- **ROYAL:** países, ciudades con eventos, mapa, cifras por período y vista "Por país".
- **Boletería (ya existe, se conecta en fase 2):** boleta con QR firmado de un solo uso, escáner con modo sin internet y anti doble entrada.

## 8. Lo que NO está construido todavía

- **Test post evento por comité** y la recopilación del asistente entre eventos y mesas. Hoy existen el informe, la encuesta al público y los compromisos.
- **Malla de varios meses** por ciclo de Gano Excel y por semana, con colores (ver la sección 9).
- **Pagos reales y envíos reales por WhatsApp.**
- **Login real, aislamiento real por mesa en el cliente y páginas públicas en producción.** El aislamiento existe en la base (RLS); en el prototipo solo existía en la interfaz.

## 9. Malla de varios meses (propuesta, falta que Hernán confirme)

- **Semana:** de lunes a domingo, numerada dentro del ciclo (S1 a S4). Un delegado por comité responde por todos los eventos de su semana.
- **Ciclo:** el de Gano Excel, con fechas cargadas una vez al año. **Hay que confirmar con Hernán cuánto dura y cuándo empieza.**
- **Colores fijos por semana del ciclo** en todas las mesas: S1 dorado, S2 turquesa, S3 azul, S4 violeta.
- **Reglas:**
  - planear 3 ciclos adelante;
  - congelar el ciclo que empieza;
  - titular y suplente;
  - el mismo orador no repite en la misma mesa antes de 4 semanas;
  - rotación justa de delegados (nadie dos semanas seguidas, se reparte por igual);
  - aviso el viernes antes;
  - los eventos recurrentes se crean desde la malla.

## 10. Alcance de la versión 1 (propuesta del 15 dic, en revisión con Hernán)

- **Piloto:** enero, en **Cali y Pereira**.
  - Academia y Open en versión corta (8 pasos).
  - Super Meeting completo (15 pasos).
- **Entra:**
  - personas y comités, entrada por teléfono;
  - ficha y tareas;
  - asistente interno de WhatsApp;
  - oradores titular y suplente;
  - flyer;
  - página del evento, con ventas registradas por Finanzas y sin pasarela;
  - check-in, gastos y caja;
  - informe;
  - tableros básicos.
- **Después:**
  - pago en línea, asistente público, Cartelera continental y Visita;
  - nivel A/B/C (la v1 guarda solo la nota de 1 a 5);
  - videos, banco nacional, directorio compartido y comparaciones entre mesas;
  - Súper Sábado, sala de 8 y otros países.
- **Contradicción pendiente:** el suplente tiene plazo de 2 h en el documento maestro y de 48 h en la plantilla ORA-06. La recomendación es 24 h; falta que Hernán lo confirme.
- **Métricas del piloto:** 8 metas. Para escalar hay que cumplir 6 de 8, y las de uso de WhatsApp y facilidad son obligatorias.

## 11. Diseño (no negociable salvo que Hernán diga otra cosa)

- Oscuro con dorado como acento. Hay tema claro opcional.
- Marca: LEADERSHIP AMERICAS, león dorado, lema "Liderazgo con Visión Global".
- Celular primero:
  - objetivos táctiles de 44 px;
  - texto de 13 px como mínimo;
  - barra inferior y menú "Más".
- Lenguaje simple, sin jerga técnica: los ítems de depuración solo salen con `?debug=1`.
- Las acciones deshabilitadas dicen por qué.
- Hay indicadores de carga.
- "Malla" se muestra como "Oradores por evento"; la pestaña se llama "Flyer y difusión".
- Los flyers mantienen sus propias familias visuales (Super Meeting blanco y rojo, Academias azul y turquesa, Seminario azul).

## 12. Errores que ya se cometieron y se corrigieron (no repetirlos)

- **Acceso entre mesas por URL** a eventos de otra mesa.
- **Flyer viejo republicado** tras un cambio de orador.
- **Link público sin id de evento** y Cartelera escondida detrás del selector de portal.
- **Aprobaciones y permisos:**
  - suplantación en aprobaciones;
  - publicidad antes de confirmar al orador;
  - estado y fase que se contradecían;
  - tareas que nacían vencidas;
  - calificación que se filtraba entre mesas.
- **Pesos y dinero:**
  - montos en COP sumados como USD;
  - estado que avanzaba antes de la fecha;
  - doble entrada sin internet en el escáner.
- **Choque `data-v` y `data-vista`:** `body.dataset.v` chocaba con `[data-v=interno]`.
- **ROYAL › Mesas mostraba el Resumen.**
- **Búsqueda que no ignoraba tildes.**
- **Callejón sin salida** en el flyer de Comunicaciones.
- **Supabase nuevo sin permisos de tabla** para `authenticated`.

## 13. Cómo trabajar con Hernán

- **Hernán no es programador.** Explíquenle resultados en frases cortas, sin jerga, con capturas o links.
- **Antes de algo irreversible, pregúntenle:** producción, borrar datos, envíos reales, gastos o publicar.
- **No pidan ni acepten claves por chat:** usen variables de entorno en Vercel y secretos en Supabase.
- **Repositorio:**
  - Trabajen en ramas con PR para que se vea qué cambia.
  - El repo hoy es **público**: se recomendó pasarlo a privado. Mientras siga público, cero datos reales en él.
- **Documentos y links que Hernán tiene** (algunos solo los abre su cuenta de Claude):
  - Mapa de arquitectura: también está en `docs/arquitectura.html`.
  - Prototipo vivo con base compartida: https://claude.ai/artifact/DctoHjtpKFx1LNDH72KbWh
  - Documento maestro: https://claude.ai/artifact/CMjmCrFtjREoBiVGHKU5tm
  - Diseño del asistente de WhatsApp: https://claude.ai/artifact/UwnmwoW5VkjfWDhejHXBaZ
  - Alcance v1: https://claude.ai/artifact/CtjZBpv93oNxmHnsecBXc2
  - Si no los pueden abrir, pídanle a Hernán que los comparta.
