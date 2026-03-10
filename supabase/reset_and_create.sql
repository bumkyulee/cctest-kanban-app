-- ============================
-- 1. 기존 테이블 전부 삭제
-- ============================
drop table if exists cards cascade;
drop table if exists columns cascade;
drop table if exists board_members cascade;
drop table if exists boards cascade;
drop table if exists profiles cascade;

-- 기존 함수/트리거 삭제
drop trigger if exists on_auth_user_created on auth.users;
drop function if exists handle_new_user();
drop function if exists get_my_board_ids();
drop function if exists is_board_owner(bigint);
drop function if exists is_board_member(bigint);

-- ============================
-- 2. 테이블 생성
-- ============================
create table profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text not null,
  created_at timestamptz not null default now()
);

create table boards (
  id bigint generated always as identity primary key,
  title text not null,
  owner_id uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);

create table columns (
  id bigint generated always as identity primary key,
  board_id bigint not null references boards(id) on delete cascade,
  title text not null,
  position int not null default 0,
  created_at timestamptz not null default now()
);

create table cards (
  id bigint generated always as identity primary key,
  column_id bigint not null references columns(id) on delete cascade,
  content text not null,
  position int not null default 0,
  created_at timestamptz not null default now()
);

create table board_members (
  id bigint generated always as identity primary key,
  board_id bigint not null references boards(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  role text not null check (role in ('owner', 'member')),
  created_at timestamptz not null default now(),
  unique (board_id, user_id)
);

-- ============================
-- 3. RLS 활성화
-- ============================
alter table profiles enable row level security;
alter table boards enable row level security;
alter table columns enable row level security;
alter table cards enable row level security;
alter table board_members enable row level security;

-- ============================
-- 4. Security Definer 함수 (재귀 방지)
-- ============================
create or replace function get_my_board_ids()
returns setof bigint language sql security definer stable as $$
  select board_id from board_members where user_id = auth.uid();
$$;

create or replace function is_board_owner(p_board_id bigint)
returns boolean language sql security definer stable as $$
  select exists (
    select 1 from board_members
    where board_id = p_board_id and user_id = auth.uid() and role = 'owner'
  );
$$;

create or replace function is_board_member(p_board_id bigint)
returns boolean language sql security definer stable as $$
  select exists (
    select 1 from board_members
    where board_id = p_board_id and user_id = auth.uid()
  );
$$;

-- ============================
-- 5. RLS 정책
-- ============================

-- profiles
create policy "profiles_select" on profiles for select using (auth.uid() = id);
create policy "profiles_insert" on profiles for insert with check (auth.uid() = id);
create policy "profiles_update" on profiles for update using (auth.uid() = id);

-- boards
create policy "boards_select" on boards for select
  using (id in (select get_my_board_ids()));
create policy "boards_insert" on boards for insert
  with check (auth.uid() is not null);
create policy "boards_update" on boards for update
  using (owner_id = auth.uid());
create policy "boards_delete" on boards for delete
  using (owner_id = auth.uid());

-- columns
create policy "columns_select" on columns for select
  using (is_board_member(board_id));
create policy "columns_insert" on columns for insert
  with check (is_board_owner(board_id));
create policy "columns_delete" on columns for delete
  using (is_board_owner(board_id));

-- cards
create policy "cards_select" on cards for select
  using (exists (
    select 1 from columns c where c.id = cards.column_id and is_board_member(c.board_id)
  ));
create policy "cards_insert" on cards for insert
  with check (exists (
    select 1 from columns c where c.id = cards.column_id and is_board_member(c.board_id)
  ));
create policy "cards_update" on cards for update
  using (exists (
    select 1 from columns c where c.id = cards.column_id and is_board_member(c.board_id)
  ));
create policy "cards_delete" on cards for delete
  using (exists (
    select 1 from columns c where c.id = cards.column_id and is_board_member(c.board_id)
  ));

-- board_members
create policy "board_members_select" on board_members for select
  using (board_id in (select get_my_board_ids()));
create policy "board_members_insert" on board_members for insert
  with check (
    is_board_owner(board_members.board_id)
    or (auth.uid() is not null and role = 'owner')
  );
create policy "board_members_delete" on board_members for delete
  using (is_board_owner(board_members.board_id));

-- ============================
-- 6. 신규 유저 가입 시 profiles 자동 생성
-- ============================
create or replace function handle_new_user()
returns trigger language plpgsql security definer as $$
begin
  insert into profiles (id, email) values (new.id, new.email);
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function handle_new_user();
