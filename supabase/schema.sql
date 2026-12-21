-- Cascarín · esquema de Supabase (Postgres + RLS)
-- Ejecutar entero en el editor SQL de Supabase. Es idempotente en lo posible:
-- se puede volver a ejecutar sin romper lo ya creado.
-- La clave anon es pública; la seguridad la dan estas políticas RLS.
-- NUNCA uses la clave service_role en el navegador.

create extension if not exists pgcrypto;

-- ── Partida sincronizada por usuario ────────────────────────────────────────
create table if not exists public.game_saves (
  user_id    uuid primary key references auth.users (id) on delete cascade,
  state      jsonb not null,
  version    integer not null default 1,
  updated_at timestamptz not null default now()
);

-- ── Perfil público opcional (sin correos, solo apodo y foto de la mascota) ──
create table if not exists public.profiles (
  id           uuid primary key references auth.users (id) on delete cascade,
  nickname     text not null default 'Jugador' check (char_length(nickname) <= 24),
  is_public    boolean not null default false,
  pet_snapshot jsonb not null default '{}'::jsonb,
  updated_at   timestamptz not null default now()
);

-- ── Registro de visitas ─────────────────────────────────────────────────────
create table if not exists public.visits (
  id         bigint generated always as identity primary key,
  visitor_id uuid not null references auth.users (id) on delete cascade,
  host_id    uuid not null references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  check (visitor_id <> host_id)
);
create index if not exists visits_host_idx on public.visits (host_id, created_at desc);

-- ── Caricias con enfriamiento diario (una por visitante y anfitrión) ───────
create table if not exists public.caresses (
  visitor_id uuid not null references auth.users (id) on delete cascade,
  host_id    uuid not null references auth.users (id) on delete cascade,
  day        date not null default (now() at time zone 'Europe/Madrid')::date,
  created_at timestamptz not null default now(),
  primary key (visitor_id, host_id, day),
  check (visitor_id <> host_id)
);

-- ── updated_at automático ───────────────────────────────────────────────────
create or replace function public.touch_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

drop trigger if exists game_saves_touch on public.game_saves;
create trigger game_saves_touch before update on public.game_saves
  for each row execute function public.touch_updated_at();

drop trigger if exists profiles_touch on public.profiles;
create trigger profiles_touch before update on public.profiles
  for each row execute function public.touch_updated_at();

-- ── RLS ─────────────────────────────────────────────────────────────────────
alter table public.game_saves enable row level security;
alter table public.profiles   enable row level security;
alter table public.visits     enable row level security;
alter table public.caresses   enable row level security;

-- Partida: cada quien solo ve y toca la suya.
drop policy if exists "partida propia: leer"   on public.game_saves;
drop policy if exists "partida propia: crear"  on public.game_saves;
drop policy if exists "partida propia: editar" on public.game_saves;
create policy "partida propia: leer"   on public.game_saves
  for select using (auth.uid() = user_id);
create policy "partida propia: crear"  on public.game_saves
  for insert with check (auth.uid() = user_id);
create policy "partida propia: editar" on public.game_saves
  for update using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- Perfiles: los públicos se ven; el propio siempre; solo se edita el propio.
drop policy if exists "perfiles: leer públicos o propio" on public.profiles;
drop policy if exists "perfiles: crear propio"           on public.profiles;
drop policy if exists "perfiles: editar propio"          on public.profiles;
create policy "perfiles: leer públicos o propio" on public.profiles
  for select using (is_public or auth.uid() = id);
create policy "perfiles: crear propio" on public.profiles
  for insert with check (auth.uid() = id);
create policy "perfiles: editar propio" on public.profiles
  for update using (auth.uid() = id) with check (auth.uid() = id);

-- Visitas y caricias: sin acceso directo de escritura desde el cliente;
-- solo se crean mediante las funciones RPC de abajo. Cada quien puede leer
-- las que ha hecho o recibido.
drop policy if exists "visitas: leer propias"   on public.visits;
drop policy if exists "caricias: leer propias"  on public.caresses;
create policy "visitas: leer propias" on public.visits
  for select using (auth.uid() = visitor_id or auth.uid() = host_id);
create policy "caricias: leer propias" on public.caresses
  for select using (auth.uid() = visitor_id or auth.uid() = host_id);

