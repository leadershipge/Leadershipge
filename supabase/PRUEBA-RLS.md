# Prueba de seguridad por mesa (16 dic 2026)

Prueba hecha en una transacción que se deshizo (no dejó datos):

| Usuario | Qué vio |
|---|---|
| Capitán de comité de Logística, mesa Cali | el evento de Cali y el catálogo global. **No** vio Pereira ni las calificaciones de oradores. |
| Capitán de mesa, Pereira | el evento de Pereira, las calificaciones de Pereira y el catálogo global. **No** vio Cali. |
| Anónimo (sin sesión) | nada: la API le niega la tabla. |

Asesor de seguridad de Supabase: sin alertas.
