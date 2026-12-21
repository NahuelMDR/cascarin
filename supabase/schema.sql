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

-- ════════════════════════════════════════════════════════════════════════════
-- B1.1 · Regalos reales entre jugadores + ayuda en visita
-- (bandeja de regalos con inventario, frases predefinidas y cuatro ayudas)
--
-- Qué añade sobre B1:
--  · enviar_regalo: regalar UNA decoración, semilla o comida, desde el
--    inventario propio o comprándola para regalar. Llega a la bandeja del
--    destinatario y solo entra en su inventario al aceptarlo
--    (aceptar_regalo). Máximo 3 regalos enviados al día y 1 por amigo y
--    día (fecha Europe/Madrid). El gesto efímero de B1 (send_gift, tabla
--    gifts, 5/día sin coste) se mantiene por compatibilidad; son topes
--    separados y el cliente decide si lo sigue mostrando.
--  · ayudar_en_visita: una ayuda al día por anfitrión entre regar_huerto,
--    snack, ordenar_rincon y jugar, con efecto pequeño y acotado sobre la
--    partida del anfitrión y recompensa al visitante (8 monedas, como en
--    logic.js) solo en sus 3 primeras ayudas del día, aplicada por el
--    servidor en la misma transacción que registra la ayuda: no se puede
--    reclamar dos veces. Comparte tabla y clave primaria con la visita
--    útil de B1 (useful_visit con regar/snack), así que un cliente viejo y
--    uno nuevo no pueden duplicar ayuda ni recompensa el mismo día con el
--    mismo anfitrión. useful_visit se queda tal cual por compatibilidad
--    (registra sin tocar partidas y su cliente suma la recompensa en
--    local); el cliente nuevo usa ayudar_en_visita y NO suma monedas por
--    su cuenta.
--
-- Contrato con el cliente (importante):
--  · Antes de enviar/aceptar/ayudar hay que sincronizar la partida
--    (pushRemote): el servidor descuenta y suma sobre la partida GUARDADA
--    en game_saves, no sobre lo que el cliente tenga sin subir.
--  · enviar_regalo, aceptar_regalo y ayudar_en_visita (cuando toca
--    recompensa) modifican la partida de quien llama, suben su version y
--    devuelven {partida, version_partida}: el cliente debe adoptar esa
--    partida (o hacer pullRemote) antes de seguir guardando, o su próximo
--    guardado chocará por versión. La ayuda también puede subir la
--    version del anfitrión si el efecto cambia algo; si el anfitrión
--    tenía progreso sin sincronizar, su guardado chocará y tendrá que
--    recargar: es el precio de tocar una partida JSONB ajena y por eso el
--    efecto solo se escribe si cambia de verdad.
--  · Sin texto libre: la frase es un id de lista cerrada (6, los de
--    GIFT_PHRASES en data.js): frase-carino, frase-suerte, frase-gracias,
--    frase-alegria, frase-pensando y frase-sin-motivo. El texto lo pone
--    el cliente; el servidor solo acepta el id.
--  · Comprar para regalar cobra el precio completo de catálogo de abajo,
--    sin oferta del día ni límite de stock de la tienda (el tope que
--    manda es el de 3 regalos/día). Los platos cocinados no se pueden
--    comprar para regalar (no están en la tienda): solo salen del
--    inventario. Las decoraciones iniciales de precio 0 no se pueden
--    regalar de ninguna manera, o serían infinitas y gratis (el cliente
--    garantiza que la inicial siempre está en el rincón).
--
-- Límites honestos frente a un cliente manipulado:
--  · La partida sigue siendo un JSONB que su dueño puede escribir (RLS de
--    game_saves). El servidor valida contra la partida guardada —que haya
--    inventario o monedas, topes, bloqueos, frases e ids de lista
--    cerrada— pero no puede distinguir unas monedas ganadas jugando de
--    unas escritas a mano en el JSONB. No hay economía autoritativa en
--    servidor; lo que sí es de servidor y no se puede saltar desde el
--    cliente es: topes diarios, 1 por amigo y día, bloqueos en ambos
--    sentidos, aceptar una sola vez, recompensa de ayuda una sola vez y
--    que nadie escribe directamente en la bandeja ni en partidas ajenas.
--  · El catálogo de ids y precios de abajo duplica js/data.js (DECOR,
--    CROPS, BASICS, SPECIALS y RECIPES). Si el cliente cambia un precio o
--    añade una pieza, hay que tocar también estas funciones o el servidor
--    rechazará/cobrará distinto que la tienda.
--  · Cuentas alternativas pueden farmear la recompensa de ayuda y los
--    regalos entre sí dentro de los topes por cuenta; el servidor no
--    puede saber que son la misma persona.
--
-- Dónde vive cada cosa en el JSONB (nombres reales de logic.js):
--  · decoracion → home.inventory[decorId] (cantidad de copias sin
--    colocar; lo colocado vive en home.placed y no se toca).
--  · semilla    → inventory.seeds[cropId].
--  · comida     → inventory.food / inventory.sweet (básicos),
--    inventory.specials[id] (pastel, zumo, galleta) o
--    inventory.dishes[id] (platos cocinados).
--  · monedas    → coins. Estadísticas → pet.stats (hunger, joy, energy,
--    hygiene). Huerto → garden[] con crop y wateredUntil en ms.
-- ════════════════════════════════════════════════════════════════════════════

-- ── Catálogo en servidor: ids válidos, precios y ruta en el JSONB ──────────
-- Ayudantes internos: el cliente no los ejecuta; solo los usan las RPC
-- SECURITY DEFINER de esta sección.

