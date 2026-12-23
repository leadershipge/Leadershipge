-- Leadership Las Américas · 0010: boletería propia, para cualquier evento de la plataforma.
-- 1) bol_eventos: precio, cupos e interruptores. Todo nace apagado hasta el visto bueno de Hernán.
-- 2) bol_compras: un pedido hecho en la página, o los abonos de un mismo pagador que vienen del archivo de control.
-- 3) bol_pagos: cada pago una sola vez (llave: id del aviso del banco).
-- 4) bol_cupos: un cupo por entrada pagada, con los datos de quien asiste, su QR y su ingreso.
-- 5) bol_reclamos: pagos que no coincidieron y revisa una persona. bol_intentos: freno a quien prueba al azar.
-- 6) bol_cuentas y bol_sesiones: el comprador entra con su correo y la clave que él crea, sin depender de mensajes.
-- 7) bol_puertas: enlaces para los voluntarios de la puerta, sin crearles usuario.
-- 8) bol_prerregistro: quienes dijeron que querían ir. NO es compra: solo sirve para contactar e invitar.
-- 9) bol_registro, bol_fallas, bol_revisados y bol_mensajes: el portal administrativo (historial, lo que le falló a la gente, lo ya resuelto y las preguntas de los compradores).
-- Nadie lee ni escribe estas tablas desde el navegador: todo pasa por las funciones de abajo.
-- El QR es un código al azar de 244 bits que crea el servidor: no se puede adivinar ni fabricar, y sirve una vez.

create schema if not exists extensions;
create extension if not exists pgcrypto with schema extensions;   -- cifra las claves (bcrypt)

create table public.bol_eventos (
  id            text primary key,
  nombre        text not null,
  precio        integer not null check (precio > 0),
  cupos         integer not null check (cupos > 0),
  mesa_id       text,                          -- null: evento de todas las mesas, solo lo maneja ROYAL
  lugar         text,
  inicio        timestamptz,                   -- a las 12:00 AM: la hora está por anunciar
  dias          integer not null default 1 check (dias between 1 and 7), -- la misma entrada ingresa una vez cada día
  arte          text check (arte ~ '^[a-z0-9-]+\.jpg$'), -- imagen de la portada, junto a la página
  llave_breb    text,
  qr_pago       text,                          -- contenido del QR del banco, para pintarlo en la página
  venta         boolean not null default false, -- se pueden hacer pedidos
  abierto       boolean not null default false, -- se pueden reclamar pagos y asignar nombres
  asignar_hasta timestamptz,
  hoja          text check (hoja ~ '^[A-Za-z0-9_-]{20,100}$'), -- archivo de control de Google: se lee, nunca se escribe
  hoja_en       timestamptz, hoja_error text,  -- última lectura buena y qué hay que revisar
  avisos        boolean not null default true, -- mostrar en la portada las compras recientes y si se está agotando
  ayuda         text,                          -- WhatsApp del equipo: sale como botón donde la persona queda trabada
  lineas        text[] not null default '{}',  -- Diamantes Royal para elegir la línea de auspicio; vacío: cada quien lo escribe
  emitida       timestamptz                    -- cuándo se autorizó emitir los QR
);
create table public.bol_compras (
  id         uuid primary key default gen_random_uuid(),
  evento_id  text not null references public.bol_eventos(id),
  grupo      text not null,              -- nombre normalizado que agrupa los abonos
  titular    text not null,
  correo     text,                       -- la cuenta del comprador
  token_hash text unique,                -- invitación de un solo uso que crea el equipo para que el comprador haga su cuenta
  reclamada  timestamptz,
  ref        text unique,                -- solo pedidos de la página: código que ve el comprador
  estado     text not null default 'pagada' check (estado in ('pendiente','pagada')),
  cantidad   integer, total integer,
  ciudad     text, publica boolean not null default false, -- si autorizó mostrar su primer nombre y su ciudad en la portada
  comprobante text, comprobante_en timestamptz, rechazo text,   -- foto que sube el comprador; se borra al confirmar el pago. Con «rechazo» la foto se conserva
  creado     timestamptz not null default now(),
  unique (evento_id, grupo)
);
create index bol_compras_correo on public.bol_compras (correo);
create table public.bol_pagos (
  id        text not null,
  evento_id text not null references public.bol_eventos(id),
  compra_id uuid not null references public.bol_compras(id),
  pagador   text not null,
  monto     integer not null check (monto > 0),
  pagado    timestamptz not null,
  hora_ok   boolean not null default true, -- false: muchos pagaron a la vez y saber la hora no prueba nada
  fuente    text not null default 'archivo' check (fuente in ('archivo','aviso')),   -- archivo de control o correo de la wallet
  primary key (evento_id, id)
);
create index bol_pagos_compra on public.bol_pagos (compra_id);
create table public.bol_cupos (
  id        uuid primary key default gen_random_uuid(),
  evento_id text not null references public.bol_eventos(id),
  compra_id uuid not null references public.bol_compras(id),
  n         integer not null,
  enlace    text unique,
  nombre    text, correo text, ciudad text, cargo text, mesa text, rango text, linea text,
  autoriza  timestamptz,                 -- cuándo se autorizó el uso de los datos
  qr        text unique,
  ingreso   timestamptz, puerta text,    -- el último
  ingresos  jsonb not null default '[]', -- todos: [{dia, hora, puerta}]
  ensayo    timestamptz,                 -- lectura antes del día del evento: no cuenta como ingreso
  cambiado  timestamptz not null default now(),
  unique (compra_id, n)
);
-- El correo identifica a la persona (no se pide documento ni celular): uno por evento. «autoriza» con fecha = datos completos.
create unique index bol_cupos_correo on public.bol_cupos (evento_id, correo) where autoriza is not null;
create table public.bol_importados (
  compra_id uuid not null references public.bol_compras(id),
  nombre    text not null,
  primary key (compra_id, nombre)
);
create table public.bol_reclamos (
  id          uuid primary key default gen_random_uuid(),
  evento_id   text not null references public.bol_eventos(id),
  nombre      text not null, monto integer not null, pagado timestamptz not null, correo text not null,
  comprobante text not null,             -- foto comprimida en el celular (data:image/jpeg)
  estado      text not null default 'pendiente' check (estado in ('pendiente','aprobado','rechazado')),
  compra_id   uuid references public.bol_compras(id),
  creado      timestamptz not null default now(),
  resuelto    timestamptz, resuelto_por uuid
);
create table public.bol_intentos (
  id bigint generated always as identity primary key,
  origen text not null, nombre text not null, creado timestamptz not null default now()
);
create index bol_intentos_creado on public.bol_intentos (creado);

create table public.bol_cuentas (
  correo  text primary key,
  clave   text not null,
  celular text,                          -- WhatsApp del comprador: solo para ayudarle con su compra. A los asistentes no se les pide.
  autoriza timestamptz, politica text,   -- cuándo aceptó la política de datos y cuál versión
  creado  timestamptz not null default now()
);
create table public.bol_sesiones (
  token_hash text primary key,
  correo     text not null references public.bol_cuentas(correo) on delete cascade,
  expira     timestamptz not null default now() + interval '60 days'
);
create table public.bol_prerregistro (
  evento_id text not null references public.bol_eventos(id),
  email     text not null,
  nombre    text not null,
  palabras  text[] not null,             -- nombre normalizado, para compararlo con el del banco
  celular   text, ciudad text, mesa text, cargo text, rango text,
  pedidos   integer not null default 0,  -- cupos que dijo que quería
  primary key (evento_id, email)
);
create table public.bol_puertas (
  id uuid primary key default gen_random_uuid(),
  evento_id text not null references public.bol_eventos(id),
  nombre text not null, token_hash text not null unique, activa boolean not null default true
);
-- «Olvidé mi contraseña»: la petición y su enlace de un solo uso. Llega por correo o lo envía el equipo al WhatsApp registrado.
create table public.bol_claves (
  id        bigint generated always as identity primary key,
  evento_id text not null references public.bol_eventos(id),
  correo    text not null references public.bol_cuentas(correo) on delete cascade,
  token_hash text unique, por text check (por in ('correo','equipo')),
  creado    timestamptz not null default now(), expira timestamptz, usado timestamptz
);
create index bol_claves_correo on public.bol_claves (correo, creado);
create index bol_claves_evento on public.bol_claves (evento_id);
alter table public.bol_claves     enable row level security;
-- Conversación entre el comprador y el equipo, dentro del portal. «visto»: la otra parte ya la leyó o la atendió.
create table public.bol_mensajes (
  id        bigint generated always as identity primary key,
  evento_id text not null references public.bol_eventos(id),
  correo    text not null,
  de        text not null check (de in ('comprador','equipo')),
  texto     text not null, creado timestamptz not null default now(), visto timestamptz
);
create index bol_mensajes_correo on public.bol_mensajes (correo, evento_id, id);
create index bol_mensajes_evento on public.bol_mensajes (evento_id);
alter table public.bol_mensajes   enable row level security;
-- Historial: lo escriben disparadores, así queda todo cambio sin importar desde dónde se hizo. Nadie lo edita.
create table public.bol_registro (
  id        bigint generated always as identity primary key,
  evento_id text not null references public.bol_eventos(id),
  cuando    timestamptz not null default now(),
  quien     text not null,               -- correo de quien administra, «Comprador o asistente», «Puerta» o «Automático»
  tipo      text not null check (tipo in ('venta','pago','persona','ingreso','ajuste','revision')),
  texto     text not null,
  compra_id uuid                         -- sin llave foránea: el historial queda aunque la compra se una a otra
);
create index bol_registro_evento on public.bol_registro (evento_id, id desc);
-- Lo que le falló a la gente en la página, para poder llamarla y corregir
create table public.bol_fallas (
  id bigint generated always as identity primary key,
  evento_id text not null references public.bol_eventos(id),
  donde text not null, mensaje text not null, correo text, equipo text,
  origen text not null, veces integer not null default 1,
  creado timestamptz not null default now(), ultima timestamptz not null default now()
);
create index bol_fallas_evento on public.bol_fallas (evento_id, ultima desc);
create index bol_fallas_origen on public.bol_fallas (origen, ultima);
-- Casos que alguien ya miró: salen de «Por resolver» y quedan con su nota
create table public.bol_revisados (
  evento_id text not null references public.bol_eventos(id),
  clave text not null, nota text not null, quien uuid, cuando timestamptz not null default now(),
  primary key (evento_id, clave)
);
alter table public.bol_registro   enable row level security;
alter table public.bol_fallas     enable row level security;
alter table public.bol_revisados  enable row level security;
alter table public.bol_cuentas    enable row level security;
alter table public.bol_sesiones   enable row level security;
alter table public.bol_prerregistro enable row level security;
alter table public.bol_puertas    enable row level security;
alter table public.bol_eventos    enable row level security;
alter table public.bol_compras    enable row level security;
alter table public.bol_pagos      enable row level security;
alter table public.bol_cupos      enable row level security;
alter table public.bol_importados enable row level security;
alter table public.bol_reclamos   enable row level security;
alter table public.bol_intentos   enable row level security;
revoke all on public.bol_eventos, public.bol_compras, public.bol_pagos, public.bol_cupos,
  public.bol_importados, public.bol_reclamos, public.bol_intentos, public.bol_puertas,
  public.bol_cuentas, public.bol_sesiones, public.bol_prerregistro, public.bol_registro, public.bol_fallas, public.bol_revisados, public.bol_mensajes, public.bol_claves from anon, authenticated;

insert into public.bol_eventos (id, nombre, precio, cupos, llave_breb, lugar, inicio, dias, arte)
  values ('elite-2027', 'Élite Immersion 2027', 60000, 2000, '@leadershipge', 'Bogotá', '2027-01-16 00:00-05', 2, 'boletas-elite-2027.jpg');
-- Quién administra las boletas de su mesa. Los eventos de todas las mesas solo los maneja ROYAL y la administración.
update public.ajustes set valor = valor || '{"boletas_gestionar":["royal","capitan_mesa","comite:Finanzas"]}'::jsonb where clave = 'permisos';

-- ---------- ayudas internas ----------
create function privado.bol_norm(t text) returns text language sql immutable set search_path = '' as $$
  select btrim(regexp_replace(translate(upper(coalesce(t,'')), 'ÁÀÄÂÉÈËÊÍÌÏÎÓÒÖÔÚÙÜÛÑ', 'AAAAEEEEIIIIOOOOUUUUN'), '[^A-Z0-9]+', ' ', 'g'));
$$;
create function privado.bol_huella(t text) returns text language sql immutable set search_path = '' as $$
  select encode(sha256(convert_to(coalesce(t,''), 'UTF8')), 'hex');
