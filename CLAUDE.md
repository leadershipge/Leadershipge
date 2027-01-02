# Instrucciones para Claude en este repo

**Antes de cualquier cosa, lee `docs/BRIEF.md` completo.** Ahí están el contexto del negocio, las decisiones de Hernán, el estado del código, Supabase, las pruebas y el plan.

Reglas cortas:
- Todo en español de Colombia (interfaz, mensajes, commits). Horas con AM/PM, dinero en COP por mesa.
- La fuente de verdad del portal es `fuente/src27.html`; `public/index.html` es esa misma con el logo incrustado (reemplaza `LOGO_B64`). Si cambias `src27.html`, regenera el otro con `npm run publicar`.
- Ningún cambio entra si baja alguna de las 5 pruebas (`node pruebas/<suite>.js`): wa27 94, sim 161, flows 87, royal 23, demo 15 (y `pruebas/supabase.js` 28 para el adaptador).
- WhatsApp real (`docs/whatsapp-real.md`): el servidor corre el mismo código del portal. `npm run publicar` regenera también `supabase/functions/_compartido/portal.js`. Si cambias un texto que sale por WhatsApp, `node pruebas/wa-real.mjs` (53) te dice si dejó de cuadrar con su plantilla de Meta; ajusta el catálogo CAT27 y corre `npm run plantillas -- --md`.
- Bot de WhatsApp: primero botones y pasos, la IA de última. Quien no está registrado ve un menú muy simple de 3 botones; cada cargo ve los pasos que más repite (`supabase/functions/_compartido/guia.ts`). La IA solo responde lo que el bot no entiende. Si algo se vuelve a preguntar mucho, se agrega como botón. Prueba: `node pruebas/guia.mjs`.
- Seguridad por mesa: un capitán nunca ve otra mesa; solo ROYAL ve todas. La calificación A/B/C de oradores es interna.
- Cero datos personales reales y cero claves en el repo. Secretos en Vercel/Supabase.
- Supabase: cambios de esquema solo como archivo nuevo en `supabase/migrations/` (numerado) y aplicado igual en el proyecto.
- Boletería con QR es fase 2: no la conectes a pagos reales sin decisión de Hernán.
- Nada irreversible (producción, envíos reales de WhatsApp, borrar datos, gastos) sin el visto bueno de Hernán.
- Trabaja en ramas con PR.