-- Frases predefinidas del regalo (lista cerrada, sin texto libre; los ids
-- de GIFT_PHRASES en js/data.js).
create or replace function public.frase_regalo_valida(p_frase text)
returns boolean
language sql
immutable
set search_path = public
as $$
  select coalesce(p_frase in (
    'frase-carino', 'frase-suerte', 'frase-gracias', 'frase-alegria',
    'frase-pensando', 'frase-sin-motivo'
  ), false)
$$;

-- Ids regalables por tipo. Decoración: las 33 piezas de DECOR en data.js.
-- Semilla: los 7 cultivos de CROPS. Comida: básicos food/sweet, especiales
-- de SPECIALS y platos de RECIPES (estos últimos solo desde inventario).
create or replace function public.item_regalo_valido(p_tipo text, p_item text)
returns boolean
language sql
immutable
set search_path = public
as $$
  select coalesce(case p_tipo
    when 'decoracion' then p_item in (
      'pared-crema', 'pared-menta', 'pared-atardecer', 'pared-noche',
      'suelo-madera', 'suelo-terracota', 'suelo-musgo', 'suelo-mosaico',
      'ventana-sol', 'ventana-lluvia', 'ventana-bosque', 'ventana-aurora',
      'mueble-banquito', 'mueble-sillon', 'mueble-estanteria',
      'mueble-escritorio',
      'lampara-pie', 'luz-velita', 'luz-lampara-papel', 'luz-guirnalda',
      'luz-farolito-luna',
      'planta-brote', 'planta-helecho', 'planta-flores', 'planta-olivo',
      'cuadro-hoja', 'cuadro-sol', 'cuadro-rio', 'cuadro-cometa',
      'alfombra-lana', 'alfombra-olas', 'alfombra-flores', 'alfombra-arcoiris'
    )
    when 'semilla' then p_item in (
      'lechuga', 'zanahoria', 'tomate', 'fresa', 'maiz', 'calabaza', 'seta'
    )
    when 'comida' then p_item in (
      'food', 'sweet', 'pastel', 'zumo', 'galleta',
      'ensalada', 'sopa', 'batido', 'tarta', 'salteado', 'banquete'
    )
    else false
  end, false)
$$;

-- Precio de compra para regalar (precio completo de data.js). Devuelve
-- null si no se puede comprar: plato cocinado o id desconocido. Las
-- decoraciones iniciales de precio 0 devuelven 0 y enviar_regalo las
-- rechaza siempre (gratis e infinitas: el normalize() del cliente
-- garantiza que la pieza inicial siempre está disponible, así que
-- regalarla la haría reaparecer y sería un farmeo de regalos; el
-- cliente tampoco las ofrece). La excepción es lampara-pie: viene
-- puesta de inicio pero tiene precio normal (45) para poder comprar
-- otra para otra habitación, y es regalable como cualquier pieza.
create or replace function public.precio_item_regalo(p_tipo text, p_item text)
returns integer
language sql
immutable
set search_path = public
as $$
  select case
    when p_tipo = 'decoracion' then case p_item
      when 'pared-crema' then 0       when 'pared-menta' then 40
      when 'pared-atardecer' then 60  when 'pared-noche' then 140
      when 'suelo-madera' then 0      when 'suelo-terracota' then 35
      when 'suelo-musgo' then 55      when 'suelo-mosaico' then 80
      when 'ventana-sol' then 0       when 'ventana-lluvia' then 45
      when 'ventana-bosque' then 65   when 'ventana-aurora' then 150
      when 'mueble-banquito' then 0   when 'mueble-sillon' then 75
      when 'mueble-estanteria' then 85 when 'mueble-escritorio' then 90
      when 'lampara-pie' then 45      when 'luz-velita' then 20
      when 'luz-lampara-papel' then 30
      when 'luz-guirnalda' then 50    when 'luz-farolito-luna' then 80
      when 'planta-brote' then 0      when 'planta-helecho' then 30
      when 'planta-flores' then 50    when 'planta-olivo' then 85
      when 'cuadro-hoja' then 0       when 'cuadro-sol' then 35
      when 'cuadro-rio' then 65       when 'cuadro-cometa' then 90
      when 'alfombra-olas' then 0     when 'alfombra-lana' then 30
      when 'alfombra-flores' then 55  when 'alfombra-arcoiris' then 85
      else null end
    when p_tipo = 'semilla' then case p_item
      when 'lechuga' then 4   when 'zanahoria' then 5  when 'tomate' then 6
      when 'fresa' then 8     when 'maiz' then 9       when 'calabaza' then 12
      when 'seta' then 16
      else null end
    when p_tipo = 'comida' then case p_item
      when 'food' then 8      when 'sweet' then 6
      when 'pastel' then 30   when 'zumo' then 22      when 'galleta' then 16
      else null end
    else null
  end
$$;

-- Ruta del objeto dentro del JSONB de la partida (ver cabecera).
create or replace function public.ruta_inventario_regalo(p_tipo text, p_item text)
returns text[]
language sql
immutable
set search_path = public
as $$
  select case
    when p_tipo = 'decoracion' then array['home', 'inventory', p_item]
    when p_tipo = 'semilla'    then array['inventory', 'seeds', p_item]
    when p_tipo = 'comida' and p_item in ('food', 'sweet')
      then array['inventory', p_item]
    when p_tipo = 'comida' and p_item in ('pastel', 'zumo', 'galleta')
      then array['inventory', 'specials', p_item]
    when p_tipo = 'comida'     then array['inventory', 'dishes', p_item]
    else null
  end
$$;