-- ════════════════════════════════════════════════════════════════════════════
-- B1 · Casa escaparate + social mínimo (código de amigo, moderación,
-- pegatinas, regalos, visitas útiles, bloqueos y denuncias)
-- Sin texto libre entre jugadores y sin correos: todo gesto es un id de una
-- lista cerrada. Pegatinas permitidas (8): sello-brote, sello-sol,
-- sello-corazon, sello-estrella, sello-flor, sello-luna, sello-arcoiris,
-- sello-hoja. Regalos permitidos (8): ramito, galleta-casera, concha,
-- piedra-pintada, tarrito-miel, pluma, semilla-sorpresa, postal. Deben coincidir
-- con js/storage.js (STICKER_IDS/GIFT_IDS) y con el catálogo del cliente.
-- Los topes diarios se aplican aquí, en servidor, por fecha Europe/Madrid.
-- ════════════════════════════════════════════════════════════════════════════

-- Día actual en Europe/Madrid (la referencia de todos los topes diarios).
create or replace function public.social_today()
returns date
language sql
stable
set search_path = public
as $$ select (now() at time zone 'Europe/Madrid')::date $$;

-- ── Código de amigo CAS-XXXX en profiles ────────────────────────────────────
-- Alfabeto sin caracteres confusos (sin I, O, 0 ni 1, igual que
-- logic.js): 32 símbolos, 32^4 ≈ 1.048.000 códigos. El código es
-- inmutable una vez asignado: si el cliente manda uno inválido o ya usado por otra persona, el servidor genera
-- otro y pushProfile lee el definitivo para que el cliente lo adopte.
alter table public.profiles add column if not exists friend_code text;

create unique index if not exists profiles_friend_code_uidx
  on public.profiles (friend_code);

do $$
begin
  if not exists (select 1 from pg_constraint
                 where conname = 'profiles_friend_code_formato'
                   and conrelid = 'public.profiles'::regclass) then
    alter table public.profiles
      add constraint profiles_friend_code_formato
      check (friend_code is null
             or friend_code ~ '^CAS-[ABCDEFGHJKLMNPQRSTUVWXYZ23456789]{4}$');
  end if;
end;
$$;

create or replace function public.generate_friend_code()
returns text
language plpgsql
volatile
set search_path = public
as $$
declare
  alphabet constant text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  code text;
  i integer;
begin
  loop
    code := 'CAS-';
    for i in 1..4 loop
      code := code || substr(alphabet, 1 + floor(random() * length(alphabet))::integer, 1);
    end loop;
    -- Reintento ante colisión con un código ya asignado.
    exit when not exists (select 1 from public.profiles where friend_code = code);
  end loop;
  return code;
end;
$$;

create or replace function public.profiles_assign_friend_code()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if tg_op = 'UPDATE' and old.friend_code is not null then
    new.friend_code := old.friend_code;  -- inmutable una vez asignado
    return new;
  end if;
  new.friend_code := upper(trim(coalesce(new.friend_code, '')));
  if new.friend_code !~ '^CAS-[ABCDEFGHJKLMNPQRSTUVWXYZ23456789]{4}$'
     or exists (select 1 from public.profiles
                where friend_code = new.friend_code and id <> new.id) then
    new.friend_code := public.generate_friend_code();
  end if;
  return new;
end;
$$;

drop trigger if exists profiles_assign_friend_code on public.profiles;
create trigger profiles_assign_friend_code
  before insert or update on public.profiles
  for each row execute function public.profiles_assign_friend_code();

-- Relleno de perfiles existentes sin código (idempotente: solo toca nulos).
do $$
declare
  r record;
begin
  for r in select id from public.profiles where friend_code is null loop
    update public.profiles
       set friend_code = public.generate_friend_code()
     where id = r.id;
  end loop;
end;
$$;

-- ── Moderación de apodos en servidor ────────────────────────────────────────
-- Comparable a la del cliente (validateNickname): 3-24 caracteres, sin
-- enlaces ni @, y lista de palabras vetadas en castellano comparando sin
-- acentos, sin símbolos y con leetspeak básico (put4 -> puta). Se compara
-- por palabra (igual o prefijo) para no vetar «computadora» por «puta», más
-- la forma compacta exacta para cazar «p u t a».
create or replace function public.normalize_for_moderation(txt text)
returns text
language sql
immutable
set search_path = public
as $$
  select translate(
           translate(lower(coalesce(txt, '')),
                     'áàäâéèëêíìïîóòöôúùüûñçýÿ',
                     'aaaaeeeeiiiioooouuuuncyy'),
           '013457@$', 'oieastas')
$$;

