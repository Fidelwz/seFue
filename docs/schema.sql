-- =====================================================================
-- SeFue — esquema Supabase
-- Postgres + PostGIS + RLS + RPC + Realtime + Storage + Cron
--
-- Aplicar por secciones vía Supabase MCP (apply_migration) o SQL Editor.
-- Secciones 1-8: núcleo (P0/P1). Sección 9: Storage (P2). Sección 10: Cron (P2).
-- Sección 11: operador. Sección 12: smoke test. Sección 13: reset de demo.
-- =====================================================================


-- ---------------------------------------------------------------------
-- 1. Extensiones y helpers
-- ---------------------------------------------------------------------
create extension if not exists postgis with schema extensions;

-- ¿El usuario actual es operador? (rol en app_metadata del JWT)
create or replace function public.es_operador()
returns boolean
language sql stable
set search_path = ''
as $$
  select coalesce(auth.jwt() -> 'app_metadata' ->> 'rol', '') = 'operador'
$$;


-- ---------------------------------------------------------------------
-- 2. Tablas
-- ---------------------------------------------------------------------

-- Zonas: dan nombre legible a los incidentes ("Soyapango" en vez de coordenadas)
create table public.zonas (
  id      smallint generated always as identity primary key,
  nombre  text not null,
  lat     double precision not null,
  lng     double precision not null,
  centro  geography(point, 4326)
          generated always as (st_setsrid(st_makepoint(lng, lat), 4326)::geography) stored
);
create index zonas_centro_idx on public.zonas using gist (centro);

-- Incidentes: agregación de reportes cercanos. Solo se escriben vía trigger/RPC.
create table public.incidentes (
  id                 bigint generated always as identity primary key,
  servicio           text not null check (servicio in ('agua','luz','internet')),
  estado             text not null default 'sospecha'
                     check (estado in ('sospecha','confirmado','en_atencion','resuelto','descartado')),
  zona_id            smallint references public.zonas,
  lat                double precision not null,   -- redondeado a ~100 m (privacidad)
  lng                double precision not null,
  centro             geography(point, 4326)
                     generated always as (st_setsrid(st_makepoint(lng, lat), 4326)::geography) stored,
  total_reportes     int not null default 1,
  votos_volvio       int not null default 0,
  votos_sigue        int not null default 0,
  iniciado_en        timestamptz not null default now(),
  ultimo_reporte_en  timestamptz not null default now(),
  confirmado_en      timestamptz,
  atendido_en        timestamptz,
  resuelto_en        timestamptz
);
create index incidentes_centro_idx on public.incidentes using gist (centro);
create index incidentes_servicio_estado_idx on public.incidentes (servicio, estado);

-- Reportes: un toque de un ciudadano. Ubicación exacta: solo dueño y operadores.
create table public.reportes (
  id            bigint generated always as identity primary key,
  user_id       uuid not null default auth.uid() references auth.users on delete cascade,
  servicio      text not null check (servicio in ('agua','luz','internet')),
  lat           double precision not null,
  lng           double precision not null,
  nota          text check (char_length(nota) <= 280),
  foto_path     text,
  precision_m   int check (precision_m >= 0),            -- margen GPS en metros; null si se eligió en mapa/zona
  origen        text not null default 'gps' check (origen in ('gps','mapa','zona')),
  incidente_id  bigint references public.incidentes on delete cascade,
  creado_en     timestamptz not null default now()
);
create index reportes_user_servicio_idx on public.reportes (user_id, servicio, creado_en desc);
create index reportes_incidente_idx on public.reportes (incidente_id);

-- Actualizaciones: timeline del incidente (sistema + operador)
create table public.actualizaciones (
  id            bigint generated always as identity primary key,
  incidente_id  bigint not null references public.incidentes on delete cascade,
  autor_id      uuid default auth.uid() references auth.users on delete set null,
  tipo          text not null default 'info'
                check (tipo in ('sistema','info','cuadrilla','resuelto','reabierto')),
  mensaje       text not null check (char_length(mensaje) between 1 and 500),
  creado_en     timestamptz not null default now()
);
create index actualizaciones_incidente_idx on public.actualizaciones (incidente_id, creado_en);

-- Verificaciones: "¿ya te volvió?" de quienes reportaron
create table public.verificaciones (
  incidente_id  bigint not null references public.incidentes on delete cascade,
  user_id       uuid not null default auth.uid() references auth.users on delete cascade,
  volvio        boolean not null,
  creado_en     timestamptz not null default now(),
  primary key (incidente_id, user_id)
);