-- Número guardado en una ruta del JSONB; si falta o no es número (partida
-- antigua o manipulada), devuelve el valor por defecto en vez de romper.
create or replace function public.numero_estado(estado jsonb, ruta text[],
                                                defecto numeric)
returns numeric
language sql
immutable
set search_path = public
as $$
  select case when jsonb_typeof(estado #> ruta) = 'number'
              then (estado #>> ruta)::numeric
              else defecto end
$$;

-- Garantiza que cada tramo de la ruta sea un objeto (crea {} donde falte o
-- haya otra cosa), para que jsonb_set no falle con partidas antiguas a las
-- que aún les falte, p. ej., home.inventory.
create or replace function public.asegurar_rama(estado jsonb, ruta text[])
returns jsonb
language plpgsql
immutable
set search_path = public
as $$
declare
  i integer;
  parcial text[];
begin
  if jsonb_typeof(estado) is distinct from 'object' then
    estado := '{}'::jsonb;
  end if;
  for i in 1..coalesce(array_length(ruta, 1), 0) loop
    parcial := ruta[1:i];
    if jsonb_typeof(estado #> parcial) is distinct from 'object' then
      estado := jsonb_set(estado, parcial, '{}'::jsonb, true);
    end if;
  end loop;
  return estado;
end;
$$;

-- Mensaje en castellano para cada motivo de rechazo de esta sección (los
-- códigos sin-sesion/uno-mismo/no-disponible/ya-hoy/tope-dia/no-permitido
-- son los mismos que ya traduce storage.js).
create or replace function public.mensaje_motivo_social(motivo text)
returns text
language sql
immutable
set search_path = public
as $$
  select case motivo
    when 'sin-sesion' then 'Entra con Google para hacerlo de verdad.'
    when 'uno-mismo' then 'No puedes hacerlo contigo mismo.'
    when 'no-disponible' then 'Ese cascarín no recibe visitas ahora mismo.'
    when 'no-permitido' then 'Eso no está permitido.'
    when 'cantidad-no-valida' then 'Solo se puede regalar una cosa cada vez.'
    when 'no-se-puede-comprar'
      then 'Eso no se puede comprar para regalar; sale de tu inventario.'
    when 'sin-inventario' then 'No tienes eso en tu inventario.'
    when 'sin-monedas' then 'No tienes monedas suficientes para comprarlo.'
    when 'sin-partida'
      then 'Primero sincroniza tu partida y vuelve a intentarlo.'
    when 'ya-hoy' then 'Ya lo has hecho hoy con este cascarín. Vuelve mañana.'
    when 'tope-dia' then 'Ya has llegado al tope de hoy. Vuelve mañana.'
    when 'no-encontrado' then 'Ese regalo ya no está en tu bandeja.'
    when 'ya-aceptado' then 'Ese regalo ya lo habías aceptado.'
    when 'inventario-lleno' then 'Tu inventario está llenísimo de eso.'
    else 'No se pudo hacer. Inténtalo otra vez.'
  end
$$;

revoke all on function public.frase_regalo_valida(text)            from public, anon, authenticated;
revoke all on function public.item_regalo_valido(text, text)       from public, anon, authenticated;
revoke all on function public.precio_item_regalo(text, text)       from public, anon, authenticated;
revoke all on function public.ruta_inventario_regalo(text, text)   from public, anon, authenticated;
revoke all on function public.numero_estado(jsonb, text[], numeric) from public, anon, authenticated;
revoke all on function public.asegurar_rama(jsonb, text[])         from public, anon, authenticated;
revoke all on function public.mensaje_motivo_social(text)          from public, anon, authenticated;

-- ── Bandeja de regalos ──────────────────────────────────────────────────────
-- Una fila por regalo real. El índice único (remitente, destinatario, día)
-- ES el tope de 1 por amigo y día, aunque dos peticiones lleguen a la vez;
-- el tope de 3 enviados al día lo cuenta enviar_regalo bajo cerrojo.
-- cantidad es siempre 1 en B1.1 (la columna deja sitio a futuro sin
-- cambiar la firma, pero hoy el servidor rechaza otra cantidad).
create table if not exists public.bandeja_de_regalos (
  id              bigint generated always as identity primary key,
  remitente_id    uuid not null references auth.users (id) on delete cascade,
  destinatario_id uuid not null references auth.users (id) on delete cascade,
  tipo            text not null check (tipo in ('decoracion', 'semilla', 'comida')),
  item_id         text not null check (item_id ~ '^[a-z0-9-]+$'),
  cantidad        integer not null default 1 check (cantidad = 1),
  frase_id        text not null check (frase_id in (
    'frase-carino', 'frase-suerte', 'frase-gracias', 'frase-alegria',
    'frase-pensando', 'frase-sin-motivo')),
  comprado        boolean not null default false,
  estado          text not null default 'pendiente'
                    check (estado in ('pendiente', 'aceptado')),
  dia             date not null default (now() at time zone 'Europe/Madrid')::date,
  creado_en       timestamptz not null default now(),
  aceptado_en     timestamptz,
  check (remitente_id <> destinatario_id),
  check (estado = 'pendiente' or aceptado_en is not null)
);
create unique index if not exists bandeja_de_regalos_uno_por_amigo_dia
  on public.bandeja_de_regalos (remitente_id, destinatario_id, dia);
create index if not exists bandeja_de_regalos_destinatario_idx
  on public.bandeja_de_regalos (destinatario_id, estado, creado_en desc);
create index if not exists bandeja_de_regalos_remitente_dia_idx
  on public.bandeja_de_regalos (remitente_id, dia desc);

-- RLS: solo el destinatario lee los suyos; sin escritura directa de
-- clientes (ni insertar, ni aceptar a mano, ni borrar): todo pasa por las
-- RPC SECURITY DEFINER de abajo.
alter table public.bandeja_de_regalos enable row level security;
drop policy if exists "bandeja de regalos: leer propios" on public.bandeja_de_regalos;
create policy "bandeja de regalos: leer propios" on public.bandeja_de_regalos
  for select using (auth.uid() = destinatario_id);
revoke insert, update, delete on public.bandeja_de_regalos from anon, authenticated;
grant select on public.bandeja_de_regalos to authenticated;

-- ── RPC de regalos ──────────────────────────────────────────────────────────
-- Todas SECURITY DEFINER con search_path fijo y auth.uid() comprobado.
-- Devuelven {ok, motivo, mensaje, ...}: motivo es un código estable (o
-- null si ok) y mensaje el texto en castellano listo para enseñar.

-- Enviar un regalo real: descuenta del inventario del remitente dentro de
-- su JSONB (o cobra las monedas si comprado) e inserta en la bandeja del
-- destinatario, todo en una transacción con la fila de su partida
-- bloqueada (for update) para que dos envíos simultáneos no gasten dos
-- veces el mismo objeto ni las mismas monedas. Valida: sesión, perfil
-- público del destinatario y bloqueo en ambos sentidos (social_guard, sin
-- revelar cuál de las dos cosas pasa), cantidad 1, tipo+item y frase de
-- lista cerrada, topes 3/día y 1 por amigo/día (fecha Europe/Madrid) y
-- saldo o inventario suficientes según la partida guardada.
create or replace function public.enviar_regalo(
  destinatario uuid,
  tipo text,
  item_id text,
  cantidad integer,
  frase_id text,
  comprado boolean
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  yo uuid := auth.uid();
  hoy date := public.social_today();
  motivo text;
  precio integer;
  ruta text[];
  mi_estado jsonb;
  tengo numeric;
  monedas numeric;
  enviados integer;
  nuevo_id bigint;
  nueva_version integer;
begin
  if yo is null then
    return jsonb_build_object('ok', false, 'motivo', 'sin-sesion',
      'mensaje', public.mensaje_motivo_social('sin-sesion'));
  end if;
  motivo := public.social_guard(destinatario);
  if motivo is not null then
    return jsonb_build_object('ok', false, 'motivo', motivo,
      'mensaje', public.mensaje_motivo_social(motivo));
  end if;
  -- El cliente llama «decor» a la decoración; se guarda el nombre
  -- canónico «decoracion» y la bandeja siempre devuelve ese.
  if tipo = 'decor' then
    tipo := 'decoracion';
  end if;
  if cantidad is distinct from 1 then
    return jsonb_build_object('ok', false, 'motivo', 'cantidad-no-valida',
      'mensaje', public.mensaje_motivo_social('cantidad-no-valida'));
  end if;
  if not public.item_regalo_valido(tipo, item_id) then
    return jsonb_build_object('ok', false, 'motivo', 'no-permitido',
      'mensaje', 'Esa cosa no se puede regalar.');
  end if;
  if not public.frase_regalo_valida(frase_id) then
    return jsonb_build_object('ok', false, 'motivo', 'no-permitido',
      'mensaje', 'Elige una de las frases de la lista.');
  end if;
  comprado := coalesce(comprado, false);
  precio := public.precio_item_regalo(tipo, item_id);
  if tipo = 'decoracion' and precio = 0 then
    return jsonb_build_object('ok', false, 'motivo', 'no-permitido',
      'mensaje', 'La pieza inicial de tu rincón no se regala.');
  end if;
  if comprado and (precio is null or precio <= 0) then
    return jsonb_build_object('ok', false, 'motivo', 'no-se-puede-comprar',
      'mensaje', public.mensaje_motivo_social('no-se-puede-comprar'));
  end if;
  -- Cerrojo por remitente: conteo de topes e inserción no se pisan entre
  -- peticiones simultáneas del mismo jugador.
  perform pg_advisory_xact_lock(hashtext('bandeja-regalos:' || yo::text));
  if exists (select 1 from public.bandeja_de_regalos b
             where b.remitente_id = yo
               and b.destinatario_id = destinatario
               and b.dia = hoy) then
    return jsonb_build_object('ok', false, 'motivo', 'ya-hoy',
      'mensaje', 'Hoy ya le has regalado algo. Mañana podrás otra vez.');
  end if;
  select count(*) into enviados from public.bandeja_de_regalos b
   where b.remitente_id = yo and b.dia = hoy;
  if enviados >= 3 then
    return jsonb_build_object('ok', false, 'motivo', 'tope-dia',
      'mensaje', 'Hoy ya has enviado tus 3 regalos. Mañana, más.',
      'enviados_hoy', enviados, 'restantes_hoy', 0);
  end if;
  -- Partida del remitente bloqueada: el descuento y el alta en la bandeja
  -- van juntos o no va ninguno.
  select g.state into mi_estado
    from public.game_saves g
   where g.user_id = yo
     for update;
  if not found then
    return jsonb_build_object('ok', false, 'motivo', 'sin-partida',
      'mensaje', public.mensaje_motivo_social('sin-partida'));
  end if;
  ruta := public.ruta_inventario_regalo(tipo, item_id);
  mi_estado := public.asegurar_rama(
    mi_estado, ruta[1:array_length(ruta, 1) - 1]);
  if comprado then
    monedas := public.numero_estado(mi_estado, array['coins'], 0);
    if monedas < precio then
      return jsonb_build_object('ok', false, 'motivo', 'sin-monedas',
        'mensaje', public.mensaje_motivo_social('sin-monedas'),
        'precio', precio, 'monedas', monedas);
    end if;
    mi_estado := jsonb_set(mi_estado, array['coins'],
                           to_jsonb(monedas - precio), true);
  else
    tengo := floor(public.numero_estado(mi_estado, ruta, 0));
    if tengo < 1 then
      return jsonb_build_object('ok', false, 'motivo', 'sin-inventario',
        'mensaje', public.mensaje_motivo_social('sin-inventario'));
    end if;
    mi_estado := jsonb_set(mi_estado, ruta, to_jsonb(tengo - 1), true);
  end if;
  begin
    update public.game_saves g
       set state = mi_estado, version = g.version + 1
     where g.user_id = yo
     returning g.version into nueva_version;
    insert into public.bandeja_de_regalos
      (remitente_id, destinatario_id, tipo, item_id, cantidad, frase_id,
       comprado, dia)
    values (yo, destinatario, tipo, item_id, 1, frase_id, comprado, hoy)
    returning id into nuevo_id;
  exception when unique_violation then
    -- Respaldo del índice único 1 por amigo y día: la subtransacción
    -- deshace también el descuento, así que no se pierde el objeto.
    return jsonb_build_object('ok', false, 'motivo', 'ya-hoy',
      'mensaje', 'Hoy ya le has regalado algo. Mañana podrás otra vez.');
  end;
  return jsonb_build_object(
    'ok', true, 'motivo', null, 'mensaje', 'Regalo enviado. ¡Qué detalle!',
    'regalo_id', nuevo_id,
    'precio_pagado', case when comprado then precio else 0 end,
    'enviados_hoy', enviados + 1,
    'restantes_hoy', greatest(0, 2 - enviados),
    'partida', mi_estado, 'version_partida', nueva_version);
end;
$$;

-- Aceptar un regalo de la bandeja: solo el destinatario, una sola vez. La
-- fila del regalo se bloquea y la transición pendiente → aceptado se hace
-- en la misma transacción que suma el objeto al inventario correcto de su
-- JSONB, así que aceptar dos veces (doble toque o dos dispositivos) suma
-- una sola. Si entre el envío y la aceptación hubo un bloqueo en algún
-- sentido, no se puede aceptar (queda pendiente por si se desbloquea).
create or replace function public.aceptar_regalo(regalo_id bigint)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  yo uuid := auth.uid();
  regalo public.bandeja_de_regalos%rowtype;
  mi_estado jsonb;
  ruta text[];
  tengo numeric;
  tope integer;
  nueva_version integer;
  actualizados integer;
begin
  if yo is null then
    return jsonb_build_object('ok', false, 'motivo', 'sin-sesion',
      'mensaje', public.mensaje_motivo_social('sin-sesion'));
  end if;
  -- Solo se ve el regalo si es para mí: el de otra persona es
  -- «no-encontrado», igual que si no existiera.
  select * into regalo
    from public.bandeja_de_regalos b
   where b.id = regalo_id and b.destinatario_id = yo
     for update;
  if not found then
    return jsonb_build_object('ok', false, 'motivo', 'no-encontrado',
      'mensaje', public.mensaje_motivo_social('no-encontrado'));
  end if;
  if regalo.estado <> 'pendiente' then
    return jsonb_build_object('ok', false, 'motivo', 'ya-aceptado',
      'mensaje', public.mensaje_motivo_social('ya-aceptado'));
  end if;
  if public.is_blocked_either(yo, regalo.remitente_id) then
    return jsonb_build_object('ok', false, 'motivo', 'no-disponible',
      'mensaje', public.mensaje_motivo_social('no-disponible'));
  end if;
  select g.state into mi_estado
    from public.game_saves g
   where g.user_id = yo
     for update;
  if not found then
    return jsonb_build_object('ok', false, 'motivo', 'sin-partida',
      'mensaje', public.mensaje_motivo_social('sin-partida'));
  end if;
  ruta := public.ruta_inventario_regalo(regalo.tipo, regalo.item_id);
  mi_estado := public.asegurar_rama(
    mi_estado, ruta[1:array_length(ruta, 1) - 1]);
  tengo := greatest(0, floor(public.numero_estado(mi_estado, ruta, 0)));
  -- Tope como el normalize() y la compra del cliente (999 por objeto):
  -- si ya está lleno, el regalo queda pendiente en vez de perderse al
  -- recortar.
  tope := 999;
  if tengo >= tope then
    return jsonb_build_object('ok', false, 'motivo', 'inventario-lleno',
      'mensaje', public.mensaje_motivo_social('inventario-lleno'));
  end if;
  mi_estado := jsonb_set(mi_estado, ruta, to_jsonb(tengo + regalo.cantidad),
                         true);
  update public.bandeja_de_regalos b
     set estado = 'aceptado', aceptado_en = now()
   where b.id = regalo.id and b.estado = 'pendiente';
  get diagnostics actualizados = row_count;
  if actualizados = 0 then
    return jsonb_build_object('ok', false, 'motivo', 'ya-aceptado',
      'mensaje', public.mensaje_motivo_social('ya-aceptado'));
  end if;
  update public.game_saves g
     set state = mi_estado, version = g.version + 1
   where g.user_id = yo
   returning g.version into nueva_version;
  return jsonb_build_object(
    'ok', true, 'motivo', null, 'mensaje', 'Regalo guardado en tu inventario.',
    'regalo_id', regalo.id, 'tipo', regalo.tipo, 'item_id', regalo.item_id,
    'cantidad', regalo.cantidad, 'frase_id', regalo.frase_id,
    'partida', mi_estado, 'version_partida', nueva_version);
end;
$$;

-- Bandeja propia: regalos pendientes, del más reciente al más antiguo,
-- máximo 50, con el apodo del remitente y sin correos. Incluye
-- remitente_id solo para poder bloquear/denunciar desde la bandeja, igual
-- que el libro de visitas. Los de quien haya bloqueo en algún sentido no
-- se muestran (y aceptar_regalo también los rechaza). Sin sesión: [].
create or replace function public.bandeja_regalos()
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  resultado jsonb;
begin
  if auth.uid() is null then
    return '[]'::jsonb;
  end if;
  select coalesce(jsonb_agg(entrada order by creado desc), '[]'::jsonb)
    into resultado
  from (
    select jsonb_build_object(
             'regalo_id', b.id,
             'remitente_id', b.remitente_id,
             'apodo_remitente', coalesce(p.nickname, 'Jugador'),
             'tipo', b.tipo,
             'item_id', b.item_id,
             'cantidad', b.cantidad,
             'frase_id', b.frase_id,
             'comprado', b.comprado,
             'dia', b.dia,
             'creado_en', b.creado_en
           ) as entrada,
           b.creado_en as creado
      from public.bandeja_de_regalos b
      left join public.profiles p on p.id = b.remitente_id
     where b.destinatario_id = auth.uid()
       and b.estado = 'pendiente'
       and not public.is_blocked_either(auth.uid(), b.remitente_id)
     order by b.creado_en desc
     limit 50
  ) pendientes;
  return resultado;
end;
$$;

-- ── Ayuda en visita (amplía la visita útil de B1 sin duplicarla) ───────────
-- useful_visits pasa a aceptar las cuatro acciones nuevas además de las de
-- B1 (regar/snack, que quedan para clientes viejos). La clave primaria
-- (visitante, anfitrión, día) sigue siendo el tope de 1 ayuda por
-- anfitrión y día, compartido entre useful_visit y ayudar_en_visita.
alter table public.useful_visits
  drop constraint if exists useful_visits_kind_check;
alter table public.useful_visits
  add constraint useful_visits_kind_check
  check (kind in ('regar', 'snack', 'regar_huerto', 'ordenar_rincon', 'jugar'));

-- Ayudar en una visita: una acción al día por anfitrión, de lista cerrada,
-- con efecto pequeño y acotado sobre la partida del anfitrión:
--  · regar_huerto: cada bancal plantado queda regado hasta dentro de 2
--    horas, como el riego propio de logic.js (wateredUntil = ahora + 2 h),
--    sin empujar más allá lo que ya estuviera regado: varios visitantes
--    el mismo día no pueden estirarlo, y el crecimiento ya tiene su tope
--    en las fórmulas del cliente. +1 de alegría.
--  · snack: +6 de hambre (barriga) y +4 de alegría.
--  · ordenar_rincon: +3 de alegría y +2 de higiene.
--  · jugar: +5 de alegría y +2 de energía.
-- Todas las estadísticas se recortan a 0–100, así que el efecto no se
-- puede inflar por muchas visitas que reciba: como mucho llena la barra.
-- La recompensa al visitante es de 8 monedas (como en logic.js), solo en
-- sus 3 primeras ayudas del día contando también las visitas útiles de
-- B1, y la suma el servidor a su partida en la misma transacción que
-- registra la ayuda: repetir la llamada devuelve ya-hoy y no vuelve a
-- pagar. El cliente nuevo no debe sumar monedas por su cuenta.
create or replace function public.ayudar_en_visita(anfitrion uuid,
                                                   accion text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  yo uuid := auth.uid();
  hoy date := public.social_today();
  motivo text;
  hechas integer;
  toca_recompensa boolean;
  estado_anfitrion jsonb;
  estado_original jsonb;
  mi_estado jsonb;
  nueva_version integer;
  insertados integer;
  ahora_ms bigint := (extract(epoch from clock_timestamp()) * 1000)::bigint;
  jardin jsonb;
  jardin_nuevo jsonb;
  parcela jsonb;
  bancales_regados integer := 0;
  hambre numeric;
  alegria numeric;
  energia numeric;
  higiene numeric;
begin
  if yo is null then
    return jsonb_build_object('ok', false, 'motivo', 'sin-sesion',
      'mensaje', public.mensaje_motivo_social('sin-sesion'),
      'toca_recompensa', false, 'recompensa_monedas', 0, 'rewarded', false);
  end if;
  motivo := public.social_guard(anfitrion);
  if motivo is not null then
    return jsonb_build_object('ok', false, 'motivo', motivo,
      'mensaje', public.mensaje_motivo_social(motivo),
      'toca_recompensa', false, 'recompensa_monedas', 0, 'rewarded', false);
  end if;
  -- El cliente usa regar/ordenar; se aceptan como alias y se registra el
  -- nombre canónico (regar_huerto/ordenar_rincon).
  accion := case accion
    when 'regar' then 'regar_huerto'
    when 'ordenar' then 'ordenar_rincon'
    else accion end;
  if accion is null or accion not in
       ('regar_huerto', 'snack', 'ordenar_rincon', 'jugar') then
    return jsonb_build_object('ok', false, 'motivo', 'no-permitido',
      'mensaje', 'Esa ayuda no existe.',
      'toca_recompensa', false, 'recompensa_monedas', 0, 'rewarded', false);
  end if;
  -- Mismo cerrojo que useful_visit: el conteo de las 3 primeras ayudas con
  -- recompensa no se pisa entre clientes viejos y nuevos ni en paralelo.
  perform pg_advisory_xact_lock(hashtext('utiles:' || yo::text));
  if exists (select 1 from public.useful_visits u
             where u.visitor_id = yo and u.host_id = anfitrion
               and u.day = hoy) then
    return jsonb_build_object('ok', false, 'motivo', 'ya-hoy',
      'mensaje', 'Hoy ya le has echado una mano. Mañana podrás otra vez.',
      'toca_recompensa', false, 'recompensa_monedas', 0, 'rewarded', false);
  end if;
  select count(*) into hechas from public.useful_visits u
   where u.visitor_id = yo and u.day = hoy;
  toca_recompensa := hechas < 3;
  -- Bloqueo de las dos partidas en orden de uuid: dos jugadores
  -- ayudándose a la vez no se quedan esperando el uno al otro.
  perform 1 from public.game_saves g
   where g.user_id in (yo, anfitrion)
   order by g.user_id
     for update;
  select g.state into estado_anfitrion
    from public.game_saves g where g.user_id = anfitrion;
  if not found then
    -- Perfil público sin partida guardada: no hay dónde aplicar el
    -- efecto y no se registra la ayuda (ni se paga recompensa).
    return jsonb_build_object('ok', false, 'motivo', 'no-disponible',
      'mensaje', public.mensaje_motivo_social('no-disponible'),
      'toca_recompensa', false, 'recompensa_monedas', 0, 'rewarded', false);
  end if;
  if toca_recompensa then
    select g.state into mi_estado
      from public.game_saves g where g.user_id = yo;
    if not found then
      return jsonb_build_object('ok', false, 'motivo', 'sin-partida',
        'mensaje', public.mensaje_motivo_social('sin-partida'),
        'toca_recompensa', false, 'recompensa_monedas', 0,
        'rewarded', false);
    end if;
  end if;
  estado_original := estado_anfitrion;
  estado_anfitrion := public.asegurar_rama(
    estado_anfitrion, array['pet', 'stats']);
  hambre  := public.numero_estado(estado_anfitrion,
               array['pet', 'stats', 'hunger'], 78);
  alegria := public.numero_estado(estado_anfitrion,
               array['pet', 'stats', 'joy'], 75);
  energia := public.numero_estado(estado_anfitrion,
               array['pet', 'stats', 'energy'], 82);
  higiene := public.numero_estado(estado_anfitrion,
               array['pet', 'stats', 'hygiene'], 85);
  if accion = 'regar_huerto' then
    if jsonb_typeof(estado_anfitrion -> 'garden') = 'array' then
      jardin := estado_anfitrion -> 'garden';
      jardin_nuevo := '[]'::jsonb;
      for parcela in select value from jsonb_array_elements(jardin) loop
        if jsonb_typeof(parcela) = 'object'
           and coalesce(parcela ->> 'crop', '') <> ''
           and public.numero_estado(parcela, array['wateredUntil'], 0)
                 < ahora_ms + 7200000 then
          parcela := jsonb_set(parcela, array['wateredUntil'],
                               to_jsonb(ahora_ms + 7200000), true);
          bancales_regados := bancales_regados + 1;
        end if;
        jardin_nuevo := jardin_nuevo || jsonb_build_array(parcela);
      end loop;
      estado_anfitrion := jsonb_set(estado_anfitrion, array['garden'],
                                    jardin_nuevo, true);
    end if;
    alegria := alegria + 1;
  elsif accion = 'snack' then
    hambre := hambre + 6;
    alegria := alegria + 4;
  elsif accion = 'ordenar_rincon' then
    alegria := alegria + 3;
    higiene := higiene + 2;
  else  -- jugar
    alegria := alegria + 5;
    energia := energia + 2;
  end if;
  -- Solo se escriben las estadísticas que toca la acción, recortadas a
  -- 0–100 igual que clamp() en logic.js.
  if accion = 'snack' then
    estado_anfitrion := jsonb_set(estado_anfitrion,
      array['pet', 'stats', 'hunger'],
      to_jsonb(greatest(0, least(100, hambre))), true);
  end if;
  if accion = 'ordenar_rincon' then
    estado_anfitrion := jsonb_set(estado_anfitrion,
      array['pet', 'stats', 'hygiene'],
      to_jsonb(greatest(0, least(100, higiene))), true);
  end if;
  if accion = 'jugar' then
    estado_anfitrion := jsonb_set(estado_anfitrion,
      array['pet', 'stats', 'energy'],
      to_jsonb(greatest(0, least(100, energia))), true);
  end if;
  estado_anfitrion := jsonb_set(estado_anfitrion,
    array['pet', 'stats', 'joy'],
    to_jsonb(greatest(0, least(100, alegria))), true);
  -- Registro primero: si otra petición ganó la carrera, no se aplica
  -- efecto ni recompensa (aún no se ha escrito ninguna partida).
  insert into public.useful_visits (visitor_id, host_id, day, kind, rewarded)
  values (yo, anfitrion, hoy, accion, toca_recompensa)
  on conflict (visitor_id, host_id, day) do nothing;
  get diagnostics insertados = row_count;
  if insertados = 0 then
    return jsonb_build_object('ok', false, 'motivo', 'ya-hoy',
      'mensaje', 'Hoy ya le has echado una mano. Mañana podrás otra vez.',
      'toca_recompensa', false, 'recompensa_monedas', 0, 'rewarded', false);
  end if;
  -- La partida del anfitrión solo se reescribe (y su version solo sube)
  -- si el efecto cambia algo de verdad.
  if estado_anfitrion is distinct from estado_original then
    update public.game_saves g
       set state = estado_anfitrion, version = g.version + 1
     where g.user_id = anfitrion;
  end if;
  if toca_recompensa then
    mi_estado := jsonb_set(mi_estado, array['coins'],
      to_jsonb(public.numero_estado(mi_estado, array['coins'], 0) + 8),
      true);
    update public.game_saves g
       set state = mi_estado, version = g.version + 1
     where g.user_id = yo
     returning g.version into nueva_version;
  end if;
  return jsonb_build_object(
    'ok', true, 'motivo', null,
    'mensaje', case accion
      when 'regar_huerto' then 'Has regado su huerto. ¡Gracias por la ayuda!'
      when 'snack' then 'Le has dejado un snack. ¡Qué rico!'
      when 'ordenar_rincon' then 'Le has ordenado el rincón. ¡Qué gusto!'
      else 'Habéis jugado un rato. ¡Qué bien lo habéis pasado!' end,
    'accion', accion,
    'toca_recompensa', toca_recompensa,
    'recompensa_monedas', case when toca_recompensa then 8 else 0 end,
    'rewarded', toca_recompensa,
    'ayudas_hoy', hechas + 1,
    'efecto', jsonb_build_object('bancales_regados', bancales_regados),
    'partida', case when toca_recompensa then mi_estado else null end,
    'version_partida', nueva_version);
end;
$$;

-- Libro de visitas: igual que en B1, pero regar_huerto se presenta como
-- «regar» para que un cliente viejo lo entienda; ordenar_rincon y jugar
-- llegan con su nombre nuevo (kind: pegatina | regalo | regar | snack |
-- ordenar_rincon | jugar | caricia). Los regalos reales no salen aquí:
-- tienen su bandeja (bandeja_regalos()).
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
      select visitor_id,
             case when kind = 'regar_huerto' then 'regar' else kind end,
             null, day, created_at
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

revoke all on function public.enviar_regalo(uuid, text, text, integer, text, boolean) from public;
revoke all on function public.aceptar_regalo(bigint)          from public;
revoke all on function public.bandeja_regalos()               from public;
revoke all on function public.ayudar_en_visita(uuid, text)    from public;
grant execute on function public.enviar_regalo(uuid, text, text, integer, text, boolean) to authenticated;
grant execute on function public.aceptar_regalo(bigint)       to authenticated;
grant execute on function public.bandeja_regalos()            to authenticated;
grant execute on function public.ayudar_en_visita(uuid, text) to authenticated;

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
-- 6. B1.1 regalos con dos cuentas reales: enviar decoración/semilla/comida
--    desde inventario (descuenta 1 en la partida guardada del remitente) y
--    comprando para regalar (cobra el precio de catálogo; plato cocinado y
--    decoración inicial de precio 0 rechazada siempre, también desde inventario), frase o item
--    fuera de lista rechazados, cantidad distinta de 1 rechazada, y sin
--    inventario o sin monedas no se crea fila en la bandeja.
-- 7. Topes B1.1: segundo regalo al mismo amigo el mismo día = ya-hoy,
--    cuarto regalo del día = tope-dia, y que el cambio de día
--    Europe/Madrid los reinicia. Carrera: dos envíos simultáneos con un
--    solo objeto en el inventario (o monedas para un solo regalo) dejan
--    pasar uno y el otro recibe sin-inventario/sin-monedas o ya-hoy, sin
--    cantidades negativas ni monedas en negativo.
-- 8. Bandeja y aceptación: bandeja_regalos solo lista los pendientes
--    propios con apodo del remitente y sin correos; aceptar suma 1 al
--    inventario correcto (home.inventory en decoración,
--    inventory.seeds en semilla, food/sweet/specials/dishes en comida),
--    aceptar dos veces (también en paralelo desde dos dispositivos) suma
--    una sola y la segunda devuelve ya-aceptado, y aceptar el regalo de
--    otra persona devuelve no-encontrado.
-- 9. Bloqueo B1.1 en ambos sentidos: con bloqueo no se puede enviar
--    regalo ni ayudar (no-disponible, sin revelar el bloqueo), un regalo
--    enviado antes de bloquear desaparece de la bandeja y no se puede
--    aceptar hasta desbloquear, y lo mismo con perfil privado.
-- 10. Ayudas con dos cuentas: cada acción (regar_huerto, snack,
--     ordenar_rincon, jugar) aplica su efecto acotado en la partida del
--     anfitrión (bancales con wateredUntil ≈ ahora+2 h sin estirarse con
--     un segundo visitante, estadísticas sin pasar de 100), segunda ayuda
--     al mismo anfitrión el mismo día = ya-hoy aunque sea otra acción o
--     venga de useful_visit de un cliente viejo (y al revés), y la
--     recompensa de 8 monedas llega solo en las 3 primeras ayudas del día
--     sumada una sola vez en la partida del visitante.
-- 11. Versiones y conflicto: tras enviar/aceptar/ayudar con recompensa,
--     adoptar {partida, version_partida} permite seguir guardando sin
--     conflicto; y comprobar qué hace el cliente del anfitrión cuando una
--     ayuda sube su version con progreso local sin sincronizar (debe
--     recargar sin perder la partida entera).
-- 12. RLS B1.1: insertar/actualizar/borrar directamente en
--     bandeja_de_regalos desde el cliente debe fallar, leer la bandeja
--     ajena (también la de regalos enviados por mí) debe devolver vacío,
--     y las funciones internas (catálogo, rutas, mensajes) no deben ser
--     ejecutables por anon ni authenticated.