create or replace function public.profiles_guard_nickname()
returns trigger
language plpgsql
set search_path = public
as $$
declare
  banned constant text[] := array[
    'puta', 'puto', 'putero', 'mierda', 'joder', 'jodido', 'cabron',
    'cojones', 'polla', 'gilipollas', 'imbecil', 'idiota', 'estupid',
    'maricon', 'marica', 'bollera', 'subnormal', 'retrasado', 'retrasada',
    'zorra', 'zorron', 'perra', 'mamon', 'capullo', 'escoria', 'hdp',
    'hostia', 'follar', 'porno', 'xxx', 'sexo', 'violador', 'pedofilo',
    'nazi', 'hitler',
    -- Suplantación: nadie se hace pasar por el equipo ni por el juego.
    'admin', 'moderador', 'oficial', 'soporte', 'cascarin'
  ];
  norm text;
  token text;
  word text;
begin
  new.nickname := trim(coalesce(new.nickname, ''));
  if char_length(new.nickname) < 3 or char_length(new.nickname) > 24 then
    raise exception 'El apodo debe tener entre 3 y 24 caracteres.'
      using errcode = '23514';
  end if;
  if lower(new.nickname) ~
     '(https?\M|www\.|@|[a-z0-9-]+\.(com|es|net|org|io|gg|me|tv|info|xyz|online|site|app|dev|co|eu|cat|gal|eus)\M)' then
    raise exception 'El apodo no puede contener enlaces ni arrobas.'
      using errcode = '23514';
  end if;
  norm := public.normalize_for_moderation(new.nickname);
  foreach word in array banned loop
    if regexp_replace(norm, '[^a-z]', '', 'g') = word then
      raise exception 'Ese apodo no está permitido. Prueba con otro.'
        using errcode = '23514';
    end if;
    for token in select t from regexp_split_to_table(norm, '[^a-z]+') as t
                 where t <> '' loop
      if token = word or token like word || '%' then
        raise exception 'Ese apodo no está permitido. Prueba con otro.'
          using errcode = '23514';
      end if;
    end loop;
  end loop;
  return new;
end;
$$;

-- En UPDATE solo se valida si el apodo cambia: así el relleno de friend_code
-- y otros guardados no rompen perfiles antiguos con apodos ya aceptados.
drop trigger if exists profiles_guard_nickname_insert on public.profiles;
create trigger profiles_guard_nickname_insert
  before insert on public.profiles
  for each row execute function public.profiles_guard_nickname();
drop trigger if exists profiles_guard_nickname_update on public.profiles;
create trigger profiles_guard_nickname_update
  before update on public.profiles
  for each row when (new.nickname is distinct from old.nickname)
  execute function public.profiles_guard_nickname();

-- ── Tablas sociales B1 ──────────────────────────────────────────────────────
-- Una fila por visitante+anfitrión+día: la clave primaria ES el tope.
create table if not exists public.stickers (
  visitor_id uuid not null references auth.users (id) on delete cascade,
  host_id    uuid not null references auth.users (id) on delete cascade,
  day        date not null default (now() at time zone 'Europe/Madrid')::date,
  sticker_id text not null check (sticker_id in
    ('sello-brote', 'sello-sol', 'sello-corazon', 'sello-estrella', 'sello-flor', 'sello-luna', 'sello-arcoiris', 'sello-hoja')),
  created_at timestamptz not null default now(),
  primary key (visitor_id, host_id, day),
  check (visitor_id <> host_id)
);
create index if not exists stickers_host_day_idx
  on public.stickers (host_id, day desc);

create table if not exists public.gifts (
  visitor_id uuid not null references auth.users (id) on delete cascade,
  host_id    uuid not null references auth.users (id) on delete cascade,
  day        date not null default (now() at time zone 'Europe/Madrid')::date,
  gift_id    text not null check (gift_id in
    ('ramito', 'galleta-casera', 'concha', 'piedra-pintada', 'tarrito-miel', 'pluma', 'semilla-sorpresa', 'postal')),
  created_at timestamptz not null default now(),
  primary key (visitor_id, host_id, day),
  check (visitor_id <> host_id)
);
create index if not exists gifts_host_day_idx
  on public.gifts (host_id, day desc);
create index if not exists gifts_visitor_day_idx
  on public.gifts (visitor_id, day desc);

