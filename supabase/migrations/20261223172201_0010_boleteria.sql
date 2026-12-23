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


-- Hasta la última parte (0012) ninguna función de la boletería queda abierta al público
do $$ declare f regprocedure; begin
  for f in select p.oid::regprocedure from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname in ('public','privado') and p.proname like 'bol\_%' loop
    execute format('revoke execute on function %s from public, anon, authenticated', f);
  end loop;
end $$;