-- ---------------------------------------------------------------------
-- 3. Trigger: agrupación espacial de reportes en incidentes
-- ---------------------------------------------------------------------
create or replace function public.agrupar_reporte()
returns trigger
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_pt    geography := st_setsrid(st_makepoint(new.lng, new.lat), 4326)::geography;
  v_inc   public.incidentes%rowtype;
  v_zona  smallint;
begin
  -- Anti-spam: 1 reporte por usuario y servicio cada 30 min (la simulación lo omite)
  if coalesce(current_setting('sefue.simulacion', true), '') <> 'on'
     and exists (
       select 1 from public.reportes
        where user_id = new.user_id
          and servicio = new.servicio
          and creado_en > now() - interval '30 minutes')
  then
    raise exception 'Ya reportaste este servicio hace poco' using errcode = 'P0001';
  end if;

  -- Serializa por servicio: evita incidentes duplicados si muchos reportan a la vez
  perform pg_advisory_xact_lock(hashtext('sefue:' || new.servicio));

  -- Incidente activo del mismo servicio a menos de 1.5 km
  select * into v_inc
    from public.incidentes
   where servicio = new.servicio
     and estado in ('sospecha','confirmado','en_atencion')
     and st_dwithin(centro, v_pt, 1500)
   order by st_distance(centro, v_pt)
   limit 1;

  if not found then
    select id into v_zona
      from public.zonas
     where st_dwithin(centro, v_pt, 5000)
     order by st_distance(centro, v_pt)
     limit 1;

    insert into public.incidentes (servicio, zona_id, lat, lng)
    values (new.servicio, v_zona, round(new.lat::numeric, 3), round(new.lng::numeric, 3))
    returning * into v_inc;
  else
    update public.incidentes
       set total_reportes    = total_reportes + 1,
           ultimo_reporte_en = now(),
           estado        = case when estado = 'sospecha' and total_reportes + 1 >= 3
                                then 'confirmado' else estado end,
           confirmado_en = case when estado = 'sospecha' and total_reportes + 1 >= 3
                                then now() else confirmado_en end
     where id = v_inc.id
    returning * into v_inc;

    if v_inc.estado = 'confirmado' and v_inc.total_reportes = 3 then
      insert into public.actualizaciones (incidente_id, autor_id, tipo, mensaje)
      values (v_inc.id, null, 'sistema',
              'Incidente confirmado: 3 vecinos reportaron a menos de 1.5 km.');
    end if;
  end if;

  new.incidente_id := v_inc.id;
  return new;
end $$;

create trigger trg_agrupar_reporte
before insert on public.reportes
for each row execute function public.agrupar_reporte();


-- ---------------------------------------------------------------------
-- 4. RPC de operador
-- ---------------------------------------------------------------------
create or replace function public.atender_incidente(
  p_id bigint,
  p_mensaje text default 'Cuadrilla asignada y en camino.'
)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.es_operador() then
    raise exception 'Solo operadores';
  end if;

  update public.incidentes
     set estado = 'en_atencion', atendido_en = now()
   where id = p_id and estado in ('sospecha','confirmado');
  if not found then
    raise exception 'Incidente no disponible para atender';
  end if;

  insert into public.actualizaciones (incidente_id, autor_id, tipo, mensaje)
  values (p_id, auth.uid(), 'cuadrilla', p_mensaje);
end $$;

create or replace function public.resolver_incidente(
  p_id bigint,
  p_mensaje text default 'Servicio restablecido. ¿Ya te volvió? Confírmalo.'
)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.es_operador() then
    raise exception 'Solo operadores';
  end if;

  update public.incidentes
     set estado = 'resuelto', resuelto_en = now(), votos_volvio = 0, votos_sigue = 0
   where id = p_id and estado in ('sospecha','confirmado','en_atencion');
  if not found then
    raise exception 'Incidente no disponible para resolver';
  end if;

  delete from public.verificaciones where incidente_id = p_id;  -- nueva ronda de verificación

  insert into public.actualizaciones (incidente_id, autor_id, tipo, mensaje)
  values (p_id, auth.uid(), 'resuelto', p_mensaje);
end $$;

