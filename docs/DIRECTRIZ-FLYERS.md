# Directriz de diseño de los flyers

Las medidas que cumple todo flyer que arma el sistema, con 1, 2, 3 o 4 oradores. No cambian el diseño de cada evento: dicen dónde va y de qué tamaño queda cada cosa.
En el código están en `FLY_NORMA` (`fuente/src27.html`). `flyAjusta` acomoda el flyer a estas medidas y `flyNormas(evento)` revisa el resultado, incluido lo editado a mano.

| Regla | Medida |
|---|---|
| Lienzo | 1080 × 1350 px |
| Margen | Ningún texto a menos de 24 px de los lados ni de arriba |
| Eje central | Ciudad, título y fecha centrados en el mismo eje. En los diseños de dos mitades, el eje es el de su mitad |
| Título | Al menos 1,8 veces el tamaño de los nombres |
| Nombres | Todos del mismo tamaño. Si uno no cabe, bajan todos juntos; el rango va más pequeño |
| Letra mínima | 15 px. Si un texto se encoge a menos del 60 % de su tamaño, el sistema pide abreviarlo |
| Persona | Medio cuerpo: 3,5 caras desde el pelo hasta la cintura |
| Ancho de la cara | Con 1 orador, 140 a 280 px; con 2, 115 a 205; con 3, 78 a 155; con 4, 78 a 135. Todas iguales (diferencia máxima 6 %) |
| Altura | Las cabezas de una misma fila arrancan en la misma línea (6 px de tolerancia) |
| Distancia | Columnas iguales (6 px de tolerancia) |
| Pin y nombre | El grupo va centrado en su columna; los de una misma columna arrancan en la misma línea |
| Datos del evento | Apertura, inicio, boletería y lugar van siempre en ese orden, en columnas: ícono grande arriba, título, dato y una línea vertical entre uno y otro. Los títulos van de un mismo tamaño y los datos también. Entre los textos de dos columnas quedan 22 px o más. En las Masterclass la fecha va de primera; Super Meeting con un solo orador lleva los datos en lista, con una línea entre cada uno |
| Limpieza | Nada tapa una cara, ningún texto se monta sobre otro ni sobre un pin, y cada nombre cabe en su recuadro |

## Dónde se revisa

- **Al aprobar:** lo que no cumple sale como aviso «Directriz de diseño: …» en la pestaña del flyer y en WhatsApp. Avisa, no bloquea: decide Comunicaciones.
- **En el editor:** el panel dice si el flyer cumple. El botón «Acomodar» devuelve a su sitio lo que se movió.
- **En las pruebas:** `node pruebas/flyer-directriz.mjs` mide los diez flyers con 1 a 4 oradores y con textos cortos y largos (80 combinaciones). Si se cambia una plantilla, tiene que seguir pasando.

Los anchos de texto se calculan con la tabla de letras del sistema, no con el dibujo final; por eso las medidas dejan un pequeño margen.