$$;
create function privado.bol_token() returns text language sql volatile set search_path = '' as $$
  select replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '');
$$;
create function privado.bol_celular(t text) returns text language sql immutable set search_path = '' as $$
  select case when d ~ '^3\d{9}$' then '57' || d when d ~ '^\d{11,15}$' then d end
    from (select regexp_replace(coalesce(t,''), '\D', '', 'g') d) x;
$$;
create function privado.bol_tapa(t text) returns text language sql immutable set search_path = '' as $$
  -- hernandez@hotmail.com: her•••dez@hotmail.com. La entrada y la puerta lo muestran así; el completo solo lo ve el equipo
  select case when length(u) >= 8 then left(u, 3) || '•••' || right(u, 3) when length(u) >= 5 then left(u, 2) || '•••' || right(u, 1) else left(u, 1) || '•••' end || substr(t, length(u) + 1) from (select split_part(t, '@', 1) u) x;
$$;
create function privado.bol_correo(t text) returns text language sql immutable set search_path = '' as $$
  select case when length(d) <= 200 and d ~ '^[^@\s,;<>"]+@[^@\s,;<>"]+\.[a-z]{2,}$' then d end from (select lower(btrim(coalesce(t,''))) d) x;
$$;
-- Todas las palabras escritas (mínimo dos) están en el nombre del banco
create function privado.bol_mismo_nombre(escrito text, banco text) returns boolean language sql immutable set search_path = '' as $$
  select cardinality(e) >= 2 and e <@ string_to_array(privado.bol_norm(banco), ' ')
    from (select array(select distinct unnest(string_to_array(privado.bol_norm(escrito), ' '))) e) x;
$$;
create function privado.bol_dia(t timestamptz) returns date language sql immutable set search_path = '' as $$ select (t at time zone 'America/Bogota')::date $$;
create function privado.bol_palabras(t text) returns text[] language sql immutable set search_path = '' as $$
  select array(select distinct unnest(string_to_array(privado.bol_norm(t), ' ')));
$$;
-- Un nombre contiene al otro (el banco suele traer los dos apellidos y la persona no)
create function privado.bol_parecidos(a text[], b text[]) returns boolean language sql immutable set search_path = '' as $$
  select least(cardinality(a), cardinality(b)) >= 2 and (a <@ b or b <@ a);
$$;
create function privado.bol_abierto(ev text) returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from bol_eventos where id = ev and abierto and (asignar_hasta is null or now() < asignar_hasta));
$$;
create function privado.bol_gestiona(ev text) returns boolean language sql stable security definer set search_path = public as $$
  select auth.uid() is not null and exists (select 1 from bol_eventos where id = ev
    and case when mesa_id is null then privado.es_royal() else privado.puede('boletas_gestionar', mesa_id) end);
$$;
create function privado.bol_exige(ev text) returns void language plpgsql stable security definer set search_path = public as $$
begin
  if not privado.bol_gestiona(ev) then raise exception 'No tienes permiso para manejar esta boletería'; end if;
end $$;
create function privado.bol_origen() returns text language sql stable set search_path = '' as $$
  select privado.bol_huella(coalesce(h->>'cf-connecting-ip', split_part(h->>'x-forwarded-for', ',', 1), 'sin-origen'))
    from (select coalesce(nullif(current_setting('request.headers', true), ''), '{}')::jsonb h) x;
$$;
-- Cupos ocupados: los pagados, los pedidos con comprobante y los pedidos sin pagar de las últimas 48 horas
create function privado.bol_ocupados(ev text, menos uuid default null) returns bigint language sql stable security definer set search_path = public as $$
  select (select count(*) from bol_cupos k join bol_compras c on c.id = k.compra_id where k.evento_id = ev and c.estado = 'pagada')
    + (select coalesce(sum(cantidad), 0) from bol_compras where evento_id = ev and estado = 'pendiente' and id is distinct from menos
        and ((comprobante is not null and rechazo is null) or creado > now() - interval '48 hours' or exists (select 1 from bol_pagos where compra_id = bol_compras.id)));
$$;
create function privado.bol_foto_ok(f text) returns boolean language sql immutable set search_path = '' as $$
  select coalesce(length(f) <= 700000 and f ~ '^data:image/jpeg;base64,[A-Za-z0-9+/=]+$', false);
$$;

-- ---------- cuenta del comprador ----------
-- true: la clave es esa · false: no es · null: ese correo todavía no tiene cuenta
create function privado.bol_clave_ok(cor text, cl text) returns boolean language sql stable security definer set search_path = public as $$
  select clave = extensions.crypt(left(coalesce(cl,''), 72), clave) from bol_cuentas where correo = cor;
$$;
create function privado.bol_abrir_sesion(cor text, cl text, cel text default null) returns text language plpgsql security definer set search_path = public as $$
declare t text := privado.bol_token();
begin
  insert into bol_cuentas (correo, clave) values (cor, extensions.crypt(left(cl, 72), extensions.gen_salt('bf', 8))) on conflict do nothing;
  if cel is not null then update bol_cuentas set celular = cel, autoriza = now(), politica = '2026-12-23' where correo = cor; end if;
  delete from bol_sesiones where expira < now();
  insert into bol_sesiones (token_hash, correo) values (privado.bol_huella(t), cor);
  return t;
end $$;
-- Antes de comprar o reclamar: la clave sirve para crear la cuenta, o es la de la cuenta que ya existe
create function privado.bol_revisa_clave(cor text, cl text) returns text language plpgsql security definer set search_path = public as $$
declare v boolean := privado.bol_clave_ok(cor, cl); v_o text := privado.bol_origen();
begin
  if (select count(*) from bol_intentos where nombre = 'CLAVE ' || cor and creado > now() - interval '1 hour') >= 8
    or (select count(*) from bol_intentos where origen = v_o and nombre like 'CLAVE %' and creado > now() - interval '1 hour') >= 200 then
    return 'Hubo demasiados intentos. Espera una hora y vuelve a probar.'; end if;
  if v then return null; end if;
  if v is null then return case when length(coalesce(cl,'')) < 6 then 'Crea una contraseña de mínimo 6 caracteres.' end; end if;
  insert into bol_intentos (origen, nombre) values (v_o, 'CLAVE ' || cor);
  return 'Ese correo ya tiene una cuenta y la contraseña no es esa. Escribe la misma o usa «Olvidé mi contraseña».';
end $$;
-- Quien compra deja su WhatsApp y acepta la política de datos
create function privado.bol_revisa_contacto(cel text, aut boolean) returns text language sql immutable set search_path = '' as $$
  select case when privado.bol_celular(cel) is null then 'Revisa el número de WhatsApp.' when aut is not true then 'Falta autorizar el uso de los datos.' end;
$$;
-- Desde su portal compra más o registra otro pago sin repetir correo ni clave
create function privado.bol_sesion(p text) returns text language sql stable security definer set search_path = public as $$
  select correo from bol_sesiones where token_hash = privado.bol_huella(p) and expira > now();
$$;
-- Qué compra abre esta llave: "<sesión>.<id de la compra o del pago en revisión>". Solo las del correo de la sesión.
create function privado.bol_abre(p_token text) returns uuid language sql stable security definer set search_path = public as $$
  select c.id from (select split_part(p_token, '.', 1) ses, split_part(p_token, '.', 2) id) t
    join bol_sesiones s on s.token_hash = privado.bol_huella(t.ses) and s.expira > now()
    join bol_compras c on c.correo = s.correo and (c.id::text = t.id or exists (select 1 from bol_reclamos r where r.id::text = t.id and r.compra_id = c.id and r.correo = s.correo and r.estado = 'aprobado'));