create table if not exists public.useful_visits (
  visitor_id uuid not null references auth.users (id) on delete cascade,
  host_id    uuid not null references auth.users (id) on delete cascade,
  day        date not null default (now() at time zone 'Europe/Madrid')::date,
  kind       text not null check (kind in ('regar', 'snack')),
  rewarded   boolean not null default false,
  created_at timestamptz not null default now(),
  primary key (visitor_id, host_id, day),
  check (visitor_id <> host_id)
);
create index if not exists useful_visits_host_day_idx
  on public.useful_visits (host_id, day desc);
create index if not exists useful_visits_visitor_day_idx
  on public.useful_visits (visitor_id, day desc);

create table if not exists public.blocks (
  blocker_id uuid not null references auth.users (id) on delete cascade,
  blocked_id uuid not null references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (blocker_id, blocked_id),
  check (blocker_id <> blocked_id)
);
create index if not exists blocks_blocked_idx
  on public.blocks (blocked_id);

create table if not exists public.reports (
  id          bigint generated always as identity primary key,
  reporter_id uuid not null references auth.users (id) on delete cascade,
  reported_id uuid not null references auth.users (id) on delete cascade,
  reason      text not null check (reason in ('apodo', 'comportamiento', 'otro')),
  day         date not null default (now() at time zone 'Europe/Madrid')::date,
  created_at  timestamptz not null default now(),
  unique (reporter_id, reported_id, day),
  check (reporter_id <> reported_id)
);
create index if not exists reports_reported_day_idx
  on public.reports (reported_id, day desc);

-- Índices para los topes diarios de visitas y caricias ya existentes.
create index if not exists visits_visitor_idx
  on public.visits (visitor_id, created_at desc);
create index if not exists caresses_host_day_idx
  on public.caresses (host_id, day desc);
create index if not exists caresses_visitor_day_idx
  on public.caresses (visitor_id, day desc);

-- ── RLS social: sin escritura directa; lectura solo de filas propias ───────
alter table public.stickers      enable row level security;
alter table public.gifts         enable row level security;
alter table public.useful_visits enable row level security;
alter table public.blocks        enable row level security;
alter table public.reports       enable row level security;

drop policy if exists "pegatinas: leer propias"      on public.stickers;
drop policy if exists "regalos: leer propios"        on public.gifts;
drop policy if exists "visitas útiles: leer propias" on public.useful_visits;
drop policy if exists "bloqueos: leer propios"       on public.blocks;
drop policy if exists "denuncias: leer propias"      on public.reports;
create policy "pegatinas: leer propias" on public.stickers
  for select using (auth.uid() = visitor_id or auth.uid() = host_id);
create policy "regalos: leer propios" on public.gifts
  for select using (auth.uid() = visitor_id or auth.uid() = host_id);
create policy "visitas útiles: leer propias" on public.useful_visits
  for select using (auth.uid() = visitor_id or auth.uid() = host_id);
-- Bloqueos y denuncias: solo quien los hizo; la otra parte no los ve.
create policy "bloqueos: leer propios" on public.blocks
  for select using (auth.uid() = blocker_id);
create policy "denuncias: leer propias" on public.reports
  for select using (auth.uid() = reporter_id);

-- Sin políticas de escritura y además sin privilegio de escritura: el cliente
-- solo puede escribir a través de las RPC SECURITY DEFINER de abajo.
revoke insert, update, delete on public.stickers, public.gifts,
  public.useful_visits, public.blocks, public.reports,
  public.visits, public.caresses from anon, authenticated;
grant select on public.stickers, public.gifts, public.useful_visits,
  public.blocks, public.reports, public.visits, public.caresses
  to authenticated;

-- ── Ayudantes internos de las RPC (no ejecutables por el cliente) ───────────
create or replace function public.is_blocked_either(a uuid, b uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.blocks
    where (blocker_id = a and blocked_id = b)
       or (blocker_id = b and blocked_id = a)
  )
$$;

-- Devuelve el motivo de rechazo o null si se puede interactuar con target.
-- «no-disponible» cubre perfil privado/inexistente y bloqueo en cualquier
-- sentido, sin revelar cuál de las dos cosas pasa.
create or replace function public.social_guard(target uuid)
returns text
language plpgsql
stable
security definer
set search_path = public
as $$
begin
  if auth.uid() is null then return 'sin-sesion'; end if;
  if target is null or target = auth.uid() then return 'uno-mismo'; end if;
  if not exists (select 1 from public.profiles
                 where id = target and is_public) then
    return 'no-disponible';
  end if;
  if public.is_blocked_either(auth.uid(), target) then
    return 'no-disponible';
  end if;
  return null;