-- Demo: siembra reportes en N focos alrededor de un centro (por defecto San Salvador)
create or replace function public.simular_tormenta(
  n int default 80,
  p_lat double precision default 13.69,
  p_lng double precision default -89.20,
  p_focos int default 6
)
returns int
language plpgsql
security definer
set search_path = public
as $$
declare
  v_insertados int;
begin
  if not public.es_operador() then
    raise exception 'Solo operadores';
  end if;

  perform set_config('sefue.simulacion', 'on', true);

  with focos as materialized (
    select (array['agua','luz','internet'])[1 + floor(random() * 3)::int] as servicio,
           p_lat + (random() - 0.5) * 0.10 as lat,
           p_lng + (random() - 0.5) * 0.14 as lng
      from generate_series(1, p_focos)
  )
  insert into public.reportes (user_id, servicio, lat, lng)
  select auth.uid(),
         f.servicio,
         f.lat + (random() - 0.5) * 0.012,
         f.lng + (random() - 0.5) * 0.012
    from focos f
   cross join generate_series(1, greatest(n / p_focos, 1));

  get diagnostics v_insertados = row_count;
  return v_insertados;
end $$;


-- ---------------------------------------------------------------------
-- 5. RPC ciudadano: verificación de resolución (puede reabrir)
-- ---------------------------------------------------------------------
create or replace function public.verificar_resolucion(p_id bigint, p_volvio boolean)
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  v_inc public.incidentes%rowtype;
begin
  if not exists (
    select 1 from public.reportes where incidente_id = p_id and user_id = auth.uid()
  ) then
    raise exception 'Solo quienes reportaron pueden verificar';
  end if;

  select * into v_inc from public.incidentes where id = p_id for update;
  if v_inc.estado <> 'resuelto' then
    raise exception 'El incidente no está marcado como resuelto';
  end if;

  insert into public.verificaciones (incidente_id, user_id, volvio)
  values (p_id, auth.uid(), p_volvio)
  on conflict (incidente_id, user_id)
  do update set volvio = excluded.volvio, creado_en = now();

  update public.incidentes
     set votos_volvio = (select count(*) from public.verificaciones
                          where incidente_id = p_id and volvio),
         votos_sigue  = (select count(*) from public.verificaciones
                          where incidente_id = p_id and not volvio)
   where id = p_id
  returning * into v_inc;

  if v_inc.votos_sigue >= 2 and v_inc.votos_sigue > v_inc.votos_volvio then
    update public.incidentes
       set estado = 'confirmado', resuelto_en = null
     where id = p_id;

    insert into public.actualizaciones (incidente_id, autor_id, tipo, mensaje)
    values (p_id, null, 'reabierto',
            format('Reabierto: %s vecinos dicen que el servicio sigue caído.', v_inc.votos_sigue));
    return 'reabierto';
  end if;

  return 'registrado';
end $$;


-- ---------------------------------------------------------------------
-- 6. Vista de métricas (KPIs del panel)
-- ---------------------------------------------------------------------
create or replace view public.metricas_servicio
with (security_invoker = true) as
select
  servicio,
  count(*) filter (where estado in ('sospecha','confirmado','en_atencion'))       as activos,
  count(*) filter (where estado = 'confirmado')                                    as confirmados,
  count(*) filter (where estado = 'en_atencion')                                   as en_atencion,
  count(*) filter (where estado = 'resuelto'
                     and resuelto_en > now() - interval '24 hours')                as resueltos_24h,
  coalesce(sum(total_reportes) filter (where estado <> 'descartado'), 0)::int      as reportes,
  round(extract(epoch from avg(resuelto_en - iniciado_en)
        filter (where estado = 'resuelto')) / 60)::int                             as mttr_min,
  round(extract(epoch from avg(confirmado_en - iniciado_en)
        filter (where confirmado_en is not null)))::int                            as seg_a_confirmar
from public.incidentes
group by servicio;


-- ---------------------------------------------------------------------
-- 7. RLS
-- ---------------------------------------------------------------------
alter table public.zonas           enable row level security;
alter table public.incidentes      enable row level security;
alter table public.reportes        enable row level security;
alter table public.actualizaciones enable row level security;
alter table public.verificaciones  enable row level security;

create policy "zonas: lectura pública"
  on public.zonas for select using (true);

-- incidentes: lectura pública; sin insert/update/delete directos (solo trigger y RPC)
create policy "incidentes: lectura pública"
  on public.incidentes for select using (true);

create policy "reportes: ver propios u operador"
  on public.reportes for select to authenticated
  using (user_id = (select auth.uid()) or (select public.es_operador()));

