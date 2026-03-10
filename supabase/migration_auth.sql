-- profiles 테이블 (auth.users와 1:1)
create table profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text not null,
  created_at timestamptz not null default now()
);

-- boards 테이블에 owner_id 추가
alter table boards add column owner_id uuid references auth.users(id) on delete set null;

-- board_members 테이블 (보드 멤버 + 역할)
create table board_members (
  id bigint generated always as identity primary key,
  board_id bigint not null references boards(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  role text not null check (role in ('owner', 'member')),
  created_at timestamptz not null default now(),
  unique (board_id, user_id)
);

-- RLS 활성화
alter table profiles enable row level security;
alter table boards enable row level security;
alter table columns enable row level security;
alter table cards enable row level security;
alter table board_members enable row level security;

-- profiles 정책
create policy "profiles_select" on profiles for select using (auth.uid() = id);
create policy "profiles_insert" on profiles for insert with check (auth.uid() = id);

-- boards 정책
create policy "boards_select" on boards for select
  using (exists (select 1 from board_members where board_id = boards.id and user_id = auth.uid()));
create policy "boards_insert" on boards for insert with check (auth.uid() is not null);
create policy "boards_update" on boards for update using (owner_id = auth.uid());
create policy "boards_delete" on boards for delete using (owner_id = auth.uid());

-- columns 정책
create policy "columns_select" on columns for select
  using (exists (select 1 from board_members where board_id = columns.board_id and user_id = auth.uid()));
create policy "columns_insert" on columns for insert
  with check (exists (select 1 from board_members where board_id = columns.board_id and user_id = auth.uid() and role = 'owner'));
create policy "columns_delete" on columns for delete
  using (exists (select 1 from board_members where board_id = columns.board_id and user_id = auth.uid() and role = 'owner'));

-- cards 정책
create policy "cards_select" on cards for select
  using (exists (select 1 from board_members bm join columns c on c.id = cards.column_id where bm.board_id = c.board_id and bm.user_id = auth.uid()));
create policy "cards_insert" on cards for insert
  with check (exists (select 1 from board_members bm join columns c on c.id = cards.column_id where bm.board_id = c.board_id and bm.user_id = auth.uid()));
create policy "cards_update" on cards for update
  using (exists (select 1 from board_members bm join columns c on c.id = cards.column_id where bm.board_id = c.board_id and bm.user_id = auth.uid()));
create policy "cards_delete" on cards for delete
  using (exists (select 1 from board_members bm join columns c on c.id = cards.column_id where bm.board_id = c.board_id and bm.user_id = auth.uid()));

-- board_members 정책
create policy "board_members_select" on board_members for select
  using (user_id = auth.uid() or exists (select 1 from board_members bm2 where bm2.board_id = board_members.board_id and bm2.user_id = auth.uid() and bm2.role = 'owner'));
create policy "board_members_insert" on board_members for insert
  with check (
    exists (select 1 from board_members bm where bm.board_id = board_members.board_id and bm.user_id = auth.uid() and bm.role = 'owner')
    or (auth.uid() is not null and role = 'owner')
  );
create policy "board_members_delete" on board_members for delete
  using (exists (select 1 from board_members bm where bm.board_id = board_members.board_id and bm.user_id = auth.uid() and bm.role = 'owner'));

-- 신규 유저 가입 시 profiles 자동 생성 트리거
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