end;
$$;

revoke all on function public.social_today()                from public, anon, authenticated;
revoke all on function public.generate_friend_code()        from public, anon, authenticated;
revoke all on function public.normalize_for_moderation(text) from public, anon, authenticated;
revoke all on function public.is_blocked_either(uuid, uuid) from public, anon, authenticated;
revoke all on function public.social_guard(uuid)            from public, anon, authenticated;

-- ── RPC seguras para acciones sobre mascotas ajenas ─────────────────────────
-- SECURITY DEFINER con comprobaciones: el visitante nunca escribe en la
-- partida del anfitrión; solo se registra la visita/caricia.

-- Visitar: con bloqueo en cualquier sentido se rechaza igual que un perfil
-- privado. Antispam: máximo 30 visitas REGISTRADAS al día por visitante;
-- pasado el tope la visita visual sigue funcionando (ok=true) pero no se
-- inserta fila y se avisa con recorded=false, para no romper la pantalla.
create or replace function public.visit_pet(target uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  host public.profiles%rowtype;
  today date := public.social_today();
  recorded_today integer;
begin
  if auth.uid() is null then
    raise exception 'Hay que entrar con Google para visitar.';
  end if;
  if target = auth.uid() then
    raise exception 'No puedes visitarte a ti mismo.';
  end if;
  select * into host from public.profiles where id = target and is_public;
  if not found or public.is_blocked_either(auth.uid(), target) then
    raise exception 'Ese cascarín no recibe visitas.';
  end if;
  -- Cerrojo por visitante: el conteo y la inserción no se pisan entre
  -- peticiones simultáneas del mismo jugador.
  perform pg_advisory_xact_lock(hashtext('visitas:' || auth.uid()::text));
  select count(*) into recorded_today from public.visits
   where visitor_id = auth.uid()
     and (created_at at time zone 'Europe/Madrid')::date = today;
  if recorded_today >= 30 then
    return jsonb_build_object('ok', true, 'recorded', false,
                              'reason', 'tope-dia',
                              'nickname', host.nickname,
                              'pet_snapshot', host.pet_snapshot);
  end if;
  insert into public.visits (visitor_id, host_id) values (auth.uid(), target);
  return jsonb_build_object('ok', true, 'recorded', true,
                            'nickname', host.nickname,
                            'pet_snapshot', host.pet_snapshot);
end;
$$;

-- Caricia: 1 por anfitrión y día y máximo 10 caricias al día en total.
-- Los rechazos vuelven como {ok:false, reason} (ya-hoy / tope-dia /
-- no-disponible / uno-mismo); storage.js los traduce a mensajes.
create or replace function public.give_caress(target uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  today date := public.social_today();
  guard text;
  sent_today integer;
  inserted integer;
begin
  guard := public.social_guard(target);
  if guard is not null then
    return jsonb_build_object('ok', false, 'reason', guard);
  end if;
  perform pg_advisory_xact_lock(hashtext('caricias:' || auth.uid()::text));
  if exists (select 1 from public.caresses
             where visitor_id = auth.uid() and host_id = target and day = today) then
    return jsonb_build_object('ok', false, 'reason', 'ya-hoy');
  end if;
  select count(*) into sent_today from public.caresses
   where visitor_id = auth.uid() and day = today;
  if sent_today >= 10 then
    return jsonb_build_object('ok', false, 'reason', 'tope-dia');
  end if;
  insert into public.caresses (visitor_id, host_id, day)
  values (auth.uid(), target, today)
  on conflict (visitor_id, host_id, day) do nothing;
  get diagnostics inserted = row_count;
  if inserted = 0 then
    return jsonb_build_object('ok', false, 'reason', 'ya-hoy');
  end if;
  return jsonb_build_object('ok', true);
end;
$$;

revoke all on function public.visit_pet(uuid)   from public;
revoke all on function public.give_caress(uuid) from public;
grant execute on function public.visit_pet(uuid)   to authenticated;
grant execute on function public.give_caress(uuid) to authenticated;

-- Resumen de visitas recibidas (para futuras pantallas de «te han visitado»).
create or replace function public.my_visit_summary()
returns jsonb
language sql
security definer
set search_path = public
stable
as $$
  select jsonb_build_object(
    'visits',   (select count(*) from public.visits   where host_id = auth.uid()),
    'caresses', (select count(*) from public.caresses where host_id = auth.uid())
  );
$$;
revoke all on function public.my_visit_summary() from public;
grant execute on function public.my_visit_summary() to authenticated;

-- ── RPC sociales B1 ─────────────────────────────────────────────────────────
-- Todas SECURITY DEFINER con search_path fijo; el visitante nunca escribe en
-- la partida ni en el perfil del anfitrión, solo se registra el gesto.
-- Motivos de rechazo (reason): sin-sesion, uno-mismo, no-disponible
-- (privado o bloqueo, sin distinguir), no-permitido (id fuera de la lista),
-- ya-hoy (ya hubo gesto a ese anfitrión hoy) y tope-dia (tope total diario).

-- Pegatina en el libro de visitas: 1 por anfitrión y día.
-- Ids permitidos: sello-brote, sello-sol, sello-corazon, sello-estrella,
-- sello-flor, sello-luna, sello-arcoiris, sello-hoja.
create or replace function public.leave_sticker(target uuid, sticker text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  guard text;
  inserted integer;
begin
  guard := public.social_guard(target);
  if guard is not null then
    return jsonb_build_object('ok', false, 'reason', guard);
  end if;
  if sticker is null or sticker not in ('sello-brote', 'sello-sol', 'sello-corazon', 'sello-estrella', 'sello-flor', 'sello-luna', 'sello-arcoiris', 'sello-hoja') then
    return jsonb_build_object('ok', false, 'reason', 'no-permitido');
  end if;
  insert into public.stickers (visitor_id, host_id, day, sticker_id)
  values (auth.uid(), target, public.social_today(), sticker)
  on conflict (visitor_id, host_id, day) do nothing;
  get diagnostics inserted = row_count;
  if inserted = 0 then
    return jsonb_build_object('ok', false, 'reason', 'ya-hoy');
  end if;
  return jsonb_build_object('ok', true);
end;
$$;

-- Regalo diario sin coste: 1 por anfitrión y día, máximo 5 enviados al día.
-- Ids permitidos: ramito, galleta-casera, concha, piedra-pintada,
-- tarrito-miel, pluma, semilla-sorpresa, postal.
create or replace function public.send_gift(target uuid, gift text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  guard text;
  today date := public.social_today();
  sent_today integer;
  inserted integer;
begin
  guard := public.social_guard(target);
  if guard is not null then
    return jsonb_build_object('ok', false, 'reason', guard);
  end if;
  if gift is null or gift not in ('ramito', 'galleta-casera', 'concha', 'piedra-pintada',
                  'tarrito-miel', 'pluma', 'semilla-sorpresa', 'postal') then
    return jsonb_build_object('ok', false, 'reason', 'no-permitido');
  end if;
  perform pg_advisory_xact_lock(hashtext('regalos:' || auth.uid()::text));
  if exists (select 1 from public.gifts
             where visitor_id = auth.uid() and host_id = target and day = today) then
    return jsonb_build_object('ok', false, 'reason', 'ya-hoy');
  end if;
  select count(*) into sent_today from public.gifts
   where visitor_id = auth.uid() and day = today;
  if sent_today >= 5 then
    return jsonb_build_object('ok', false, 'reason', 'tope-dia');
  end if;
  insert into public.gifts (visitor_id, host_id, day, gift_id)
  values (auth.uid(), target, today, gift)
  on conflict (visitor_id, host_id, day) do nothing;
  get diagnostics inserted = row_count;
  if inserted = 0 then
    return jsonb_build_object('ok', false, 'reason', 'ya-hoy');
  end if;
  return jsonb_build_object('ok', true);
end;
$$;

-- Visita útil (regar o dejar un snack): 1 por anfitrión y día. La recompensa
-- para el visitante solo cuenta en sus 3 primeras visitas útiles del día;
-- rewarded lo decide el servidor y el cliente no puede inflarlo.
create or replace function public.useful_visit(target uuid, kind text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  guard text;
  today date := public.social_today();
  done_today integer;
  gets_reward boolean;
  inserted integer;
begin
  guard := public.social_guard(target);
  if guard is not null then
    return jsonb_build_object('ok', false, 'reason', guard, 'rewarded', false);
  end if;
  if kind is null or kind not in ('regar', 'snack') then
    return jsonb_build_object('ok', false, 'reason', 'no-permitido',
                              'rewarded', false);
  end if;
  perform pg_advisory_xact_lock(hashtext('utiles:' || auth.uid()::text));
  if exists (select 1 from public.useful_visits
             where visitor_id = auth.uid() and host_id = target and day = today) then
    return jsonb_build_object('ok', false, 'reason', 'ya-hoy',
                              'rewarded', false);
  end if;
  select count(*) into done_today from public.useful_visits
   where visitor_id = auth.uid() and day = today;
  gets_reward := done_today < 3;
  insert into public.useful_visits (visitor_id, host_id, day, kind, rewarded)
  values (auth.uid(), target, today, kind, gets_reward)
  on conflict (visitor_id, host_id, day) do nothing;
  get diagnostics inserted = row_count;
  if inserted = 0 then
    return jsonb_build_object('ok', false, 'reason', 'ya-hoy',
                              'rewarded', false);
  end if;
  return jsonb_build_object('ok', true, 'rewarded', gets_reward);
end;
$$;

-- Bloquear/desbloquear: idempotentes. Se puede bloquear a quien tenga perfil
-- aunque ahora sea privado (p. ej. desde el libro de visitas). El bloqueo
-- corta en ambos sentidos: ni visitas, ni caricias, ni gestos, ni búsqueda
-- por código entre las dos cuentas.
create or replace function public.block_profile(target uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is null then
    return jsonb_build_object('ok', false, 'reason', 'sin-sesion');
  end if;
  if target is null or target = auth.uid() then
    return jsonb_build_object('ok', false, 'reason', 'uno-mismo');
  end if;
  if not exists (select 1 from public.profiles where id = target) then
    return jsonb_build_object('ok', false, 'reason', 'no-disponible');
  end if;
  insert into public.blocks (blocker_id, blocked_id)
  values (auth.uid(), target)
  on conflict (blocker_id, blocked_id) do nothing;
  return jsonb_build_object('ok', true);
end;
$$;

create or replace function public.unblock_profile(target uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is null then
    return jsonb_build_object('ok', false, 'reason', 'sin-sesion');
  end if;
  if target is null or target = auth.uid() then
    return jsonb_build_object('ok', false, 'reason', 'uno-mismo');
  end if;
  delete from public.blocks
   where blocker_id = auth.uid() and blocked_id = target;
  return jsonb_build_object('ok', true);
end;
$$;

-- Denunciar: motivo de lista cerrada, 1 por perfil y día. Sin texto libre.
create or replace function public.report_profile(target uuid, reason text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  inserted integer;
begin
  if auth.uid() is null then
    return jsonb_build_object('ok', false, 'reason', 'sin-sesion');
  end if;
  if target is null or target = auth.uid() then
    return jsonb_build_object('ok', false, 'reason', 'uno-mismo');
  end if;
  if reason is null or reason not in ('apodo', 'comportamiento', 'otro') then
    return jsonb_build_object('ok', false, 'reason', 'no-permitido');
  end if;
  if not exists (select 1 from public.profiles where id = target) then
    return jsonb_build_object('ok', false, 'reason', 'no-disponible');
  end if;
  insert into public.reports (reporter_id, reported_id, reason, day)
  values (auth.uid(), target, reason, public.social_today())
  on conflict (reporter_id, reported_id, day) do nothing;
  get diagnostics inserted = row_count;
  if inserted = 0 then
    return jsonb_build_object('ok', false, 'reason', 'ya-hoy');
  end if;
  return jsonb_build_object('ok', true);
end;
$$;

-- Libro de visitas propio: gestos recibidos hoy y en los 6 días anteriores,
-- máximo 30, del más reciente al más antiguo. Excluye a quien yo haya
-- bloqueado. Incluye visitor_id SOLO para poder bloquear/denunciar desde el
-- libro; nunca correos. El apodo se muestra aunque el visitante haya puesto
-- su perfil privado después de dejar el gesto (el gesto ya era público).
-- kind: pegatina | regalo | regar | snack | caricia; item: id o null.
create or replace function public.my_guestbook()
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  result jsonb;
begin
  if auth.uid() is null then
    return '[]'::jsonb;
  end if;
  select coalesce(jsonb_agg(entry order by entry_day desc, entry_at desc),
                  '[]'::jsonb)
    into result
  from (
    select jsonb_build_object(
             'visitor_id', g.visitor_id,
             'nickname', coalesce(p.nickname, 'Jugador'),
             'kind', g.kind,
             'item', g.item,
             'day', g.day
           ) as entry,
           g.day as entry_day,
           g.created_at as entry_at
    from (
      select visitor_id, 'pegatina'::text as kind, sticker_id as item,
             day, created_at
        from public.stickers where host_id = auth.uid()
      union all
      select visitor_id, 'regalo', gift_id, day, created_at
        from public.gifts where host_id = auth.uid()
      union all
      select visitor_id, kind, null, day, created_at
        from public.useful_visits where host_id = auth.uid()
      union all
      select visitor_id, 'caricia', null, day, created_at
        from public.caresses where host_id = auth.uid()
    ) g
    left join public.profiles p on p.id = g.visitor_id
    where g.day >= public.social_today() - 6
      and not exists (select 1 from public.blocks b
                      where b.blocker_id = auth.uid()
                        and b.blocked_id = g.visitor_id)
    order by g.day desc, g.created_at desc
    limit 30
  ) recent;
  return result;
end;
$$;

-- Buscar un perfil público por código de amigo. Búsqueda exacta (sin
-- listados ni comodines) y solo con sesión: no sirve para enumerar cuentas.
-- Acepta el código con o sin «CAS-», con espacios o en minúsculas. Devuelve
-- lo mismo que la lista de vecinos o null (también si hay bloqueo en algún
-- sentido o el perfil es privado). El código propio sí se devuelve, para
-- poder comprobar que funciona; visitarse a uno mismo sigue rechazado.
create or replace function public.find_by_code(code text)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  clean text;
  prof public.profiles%rowtype;
begin
  if auth.uid() is null then
    return null;
  end if;
  clean := regexp_replace(upper(coalesce(code, '')), '[^A-Z0-9]', '', 'g');
  if clean like 'CAS%' and length(clean) = 7 then
    clean := 'CAS-' || substr(clean, 4);
  elsif length(clean) = 4 then
    clean := 'CAS-' || clean;
  else
    return null;
  end if;
  select * into prof from public.profiles
   where friend_code = clean and is_public;
  if not found then
    return null;
  end if;
  if prof.id <> auth.uid() and public.is_blocked_either(auth.uid(), prof.id) then
    return null;
  end if;
  return jsonb_build_object(
    'id', prof.id,
    'nickname', prof.nickname,
    'friend_code', prof.friend_code,
    'pet_snapshot', prof.pet_snapshot
  );
end;
$$;

revoke all on function public.leave_sticker(uuid, text)  from public;
revoke all on function public.send_gift(uuid, text)      from public;
revoke all on function public.useful_visit(uuid, text)   from public;
revoke all on function public.block_profile(uuid)        from public;
revoke all on function public.unblock_profile(uuid)      from public;
revoke all on function public.report_profile(uuid, text) from public;
revoke all on function public.my_guestbook()             from public;
revoke all on function public.find_by_code(text)         from public;
grant execute on function public.leave_sticker(uuid, text)  to authenticated;
grant execute on function public.send_gift(uuid, text)      to authenticated;
grant execute on function public.useful_visit(uuid, text)   to authenticated;
grant execute on function public.block_profile(uuid)        to authenticated;
grant execute on function public.unblock_profile(uuid)      to authenticated;
grant execute on function public.report_profile(uuid, text) to authenticated;
grant execute on function public.my_guestbook()             to authenticated;
grant execute on function public.find_by_code(text)         to authenticated;

-- ── Pendiente de probar contra un proyecto Supabase real ────────────────────
-- Este archivo se revisó a mano, sin ejecutar contra Postgres. Antes de dar
-- lo social por bueno hay que, en un proyecto de pruebas:
-- 1. Ejecutar el SQL entero dos veces seguidas (idempotencia) y comprobar
--    que los perfiles antiguos reciben friend_code y que no se duplica.
-- 2. Con dos cuentas reales: apodo vetado/con enlace rechazado en servidor,
--    código de amigo generado y estable entre guardados, find_by_code con
--    código bueno/malo/privado, y que nunca aparece ningún correo.
-- 3. Gestos entre cuentas: pegatina/regalo/visita útil/caricia una vez por
--    anfitrión y día (segundo intento = ya-hoy), topes totales (5 regalos,
--    10 caricias, rewarded solo en 3 visitas útiles, 30 visitas registradas)
--    y que el cambio de día Europe/Madrid los reinicia.
-- 4. Bloqueo en ambos sentidos (visitar, gestos y búsqueda por código
--    cortados; libro de visitas sin el bloqueado), desbloqueo y denuncia
--    una vez por perfil y día.
-- 5. RLS: intentar insertar/actualizar/borrar directamente en stickers,
--    gifts, useful_visits, blocks y reports desde el cliente debe fallar, y
--    leer filas ajenas debe devolver vacío.
