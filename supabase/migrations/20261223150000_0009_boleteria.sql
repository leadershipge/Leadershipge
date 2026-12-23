-- Leadership Las Américas · 0009: boletería propia, para cualquier evento de la plataforma.
-- 1) bol_eventos: precio, cupos e interruptores. Todo nace apagado hasta el visto bueno de Hernán.
-- 2) bol_compras: un pedido hecho en la página, o los abonos de un mismo pagador que vienen del archivo de control.
-- 3) bol_pagos: cada pago una sola vez (llave: id del aviso del banco).
-- 4) bol_cupos: un cupo por entrada pagada, con los datos de quien asiste, su QR y su ingreso.
-- 5) bol_reclamos: pagos que no coincidieron y revisa una persona. bol_intentos: freno a quien prueba al azar.
-- 6) bol_cuentas y bol_sesiones: el comprador entra con su celular y la clave que él crea, sin depender de mensajes.
-- 7) bol_puertas: enlaces para los voluntarios de la puerta, sin crearles usuario.
-- 8) bol_prerregistro: quienes dijeron que querían ir. NO es compra: solo sirve para contactar e invitar.
-- 9) bol_envios: lo que se le manda a cada persona (su QR, el recordatorio, la confirmación del pago), una sola vez.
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
  envios        boolean not null default false, -- mandar solas las entradas por WhatsApp y correo
  avisos        boolean not null default true, -- mostrar en la portada las compras recientes y si se está agotando
  ayuda         text,                          -- WhatsApp del equipo: sale como botón donde la persona queda trabada
  emitida       timestamptz                    -- cuándo se autorizó emitir los QR
);
create table public.bol_compras (
  id         uuid primary key default gen_random_uuid(),
  evento_id  text not null references public.bol_eventos(id),
  grupo      text not null,              -- nombre normalizado que agrupa los abonos
  titular    text not null,
  celular    text,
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
create index bol_compras_celular on public.bol_compras (celular);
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
  nombre    text, celular text, correo text, ciudad text, cargo text, mesa text, rango text, linea text,
  autoriza  timestamptz,                 -- cuándo se autorizó el uso de los datos
  qr        text unique,
  ingreso   timestamptz, puerta text,    -- el último
  ingresos  jsonb not null default '[]', -- todos: [{dia, hora, puerta}]
  ensayo    timestamptz,                 -- lectura antes del día del evento: no cuenta como ingreso
  cambiado  timestamptz not null default now(),
  unique (compra_id, n)
);
-- El celular identifica a la persona (no se pide documento): uno por evento. «autoriza» con fecha = datos completos.
create unique index bol_cupos_celular on public.bol_cupos (evento_id, celular) where autoriza is not null;
create table public.bol_importados (
  compra_id uuid not null references public.bol_compras(id),
  nombre    text not null,
  primary key (compra_id, nombre)
);
create table public.bol_reclamos (
  id          uuid primary key default gen_random_uuid(),
  evento_id   text not null references public.bol_eventos(id),
  nombre      text not null, monto integer not null, pagado timestamptz not null, celular text not null,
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
  celular text primary key,
  correo  text,
  clave   text not null,
  creado  timestamptz not null default now()
);
create table public.bol_sesiones (
  token_hash text primary key,
  celular    text not null references public.bol_cuentas(celular) on delete cascade,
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
create table public.bol_envios (
  id        uuid primary key default gen_random_uuid(),
  clave     text not null unique,          -- mensaje + canal + destino + QR: si cambia alguno, es otro envío
  evento_id text not null references public.bol_eventos(id),
  tipo      text not null check (tipo in ('entrada','recordatorio','pago')),
  canal     text not null check (canal in ('correo','whatsapp')),
  cupo_id   uuid references public.bol_cupos(id) on delete cascade,
  compra_id uuid references public.bol_compras(id) on delete cascade,
  destino   text not null,
  estado    text not null default 'pendiente' check (estado in ('pendiente','enviando','enviado','error','omitido')),
  intentos  integer not null default 0, ref text, error text,
  creado    timestamptz not null default now(), actualizado timestamptz not null default now()
);
create index bol_envios_estado on public.bol_envios (estado, creado);
create index bol_envios_evento on public.bol_envios (evento_id);
alter table public.bol_envios     enable row level security;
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
  public.bol_cuentas, public.bol_sesiones, public.bol_prerregistro, public.bol_envios from anon, authenticated;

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
create function privado.bol_tapa(t text) returns text language sql immutable set search_path = '' as $$ select left(t, 2) || '…' || substr(t, strpos(t, '@')) $$;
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
-- true: la clave es esa · false: no es · null: ese celular todavía no tiene cuenta
create function privado.bol_clave_ok(cel text, cl text) returns boolean language sql stable security definer set search_path = public as $$
  select clave = extensions.crypt(left(coalesce(cl,''), 72), clave) from bol_cuentas where celular = cel;
$$;
create function privado.bol_abrir_sesion(cel text, cl text, cor text default null) returns text language plpgsql security definer set search_path = public as $$
declare t text := privado.bol_token();
begin
  insert into bol_cuentas (celular, clave) values (cel, extensions.crypt(left(cl, 72), extensions.gen_salt('bf', 8))) on conflict do nothing;
  if privado.bol_correo(cor) is not null then update bol_cuentas set correo = privado.bol_correo(cor) where celular = cel; end if;
  delete from bol_sesiones where expira < now();
  insert into bol_sesiones (token_hash, celular) values (privado.bol_huella(t), cel);
  return t;
end $$;
-- Antes de comprar o reclamar: la clave sirve para crear la cuenta, o es la de la cuenta que ya existe
create function privado.bol_revisa_clave(cel text, cl text) returns text language plpgsql security definer set search_path = public as $$
declare v boolean := privado.bol_clave_ok(cel, cl); v_o text := privado.bol_origen();
begin
  if (select count(*) from bol_intentos where nombre = 'CLAVE ' || cel and creado > now() - interval '1 hour') >= 8
    or (select count(*) from bol_intentos where origen = v_o and nombre like 'CLAVE %' and creado > now() - interval '1 hour') >= 200 then
    return 'Hubo demasiados intentos. Espera una hora y vuelve a probar.'; end if;
  if v then return null; end if;
  if v is null then return case when length(coalesce(cl,'')) < 6 then 'Crea una clave de mínimo 6 caracteres.' end; end if;
  insert into bol_intentos (origen, nombre) values (v_o, 'CLAVE ' || cel);
  return 'Ese celular ya tiene una cuenta y la clave no es esa. Escribe la misma clave o pide ayuda al equipo del evento.';
end $$;
-- Qué compra abre esta llave: "<sesión>.<id de la compra o del pago en revisión>". Solo las del celular de la sesión.
create function privado.bol_abre(p_token text) returns uuid language sql stable security definer set search_path = public as $$
  select c.id from (select split_part(p_token, '.', 1) ses, split_part(p_token, '.', 2) id) t
    join bol_sesiones s on s.token_hash = privado.bol_huella(t.ses) and s.expira > now()
    join bol_compras c on c.celular = s.celular and (c.id::text = t.id or exists (select 1 from bol_reclamos r where r.id::text = t.id and r.compra_id = c.id and r.celular = s.celular and r.estado = 'aprobado'));
$$;
create function public.bol_entrar(p_celular text, p_clave text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare v_cel text := privado.bol_celular(p_celular); e text;
begin
  if v_cel is null then return '{"error":"Revisa el celular. Si no es de Colombia, escríbelo con el indicativo del país."}'; end if;
  e := privado.bol_revisa_clave(v_cel, p_clave);
  if e like 'Hubo%' then return jsonb_build_object('error', e); end if;
  if privado.bol_clave_ok(v_cel, p_clave) is not true then return '{"error":"El celular o la clave no coinciden."}'; end if;
  return jsonb_build_object('sesion', privado.bol_abrir_sesion(v_cel, p_clave));
end $$;
create function public.bol_salir(p_sesion text) returns void language sql security definer set search_path = public as $$
  delete from bol_sesiones where token_hash = privado.bol_huella(p_sesion);
$$;
create function public.bol_mis_compras(p_sesion text) returns jsonb language plpgsql stable security definer set search_path = public as $$
declare v_cel text;
begin
  select celular into v_cel from bol_sesiones where token_hash = privado.bol_huella(p_sesion) and expira > now();
  if v_cel is null then return '{"cerrada":true}'; end if;
  return jsonb_build_object('celular', v_cel, 'compras', (select coalesce(jsonb_agg(x order by x->>'creado' desc), '[]') from (
    select jsonb_build_object('id', c.id, 'evento', e.nombre, 'titular', c.titular, 'creado', coalesce(c.reclamada, c.creado),
        'estado', case when c.estado = 'pagada' then 'pagada' when c.comprobante is not null and c.rechazo is null then 'verificando' when exists (select 1 from bol_pagos where compra_id = c.id) then 'incompleto' when c.creado > now() - interval '48 hours' then 'por_pagar' else 'vencida' end,
        'ref', c.ref, 'total', c.total, 'cupos', coalesce(c.cantidad, (select count(*) from bol_cupos where compra_id = c.id)), 'listos', (select count(*) from bol_cupos where compra_id = c.id and autoriza is not null)) x
      from bol_compras c join bol_eventos e on e.id = c.evento_id where c.celular = v_cel
    union all
    select jsonb_build_object('id', r.id, 'evento', e.nombre, 'titular', r.nombre, 'creado', r.creado, 'estado', case r.estado when 'pendiente' then 'verificando' else 'rechazada' end)
      from bol_reclamos r join bol_eventos e on e.id = r.evento_id where r.celular = v_cel and r.estado <> 'aprobado') t));
end $$;
-- La invitación que manda el equipo: el comprador pone su celular y crea su clave. Sirve una vez y también recupera una clave olvidada.
create function public.bol_invitacion(p_token text) returns jsonb language sql stable security definer set search_path = public as $$
  select coalesce((select jsonb_build_object('titular', c.titular, 'evento', e.nombre, 'cupos', (select count(*) from bol_cupos where compra_id = c.id))
    from bol_compras c join bol_eventos e on e.id = c.evento_id where c.token_hash = privado.bol_huella(p_token)), '{"no_existe":true}');
$$;
create function public.bol_crear_cuenta(p_token text, p_celular text, p_clave text, p_correo text default null) returns jsonb
language plpgsql security definer set search_path = public as $$
declare c bol_compras; v_cel text := privado.bol_celular(p_celular); e text; t text;
begin
  select * into c from bol_compras where token_hash = privado.bol_huella(p_token) for update;
  if not found then return '{"error":"Esta invitación ya se usó. Entra con tu celular y tu clave."}'; end if;
  if v_cel is null then return '{"error":"Revisa el celular. Si no es de Colombia, escríbelo con el indicativo del país."}'; end if;
  if btrim(coalesce(p_correo,'')) <> '' and privado.bol_correo(p_correo) is null then return '{"error":"Revisa el correo."}'; end if;
  if length(coalesce(p_clave,'')) < 6 then return '{"error":"Crea una clave de mínimo 6 caracteres."}'; end if;
  if c.celular = v_cel then delete from bol_cuentas where celular = v_cel;   -- el equipo ya sabe que es suyo: clave nueva
  else e := privado.bol_revisa_clave(v_cel, p_clave); if e is not null then return jsonb_build_object('error', e); end if; end if;
  t := privado.bol_abrir_sesion(v_cel, p_clave, p_correo);
  update bol_compras set celular = v_cel, token_hash = null, reclamada = coalesce(reclamada, now()) where id = c.id;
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

-- Valida y guarda los datos de un asistente en su cupo. Al corregir, celular y correo vacíos dejan los que ya estaban. Devuelve el error en palabras, o null si quedó.
create function privado.bol_guardar(p_cupo uuid, d jsonb) returns text
language plpgsql security definer set search_path = public as $$
declare v_nom text := btrim(regexp_replace(coalesce(d->>'nombre',''), '\s+', ' ', 'g'));
  v_cel text := privado.bol_celular(d->>'celular'); v_cor text := privado.bol_correo(d->>'correo');
  k bol_cupos; v_pagada boolean; v_otra boolean;
  v_ciu text := btrim(coalesce(d->>'ciudad','')); v_lin text := btrim(coalesce(d->>'linea',''));
  v_car text := coalesce(d->>'cargo',''); v_mes text := case when d->>'cargo' <> 'No tengo mesa' then nullif(d->>'mesa','') end;
begin
  select * into k from bol_cupos where id = p_cupo;
  select estado = 'pagada' into v_pagada from bol_compras where id = k.compra_id;
  if coalesce(d->>'celular','') = '' then v_cel := k.celular; end if;
  if length(v_nom) > 100 or cardinality(string_to_array(privado.bol_norm(v_nom), ' ')) < 2 then return 'Escribe nombre y apellido.'; end if;
  if v_cel is null then return 'Revisa el celular. Si no es de Colombia, escríbelo con el indicativo del país.'; end if;
  if btrim(coalesce(d->>'correo','')) = '' then v_cor := k.correo; elsif v_cor is null then return 'Revisa el correo.'; end if;
  if v_cor is null then return 'Falta el correo.'; end if;
  if length(v_ciu) not between 2 and 60 then return 'Falta la ciudad.'; end if;
  if coalesce(d->>'rango','') not in ('Invitado','Aprendiz Elite','Elite','Constructor','Bronce','Plata','Oro','Platino','Diamante','Diamante Ejecutivo','Diamante Premier','Diamante Royal') then return 'Elige el rango.'; end if;
  -- Las mismas preguntas y opciones del pre-registro de leadershipamericas.com
  if v_car not in ('Mesa de diamantes','Capitán de zona','Capitán de mesa','Capitán de comité','Integrante','No tengo mesa') then return 'Elige el cargo.'; end if;
  if v_car <> 'No tengo mesa' and coalesce(v_mes,'') not in ('A','B','C') then return 'Elige la mesa de liderazgo.'; end if;
  if length(v_lin) < 3 then return 'Falta la línea de auspicio.'; end if;
  if length(v_lin) > 100 then return 'La línea de auspicio es muy larga.'; end if;
  if (d->>'autoriza') is distinct from 'true' then return 'Falta autorizar el uso de los datos.'; end if;
  -- Otro celular, o un nombre sin ninguna palabra en común, es otra persona: nacen QR y enlace nuevos, y los anteriores
  -- dejan de servir. Corregir una parte del nombre, el correo o los demás datos conserva el mismo QR.
  v_otra := k.autoriza is not null and (v_cel <> k.celular or not string_to_array(privado.bol_norm(v_nom), ' ') && string_to_array(privado.bol_norm(k.nombre), ' '));
  -- Un pedido sin pagar no le quita el puesto a quien ya pagó
  if v_pagada then update bol_cupos q set autoriza = null from bol_compras c
    where c.id = q.compra_id and c.estado = 'pendiente' and q.evento_id = k.evento_id and q.celular = v_cel and q.autoriza is not null and q.id <> k.id; end if;
  update bol_cupos set nombre = v_nom, celular = v_cel, correo = v_cor, ciudad = v_ciu, cargo = v_car, mesa = v_mes, rango = d->>'rango',
    linea = v_lin, autoriza = now(), cambiado = now(), enlace = coalesce(case when not v_otra then enlace end, privado.bol_token()),
    qr = coalesce(case when not v_otra then qr end, case when v_pagada and (select emitida from bol_eventos e where e.id = bol_cupos.evento_id) is not null then privado.bol_token() end)
    where id = p_cupo;
  return null;
exception when unique_violation then return 'Ese celular ya tiene una entrada para este evento. Cada persona pone el suyo.';
end $$;

-- ---------- lo que usa el comprador ----------
-- Coincide con un solo pago libre: entrega el enlace privado. Si no, pide el comprobante y pasa a revisión.
-- Nunca dice cuál dato falló ni si el pago existe.
create function public.bol_reclamar(p_evento text, p_nombre text, p_monto integer, p_fecha timestamp, p_celular text, p_clave text, p_comprobante text default null, p_correo text default null)
returns jsonb language plpgsql security definer set search_path = public as $$
declare v_cel text := privado.bol_celular(p_celular); v_nom text := privado.bol_norm(p_nombre);
  v_cuando timestamptz := p_fecha at time zone 'America/Bogota';
  v_origen text := privado.bol_origen(); v_ids uuid[]; v_tok text; v_ok integer; v_id uuid; e text;
begin
  if not privado.bol_abierto(p_evento) then return '{"error":"La asignación de boletas no está abierta en este momento."}'; end if;
  if length(v_nom) > 120 or cardinality(string_to_array(v_nom, ' ')) < 2 then return '{"error":"Escribe nombre y apellido de quien pagó."}'; end if;
  if coalesce(p_monto, 0) <= 0 then return '{"error":"Revisa el valor pagado."}'; end if;
  if v_cuando is null then return '{"error":"Falta la fecha y hora del pago."}'; end if;
  if v_cel is null then return '{"error":"Revisa el celular. Si no es de Colombia, escríbelo con el indicativo del país."}'; end if;
  if btrim(coalesce(p_correo,'')) <> '' and privado.bol_correo(p_correo) is null then return '{"error":"Revisa el correo."}'; end if;
  delete from bol_intentos where creado < now() - interval '2 days';
  if (select count(*) from bol_intentos where origen = v_origen and creado > now() - interval '1 hour') >= 200 then
    return '{"error":"Hubo demasiados intentos. Espera una hora y vuelve a probar."}'; end if;
  e := privado.bol_revisa_clave(v_cel, p_clave);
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
      update bol_compras set token_hash = null, celular = v_cel, reclamada = now()
        where id = v_ids[1] and reclamada is null and exists (select 1 from bol_cupos where compra_id = v_ids[1]);
      get diagnostics v_ok = row_count;
      if v_ok = 1 then v_tok := privado.bol_abrir_sesion(v_cel, p_clave, p_correo); return jsonb_build_object('sesion', v_tok, 'token', v_tok || '.' || v_ids[1]); end if;
    end if;
  end if;

  insert into bol_intentos (origen, nombre) values (v_origen, v_nom);
  if p_comprobante is null then return '{"revision":true}'; end if;
  if not privado.bol_foto_ok(p_comprobante) then
    return '{"error":"No pudimos leer la foto del comprobante. Prueba con otra."}'; end if;
  if (select count(*) from bol_reclamos where celular = v_cel and estado = 'pendiente') >= 3 then
    return '{"error":"Ya tienes pagos en revisión con este celular. Te avisamos cuando estén listos."}'; end if;
  insert into bol_reclamos (evento_id, nombre, monto, pagado, celular, comprobante)
    values (p_evento, btrim(p_nombre), p_monto, v_cuando, v_cel, p_comprobante) returning id into v_id;
  v_tok := privado.bol_abrir_sesion(v_cel, p_clave, p_correo);
  return jsonb_build_object('sesion', v_tok, 'token', v_tok || '.' || v_id);
end $$;

create function public.bol_compra(p_token text) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare c bol_compras; r bol_reclamos; ev bol_eventos;
begin
  select * into c from bol_compras where id = privado.bol_abre(p_token);
  if not found then
    select q.* into r from bol_reclamos q join bol_sesiones s on s.celular = q.celular and s.token_hash = privado.bol_huella(split_part(p_token, '.', 1)) and s.expira > now()
      where q.id::text = split_part(p_token, '.', 2) and q.estado <> 'aprobado';
    return jsonb_build_object('estado', coalesce(r.estado, 'no_existe'));
  end if;
  select * into ev from bol_eventos where id = c.evento_id;
  return jsonb_build_object('estado', case when c.estado = 'pagada' then 'lista' when c.comprobante is not null and c.rechazo is null then 'verificando' else 'por_pagar' end,
    'titular', c.titular, 'revisado', ev.hoja_en, 'emitida', ev.emitida is not null, 'precio', ev.precio, 'abonado', (select coalesce(sum(monto), 0) from bol_pagos where compra_id = c.id),
    'abierto', privado.bol_abierto(c.evento_id), 'evento', jsonb_build_object('nombre', ev.nombre, 'hasta', ev.asignar_hasta, 'envios', ev.envios, 'lugar', ev.lugar, 'inicio', ev.inicio, 'dias', ev.dias, 'ayuda', ev.ayuda),
    'cupos', (select coalesce(jsonb_agg(jsonb_build_object('n', n, 'nombre', nombre, 'ciudad', ciudad, 'cargo', cargo, 'mesa', mesa, 'rango', rango, 'linea', linea, 'cel', right(celular, 4),
        'wa', case when autoriza is not null then celular end, 'qr', qr, 'cor', privado.bol_tapa(correo),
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
    update bol_cupos set enlace = null, qr = null, nombre = null, celular = null, correo = null, ciudad = null, cargo = null, mesa = null, rango = null, linea = null, autoriza = null, cambiado = now() where id = k.id;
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
      'lugar', e.lugar, 'inicio', e.inicio, 'dias', e.dias, 'arte', e.arte, 'pagado', c.estado = 'pagada', 'qr', k.qr, 'ingreso', k.ingreso, 'envios', e.envios, 'cor', privado.bol_tapa(k.correo))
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
    'compras', (select coalesce(jsonb_agg(jsonb_build_object('id', c.id, 'titular', c.titular, 'celular', c.celular, 'reclamada', c.reclamada, 'abonado', coalesce(x.abonado, 0),
        'contacto', case when c.celular is null then (select min(q.celular) from bol_prerregistro q where q.evento_id = p_evento and privado.bol_parecidos(q.palabras, c.palabras) having count(distinct q.celular) = 1) end,
        'ref', c.ref, 'estado', c.estado, 'cantidad', c.cantidad, 'total', c.total, 'creado', c.creado, 'comprobante', c.comprobante is not null, 'rechazo', c.rechazo,
        'cupos', (select coalesce(jsonb_agg(jsonb_build_object('n', n, 'nombre', nombre, 'listo', autoriza is not null, 'celular', celular, 'correo', correo, 'ciudad', ciudad, 'cargo', cargo, 'mesa', mesa, 'rango', rango, 'linea', linea, 'enviado', enlace is not null, 'ingreso', ingreso, 'dias', (select jsonb_agg(x->'dia') from jsonb_array_elements(ingresos) x)) order by n), '[]') from bol_cupos where compra_id = c.id)) order by c.titular), '[]')
      from (select *, privado.bol_palabras(titular) palabras from bol_compras where evento_id = p_evento offset 0) c left join (select compra_id, sum(monto) abonado from bol_pagos group by 1) x on x.compra_id = c.id where c.evento_id = p_evento),
    'pagos_lista', (select coalesce(jsonb_agg(jsonb_build_object('id', id, 'pagador', pagador, 'monto', monto, 'pagado', pagado, 'compra', compra_id) order by pagado desc), '[]') from bol_pagos where evento_id = p_evento),
    'prerregistro', (select jsonb_build_object('total', count(*), 'compraron', count(*) filter (where compro), 'pidieron', coalesce(sum(pedidos) filter (where not compro), 0),
        'faltan', coalesce(jsonb_agg(jsonb_build_object('nombre', nombre, 'celular', celular, 'ciudad', ciudad, 'mesa', mesa, 'cargo', cargo, 'rango', rango, 'pedidos', pedidos) order by pedidos desc, nombre) filter (where not compro), '[]'))
      from (with ya as materialized (select celular, privado.bol_palabras(titular) palabras from bol_compras where evento_id = p_evento and estado = 'pagada'
              union all select celular, privado.bol_palabras(nombre) from bol_cupos where evento_id = p_evento and nombre is not null)
            select q.*, exists (select 1 from ya where ya.celular = q.celular or privado.bol_parecidos(ya.palabras, q.palabras)) compro from bol_prerregistro q where q.evento_id = p_evento) t),
    'envios', (select jsonb_build_object('correo', count(*) filter (where canal = 'correo' and estado = 'enviado'), 'whatsapp', count(*) filter (where canal = 'whatsapp' and estado = 'enviado' and not fallo),
        'pendientes', count(*) filter (where estado in ('pendiente','enviando')),
        'errores', coalesce(jsonb_agg(jsonb_build_object('nombre', nombre, 'canal', canal, 'destino', destino, 'error', error) order by actualizado desc) filter (where estado = 'error' or fallo), '[]'))
      from (select v.*, coalesce(k.nombre, c.titular) nombre, coalesce(w.estado = 'failed', false) fallo from bol_envios v left join bol_cupos k on k.id = v.cupo_id left join bol_compras c on c.id = v.compra_id
        left join wa_envios w on v.canal = 'whatsapp' and w.wamid = v.ref where v.evento_id = p_evento) t),
    'puertas', (select coalesce(jsonb_agg(jsonb_build_object('id', id, 'nombre', nombre, 'activa', activa) order by nombre), '[]') from bol_puertas where evento_id = p_evento),
    'reclamos', (select coalesce(jsonb_agg(jsonb_build_object('id', id, 'nombre', nombre, 'monto', monto, 'pagado', pagado, 'celular', celular,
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
    update bol_compras set token_hash = null, celular = r.celular, reclamada = now() where id = p_compra and evento_id = r.evento_id and estado = 'pagada';
    if not found then return '{"error":"Elige el pago que corresponde."}'; end if;
  end if;
  update bol_reclamos set estado = case when p_compra is null then 'rechazado' else 'aprobado' end, compra_id = p_compra,
    comprobante = '', resuelto = now(), resuelto_por = auth.uid() where id = r.id;
  return '{"ok":true}';
end $$;

-- Crea o cambia un evento. p: id, nombre, precio, cupos, mesa, lugar, inicio, dias, llave, qr_pago, venta, abierto, envios, avisos, hoja, hasta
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
      avisos = coalesce((p->>'avisos')::boolean, avisos), envios = coalesce((p->>'envios')::boolean, false), abierto = coalesce((p->>'abierto')::boolean, false), asignar_hasta = (p->>'hasta')::timestamptz where id = v_id;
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
create function public.bol_pedir(p_evento text, p_nombre text, p_celular text, p_clave text, p_cantidad integer, p_correo text default null, p_ciudad text default null, p_publica boolean default false) returns jsonb
language plpgsql security definer set search_path = public as $$
declare ev bol_eventos; v_cel text := privado.bol_celular(p_celular); v_tok text; v_ref text; v_o text := privado.bol_origen(); e text; v_id uuid;
begin
  select * into ev from bol_eventos where id = p_evento for update;
  if not found or not ev.venta or (ev.inicio is not null and now() >= ev.inicio) then return '{"error":"La venta no está abierta en este momento."}'; end if;
  if length(p_nombre) > 100 or cardinality(string_to_array(privado.bol_norm(p_nombre), ' ')) < 2 then return '{"error":"Escribe nombre y apellido de quien va a pagar."}'; end if;
  if v_cel is null then return '{"error":"Revisa el celular. Si no es de Colombia, escríbelo con el indicativo del país."}'; end if;
  if btrim(coalesce(p_correo,'')) <> '' and privado.bol_correo(p_correo) is null then return '{"error":"Revisa el correo."}'; end if;
  if btrim(coalesce(p_ciudad,'')) <> '' and btrim(p_ciudad) !~ '^[[:alpha:] .]{3,40}$' then return '{"error":"Revisa la ciudad."}'; end if;
  if coalesce(p_cantidad, 0) not between 1 and 20 then return '{"error":"Puedes pedir entre 1 y 20 entradas."}'; end if;
  e := privado.bol_revisa_clave(v_cel, p_clave);
  if e is not null then return jsonb_build_object('error', e); end if;
  -- El mismo pedido otra vez (se devolvió o volvió a entrar): se abre el que ya tenía
  select id into v_id from bol_compras where evento_id = ev.id and celular = v_cel and estado = 'pendiente' and cantidad = p_cantidad and comprobante is null
    and creado > now() - interval '47 hours' and privado.bol_norm(titular) = privado.bol_norm(p_nombre) order by creado desc limit 1;
  if found then v_tok := privado.bol_abrir_sesion(v_cel, p_clave, p_correo); return jsonb_build_object('sesion', v_tok, 'token', v_tok || '.' || v_id, 'repetido', true); end if;
  -- El límite por conexión es alto: en una reunión muchos compran desde el mismo wifi
  if (select count(*) from bol_intentos where origen = v_o and nombre = 'PEDIDO' and creado > now() - interval '1 hour') >= 200 then
    return '{"error":"Hay demasiados pedidos desde esta conexión. Usa los datos del celular o espera unos minutos."}'; end if;
  if (select count(*) from bol_compras where evento_id = ev.id and celular = v_cel and estado = 'pendiente' and creado > now() - interval '48 hours') >= 3 then
    return '{"error":"Ya tienes varios pedidos sin pagar. Paga uno o espera a que venzan."}'; end if;
  if privado.bol_ocupados(ev.id) + p_cantidad > ev.cupos then return '{"error":"No quedan suficientes cupos."}'; end if;
  v_ref := upper(substr(privado.bol_token(), 1, 8));
  insert into bol_intentos (origen, nombre) values (v_o, 'PEDIDO');
  insert into bol_compras (evento_id, grupo, titular, celular, reclamada, ref, estado, cantidad, total, ciudad, publica)
    values (ev.id, 'PEDIDO ' || v_ref, btrim(p_nombre), v_cel, now(), v_ref, 'pendiente', p_cantidad, p_cantidad * ev.precio, nullif(btrim(p_ciudad),''), coalesce(p_publica, false)) returning id into v_id;
  v_tok := privado.bol_abrir_sesion(v_cel, p_clave, p_correo);
  return jsonb_build_object('sesion', v_tok, 'token', v_tok || '.' || v_id);
end $$;
-- Une a mano un pago del banco con un pedido, si nadie ha usado ese pago
create function public.bol_vincular(p_evento text, p_pago text, p_pedido uuid) returns jsonb
language plpgsql security definer set search_path = public as $$
declare g bol_pagos; v bol_compras; d bol_compras; v_precio int; v_quedan int;
begin
  perform privado.bol_exige(p_evento);
  select precio into v_precio from bol_eventos where id = p_evento for update;
  select * into d from bol_compras where id = p_pedido and evento_id = p_evento and estado = 'pendiente' for update;
  if not found then return '{"error":"Ese pedido ya está pagado o no existe."}'; end if;
  select * into g from bol_pagos where evento_id = p_evento and id = p_pago for update;
  if not found then return '{"error":"Elige el pago."}'; end if;
  select * into v from bol_compras where id = g.compra_id for update;
  if v.estado = 'pagada' and (v.reclamada is not null or exists (select 1 from bol_cupos where compra_id = v.id and (nombre is not null or enlace is not null))) then
    return '{"error":"Ese pago ya tiene cupos en uso."}'; end if;
  update bol_pagos set compra_id = d.id where evento_id = p_evento and id = g.id;
  select coalesce(sum(monto), 0) / v_precio into v_quedan from bol_pagos where compra_id = v.id;
  if v.estado = 'pagada' then delete from bol_cupos where compra_id = v.id and n > v_quedan; end if;
  if v.estado = 'pagada' and not exists (select 1 from bol_pagos where compra_id = v.id) then delete from bol_importados where compra_id = v.id; delete from bol_compras where id = v.id; end if;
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
      (select coalesce(jsonb_agg(jsonb_build_array(privado.bol_huella(qr), nombre, right(celular, 4), case when privado.bol_dia(now()) < privado.bol_dia(e.inicio) then case when privado.bol_dia(ensayo) = privado.bol_dia(now()) then ensayo end when e.dias = 1 or privado.bol_dia(ingreso) = privado.bol_dia(now()) then ingreso end)), '[]') from bol_cupos where evento_id = e.id and qr is not null),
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
    return jsonb_build_object('r', 'ok', 'nombre', k.nombre, 'cel', right(k.celular, 4), 'ciudad', k.ciudad, 'rango', k.rango, 'ensayo', true);
  end if;
  select x into v_ya from jsonb_array_elements(k.ingresos) x
    where (select dias from bol_eventos where id = p.evento_id) = 1 or (x->>'dia')::date = privado.bol_dia(v_t) limit 1;
  if v_ya is not null then return jsonb_build_object('r', 'usada', 'nombre', k.nombre, 'ingreso', v_ya->'hora', 'puerta', v_ya->'puerta'); end if;
  update bol_cupos set ingreso = greatest(ingreso, v_t), puerta = p.nombre,
    ingresos = ingresos || jsonb_build_object('dia', privado.bol_dia(v_t), 'hora', v_t, 'puerta', p.nombre) where id = k.id;
  return jsonb_build_object('r', 'ok', 'nombre', k.nombre, 'cel', right(k.celular, 4), 'ciudad', k.ciudad, 'rango', k.rango);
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

-- ---------- envío individual ----------
-- Lo que hoy le corresponde recibir a cada persona. Solo eventos con envíos encendidos y que no han terminado.
create function privado.bol_por_enviar() returns table (clave text, evento_id text, tipo text, canal text, cupo_id uuid, compra_id uuid, destino text)
language sql stable set search_path = public, extensions as $$
  with ev as (select id, inicio from bol_eventos where envios and (inicio is null or privado.bol_dia(now()) < privado.bol_dia(inicio) + dias)),
  m as (
    select e.id ev, 'entrada' tipo, k.id cupo, null::uuid compra, k.qr sello, k.correo, k.celular from ev e join bol_cupos k on k.evento_id = e.id where k.qr is not null and k.ingreso is null
    union all   -- el día antes, desde las 9:00 AM
    select e.id, 'recordatorio', k.id, null, k.qr, k.correo, k.celular from ev e join bol_cupos k on k.evento_id = e.id where k.qr is not null
      and privado.bol_dia(now()) = privado.bol_dia(e.inicio) - 1 and extract(hour from now() at time zone 'America/Bogota') >= 9
      and k.cambiado < date_trunc('day', now() at time zone 'America/Bogota') at time zone 'America/Bogota'   -- quien la recibe hoy no necesita recordatorio
    union all
    select e.id, 'pago', null, c.id, c.id::text, u.correo, c.celular from ev e join bol_compras c on c.evento_id = e.id join bol_cuentas u on u.celular = c.celular
      where c.estado = 'pagada' and c.reclamada is not null and exists (select 1 from bol_cupos where compra_id = c.id))
  select encode(sha256(convert_to(concat_ws('|', m.tipo, m.sello, x.canal, x.destino), 'UTF8')), 'hex'), m.ev, m.tipo, x.canal, m.cupo, m.compra, x.destino
    from m cross join lateral (values ('correo', m.correo), ('whatsapp', m.celular)) x(canal, destino) where x.destino is not null;
$$;
-- Entrega la siguiente tanda al servidor. p_solo: si trae números, WhatsApp solo sale a esos (piloto).
create function public.bol_envios_tomar(p_canales text[], p_solo text[] default '{}', p_max integer default 40) returns jsonb
language plpgsql security definer set search_path = public as $$
declare v jsonb;
begin
  insert into bol_envios (clave, evento_id, tipo, canal, cupo_id, compra_id, destino)
    select p.clave, p.evento_id, p.tipo, p.canal, p.cupo_id, p.compra_id, p.destino from privado.bol_por_enviar() p
      where p.canal = any(p_canales) and (p.canal <> 'whatsapp' or cardinality(p_solo) = 0 or p.destino = any(p_solo)) on conflict (clave) do nothing;
  -- Cambió la persona, el dato o se apagó el evento antes de salir: ya no se manda
  delete from bol_envios b where b.estado = 'pendiente' and not exists (select 1 from privado.bol_por_enviar() p where p.clave = b.clave);
  with t as (select id from bol_envios where canal = any(p_canales) and (canal <> 'whatsapp' or cardinality(p_solo) = 0 or destino = any(p_solo))
      and ((estado = 'pendiente' and (intentos = 0 or actualizado < now() - intentos * interval '5 minutes')) or (estado = 'enviando' and intentos < 3 and actualizado < now() - interval '10 minutes'))
      order by creado limit least(p_max, 200) for update skip locked),
    u as (update bol_envios b set estado = 'enviando', intentos = intentos + 1, actualizado = now() from t where b.id = t.id returning b.*)
  select coalesce(jsonb_agg(jsonb_build_object('id', u.id, 'clave', u.clave, 'tipo', u.tipo, 'canal', u.canal, 'destino', u.destino, 'nombre', coalesce(k.nombre, c.titular), 'evento', e.nombre,
      'inicio', e.inicio, 'dias', e.dias, 'lugar', e.lugar, 'arte', e.arte, 'enlace', k.enlace, 'qr', k.qr, 'cantidad', (select count(*) from bol_cupos where compra_id = u.compra_id))), '[]') into v
    from u join bol_eventos e on e.id = u.evento_id left join bol_cupos k on k.id = u.cupo_id left join bol_compras c on c.id = u.compra_id;
  return v;
end $$;
-- p_despues: el proveedor pidió esperar (límite del día); no gasta intento. Un error se reintenta hasta 3 veces.
create function public.bol_envios_listo(p_id uuid, p_ref text, p_error text, p_despues boolean default false) returns void
language sql security definer set search_path = public as $$
  update bol_envios set ref = coalesce(p_ref, ref), error = p_error, actualizado = now(), intentos = intentos - case when p_despues then 1 else 0 end,
    estado = case when p_error is null then 'enviado' when p_despues or intentos < 3 then 'pendiente' else 'error' end where id = p_id;
$$;
create function public.bol_reintentar(p_evento text) returns jsonb language plpgsql security definer set search_path = public as $$
declare n int;
begin
  perform privado.bol_exige(p_evento);
  update bol_envios v set estado = 'pendiente', intentos = 0, error = null, ref = null, actualizado = now() where v.evento_id = p_evento
    and (v.estado = 'error' or (v.canal = 'whatsapp' and exists (select 1 from wa_envios w where w.wamid = v.ref and w.estado = 'failed')));
  get diagnostics n = row_count;
  return jsonb_build_object('envios', n);
end $$;

-- ---------- permisos ----------
do $$ declare f regprocedure; begin
  for f in select p.oid::regprocedure from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname in ('public','privado') and p.proname like 'bol\_%' loop
    execute format('revoke execute on function %s from public, anon, authenticated', f);
  end loop;
end $$;
grant execute on function public.bol_evento(text), public.bol_pedir(text, text, text, text, integer, text, text, boolean), public.bol_reclamar(text, text, integer, timestamp, text, text, text, text),
  public.bol_entrar(text, text), public.bol_salir(text), public.bol_mis_compras(text), public.bol_invitacion(text), public.bol_crear_cuenta(text, text, text, text), public.bol_subir_comprobante(text, text),
  public.bol_compra(text), public.bol_cupo_accion(text, integer, text, jsonb), public.bol_cupo(text), public.bol_llenar(text, jsonb),
  public.bol_puerta(text), public.bol_ingresar(text, text, timestamptz), public.bol_deshacer(text, text) to anon, authenticated;
grant execute on function public.bol_equipo(text), public.bol_mis_eventos(), public.bol_evento_guardar(jsonb), public.bol_emitir(text), public.bol_resolver(uuid, uuid),
  public.bol_vincular(text, text, uuid), public.bol_puerta_guardar(text, text, uuid, boolean), public.bol_comprobante(uuid), public.bol_rechazar(uuid, text, boolean), public.bol_invitar(uuid), public.bol_cargar(text, jsonb, jsonb), public.bol_cargar_prerregistro(text, jsonb), public.bol_reintentar(text) to authenticated;
grant execute on function public.bol_avisos(text, jsonb), public.bol_hojas(), public.bol_hoja_leida(text, jsonb, jsonb, text), public.bol_envios_tomar(text[], text[], integer), public.bol_envios_listo(uuid, text, text, boolean) to service_role;
