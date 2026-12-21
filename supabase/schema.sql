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

-- ── RPC seguras para acciones sobre mascotas ajenas ─────────────────────────
-- SECURITY DEFINER con comprobaciones: el visitante nunca escribe en la
-- partida del anfitrión; solo se registra la visita/caricia.

create or replace function public.visit_pet(target uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  host public.profiles%rowtype;
begin
  if auth.uid() is null then
    raise exception 'Hay que entrar con Google para visitar.';
  end if;
  if target = auth.uid() then
    raise exception 'No puedes visitarte a ti mismo.';
  end if;
  select * into host from public.profiles where id = target and is_public;
  if not found then
    raise exception 'Ese cascarín no recibe visitas.';
  end if;
  insert into public.visits (visitor_id, host_id) values (auth.uid(), target);
  return jsonb_build_object('ok', true, 'nickname', host.nickname,
                            'pet_snapshot', host.pet_snapshot);
end;
$$;

create or replace function public.give_caress(target uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  today date := (now() at time zone 'Europe/Madrid')::date;
  inserted integer;
begin
  if auth.uid() is null then
    raise exception 'Hay que entrar con Google para dejar una caricia.';
  end if;
  if target = auth.uid() then
    raise exception 'No puedes hacerte una caricia a ti mismo.';
  end if;
  if not exists (select 1 from public.profiles where id = target and is_public) then
    raise exception 'Ese cascarín no recibe visitas.';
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
