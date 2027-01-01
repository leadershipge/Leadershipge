// Avisos apagados: no salen por WhatsApp (siguen en el portal). El semáforo solo sale con algo en rojo.
import { avisoApagado, PLANTILLAS_APAGADAS } from '../supabase/functions/_compartido/meta.ts';
let ok = 0, mal = 0;
const check = (c, t) => { if (c) { ok++; console.log('PASS', t); } else { mal++; console.log('FAIL', t); } };
const P = [
  ['la_semaforo_diario', 'CAP-01', 'UTILITY', 'Buenos días, {{1}}. Este es el semáforo de hoy para «{{2}}» ({{3}}):\n{{4}}\nEscribe *menú* para ver el detalle o toca un botón.'],
  ['la_venta_3_dias', 'CAP-01', 'UTILITY', 'Hola, {{1}}. A 3 días de «{{2}}» van {{3}} de {{4}} entradas (faltan {{5}}). Reenvía la tarjeta a los grupos de la mesa.'],
  ['la_lanzamiento_copia', 'LAN-02', 'UTILITY', 'Hola, {{1}}. Copia: esta semana {{2}} de {{3}} en «{{4}}»; {{5}}. No tienes que hacer nada: te aviso si algo se atrasa.'],
  ['la_tarea_recordatorio', 'TAR-01', 'UTILITY', 'Hola, {{1}}. Te recuerdo que mañana vence la tarea «{{2}}» del comité {{3}} para «{{4}}». Cuando esté lista, toca Listo.'],
];
const sem = t => ({ codigo: 'CAP-01', texto: `Buenos días, Paula. Este es el semáforo de hoy para «Súper Meeting» (sáb 9 ene):\n${t}\nEscribe *menú* para ver el detalle o toca un botón.` });
check(avisoApagado(sem('🟢 7 al día.'), P) === 'la_semaforo_diario', 'Semáforo todo en verde: no sale');
check(avisoApagado(sem('🟢 5 al día · 🔴 2 atrasados (Logística, Protocolo).'), P) === null, 'Semáforo con algo atrasado: sí sale');
check(avisoApagado({ codigo: 'CAP-01', texto: 'Hola, Paula. A 3 días de «Súper Meeting» van 20 de 100 entradas (faltan 80). Reenvía la tarjeta a los grupos de la mesa.' }, P) === null, 'Alerta de ventas a 3 días: sí sale');
check(avisoApagado({ codigo: 'LAN-02', texto: 'Hola, Mateo. Copia: esta semana Laura de Logística en «Súper Meeting»; todo listo. No tienes que hacer nada: te aviso si algo se atrasa.' }, P) === 'la_lanzamiento_copia', 'Copia al coordinador: no sale');
check(avisoApagado({ codigo: 'TAR-01', texto: 'Hola, Laura. Te recuerdo que mañana vence la tarea «Sonido» del comité Audiovisuales para «Súper Meeting». Cuando esté lista, toca Listo.' }, P) === null, 'Recordatorio de tarea: sí sale');
check(avisoApagado({ codigo: 'LIBRE', texto: 'hola' }, P) === null, 'Respuestas libres del asistente: siempre salen');
check(!PLANTILLAS_APAGADAS.has('la_paso_persona') && !PLANTILLAS_APAGADAS.has('la_delegado_asignado') && !PLANTILLAS_APAGADAS.has('la_orador_confirmar'), 'Los avisos necesarios siguen encendidos');
console.log(`RESUMEN avisos-apagados: ${ok} PASS · ${mal} FAIL`);
if (mal) process.exit(1);