create policy "reportes: crear propio"
  on public.reportes for insert to authenticated
  with check (user_id = (select auth.uid()));

create policy "actualizaciones: lectura pública"
  on public.actualizaciones for select using (true);

create policy "actualizaciones: operador publica"
  on public.actualizaciones for insert to authenticated
  with check ((select public.es_operador()) and autor_id = (select auth.uid()));

-- verificaciones: escritura solo vía RPC verificar_resolucion
create policy "verificaciones: ver propias"
  on public.verificaciones for select to authenticated
  using (user_id = (select auth.uid()));


-- ---------------------------------------------------------------------
-- 8. Realtime + seed de zonas (San Salvador; re-sembrar si la sede es otra)
-- ---------------------------------------------------------------------
alter publication supabase_realtime add table public.incidentes, public.actualizaciones;

insert into public.zonas (nombre, lat, lng) values
  ('Centro Histórico',     13.6975, -89.1914),
  ('Col. Escalón',         13.7040, -89.2380),
  ('Col. San Benito',      13.6930, -89.2400),
  ('Col. Miramonte',       13.7090, -89.2200),
  ('Col. Flor Blanca',     13.7000, -89.2110),
  ('Col. Médica',          13.7080, -89.2010),
  ('Mejicanos',            13.7230, -89.2130),
  ('Cuscatancingo',        13.7300, -89.1830),
  ('Ayutuxtepeque',        13.7450, -89.2010),
  ('Ciudad Delgado',       13.7210, -89.1700),
  ('Soyapango',            13.7100, -89.1400),
  ('Ilopango',             13.7000, -89.1100),
  ('San Martín',           13.7370, -89.0560),
  ('San Marcos',           13.6590, -89.1830),
  ('Antiguo Cuscatlán',    13.6720, -89.2480),
  ('Santa Tecla',          13.6730, -89.2800),
  ('Apopa',                13.8070, -89.1790),
  ('Nejapa',               13.8140, -89.2310);


-- =====================================================================
-- SOLO SUPABASE (no corre en Postgres pelado)
-- =====================================================================

-- ---------------------------------------------------------------------
-- 9. Storage: fotos de evidencia (P2)
-- ---------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('evidencias', 'evidencias', true, 5242880,
        array['image/jpeg','image/png','image/webp'])
on conflict (id) do nothing;

-- Ruta obligatoria: {auth.uid()}/{archivo}
create policy "evidencias: subir en carpeta propia"
  on storage.objects for insert to authenticated
  with check (bucket_id = 'evidencias'
              and (storage.foldername(name))[1] = auth.uid()::text);


-- ---------------------------------------------------------------------
-- 10. Cron: descartar sospechas viejas (P2)
-- ---------------------------------------------------------------------
create extension if not exists pg_cron with schema pg_catalog;

select cron.schedule(
  'sefue-descartar-sospechas',
  '*/5 * * * *',
  $$ update public.incidentes
        set estado = 'descartado'
      where estado = 'sospecha'
        and ultimo_reporte_en < now() - interval '45 minutes' $$
);


-- ---------------------------------------------------------------------
-- 11. Operador (después de crearlo en Authentication > Users, "Auto Confirm")
--     Tras correr esto, el operador debe cerrar sesión y volver a entrar.
-- ---------------------------------------------------------------------
-- update auth.users
--    set raw_app_meta_data = coalesce(raw_app_meta_data, '{}'::jsonb) || '{"rol":"operador"}'
--  where email = 'operador@sefue.demo';


-- ---------------------------------------------------------------------
-- 12. Smoke test (esperado: 1 incidente, confirmado, 3 reportes, 1 actualización)
-- ---------------------------------------------------------------------
-- begin;
-- select set_config('sefue.simulacion', 'on', true);
-- insert into public.reportes (user_id, servicio, lat, lng)
-- select (select id from auth.users where email = 'operador@sefue.demo'),
--        'luz', 13.700 + g * 0.001, -89.220
--   from generate_series(1, 3) g;
-- select id, estado, total_reportes, zona_id from public.incidentes order by id desc limit 3;
-- select tipo, mensaje from public.actualizaciones order by id desc limit 3;
-- rollback;


-- ---------------------------------------------------------------------
-- 13. Reset antes de la demo
-- ---------------------------------------------------------------------
-- truncate public.verificaciones, public.actualizaciones, public.reportes, public.incidentes
--   restart identity cascade;
