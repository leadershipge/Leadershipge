# Video del orador

El asistente le pide al orador un video de 30 segundos, el video se edita solo y Comunicaciones lo aprueba y lo publica. Nada se publica sin esa aprobación.

## Cómo corre

1. **Pedirlo.** Al día siguiente de confirmar, a las 10 a. m. (el mismo día si el evento está encima), el orador recibe el pedido (ORA-10). Con «Ver qué decir» le llega el contexto del evento, para quién es, tres puntos, un ejemplo y cómo grabarlo. Si no responde, un recordatorio a los 3 días. Si toca «No voy a poder», no se le insiste.
2. **Recibirlo.** Lo manda en el mismo chat. Si dura más de 40 segundos se le pide uno más corto. Si manda otro, vale el último. Comunicaciones también puede reenviar el que le llegó por otro lado.
3. **Editarlo.** `.github/workflows/video-orador.yml` mira la cola cada 15 minutos: limpia la voz, transcribe, quita silencios y muletillas y arma la edición (ver «Estilo»). Sale en 1080 × 1920 y con menos de 16 MB. Un video de 30 segundos tarda unos 8 minutos.
4. **Aprobarlo.** Comunicaciones recibe el video (COM-02): aprobar, pedir cambio o pedir otra toma. También desde la pestaña Flyer del evento.
5. **Publicarlo.** Con el video y el flyer aprobados, le llegan los dos y el texto listo para publicar.

Si después cambian la fecha, el lugar, la hora o el orador, el video se rehace y toca aprobarlo otra vez.

## Para quién es cada uno

| Evento | Le habla a |
| --- | --- |
| Super Meeting, Coffee Grupal, Masterclass (todas), Jueves de Bienestar | Socios e invitados |
| Academia, Seminario, Básicos, Academia de Liderazgo Global | Solo socios |
| Sala VIP | Socios de Oro en adelante |
| Súper Sábado y Open | No se pide: no los hacemos nosotros |

Los textos están en `VID_TIPOS` (`fuente/src27.html`).

En Super Meeting y Masterclass no sale rango ni pin, y el guion pide no mencionarlos. Las Masterclass son para invitados: educación en bienestar o en finanzas, sin hablar del negocio. Si el orador lo hace, Comunicaciones recibe el aviso.

## Estilo

La referencia es el reel de la Súper Meeting que editó Hernán (31 dic). Las decisiones las toma `video/direccion.mjs`:

- **Palabras gigantes detrás de la cabeza.** El año, el evento, la fecha y las palabras con fuerza (`FUERZA`) salen en grande cuando el orador las dice, con lo que venía diciendo encima en letra pequeña. Entran y salen con desenfoque. Plata ganada y salud curada no se resaltan nunca (`NUNCA`).
- **La cara nunca se tapa.** `recortar.py` mide dónde está la cabeza. Si hay aire arriba, la palabra va detrás; si el plano es muy cerrado, solo salen el evento y la fecha, en el pecho.
- **Tinta según el fondo.** Oscura sobre cielo o pared clara; blanca con un velo suave si el fondo es oscuro. El color es el del evento, ajustado para que se lea.
- **Subtítulo pequeño en el pecho,** palabra por palabra, con una en color. Descansa cuando sale el nombre o la lista.
- **Nombre** con una línea que se dibuja, cuando se presenta. **Lista 01, 02, 03** cuando enumera tres cosas.
- **Cámara** lenta; cambia de plano en los cortes y al empezar una frase, nunca con una palabra grande en pantalla.
- **Cierre animado** de 4 segundos con fecha, ciudad, evento, orador, horas, boletería, lugar y qué hacer.
- **Sonido:** un aire suave en cada palabra grande y un toque en cada renglón. Sin música.

Para que quede así, el orador debe grabar con aire encima de la cabeza; el guion se lo pide.

## Cambios que entiende

- «donde dice X debe decir Y» o «cambia X por Y»: corrige el subtítulo (la voz queda igual).
- «quita X»: corta esa frase, voz e imagen.

Lo demás (música, otra toma, otro orden) lo dice claro y ofrece pedir otra toma. Si el orador promete ingresos o habla de curas, Comunicaciones recibe el aviso antes de aprobar.

## Piezas

- Reglas y mensajes: bloque «Video del orador» en `fuente/src27.html`. Datos en `evento.video`; no hay migración.
- Cola: `supabase/functions/video-cola` (secreto propio). El editor nunca tiene la clave de la base: recibe un enlace para bajar y otro para subir.
- Edición: carpeta `video/` con HyperFrames (Apache 2.0) y transcripción en el mismo equipo con Parakeet v3 (NVIDIA, CC-BY-4.0). La persona se separa del fondo con Robust Video Matting (GPL-3.0): se baja al correr, no va en el repositorio. Nada sale a ningún servicio ni cobra por video.
- El repositorio es público: el editor no imprime nombres, textos ni enlaces, y no guarda archivos en GitHub.

## Encenderlo

1. `supabase secrets set VIDEO_SECRETO=<clave larga al azar>` y `supabase functions deploy video-cola --no-verify-jwt`.
2. Volver a desplegar `wa-webhook` y `wa-cron`.
3. En GitHub, secretos de Actions: `VIDEO_COLA_URL` (la dirección de `video-cola`) y `VIDEO_SECRETO` (el mismo). Sin ellos el proceso termina sin hacer nada.
4. Crear en Meta las seis plantillas nuevas con `node fuente/plantillas-meta.mjs --enviar`: `la_orador_video`, `la_orador_video_recordar`, `la_orador_video_repetir`, `la_video_aprobar`, `la_video_fallo`, `la_video_paquete`.
5. Probar con un número del piloto antes de abrirlo.

GitHub apaga los procesos programados de un repositorio público si pasan 60 días sin cambios; se vuelven a encender en la pestaña Actions.

## Probar

`node pruebas/video-orador.mjs` recorre todo sin Meta, Supabase ni GitHub. Para editar un video a mano: `node video/editar.mjs pedido.json salida` (ver el encabezado de ese archivo).