$$;
create function public.bol_entrar(p_correo text, p_clave text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare v_cor text := privado.bol_correo(p_correo); e text;
begin
  if v_cor is null then return '{"error":"Revisa el correo."}'; end if;
  e := privado.bol_revisa_clave(v_cor, p_clave);
  if e like 'Hubo%' then return jsonb_build_object('error', e); end if;
  if privado.bol_clave_ok(v_cor, p_clave) is not true then return '{"error":"El correo o la contraseña no coinciden."}'; end if;
  return jsonb_build_object('sesion', privado.bol_abrir_sesion(v_cor, p_clave));
end $$;
create function public.bol_salir(p_sesion text) returns void language sql security definer set search_path = public as $$
  delete from bol_sesiones where token_hash = privado.bol_huella(p_sesion);
$$;
create function public.bol_mis_compras(p_sesion text) returns jsonb language plpgsql stable security definer set search_path = public as $$
declare v_cor text;
begin
  select correo into v_cor from bol_sesiones where token_hash = privado.bol_huella(p_sesion) and expira > now();
  if v_cor is null then return '{"cerrada":true}'; end if;
  return jsonb_build_object('correo', v_cor, 'mensajes', (select coalesce(jsonb_agg(jsonb_build_object('de', de, 'texto', texto, 'creado', creado, 'nuevo', de = 'equipo' and visto is null) order by id), '[]') from (select * from bol_mensajes where correo = v_cor order by id desc limit 60) t), 'compras', (select coalesce(jsonb_agg(x order by x->>'creado' desc), '[]') from (
    select jsonb_build_object('id', c.id, 'evento_id', c.evento_id, 'evento', e.nombre, 'titular', c.titular, 'creado', coalesce(c.reclamada, c.creado),
        'estado', case when c.estado = 'pagada' then 'pagada' when c.comprobante is not null and c.rechazo is null then 'verificando' when exists (select 1 from bol_pagos where compra_id = c.id) then 'incompleto' when c.creado > now() - interval '48 hours' then 'por_pagar' else 'vencida' end,
        'ref', c.ref, 'total', c.total, 'cupos', coalesce(c.cantidad, (select count(*) from bol_cupos where compra_id = c.id)), 'listos', (select count(*) from bol_cupos where compra_id = c.id and autoriza is not null)) x
      from bol_compras c join bol_eventos e on e.id = c.evento_id where c.correo = v_cor
    union all
    select jsonb_build_object('id', r.id, 'evento', e.nombre, 'titular', r.nombre, 'creado', r.creado, 'estado', case r.estado when 'pendiente' then 'verificando' else 'rechazada' end)
      from bol_reclamos r join bol_eventos e on e.id = r.evento_id where r.correo = v_cor and r.estado <> 'aprobado') t));
end $$;
-- La invitación que manda el equipo: el comprador pone su correo y crea su clave. Sirve una vez y también recupera una clave olvidada.
create function public.bol_invitacion(p_token text) returns jsonb language sql stable security definer set search_path = public as $$
  select coalesce((select jsonb_build_object('titular', c.titular, 'evento', e.nombre, 'cupos', (select count(*) from bol_cupos where compra_id = c.id))
    from bol_compras c join bol_eventos e on e.id = c.evento_id where c.token_hash = privado.bol_huella(p_token)), '{"no_existe":true}');
$$;
create function public.bol_crear_cuenta(p_token text, p_correo text, p_clave text, p_celular text default null, p_autoriza boolean default false) returns jsonb
language plpgsql security definer set search_path = public as $$
declare c bol_compras; v_cor text := privado.bol_correo(p_correo); e text; t text;
begin
  select * into c from bol_compras where token_hash = privado.bol_huella(p_token) for update;
  if not found then return '{"error":"Esta invitación ya se usó. Entra con tu correo y tu contraseña."}'; end if;
  if v_cor is null then return '{"error":"Revisa el correo."}'; end if;
  if length(coalesce(p_clave,'')) < 6 then return '{"error":"Crea una contraseña de mínimo 6 caracteres."}'; end if;
  e := privado.bol_revisa_contacto(p_celular, p_autoriza); if e is not null then return jsonb_build_object('error', e); end if;
  if c.correo = v_cor then delete from bol_cuentas where correo = v_cor;   -- el equipo ya sabe que es suyo: clave nueva
  else e := privado.bol_revisa_clave(v_cor, p_clave); if e is not null then return jsonb_build_object('error', e); end if; end if;
  t := privado.bol_abrir_sesion(v_cor, p_clave, privado.bol_celular(p_celular));
  update bol_compras set correo = v_cor, token_hash = null, reclamada = coalesce(reclamada, now()) where id = c.id;
  return jsonb_build_object('sesion', t, 'token', t || '.' || c.id);
end $$;

-- Si el pedido ya está pagado completo, crea sus cupos
create function privado.bol_cerrar_pedido(p_compra uuid) returns boolean language plpgsql security definer set search_path = public as $$
declare c bol_compras;
begin
  select * into c from bol_compras where id = p_compra for update;
  if c.estado = 'pagada' or (select coalesce(sum(monto), 0) from bol_pagos where compra_id = c.id) < c.total then return false; end if;
  update bol_compras set estado = 'pagada', comprobante = null, rechazo = null where id = c.id;
  insert into bol_cupos (evento_id, compra_id, n) select c.evento_id, c.id, g from generate_series(1, c.cantidad) g on conflict (compra_id, n) do nothing;
  update bol_cupos set qr = privado.bol_token() where compra_id = c.id and autoriza is not null and qr is null and (select emitida from bol_eventos where id = c.evento_id) is not null;
  return true;
end $$;

-- Valida y guarda los datos de un asistente en su cupo. Al corregir, el correo vacío deja el que ya estaba. Devuelve el error en palabras, o null si quedó.
create function privado.bol_guardar(p_cupo uuid, d jsonb) returns text
language plpgsql security definer set search_path = public as $$
declare v_nom text := btrim(regexp_replace(coalesce(d->>'nombre',''), '\s+', ' ', 'g'));
  v_cor text := privado.bol_correo(d->>'correo');
  k bol_cupos; v_pagada boolean; v_otra boolean;
  v_ciu text := btrim(coalesce(d->>'ciudad','')); v_lin text := btrim(coalesce(d->>'linea',''));
  v_car text := coalesce(d->>'cargo',''); v_mes text := case when d->>'cargo' <> 'No tengo mesa' then nullif(d->>'mesa','') end;
begin
  select * into k from bol_cupos where id = p_cupo;
  select estado = 'pagada' into v_pagada from bol_compras where id = k.compra_id;
  if length(v_nom) > 100 or cardinality(string_to_array(privado.bol_norm(v_nom), ' ')) < 2 then return 'Escribe nombre y apellido.'; end if;
  if btrim(coalesce(d->>'correo','')) = '' then v_cor := k.correo; elsif v_cor is null then return 'Revisa el correo.'; end if;
  if v_cor is null then return 'Falta el correo.'; end if;
  if length(v_ciu) not between 2 and 60 then return 'Falta la ciudad.'; end if;
  if coalesce(d->>'rango','') not in ('Invitado','Aprendiz Elite','Elite','Constructor','Bronce','Plata','Oro','Platino','Diamante','Diamante Ejecutivo','Diamante Premier','Diamante Royal') then return 'Elige el rango.'; end if;
  -- Las mismas preguntas y opciones del pre-registro de leadershipamericas.com
  if v_car not in ('Mesa de diamantes','Capitán de zona','Capitán de mesa','Capitán de comité','Integrante','No tengo mesa') then return 'Elige el cargo.'; end if;
  if v_car <> 'No tengo mesa' and coalesce(v_mes,'') not in ('A','B','C') then return 'Elige la mesa de liderazgo.'; end if;
  if length(v_lin) < 3 then return 'Falta el Diamante Royal de la línea de auspicio.'; end if;
  if length(v_lin) > 100 then return 'El nombre del Diamante Royal es muy largo.'; end if;
  if (d->>'autoriza') is distinct from 'true' then return 'Falta autorizar el uso de los datos.'; end if;
  -- Otro correo, o un nombre sin ninguna palabra en común, es otra persona: nacen QR y enlace nuevos, y los anteriores
  -- dejan de servir. Corregir una parte del nombre, la ciudad o los demás datos conserva el mismo QR.
  v_otra := k.autoriza is not null and (v_cor <> k.correo or not string_to_array(privado.bol_norm(v_nom), ' ') && string_to_array(privado.bol_norm(k.nombre), ' '));
  -- Un pedido sin pagar no le quita el puesto a quien ya pagó
  if v_pagada then update bol_cupos q set autoriza = null from bol_compras c
    where c.id = q.compra_id and c.estado = 'pendiente' and q.evento_id = k.evento_id and q.correo = v_cor and q.autoriza is not null and q.id <> k.id; end if;
  update bol_cupos set nombre = v_nom, correo = v_cor, ciudad = v_ciu, cargo = v_car, mesa = v_mes, rango = d->>'rango',
    linea = v_lin, autoriza = now(), cambiado = now(), enlace = coalesce(case when not v_otra then enlace end, privado.bol_token()),
    qr = coalesce(case when not v_otra then qr end, case when v_pagada and (select emitida from bol_eventos e where e.id = bol_cupos.evento_id) is not null then privado.bol_token() end)
    where id = p_cupo;
  return null;
exception when unique_violation then return 'Ese correo ya tiene una entrada para este evento. Cada persona pone el suyo.';
end $$;

-- ---------- lo que usa el comprador ----------
-- Coincide con un solo pago libre: entrega el enlace privado. Si no, pide el comprobante y pasa a revisión.
-- Nunca dice cuál dato falló ni si el pago existe.
create function public.bol_reclamar(p_evento text, p_nombre text, p_monto integer, p_fecha timestamp, p_correo text, p_clave text, p_comprobante text default null, p_sesion text default null, p_celular text default null, p_autoriza boolean default false)
returns jsonb language plpgsql security definer set search_path = public as $$
declare v_ses text := privado.bol_sesion(p_sesion); v_cor text := coalesce(privado.bol_sesion(p_sesion), privado.bol_correo(p_correo)); v_nom text := privado.bol_norm(p_nombre);
  v_cuando timestamptz := p_fecha at time zone 'America/Bogota';
  v_origen text := privado.bol_origen(); v_ids uuid[]; v_tok text; v_ok integer; v_id uuid; e text;
begin
  if not privado.bol_abierto(p_evento) then return '{"error":"La asignación de boletas no está abierta en este momento."}'; end if;
  if length(v_nom) > 120 or cardinality(string_to_array(v_nom, ' ')) < 2 then return '{"error":"Escribe nombre y apellido de quien pagó."}'; end if;
  if coalesce(p_monto, 0) <= 0 then return '{"error":"Revisa el valor pagado."}'; end if;
  if v_cuando is null then return '{"error":"Falta la fecha y hora del pago."}'; end if;
  if v_cor is null then return '{"error":"Revisa el correo."}'; end if;
  delete from bol_intentos where creado < now() - interval '2 days';
  if (select count(*) from bol_intentos where origen = v_origen and creado > now() - interval '1 hour') >= 200 then
    return '{"error":"Hubo demasiados intentos. Espera una hora y vuelve a probar."}'; end if;
  if v_ses is null then e := coalesce(privado.bol_revisa_contacto(p_celular, p_autoriza), privado.bol_revisa_clave(v_cor, p_clave)); end if;
  if e is not null then return jsonb_build_object('error', e); end if;

  -- Muchos fallos con el mismo nombre: ese pago ya solo se entrega con revisión
  if (select count(*) from bol_intentos where nombre = v_nom and creado > now() - interval '1 day') < 10 then
    select array_agg(distinct p.compra_id) into v_ids from bol_pagos p join bol_compras c on c.id = p.compra_id
      where p.evento_id = p_evento and p.hora_ok and p.monto = p_monto and p.pagado between v_cuando - interval '15 minutes' and v_cuando + interval '15 minutes'
        and privado.bol_mismo_nombre(p_nombre, p.pagador) and privado.bol_norm(p.pagador) = c.grupo;
    if cardinality(v_ids) = 1 and not exists (select 1 from bol_cupos where compra_id = v_ids[1]) then
      select format('Encontramos tu abono de $%s, pero una entrada vale $%s. Faltan $%s: paga la diferencia a la misma llave y con el mismo nombre, y vuelve a entrar.',
        translate(to_char(s, 'FM999,999,999'), ',', '.'), translate(to_char(p, 'FM999,999,999'), ',', '.'), translate(to_char(p - s, 'FM999,999,999'), ',', '.')) into e
        from (select sum(monto) s, (select precio from bol_eventos where id = p_evento) p from bol_pagos where compra_id = v_ids[1]) t where s < p;
      if e is not null then return jsonb_build_object('error', e); end if;
    end if;
    if cardinality(v_ids) = 1 then
      update bol_compras set token_hash = null, correo = v_cor, reclamada = now()
        where id = v_ids[1] and reclamada is null and exists (select 1 from bol_cupos where compra_id = v_ids[1]);
      get diagnostics v_ok = row_count;
      if v_ok = 1 then v_tok := case when v_ses is null then privado.bol_abrir_sesion(v_cor, p_clave, privado.bol_celular(p_celular)) else p_sesion end; return jsonb_build_object('sesion', v_tok, 'token', v_tok || '.' || v_ids[1]); end if;
    end if;
  end if;

  insert into bol_intentos (origen, nombre) values (v_origen, v_nom);
  if p_comprobante is null then return '{"revision":true}'; end if;
  if not privado.bol_foto_ok(p_comprobante) then
    return '{"error":"No pudimos leer la foto del comprobante. Prueba con otra."}'; end if;
  if (select count(*) from bol_reclamos where correo = v_cor and estado = 'pendiente') >= 3 then
    return '{"error":"Ya tienes pagos en revisión con este correo. Te avisamos cuando estén listos."}'; end if;
  insert into bol_reclamos (evento_id, nombre, monto, pagado, correo, comprobante)
    values (p_evento, btrim(p_nombre), p_monto, v_cuando, v_cor, p_comprobante) returning id into v_id;
  v_tok := case when v_ses is null then privado.bol_abrir_sesion(v_cor, p_clave, privado.bol_celular(p_celular)) else p_sesion end;
  return jsonb_build_object('sesion', v_tok, 'token', v_tok || '.' || v_id);
end $$;

create function public.bol_compra(p_token text) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare c bol_compras; r bol_reclamos; ev bol_eventos;
begin
  select * into c from bol_compras where id = privado.bol_abre(p_token);
  if not found then
    select q.* into r from bol_reclamos q join bol_sesiones s on s.correo = q.correo and s.token_hash = privado.bol_huella(split_part(p_token, '.', 1)) and s.expira > now()
      where q.id::text = split_part(p_token, '.', 2) and q.estado <> 'aprobado';
    return jsonb_build_object('estado', coalesce(r.estado, 'no_existe'));
  end if;
  select * into ev from bol_eventos where id = c.evento_id;
  return jsonb_build_object('estado', case when c.estado = 'pagada' then 'lista' when c.comprobante is not null and c.rechazo is null then 'verificando' else 'por_pagar' end,
    'titular', c.titular, 'revisado', ev.hoja_en, 'emitida', ev.emitida is not null, 'precio', ev.precio, 'abonado', (select coalesce(sum(monto), 0) from bol_pagos where compra_id = c.id),
    'abierto', privado.bol_abierto(c.evento_id), 'evento', jsonb_build_object('nombre', ev.nombre, 'hasta', ev.asignar_hasta, 'lugar', ev.lugar, 'inicio', ev.inicio, 'dias', ev.dias, 'ayuda', ev.ayuda, 'lineas', ev.lineas),
    'cupos', (select coalesce(jsonb_agg(jsonb_build_object('n', n, 'nombre', nombre, 'ciudad', ciudad, 'cargo', cargo, 'mesa', mesa, 'rango', rango, 'linea', linea, 'qr', qr, 'cor', privado.bol_tapa(correo),
        'enlace', enlace, 'listo', autoriza is not null, 'ingreso', ingreso is not null) order by n), '[]') from bol_cupos where compra_id = c.id))
    || case when c.estado = 'pendiente' then jsonb_build_object('ref', c.ref, 'cantidad', c.cantidad, 'total', c.total, 'vence', c.creado + interval '48 hours', 'llave', ev.llave_breb, 'qr_pago', ev.qr_pago, 'rechazo', c.rechazo) else '{}' end;
end $$;
-- El comprador sube la foto de su pago: se guardan sus cupos y ya puede poner los nombres.
-- La entrada solo tiene QR cuando el abono aparece en el banco: una foto no prueba el pago.
create function public.bol_subir_comprobante(p_token text, p_foto text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare c bol_compras; v_cupos int;
begin
  if not privado.bol_foto_ok(p_foto) then return '{"error":"No pudimos leer la foto del comprobante. Prueba con otra."}'; end if;
  select * into c from bol_compras where id = privado.bol_abre(p_token) and estado = 'pendiente';
  if not found then return '{"error":"Este pedido ya está pagado o no existe."}'; end if;
  select cupos into v_cupos from bol_eventos where id = c.evento_id for update;
  if privado.bol_ocupados(c.evento_id, c.id) + c.cantidad > v_cupos then return '{"error":"Tu pedido venció y ya no quedan cupos. Habla con el equipo del evento antes de pagar."}'; end if;
  update bol_compras set comprobante = p_foto, comprobante_en = now(), rechazo = null where id = c.id and estado = 'pendiente';
  if found then insert into bol_cupos (evento_id, compra_id, n) select c.evento_id, c.id, g from generate_series(1, c.cantidad) g on conflict (compra_id, n) do nothing; end if;
  return '{"ok":true}';
end $$;

-- p_accion: enlace (crea o repite el enlace del cupo), escribir (el comprador llena o corrige los datos), liberar (cambia de persona)
create function public.bol_cupo_accion(p_token text, p_n integer, p_accion text, p_datos jsonb default null) returns jsonb
language plpgsql security definer set search_path = public as $$
declare k bol_cupos; e text;
begin
  select * into k from bol_cupos where compra_id = privado.bol_abre(p_token) and n = p_n for update;
  if not found then return '{"error":"No encontramos ese cupo."}'; end if;
  if not privado.bol_abierto(k.evento_id) then return '{"error":"La asignación de boletas está cerrada."}'; end if;
  if k.ingreso is not null then return '{"error":"Esa persona ya ingresó al evento."}'; end if;
  if p_accion = 'liberar' then
    update bol_cupos set enlace = null, qr = null, nombre = null, correo = null, ciudad = null, cargo = null, mesa = null, rango = null, linea = null, autoriza = null, cambiado = now() where id = k.id;
    return '{"ok":true}';
  end if;
  if p_accion = 'enlace' then
    if k.enlace is null then k.enlace := privado.bol_token(); update bol_cupos set enlace = k.enlace, cambiado = now() where id = k.id; end if;
    return jsonb_build_object('enlace', k.enlace);
  elsif p_accion = 'escribir' then
    e := privado.bol_guardar(k.id, p_datos);
    if e is not null then return jsonb_build_object('error', e); end if;
    return jsonb_build_object('ok', true, 'anulado', k.autoriza is not null and exists (select 1 from bol_cupos where id = k.id and enlace is distinct from k.enlace));
  end if;
  return '{"error":"Acción no válida."}';
end $$;

-- ---------- lo que usa el asistente ----------
create function public.bol_cupo(p_enlace text) returns jsonb
language sql stable security definer set search_path = public as $$
  select coalesce((select jsonb_build_object('evento', e.nombre, 'invita', c.titular, 'abierto', privado.bol_abierto(e.id),
      'listo', k.autoriza is not null, 'nombre', k.nombre, 'ciudad', k.ciudad, 'cargo', k.cargo, 'mesa', k.mesa, 'rango', k.rango, 'linea', case when k.autoriza is null then k.linea end,
      'lugar', e.lugar, 'inicio', e.inicio, 'dias', e.dias, 'lineas', case when k.autoriza is null then e.lineas end, 'arte', e.arte, 'pagado', c.estado = 'pagada', 'qr', k.qr, 'ingreso', k.ingreso, 'cor', privado.bol_tapa(k.correo))
    from bol_cupos k join bol_compras c on c.id = k.compra_id join bol_eventos e on e.id = k.evento_id where k.enlace = p_enlace), '{"no_existe":true}');
$$;
create function public.bol_llenar(p_enlace text, p_datos jsonb) returns jsonb
language plpgsql security definer set search_path = public as $$
declare k bol_cupos; e text;
begin
  select * into k from bol_cupos where enlace = p_enlace for update;
  if not found then return '{"error":"Este enlace ya no sirve. Pide uno nuevo a quien compró tu entrada."}'; end if;
  if not privado.bol_abierto(k.evento_id) then return '{"error":"La asignación de boletas está cerrada."}'; end if;
  if k.autoriza is not null then return '{"error":"Esta entrada ya tiene los datos completos."}'; end if;
  e := privado.bol_guardar(k.id, p_datos);
  return case when e is null then '{"ok":true}'::jsonb else jsonb_build_object('error', e) end;
end $$;

-- ---------- lo que usa el equipo ----------
create function public.bol_equipo(p_evento text) returns jsonb
language plpgsql stable security definer set search_path = public as $$
begin
  perform privado.bol_exige(p_evento);
  return jsonb_build_object(
    'evento', (select to_jsonb(e) from bol_eventos e where id = p_evento),
    'recaudo', (select coalesce(sum(monto), 0) from bol_pagos where evento_id = p_evento),
    'pagos', (select count(*) from bol_pagos where evento_id = p_evento),
    'compras', (select coalesce(jsonb_agg(jsonb_build_object('id', c.id, 'titular', c.titular, 'correo', c.correo, 'celular', (select celular from bol_cuentas where correo = c.correo), 'reclamada', c.reclamada, 'abonado', coalesce(x.abonado, 0),
        'contacto', case when c.correo is null then (select min(q.celular) from bol_prerregistro q where q.evento_id = p_evento and privado.bol_parecidos(q.palabras, c.palabras) having count(distinct q.celular) = 1) end,
        'ref', c.ref, 'suelto', strpos(c.grupo, ' ABONO ') > 0, 'estado', c.estado, 'cantidad', c.cantidad, 'total', c.total, 'creado', c.creado, 'comprobante', c.comprobante is not null, 'rechazo', c.rechazo,
        'cupos', (select coalesce(jsonb_agg(jsonb_build_object('n', n, 'nombre', nombre, 'listo', autoriza is not null, 'correo', correo, 'ciudad', ciudad, 'cargo', cargo, 'mesa', mesa, 'rango', rango, 'linea', linea, 'enviado', enlace is not null, 'ingreso', ingreso, 'dias', (select jsonb_agg(x->'dia') from jsonb_array_elements(ingresos) x)) order by n), '[]') from bol_cupos where compra_id = c.id)) order by c.titular), '[]')
      from (select *, privado.bol_palabras(titular) palabras from bol_compras where evento_id = p_evento offset 0) c left join (select compra_id, sum(monto) abonado from bol_pagos group by 1) x on x.compra_id = c.id where c.evento_id = p_evento),
    'pagos_lista', (select coalesce(jsonb_agg(jsonb_build_object('id', id, 'pagador', pagador, 'monto', monto, 'pagado', pagado, 'compra', compra_id) order by pagado desc), '[]') from bol_pagos where evento_id = p_evento),
    'prerregistro', (select jsonb_build_object('total', count(*), 'compraron', count(*) filter (where compro), 'pidieron', coalesce(sum(pedidos) filter (where not compro), 0),
        'faltan', coalesce(jsonb_agg(jsonb_build_object('nombre', nombre, 'celular', celular, 'ciudad', ciudad, 'mesa', mesa, 'cargo', cargo, 'rango', rango, 'pedidos', pedidos) order by pedidos desc, nombre) filter (where not compro), '[]'))
      from (with ya as materialized (select correo, privado.bol_palabras(titular) palabras from bol_compras where evento_id = p_evento and estado = 'pagada'
              union all select correo, privado.bol_palabras(nombre) from bol_cupos where evento_id = p_evento and nombre is not null)
            select q.*, exists (select 1 from ya where ya.correo = q.email or privado.bol_parecidos(ya.palabras, q.palabras)) compro from bol_prerregistro q where q.evento_id = p_evento) t),
    'mensajes', (select coalesce(jsonb_agg(jsonb_build_object('correo', correo, 'abierto', abierto, 'celular', (select celular from bol_cuentas where correo = m.correo), 'hilo', hilo) order by abierto desc, ultimo desc), '[]')
      from (select correo, bool_or(de = 'comprador' and visto is null) abierto, max(id) ultimo, jsonb_agg(jsonb_build_object('de', de, 'texto', texto, 'creado', creado) order by id) hilo from bol_mensajes where evento_id = p_evento group by correo) m),
    'claves', (select coalesce(jsonb_agg(jsonb_build_object('correo', correo, 'creado', creado, 'celular', (select celular from bol_cuentas where correo = t.correo)) order by creado desc), '[]')
      from (select correo, max(creado) creado from bol_claves k where evento_id = p_evento and creado > now() - interval '3 days' and usado is null and por is null
        and not exists (select 1 from bol_claves x where x.correo = k.correo and x.id > k.id and (x.usado is not null or x.por = 'equipo')) group by correo) t),
    'fallas', (select coalesce(jsonb_agg(jsonb_build_object('id', id, 'donde', donde, 'mensaje', mensaje, 'correo', correo, 'equipo', equipo, 'veces', veces, 'ultima', ultima) order by ultima desc), '[]')
      from (select * from bol_fallas where evento_id = p_evento and ultima > now() - interval '15 days' order by ultima desc limit 100) f),
    'revisados', (select coalesce(jsonb_agg(clave), '[]') from bol_revisados where evento_id = p_evento),
    'ocupados', privado.bol_ocupados(p_evento),
    'puertas', (select coalesce(jsonb_agg(jsonb_build_object('id', id, 'nombre', nombre, 'activa', activa) order by nombre), '[]') from bol_puertas where evento_id = p_evento),
    'reclamos', (select coalesce(jsonb_agg(jsonb_build_object('id', id, 'nombre', nombre, 'monto', monto, 'pagado', pagado, 'correo', correo, 'celular', (select celular from bol_cuentas where correo = r.correo),
        'sugerida', (select min(p.compra_id::text) from bol_pagos p join bol_compras c on c.id = p.compra_id where p.evento_id = r.evento_id and p.monto = r.monto and privado.bol_mismo_nombre(r.nombre, p.pagador)
          and c.estado = 'pagada' having count(distinct p.compra_id) = 1)) order by creado), '[]')
      from bol_reclamos r where evento_id = p_evento and estado = 'pendiente'));
end $$;
-- p_id: un pago en revisión o un pedido
create function public.bol_comprobante(p_id uuid) returns text
language plpgsql stable security definer set search_path = public as $$
declare v_ev text; v_f text;
begin
  select evento_id, comprobante into v_ev, v_f from (select id, evento_id, comprobante from bol_reclamos union all select id, evento_id, comprobante from bol_compras) x where id = p_id;
  perform privado.bol_exige(v_ev);
  return v_f;
end $$;
-- La foto se conserva: si el abono aparece después, el equipo la vuelve a ver y puede devolver el pedido a «por confirmar».
create function public.bol_rechazar(p_pedido uuid, p_motivo text, p_deshacer boolean default false) returns jsonb
language plpgsql security definer set search_path = public as $$
declare c bol_compras;
begin
  select * into c from bol_compras where id = p_pedido and estado = 'pendiente' for update;
  if not found then return '{"error":"Ese pedido ya está pagado o no existe."}'; end if;
  perform privado.bol_exige(c.evento_id);
  update bol_compras set rechazo = case when not p_deshacer then coalesce(nullif(btrim(left(p_motivo, 200)), ''), 'Todavía no vemos ese pago en el banco.') end where id = c.id;
  return '{"ok":true}';
end $$;
-- Invitación para un comprador que el equipo ya conoce, o que olvidó su clave. La anterior deja de servir.
create function public.bol_invitar(p_compra uuid) returns jsonb
language plpgsql security definer set search_path = public as $$
declare c bol_compras; t text := privado.bol_token();
begin
  select * into c from bol_compras where id = p_compra;
  perform privado.bol_exige(c.evento_id);
  update bol_compras set token_hash = privado.bol_huella(t) where id = c.id;
  return jsonb_build_object('token', t);
end $$;

create function public.bol_resolver(p_reclamo uuid, p_compra uuid) returns jsonb   -- p_compra null: rechazar
language plpgsql security definer set search_path = public as $$
declare r bol_reclamos;
begin
  select * into r from bol_reclamos where id = p_reclamo and estado = 'pendiente' for update;
  if not found then return '{"error":"Ese caso ya se resolvió."}'; end if;
  perform privado.bol_exige(r.evento_id);
  if p_compra is not null then
    -- La compra pasa a la cuenta de quien mostró el comprobante
    update bol_compras set token_hash = null, correo = r.correo, reclamada = now() where id = p_compra and evento_id = r.evento_id and estado = 'pagada';
    if not found then return '{"error":"Elige el pago que corresponde."}'; end if;
  end if;
  update bol_reclamos set estado = case when p_compra is null then 'rechazado' else 'aprobado' end, compra_id = p_compra,
    comprobante = '', resuelto = now(), resuelto_por = auth.uid() where id = r.id;
  return '{"ok":true}';
end $$;

-- Crea o cambia un evento. p: id, nombre, precio, cupos, mesa, lugar, inicio, dias, llave, qr_pago, venta, abierto, avisos, hoja, hasta
-- qr_pago solo se cambia si viene, y tiene que ser de la misma llave: así nadie deja un QR que paga a otra cuenta por error
create function public.bol_evento_guardar(p jsonb) returns jsonb
language plpgsql security definer set search_path = public as $$
declare v_id text := p->>'id'; v_mesa text := nullif(p->>'mesa','');
begin
  if auth.uid() is null then raise exception 'Entra con tu usuario'; end if;
  if coalesce(v_id,'') !~ '^[a-z0-9-]{3,40}$' then return '{"error":"El código del evento lleva solo letras minúsculas, números y guiones."}'; end if;
  if length(btrim(coalesce(p->>'nombre',''))) not between 3 and 100 or coalesce((p->>'precio')::int,0) <= 0 or coalesce((p->>'cupos')::int,0) <= 0 then
    return '{"error":"Revisa el nombre, el precio y los cupos."}'; end if;
  if coalesce((p->>'dias')::int, 1) not between 1 and 7 then return '{"error":"El evento puede durar de 1 a 7 días."}'; end if;
  if coalesce(p->>'qr_pago','') <> '' and (left(p->>'qr_pago', 6) <> '000201' or length(p->>'qr_pago') > 1000 or coalesce(btrim(p->>'llave'),'') = '' or strpos(lower(p->>'qr_pago'), lower(btrim(p->>'llave'))) = 0) then
    return '{"error":"Ese QR no es de la llave Bre-B del evento."}'; end if;
  if coalesce(p->>'ayuda','') <> '' and privado.bol_celular(p->>'ayuda') is null then return '{"error":"Revisa el WhatsApp de ayuda."}'; end if;
  if coalesce(p->>'hoja','') <> '' and p->>'hoja' !~ '^[A-Za-z0-9_-]{20,100}$' then return '{"error":"Pega el enlace completo del archivo de control de Google."}'; end if;
  if exists (select 1 from bol_eventos where id = v_id) then
    perform privado.bol_exige(v_id);   -- la mesa de un evento ya creado no se cambia
    if (p->>'precio')::int <> (select precio from bol_eventos where id = v_id) and exists (select 1 from bol_compras where evento_id = v_id) then
      return '{"error":"Ya hay compras con este precio. Cambiarlo daña la cuenta de cupos."}'; end if;
    update bol_eventos set nombre = btrim(p->>'nombre'), precio = (p->>'precio')::int, cupos = (p->>'cupos')::int, lugar = nullif(btrim(p->>'lugar'),''),
      ayuda = case when p ? 'ayuda' then privado.bol_celular(p->>'ayuda') else ayuda end, inicio = (p->>'inicio')::timestamptz, dias = coalesce((p->>'dias')::int, 1), llave_breb = nullif(btrim(p->>'llave'),''),
      qr_pago = case when coalesce(p->>'qr_pago','') <> '' then p->>'qr_pago' when lower(llave_breb) = lower(btrim(p->>'llave')) then qr_pago end, venta = coalesce((p->>'venta')::boolean, false),
      hoja = case when p ? 'hoja' then nullif(p->>'hoja','') else hoja end, hoja_error = case when p ? 'hoja' and nullif(p->>'hoja','') is distinct from hoja then null else hoja_error end,
      lineas = case when jsonb_typeof(p->'lineas') = 'array' then (select coalesce(array_agg(n order by n), '{}') from (select distinct left(btrim(x), 100) n from jsonb_array_elements_text(p->'lineas') x where length(btrim(x)) > 2 limit 200) t) else lineas end,
      avisos = coalesce((p->>'avisos')::boolean, avisos), abierto = coalesce((p->>'abierto')::boolean, false), asignar_hasta = (p->>'hasta')::timestamptz where id = v_id;
  else
    if not (case when v_mesa is null then privado.es_royal() else privado.puede('boletas_gestionar', v_mesa) end) then raise exception 'No tienes permiso para crear este evento'; end if;
    insert into bol_eventos (id, nombre, precio, cupos, mesa_id, lugar, inicio, dias, llave_breb, qr_pago, venta, abierto, asignar_hasta)
      values (v_id, btrim(p->>'nombre'), (p->>'precio')::int, (p->>'cupos')::int, v_mesa, nullif(btrim(p->>'lugar'),''), (p->>'inicio')::timestamptz, coalesce((p->>'dias')::int, 1),
        nullif(btrim(p->>'llave'),''), nullif(p->>'qr_pago',''), coalesce((p->>'venta')::boolean, false), coalesce((p->>'abierto')::boolean, false), (p->>'hasta')::timestamptz);
  end if;
  return '{"ok":true}';
end $$;
create function public.bol_mis_eventos() returns jsonb language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(jsonb_build_object('id', id, 'nombre', nombre) order by inicio nulls last, nombre), '[]') from bol_eventos where privado.bol_gestiona(id);
$$;

-- Autoriza los QR: crea el de cada cupo con datos completos. Los que se completen después lo reciben al instante.
create function public.bol_emitir(p_evento text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare n int;
begin
  perform privado.bol_exige(p_evento);
  update bol_eventos set emitida = coalesce(emitida, now()) where id = p_evento;
  update bol_cupos k set qr = privado.bol_token() from bol_compras c where c.id = k.compra_id and c.estado = 'pagada' and k.evento_id = p_evento and k.autoriza is not null and k.qr is null;
  get diagnostics n = row_count;
  return jsonb_build_object('emitidas', n);
end $$;

-- ---------- venta en la página ----------
-- Compras confirmadas de los últimos 3 días. Siempre reales; el nombre solo sale si la persona lo autorizó.
create function privado.bol_recientes(ev text) returns jsonb language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(jsonb_build_object('nombre', nombre, 'ciudad', ciudad, 'n', n, 'min', min) order by min), '[]') from (
    select case when c.publica then initcap(split_part(btrim(c.titular), ' ', 1)) end as nombre,
      coalesce(c.ciudad, (select k.ciudad from bol_cupos k where k.compra_id = c.id and k.ciudad ~ '^[[:alpha:] .]{3,40}$' order by k.n limit 1)) as ciudad,
      (select count(*) from bol_cupos k where k.compra_id = c.id) as n, greatest(0, extract(epoch from now() - g.cuando)::int / 60) as min
    from bol_compras c join (select compra_id, max(pagado) as cuando from bol_pagos where evento_id = ev group by 1) g on g.compra_id = c.id
    where c.evento_id = ev and c.estado = 'pagada' and g.cuando between now() - interval '3 days' and now() + interval '1 hour'
      and exists (select 1 from bol_cupos k where k.compra_id = c.id)
    order by g.cuando desc limit 12) t;
$$;
create function public.bol_evento(p_evento text) returns jsonb language sql stable security definer set search_path = public as $$
  select coalesce((select jsonb_build_object('id', id, 'nombre', nombre, 'precio', precio, 'lugar', lugar, 'inicio', inicio, 'dias', dias, 'arte', arte, 'ayuda', ayuda, 'abierto', privado.bol_abierto(id),
    'venta', venta and (inicio is null or now() < inicio), 'agotado', privado.bol_ocupados(id) >= cupos,
    -- El público no recibe cifras: solo si de verdad se está agotando (70 %) o quedan pocos (90 %)
    'demanda', case when avisos then case when privado.bol_ocupados(id) >= cupos * 0.9 then 'pocos' when privado.bol_ocupados(id) >= cupos * 0.7 then 'agotando' end end,
    'recientes', case when avisos then privado.bol_recientes(id) else '[]' end) from bol_eventos where id = p_evento), '{"no_existe":true}');
$$;
-- p_nombre: quien hace la transferencia, como sale en su banco. Así el pago se une solo al pedido.
create function public.bol_pedir(p_evento text, p_nombre text, p_correo text, p_clave text, p_cantidad integer, p_ciudad text default null, p_publica boolean default false, p_sesion text default null, p_celular text default null, p_autoriza boolean default false) returns jsonb
language plpgsql security definer set search_path = public as $$
declare ev bol_eventos; v_ses text := privado.bol_sesion(p_sesion); v_cor text := coalesce(privado.bol_sesion(p_sesion), privado.bol_correo(p_correo)); v_tok text; v_ref text; v_o text := privado.bol_origen(); e text; v_id uuid;
begin
  select * into ev from bol_eventos where id = p_evento for update;
  if not found or not ev.venta or (ev.inicio is not null and now() >= ev.inicio) then return '{"error":"La venta no está abierta en este momento."}'; end if;
  if length(p_nombre) > 100 or cardinality(string_to_array(privado.bol_norm(p_nombre), ' ')) < 2 then return '{"error":"Escribe nombre y apellido de quien va a pagar."}'; end if;
  if v_cor is null then return '{"error":"Revisa el correo."}'; end if;
  if btrim(coalesce(p_ciudad,'')) <> '' and btrim(p_ciudad) !~ '^[[:alpha:] .]{3,40}$' then return '{"error":"Revisa la ciudad."}'; end if;
  if coalesce(p_cantidad, 0) not between 1 and 20 then return '{"error":"Puedes pedir entre 1 y 20 entradas."}'; end if;
  if v_ses is null then e := coalesce(privado.bol_revisa_contacto(p_celular, p_autoriza), privado.bol_revisa_clave(v_cor, p_clave)); end if;
  if e is not null then return jsonb_build_object('error', e); end if;
  -- El mismo pedido otra vez (se devolvió o volvió a entrar): se abre el que ya tenía
  select id into v_id from bol_compras where evento_id = ev.id and correo = v_cor and estado = 'pendiente' and cantidad = p_cantidad and comprobante is null
    and creado > now() - interval '47 hours' and privado.bol_norm(titular) = privado.bol_norm(p_nombre) order by creado desc limit 1;
  if found then v_tok := case when v_ses is null then privado.bol_abrir_sesion(v_cor, p_clave, privado.bol_celular(p_celular)) else p_sesion end; return jsonb_build_object('sesion', v_tok, 'token', v_tok || '.' || v_id, 'repetido', true); end if;
  -- El límite por conexión es alto: en una reunión muchos compran desde el mismo wifi
  if (select count(*) from bol_intentos where origen = v_o and nombre = 'PEDIDO' and creado > now() - interval '1 hour') >= 200 then
    return '{"error":"Hay demasiados pedidos desde esta conexión. Usa los datos del celular o espera unos minutos."}'; end if;
  if (select count(*) from bol_compras where evento_id = ev.id and correo = v_cor and estado = 'pendiente' and creado > now() - interval '48 hours') >= 3 then
    return '{"error":"Ya tienes varios pedidos sin pagar. Paga uno o espera a que venzan."}'; end if;
  if privado.bol_ocupados(ev.id) + p_cantidad > ev.cupos then return '{"error":"No quedan suficientes cupos."}'; end if;
  v_ref := upper(substr(privado.bol_token(), 1, 8));
  insert into bol_intentos (origen, nombre) values (v_o, 'PEDIDO');
  insert into bol_compras (evento_id, grupo, titular, correo, reclamada, ref, estado, cantidad, total, ciudad, publica)
    values (ev.id, 'PEDIDO ' || v_ref, btrim(p_nombre), v_cor, now(), v_ref, 'pendiente', p_cantidad, p_cantidad * ev.precio, nullif(btrim(p_ciudad),''), coalesce(p_publica, false)) returning id into v_id;
  v_tok := case when v_ses is null then privado.bol_abrir_sesion(v_cor, p_clave, privado.bol_celular(p_celular)) else p_sesion end;
  return jsonb_build_object('sesion', v_tok, 'token', v_tok || '.' || v_id);
end $$;
-- Une a mano un pago del banco con un pedido o con otra compra del mismo comprador, si nadie ha usado ese pago
create function public.bol_vincular(p_evento text, p_pago text, p_pedido uuid) returns jsonb
language plpgsql security definer set search_path = public as $$
declare g bol_pagos; v bol_compras; d bol_compras; v_precio int; v_quedan int;
begin
  perform privado.bol_exige(p_evento);
  select precio into v_precio from bol_eventos where id = p_evento for update;
  select * into d from bol_compras where id = p_pedido and evento_id = p_evento for update;
  if not found then return '{"error":"Esa compra no existe."}'; end if;
  select * into g from bol_pagos where evento_id = p_evento and id = p_pago for update;
  if not found then return '{"error":"Elige el pago."}'; end if;
  select * into v from bol_compras where id = g.compra_id for update;
  if v.id = d.id then return '{"error":"Ese pago ya está en esa compra."}'; end if;
  if v.estado = 'pagada' and (v.reclamada is not null or exists (select 1 from bol_cupos where compra_id = v.id and (nombre is not null or enlace is not null))) then
    return '{"error":"Ese pago ya tiene cupos en uso."}'; end if;
  update bol_pagos set compra_id = d.id where evento_id = p_evento and id = g.id;
  select coalesce(sum(monto), 0) / v_precio into v_quedan from bol_pagos where compra_id = v.id;
  if v.estado = 'pagada' then delete from bol_cupos where compra_id = v.id and n > v_quedan; end if;
  if v.estado = 'pagada' and not exists (select 1 from bol_pagos where compra_id = v.id) then delete from bol_importados where compra_id = v.id; delete from bol_compras where id = v.id; end if;
  if d.estado = 'pagada' then
    insert into bol_cupos (evento_id, compra_id, n) select p_evento, d.id, x from generate_series(1, (select sum(monto) / v_precio from bol_pagos where compra_id = d.id)::int) x on conflict (compra_id, n) do nothing;
    return '{"ok":true,"pagado":true}'; end if;
  return jsonb_build_object('ok', true, 'pagado', privado.bol_cerrar_pedido(d.id));
end $$;

-- ---------- puerta ----------
create function public.bol_puerta_guardar(p_evento text, p_nombre text, p_id uuid default null, p_activa boolean default true) returns jsonb
language plpgsql security definer set search_path = public as $$
declare t text := privado.bol_token();
begin
  perform privado.bol_exige(p_evento);
  if p_id is not null then update bol_puertas set activa = p_activa where id = p_id and evento_id = p_evento; return '{"ok":true}'; end if;
  if length(btrim(coalesce(p_nombre,''))) not between 2 and 40 then return '{"error":"Ponle nombre a la puerta."}'; end if;
  insert into bol_puertas (evento_id, nombre, token_hash) values (p_evento, btrim(p_nombre), privado.bol_huella(t));
  return jsonb_build_object('token', t);
end $$;
-- La lista sin internet lleva la huella del QR, no el QR: con ella no se puede fabricar una entrada
create function public.bol_puerta(p_token text) returns jsonb language sql stable security definer set search_path = public as $$
  select coalesce((select jsonb_build_object('puerta', p.nombre, 'evento', e.nombre, 'dias', e.dias, 'lista',
      (select coalesce(jsonb_agg(jsonb_build_array(privado.bol_huella(qr), nombre, privado.bol_tapa(correo), case when privado.bol_dia(now()) < privado.bol_dia(e.inicio) then case when privado.bol_dia(ensayo) = privado.bol_dia(now()) then ensayo end when e.dias = 1 or privado.bol_dia(ingreso) = privado.bol_dia(now()) then ingreso end)), '[]') from bol_cupos where evento_id = e.id and qr is not null),
      'inicio', e.inicio,
      -- Pagó pero no tiene QR: en la puerta no es un colado, va a la mesa de ayuda
      'faltan', (select coalesce(jsonb_agg(jsonb_build_array(k.nombre, c.titular, k.autoriza is not null)), '[]') from bol_cupos k join bol_compras c on c.id = k.compra_id where k.evento_id = e.id and c.estado = 'pagada' and k.qr is null))
    from bol_puertas p join bol_eventos e on e.id = p.evento_id where p.token_hash = privado.bol_huella(p_token) and p.activa), '{"no_existe":true}');
$$;
-- p_que: huella del QR. Marca el ingreso en el mismo paso: dos puertas no pueden aceptar el mismo QR.
-- Si el evento dura varios días, la entrada vale una vez cada día.
create function public.bol_ingresar(p_token text, p_que text, p_cuando timestamptz default null) returns jsonb
language plpgsql security definer set search_path = public as $$
declare p bol_puertas; k bol_cupos; v_t timestamptz := least(coalesce(p_cuando, now()), now()); v_ya jsonb;
begin
  select * into p from bol_puertas where token_hash = privado.bol_huella(p_token) and activa;
  if not found then return '{"error":"Este enlace de puerta no está activo."}'; end if;
  select * into k from bol_cupos where evento_id = p.evento_id and qr is not null
    and privado.bol_huella(qr) = p_que for update;
  if not found then return '{"r":"mal"}'; end if;
  -- Antes del primer día es un ensayo: funciona igual, pero no gasta la entrada ni bloquea los cambios de la persona
  if privado.bol_dia(v_t) < (select privado.bol_dia(inicio) from bol_eventos where id = p.evento_id) then
    if privado.bol_dia(k.ensayo) = privado.bol_dia(v_t) then return jsonb_build_object('r', 'usada', 'nombre', k.nombre, 'ingreso', k.ensayo, 'ensayo', true); end if;
    update bol_cupos set ensayo = v_t where id = k.id;
    return jsonb_build_object('r', 'ok', 'nombre', k.nombre, 'cor', privado.bol_tapa(k.correo), 'ciudad', k.ciudad, 'rango', k.rango, 'ensayo', true);
  end if;
  select x into v_ya from jsonb_array_elements(k.ingresos) x
    where (select dias from bol_eventos where id = p.evento_id) = 1 or (x->>'dia')::date = privado.bol_dia(v_t) limit 1;
  if v_ya is not null then return jsonb_build_object('r', 'usada', 'nombre', k.nombre, 'ingreso', v_ya->'hora', 'puerta', v_ya->'puerta'); end if;
  update bol_cupos set ingreso = greatest(ingreso, v_t), puerta = p.nombre,
    ingresos = ingresos || jsonb_build_object('dia', privado.bol_dia(v_t), 'hora', v_t, 'puerta', p.nombre) where id = k.id;
  return jsonb_build_object('r', 'ok', 'nombre', k.nombre, 'cor', privado.bol_tapa(k.correo), 'ciudad', k.ciudad, 'rango', k.rango);
end $$;
-- Se tocó a la persona equivocada: la misma puerta puede deshacer su ingreso durante 10 minutos
create function public.bol_deshacer(p_token text, p_que text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare p bol_puertas; k bol_cupos; v_u jsonb;
begin
  select * into p from bol_puertas where token_hash = privado.bol_huella(p_token) and activa;
  if not found then return '{"error":"Este enlace de puerta no está activo."}'; end if;
  select * into k from bol_cupos where evento_id = p.evento_id and qr is not null and privado.bol_huella(qr) = p_que for update;
  if not found then return '{"error":"No encontramos esa entrada."}'; end if;
  if privado.bol_dia(now()) < (select privado.bol_dia(inicio) from bol_eventos where id = p.evento_id) then update bol_cupos set ensayo = null where id = k.id; return '{"ok":true}'; end if;
  v_u := k.ingresos->-1;
  if v_u is null or v_u->>'puerta' <> p.nombre or (v_u->>'hora')::timestamptz < now() - interval '10 minutes' then
    return '{"error":"Solo se deshace el último ingreso de esta puerta, durante 10 minutos."}'; end if;
  update bol_cupos set ingresos = ingresos - -1, ingreso = (ingresos->-2->>'hora')::timestamptz, puerta = ingresos->-2->>'puerta' where id = k.id;
  return '{"ok":true}';
end $$;

-- Carga el archivo de control las veces que haga falta: solo agrega lo nuevo, nunca borra ni pisa lo que ya llenó la gente.
create function privado.bol_meter(p_evento text, p_pagos jsonb, p_asistentes jsonb, p_fuente text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare ev bol_eventos; x jsonb; v_compra uuid; v_prev bol_pagos; v_nom text; v_cupo uuid;
  nuevos int := 0; nombres int := 0; creados int := 0; unidos int := 0; v_ids uuid[]; v_f timestamptz; distintos text[] := '{}'; sin_lugar text[] := '{}'; repetidos int := 0;
begin
  select * into ev from bol_eventos where id = p_evento for update;
  if not found then return '{"error":"Evento no encontrado."}'; end if;
  for x in select * from jsonb_array_elements(p_pagos) loop
    select * into v_prev from bol_pagos where evento_id = ev.id and id = x->>'id';
    if found then
      if v_prev.monto <> (x->>'monto')::int then distintos := distintos || (x->>'pagador'); end if;
      continue;
    end if;
    v_f := (x->>'fecha')::timestamp at time zone 'America/Bogota';
    -- El mismo abono puede llegar por el archivo y por el correo de la wallet con otro id: se cuenta una vez
    if exists (select 1 from bol_pagos where evento_id = ev.id and fuente <> p_fuente and monto = (x->>'monto')::int
      and privado.bol_norm(pagador) = privado.bol_norm(x->>'pagador') and pagado between v_f - interval '5 minutes' and v_f + interval '5 minutes') then
      repetidos := repetidos + 1; continue; end if;
    -- ¿Es el pago de un pedido de la página? Mismo nombre y valor, después del pedido, y que sea uno solo
    select array_agg(id) into v_ids from bol_compras where evento_id = ev.id and estado = 'pendiente' and total = (x->>'monto')::int
      and v_f between creado - interval '10 minutes' and creado + interval '3 days' and privado.bol_mismo_nombre(titular, x->>'pagador');
    -- O un abono parcial de su único pedido: el comprador ve cuánto falta
    if cardinality(v_ids) is distinct from 1 then
      select array_agg(c.id) into v_ids from bol_compras c cross join lateral (select coalesce(sum(monto), 0) s from bol_pagos where compra_id = c.id) a where c.evento_id = ev.id and c.estado = 'pendiente'
        and v_f between c.creado - interval '10 minutes' and c.creado + case when a.s > 0 then interval '30 days' else interval '3 days' end and privado.bol_mismo_nombre(c.titular, x->>'pagador');
      if cardinality(v_ids) = 1 and (x->>'monto')::int > (select c.total - coalesce((select sum(monto) from bol_pagos where compra_id = c.id), 0) from bol_compras c where c.id = v_ids[1]) then v_ids := v_ids || v_ids; end if;
    end if;
    if cardinality(v_ids) = 1 then v_compra := v_ids[1];
    -- Varios pedidos sin pagar, o pagó de más: queda libre para que el equipo lo una, sin mezclarlo con otra compra suya
    elsif cardinality(v_ids) > 1 then
      insert into bol_compras (evento_id, grupo, titular) values (ev.id, privado.bol_norm(x->>'grupo') || ' ABONO ' || (x->>'id'), btrim(x->>'grupo')) returning id into v_compra;
    else
      insert into bol_compras (evento_id, grupo, titular) values (ev.id, privado.bol_norm(x->>'grupo'), btrim(x->>'grupo'))
        on conflict (evento_id, grupo) do update set grupo = excluded.grupo returning id into v_compra;
    end if;
    insert into bol_pagos (id, evento_id, compra_id, pagador, monto, pagado, hora_ok, fuente)
      values (x->>'id', ev.id, v_compra, btrim(x->>'pagador'), (x->>'monto')::int, v_f, true, p_fuente);
    if privado.bol_cerrar_pedido(v_compra) then unidos := unidos + 1; end if;
    nuevos := nuevos + 1;
  end loop;
  -- Si más de 10 personas pagaron en la misma media hora, cualquiera adivina la hora: esos pagos piden comprobante
  update bol_pagos a set hora_ok = (select count(*) from bol_pagos b where b.evento_id = a.evento_id and b.pagado between a.pagado - interval '15 minutes' and a.pagado + interval '15 minutes') <= 10
    where a.evento_id = ev.id;
  insert into bol_cupos (evento_id, compra_id, n)
    select ev.id, t.compra_id, g from (select compra_id, sum(monto) / ev.precio q from bol_pagos where evento_id = ev.id and compra_id in (select id from bol_compras where ref is null) group by 1) t, generate_series(1, t.q::int) g
    on conflict (compra_id, n) do nothing;
  get diagnostics creados = row_count;
  for x in select * from jsonb_array_elements(p_asistentes) loop
    v_nom := privado.bol_norm(x->>'nombre');
    select compra_id into v_compra from bol_pagos where evento_id = ev.id and id = x->>'pago';
    if v_compra is null then select id into v_compra from bol_compras where evento_id = ev.id and grupo = privado.bol_norm(x->>'pagador'); end if;
    if v_compra is null then sin_lugar := sin_lugar || (x->>'nombre'); continue; end if;
    if exists (select 1 from bol_importados where compra_id = v_compra and nombre = v_nom)
      or exists (select 1 from bol_cupos where compra_id = v_compra and privado.bol_norm(nombre) = v_nom) then continue; end if;
    select id into v_cupo from bol_cupos where compra_id = v_compra and nombre is null and enlace is null order by n limit 1;
    if v_cupo is null then sin_lugar := sin_lugar || (x->>'nombre'); continue; end if;
    update bol_cupos set nombre = btrim(x->>'nombre'), ciudad = nullif(btrim(x->>'ciudad'), ''), linea = nullif(btrim(x->>'linea'), ''), cambiado = now() where id = v_cupo;
    insert into bol_importados values (v_compra, v_nom);
    nombres := nombres + 1;
  end loop;
  return jsonb_build_object('excede', greatest(0, privado.bol_ocupados(ev.id) - ev.cupos), 'unidos', unidos, 'repetidos', repetidos, 'pagos', nuevos, 'cupos', creados, 'nombres', nombres, 'distintos', to_jsonb(distintos), 'sin_lugar', to_jsonb(sin_lugar));
end $$;

create function public.bol_cargar(p_evento text, p_pagos jsonb, p_asistentes jsonb) returns jsonb
language plpgsql security definer set search_path = public as $$
begin
  perform privado.bol_exige(p_evento);
  return privado.bol_meter(p_evento, p_pagos, p_asistentes, 'archivo');
end $$;
-- Pre-registro: se puede repetir la carga; actualiza por correo y nunca crea cupos
create function public.bol_cargar_prerregistro(p_evento text, p_filas jsonb) returns jsonb
language plpgsql security definer set search_path = public as $$
declare n int;
begin
  perform privado.bol_exige(p_evento);
  insert into bol_prerregistro (evento_id, email, nombre, palabras, celular, ciudad, mesa, cargo, rango, pedidos)
    select distinct on (lower(btrim(x->>'email'))) p_evento, lower(btrim(x->>'email')), btrim(x->>'nombre'), privado.bol_palabras(x->>'nombre'), privado.bol_celular(x->>'celular'),
      nullif(btrim(x->>'ciudad'),''), nullif(btrim(x->>'mesa'),''), nullif(btrim(x->>'cargo'),''), nullif(btrim(x->>'rango'),''), coalesce((x->>'pedidos')::int, 0)
    from jsonb_array_elements(p_filas) x where coalesce(btrim(x->>'email'),'') <> '' and coalesce(btrim(x->>'nombre'),'') <> ''
    order by 2
  on conflict (evento_id, email) do update set nombre = excluded.nombre, palabras = excluded.palabras, celular = excluded.celular, ciudad = excluded.ciudad,
    mesa = excluded.mesa, cargo = excluded.cargo, rango = excluded.rango, pedidos = excluded.pedidos;
  get diagnostics n = row_count;
  return jsonb_build_object('filas', n);
end $$;
-- Los avisos de abono que reenvía el correo de la wallet. Solo el servidor (rol de servicio): p_pagos = [{id, pagador, monto, fecha, grupo}]
create function public.bol_avisos(p_evento text, p_pagos jsonb) returns jsonb
language sql security definer set search_path = public as $$
  select privado.bol_meter(p_evento, p_pagos, '[]'::jsonb, 'aviso');
$$;

-- ---------- lectura del archivo de control (solo servidor) ----------
create function public.bol_hojas() returns jsonb language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(jsonb_build_object('id', id, 'hoja', hoja)), '[]') from bol_eventos
    where hoja is not null and (inicio is null or privado.bol_dia(now()) < privado.bol_dia(inicio) + dias);
$$;
-- Nunca borra: si un pago ya cargado cambió de valor o desapareció del archivo, lo deja y avisa para que alguien decida
create function public.bol_hoja_leida(p_evento text, p_pagos jsonb, p_asistentes jsonb, p_error text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare v jsonb; v_faltan text; v_dist text;
begin
  if jsonb_array_length(p_pagos) = 0 then update bol_eventos set hoja_error = coalesce(p_error, 'El archivo llegó vacío.') where id = p_evento; return '{"error":true}'; end if;
  v := privado.bol_meter(p_evento, p_pagos, p_asistentes, 'archivo');
  select string_agg(pagador, ', ') into v_faltan from (select pagador from bol_pagos where evento_id = p_evento and fuente = 'archivo'
    and id not in (select x->>'id' from jsonb_array_elements(p_pagos) x where x->>'id' is not null) order by pagado limit 10) t;
  select string_agg(x, ', ') into v_dist from jsonb_array_elements_text(v->'distintos') x;
  update bol_eventos set hoja_en = now(), hoja_error = nullif(concat_ws(' ', p_error, 'Ya no están en el archivo: ' || v_faltan || '.', 'Cambió el valor de: ' || v_dist || '.',
    case when (v->>'excede')::int > 0 then 'Hay ' || (v->>'excede') || ' cupos de más sobre el total del evento.' end), '') where id = p_evento;
  return v;
end $$;

-- ---------- portal administrativo ----------
create function privado.bol_quien() returns text language sql stable security definer set search_path = public as $$
  select case when auth.uid() is not null then coalesce((select email from auth.users where id = auth.uid()), 'Equipo')
    when current_setting('role', true) = 'anon' then 'Comprador o asistente' else 'Automático' end;
$$;
create function privado.bol_pesos(n bigint) returns text language sql immutable set search_path = '' as $$
  select '$' || replace(to_char(coalesce(n, 0), 'FM999,999,999,990'), ',', '.');
$$;
create function privado.bol_anota(ev text, tp text, tx text, c uuid default null, q text default null) returns void language sql security definer set search_path = public as $$
  insert into bol_registro (evento_id, quien, tipo, texto, compra_id) values (ev, coalesce(q, privado.bol_quien()), tp, tx, c);
$$;
create function privado.bol_historia() returns trigger language plpgsql security definer set search_path = public as $$
declare t text;
begin
  if tg_table_name = 'bol_compras' then
    if tg_op = 'INSERT' then
      if new.ref is not null then perform privado.bol_anota(new.evento_id, 'venta', format('Pedido %s de %s: %s por %s', new.ref, new.titular, new.cantidad, privado.bol_pesos(new.total)), new.id); end if;
      return null; end if;
    if old.estado = 'pendiente' and new.estado = 'pagada' then perform privado.bol_anota(new.evento_id, 'venta', format('Pedido %s de %s confirmado', new.ref, new.titular), new.id);
    elsif new.comprobante_en is distinct from old.comprobante_en then perform privado.bol_anota(new.evento_id, 'venta', format('%s subió el comprobante', new.titular), new.id);
    elsif new.rechazo is distinct from old.rechazo then perform privado.bol_anota(new.evento_id, 'venta', format(case when new.rechazo is null then 'El pedido de %s volvió a por confirmar' else 'Pago de %s marcado: no está en el banco' end, new.titular), new.id); end if;
    if new.titular <> old.titular then perform privado.bol_anota(new.evento_id, 'persona', format('Comprador corregido: %s pasó a %s', old.titular, new.titular), new.id); end if;
    if new.correo is distinct from old.correo then perform privado.bol_anota(new.evento_id, 'persona', format('Compra de %s: correo %s', new.titular, coalesce(old.correo || ' cambió a ', '') || coalesce(new.correo, 'sin correo')), new.id);
    elsif new.token_hash is distinct from old.token_hash and new.token_hash is not null then perform privado.bol_anota(new.evento_id, 'persona', format('Enlace de acceso creado para %s', new.titular), new.id); end if;
  elsif tg_table_name = 'bol_pagos' then
    if tg_op = 'INSERT' then perform privado.bol_anota(new.evento_id, 'pago', format('Entró un pago de %s de %s', privado.bol_pesos(new.monto), new.pagador), new.compra_id);
    elsif new.compra_id <> old.compra_id then
      select titular into t from bol_compras where id = new.compra_id;
      perform privado.bol_anota(new.evento_id, 'pago', format('Pago de %s de %s unido a la compra de %s', privado.bol_pesos(new.monto), new.pagador, t), new.compra_id); end if;
  elsif tg_table_name = 'bol_cupos' then
    if jsonb_array_length(new.ingresos) > jsonb_array_length(old.ingresos) then perform privado.bol_anota(new.evento_id, 'ingreso', format('%s ingresó por %s', new.nombre, new.puerta), new.compra_id, 'Puerta');
    elsif jsonb_array_length(new.ingresos) < jsonb_array_length(old.ingresos) then perform privado.bol_anota(new.evento_id, 'ingreso', format('Se deshizo el ingreso de %s', new.nombre), new.compra_id, 'Puerta');
    elsif old.nombre is not null and new.nombre is null then perform privado.bol_anota(new.evento_id, 'persona', format('Cupo %s libre: salió %s%s', new.n, old.nombre, case when old.qr is not null then ' y su QR quedó anulado' else '' end), new.compra_id);
    elsif old.autoriza is not null and (new.nombre, new.correo) is distinct from (old.nombre, old.correo) and new.autoriza is not null then
      perform privado.bol_anota(new.evento_id, 'persona', format('Cupo %s: %s (%s) cambió a %s (%s)%s', new.n, old.nombre, old.correo, new.nombre, new.correo, case when old.qr is not null and new.qr is distinct from old.qr then ', QR anterior anulado' else '' end), new.compra_id);
    elsif old.autoriza is null and new.autoriza is not null then perform privado.bol_anota(new.evento_id, 'persona', format('Cupo %s: datos completos de %s', new.n, new.nombre), new.compra_id);
    elsif old.qr is not null and new.qr is distinct from old.qr then perform privado.bol_anota(new.evento_id, 'persona', format('Cupo %s: QR de %s anulado y creado de nuevo', new.n, new.nombre), new.compra_id); end if;
  elsif tg_table_name = 'bol_eventos' then
    t := concat_ws(', ', case when new.venta <> old.venta then case when new.venta then 'venta abierta' else 'venta cerrada' end end,
      case when new.abierto <> old.abierto then case when new.abierto then 'asignación abierta' else 'asignación cerrada' end end,
      case when old.emitida is null and new.emitida is not null then 'QR autorizados' end, case when new.cupos <> old.cupos then format('cupos de %s a %s', old.cupos, new.cupos) end,
      case when new.precio <> old.precio then format('precio de %s a %s', privado.bol_pesos(old.precio), privado.bol_pesos(new.precio)) end,
      case when new.llave_breb is distinct from old.llave_breb or new.qr_pago is distinct from old.qr_pago then 'forma de pago cambiada' end,
      case when new.hoja is distinct from old.hoja then 'archivo de control cambiado' end,
      case when (new.nombre, new.lugar, new.inicio, new.dias, new.asignar_hasta, new.ayuda) is distinct from (old.nombre, old.lugar, old.inicio, old.dias, old.asignar_hasta, old.ayuda) then 'datos del evento cambiados' end);
    if t <> '' then perform privado.bol_anota(new.id, 'ajuste', upper(left(t, 1)) || substr(t, 2)); end if;
  end if;
  return null;
end $$;
create trigger bol_historia after insert or update on public.bol_compras for each row execute function privado.bol_historia();
create trigger bol_historia after insert or update on public.bol_pagos for each row execute function privado.bol_historia();
create trigger bol_historia after update on public.bol_cupos for each row execute function privado.bol_historia();
create trigger bol_historia after update on public.bol_eventos for each row execute function privado.bol_historia();
-- La página avisa cada vez que alguien ve un error. Lo escribe cualquiera: va corto, con límite y se muestra como lo que es, un aviso.
create function public.bol_falla(p_evento text, p_donde text, p_mensaje text, p_correo text default null, p_equipo text default null) returns void
language plpgsql security definer set search_path = public as $$
declare v_o text := privado.bol_origen(); v_d text := left(btrim(coalesce(p_donde,'')), 40); v_m text := left(btrim(coalesce(p_mensaje,'')), 200); v_c text := left(privado.bol_correo(p_correo), 120);
begin
  if v_m = '' or not exists (select 1 from bol_eventos where id = p_evento) then return; end if;
  delete from bol_fallas where ultima < now() - interval '60 days';
  update bol_fallas set veces = least(veces + 1, 999), ultima = now() where id = (select id from bol_fallas where origen = v_o and evento_id = p_evento and donde = v_d and mensaje = v_m
    and correo is not distinct from v_c and ultima > now() - interval '1 day' limit 1);
  if found or (select count(*) from bol_fallas where origen = v_o and ultima > now() - interval '1 hour') >= 100 then return; end if;
  insert into bol_fallas (evento_id, donde, mensaje, correo, equipo, origen) values (p_evento, v_d, v_m, v_c, left(p_equipo, 60), v_o);
end $$;
create function public.bol_historial(p_evento text, p_buscar text default '', p_tipo text default '', p_antes bigint default null) returns jsonb
language plpgsql stable security definer set search_path = public as $$
begin
  perform privado.bol_exige(p_evento);
  return (select coalesce(jsonb_agg(jsonb_build_object('id', id, 'cuando', cuando, 'quien', quien, 'tipo', tipo, 'texto', texto) order by id desc), '[]') from (
    select * from bol_registro where evento_id = p_evento and (p_antes is null or id < p_antes) and (coalesce(p_tipo,'') = '' or tipo = p_tipo)
      and (coalesce(p_buscar,'') = '' or strpos(privado.bol_norm(texto || ' ' || quien), privado.bol_norm(p_buscar)) > 0) order by id desc limit 60) t);
end $$;
create function public.bol_revisar(p_evento text, p_clave text, p_nota text, p_caso text) returns jsonb
language plpgsql security definer set search_path = public as $$
begin
  perform privado.bol_exige(p_evento);
  if length(btrim(coalesce(p_nota,''))) < 3 then return '{"error":"Escribe qué pasó o qué se decidió."}'; end if;
  insert into bol_revisados (evento_id, clave, nota, quien) values (p_evento, left(p_clave, 120), left(btrim(p_nota), 300), auth.uid())
    on conflict (evento_id, clave) do update set nota = excluded.nota, quien = excluded.quien, cuando = now();
  perform privado.bol_anota(p_evento, 'revision', left(btrim(p_caso), 200) || '. Se decidió: ' || left(btrim(p_nota), 300));
  return '{"ok":true}';
end $$;
-- Pide recuperar el acceso. La respuesta es la misma exista o no la cuenta.
create function public.bol_olvide(p_evento text, p_correo text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare v_cor text := privado.bol_correo(p_correo); v_o text := privado.bol_origen();
begin
  if v_cor is null then return '{"error":"Revisa el correo."}'; end if;
  if (select count(*) from bol_intentos where origen = v_o and nombre = 'OLVIDE' and creado > now() - interval '1 hour') >= 60 then
    return '{"error":"Hubo demasiados intentos. Espera una hora y vuelve a probar."}'; end if;
  insert into bol_intentos (origen, nombre) values (v_o, 'OLVIDE');
  if exists (select 1 from bol_cuentas where correo = v_cor) and exists (select 1 from bol_eventos where id = p_evento)
    and (select count(*) from bol_claves where correo = v_cor and por is distinct from 'equipo' and creado > now() - interval '1 day') < 5 then
    insert into bol_claves (evento_id, correo) values (p_evento, v_cor); end if;
  return '{"ok":true}';
end $$;
-- Solo el servidor (función boletas-clave): convierte en enlace una petición de los últimos 10 minutos
create function public.bol_clave_enlace(p_correo text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare k bol_claves; t text := privado.bol_token();
begin
  select * into k from bol_claves where correo = privado.bol_correo(p_correo) and token_hash is null and creado > now() - interval '10 minutes' order by id desc limit 1 for update;
  if not found then return '{}'; end if;
  update bol_claves set token_hash = privado.bol_huella(t), por = 'correo', expira = now() + interval '2 hours' where id = k.id;
  return jsonb_build_object('token', t, 'evento', (select nombre from bol_eventos where id = k.evento_id), 'nombre', (select titular from bol_compras where correo = k.correo order by creado desc limit 1));
end $$;
-- El equipo crea el enlace y lo envía al WhatsApp que la persona registró, nunca a otro
create function public.bol_clave_equipo(p_evento text, p_correo text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare t text := privado.bol_token(); u bol_cuentas;
begin
  perform privado.bol_exige(p_evento);
  select * into u from bol_cuentas where correo = p_correo and (exists (select 1 from bol_compras where correo = p_correo and evento_id = p_evento) or exists (select 1 from bol_reclamos where correo = p_correo and evento_id = p_evento));
  if not found then return '{"error":"Ese correo no tiene cuenta en este evento."}'; end if;
  insert into bol_claves (evento_id, correo, token_hash, por, expira) values (p_evento, p_correo, privado.bol_huella(t), 'equipo', now() + interval '24 hours');
  perform privado.bol_anota(p_evento, 'persona', 'Enlace de contraseña nueva creado para ' || p_correo);
  return jsonb_build_object('token', t, 'celular', u.celular);
end $$;
-- Crea la contraseña nueva. Cierra las sesiones abiertas y los demás enlaces.
create function public.bol_clave_nueva(p_token text, p_clave text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare k bol_claves;
begin
  select * into k from bol_claves where token_hash = privado.bol_huella(p_token) and usado is null and expira > now() for update;
  if not found then return '{"error":"Este enlace ya se usó o venció. Pide otro en «Olvidé mi contraseña»."}'; end if;
  if length(coalesce(p_clave,'')) < 6 then return '{"error":"Crea una contraseña de mínimo 6 caracteres."}'; end if;
  update bol_cuentas set clave = extensions.crypt(left(p_clave, 72), extensions.gen_salt('bf', 8)) where correo = k.correo;
  delete from bol_sesiones where correo = k.correo;
  delete from bol_intentos where nombre = 'CLAVE ' || k.correo;
  update bol_claves set usado = now(), token_hash = case when id = k.id then token_hash end where correo = k.correo and usado is null;
  perform privado.bol_anota(k.evento_id, 'persona', 'Contraseña nueva de ' || k.correo, null, 'Comprador o asistente');
  return jsonb_build_object('sesion', privado.bol_abrir_sesion(k.correo, p_clave));
end $$;
-- El comprador escribe desde su portal
create function public.bol_escribir(p_sesion text, p_evento text, p_texto text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare v_cor text := privado.bol_sesion(p_sesion); v_t text := btrim(coalesce(p_texto,''));
begin
  if v_cor is null then return '{"cerrada":true,"error":"Tu sesión se cerró. Vuelve a entrar."}'; end if;
  if length(v_t) < 3 then return '{"error":"Escribe tu mensaje."}'; end if;
  if length(v_t) > 1000 then return '{"error":"El mensaje es muy largo."}'; end if;
  if not exists (select 1 from bol_eventos where id = p_evento) then return '{"error":"Evento no encontrado."}'; end if;
  if (select count(*) from bol_mensajes where correo = v_cor and de = 'comprador' and creado > now() - interval '1 day') >= 30 then return '{"error":"Ya enviaste muchos mensajes hoy. El equipo los está leyendo."}'; end if;
  insert into bol_mensajes (evento_id, correo, de, texto) values (p_evento, v_cor, 'comprador', v_t);
  return '{"ok":true}';
end $$;
create function public.bol_leido(p_sesion text) returns void language sql security definer set search_path = public as $$
  update bol_mensajes set visto = now() where correo = privado.bol_sesion(p_sesion) and de = 'equipo' and visto is null;
$$;
-- El equipo contesta y el caso sale de la lista. Sin texto: solo lo marca como atendido.
create function public.bol_responder(p_evento text, p_correo text, p_texto text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare v_t text := btrim(coalesce(p_texto,''));
begin
  perform privado.bol_exige(p_evento);
  if not exists (select 1 from bol_mensajes where evento_id = p_evento and correo = p_correo) then return '{"error":"No encontramos esa conversación."}'; end if;
  if length(v_t) > 1000 then return '{"error":"El mensaje es muy largo."}'; end if;
  update bol_mensajes set visto = now() where evento_id = p_evento and correo = p_correo and de = 'comprador' and visto is null;
  if v_t <> '' then insert into bol_mensajes (evento_id, correo, de, texto) values (p_evento, p_correo, 'equipo', v_t); end if;
  perform privado.bol_anota(p_evento, 'revision', case when v_t = '' then 'Mensaje de ' || p_correo || ' marcado como atendido' else 'Respuesta a ' || p_correo || ': ' || left(v_t, 200) end);
  return '{"ok":true}';
end $$;
-- Corrige quién compró. Si el correo cambia, la compra pasa a esa cuenta y el anterior deja de verla.
create function public.bol_corregir_compra(p_compra uuid, p_titular text, p_correo text, p_celular text default null) returns jsonb
language plpgsql security definer set search_path = public as $$
declare c bol_compras; v_cor text := privado.bol_correo(p_correo); v_nom text := btrim(regexp_replace(coalesce(p_titular,''), '\s+', ' ', 'g'));
begin
  select * into c from bol_compras where id = p_compra for update;
  perform privado.bol_exige(c.evento_id);
  if length(v_nom) not between 3 and 100 then return '{"error":"Revisa el nombre."}'; end if;
  if v_cor is null and (btrim(coalesce(p_correo,'')) <> '' or c.correo is not null) then return '{"error":"Revisa el correo."}'; end if;
  if btrim(coalesce(p_celular,'')) <> '' then
    if privado.bol_celular(p_celular) is null then return '{"error":"Revisa el número de WhatsApp."}'; end if;
    update bol_cuentas set celular = privado.bol_celular(p_celular) where correo = v_cor; end if;
  update bol_compras set titular = v_nom, correo = v_cor, reclamada = case when v_cor is null then null else coalesce(reclamada, now()) end,
    token_hash = case when v_cor is distinct from correo then null else token_hash end where id = c.id;
  return jsonb_build_object('ok', true, 'cuenta', exists (select 1 from bol_cuentas where correo = v_cor));
end $$;
-- El equipo corrige a una persona con las mismas reglas del comprador, aunque la asignación ya esté cerrada
create function public.bol_corregir_cupo(p_compra uuid, p_n integer, p_accion text, p_datos jsonb default null) returns jsonb
language plpgsql security definer set search_path = public as $$
declare k bol_cupos; e text;
begin
  select * into k from bol_cupos where compra_id = p_compra and n = p_n for update;
  if not found then return '{"error":"No encontramos ese cupo."}'; end if;
  perform privado.bol_exige(k.evento_id);
  if k.ingreso is not null then return '{"error":"Esa persona ya ingresó al evento."}'; end if;
  if p_accion = 'liberar' then
    update bol_cupos set enlace = null, qr = null, nombre = null, correo = null, ciudad = null, cargo = null, mesa = null, rango = null, linea = null, autoriza = null, cambiado = now() where id = k.id;
  elsif p_accion = 'renovar' then   -- el QR se perdió o lo tiene otra persona
    if k.qr is null then return '{"error":"Esta entrada todavía no tiene QR."}'; end if;
    update bol_cupos set qr = privado.bol_token(), enlace = privado.bol_token(), cambiado = now() where id = k.id;
  elsif p_accion = 'escribir' then
    e := privado.bol_guardar(k.id, p_datos);
    if e is not null then return jsonb_build_object('error', e); end if;
  else return '{"error":"Acción no válida."}'; end if;
  return jsonb_build_object('ok', true, 'anulado', k.qr is not null and exists (select 1 from bol_cupos where id = k.id and qr is distinct from k.qr), 'enlace', (select enlace from bol_cupos where id = k.id));
end $$;

-- ---------- permisos ----------
do $$ declare f regprocedure; begin
  for f in select p.oid::regprocedure from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname in ('public','privado') and p.proname like 'bol\_%' loop
    execute format('revoke execute on function %s from public, anon, authenticated', f);
  end loop;
end $$;
grant execute on function public.bol_evento(text), public.bol_pedir(text, text, text, text, integer, text, boolean, text, text, boolean), public.bol_reclamar(text, text, integer, timestamp, text, text, text, text, text, boolean),
  public.bol_entrar(text, text), public.bol_salir(text), public.bol_mis_compras(text), public.bol_invitacion(text), public.bol_crear_cuenta(text, text, text, text, boolean), public.bol_escribir(text, text, text), public.bol_leido(text), public.bol_olvide(text, text), public.bol_clave_nueva(text, text), public.bol_subir_comprobante(text, text),
  public.bol_compra(text), public.bol_cupo_accion(text, integer, text, jsonb), public.bol_cupo(text), public.bol_llenar(text, jsonb),
  public.bol_falla(text, text, text, text, text), public.bol_puerta(text), public.bol_ingresar(text, text, timestamptz), public.bol_deshacer(text, text) to anon, authenticated;
grant execute on function public.bol_equipo(text), public.bol_mis_eventos(), public.bol_evento_guardar(jsonb), public.bol_emitir(text), public.bol_resolver(uuid, uuid),
  public.bol_vincular(text, text, uuid), public.bol_puerta_guardar(text, text, uuid, boolean), public.bol_comprobante(uuid), public.bol_rechazar(uuid, text, boolean), public.bol_invitar(uuid), public.bol_cargar(text, jsonb, jsonb), public.bol_cargar_prerregistro(text, jsonb),
  public.bol_historial(text, text, text, bigint), public.bol_revisar(text, text, text, text), public.bol_corregir_compra(uuid, text, text, text), public.bol_responder(text, text, text), public.bol_clave_equipo(text, text), public.bol_corregir_cupo(uuid, integer, text, jsonb) to authenticated;
grant execute on function public.bol_clave_enlace(text), public.bol_avisos(text, jsonb), public.bol_hojas(), public.bol_hoja_leida(text, jsonb, jsonb, text) to service_role;
