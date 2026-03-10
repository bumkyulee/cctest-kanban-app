-- boards 테이블
create table boards (
  id bigint generated always as identity primary key,
  title text not null,
  created_at timestamptz not null default now()
);

-- columns 테이블
create table columns (
  id bigint generated always as identity primary key,
  board_id bigint not null references boards(id) on delete cascade,
  title text not null,
  position int not null default 0,
  created_at timestamptz not null default now()
);

-- cards 테이블
create table cards (
  id bigint generated always as identity primary key,
  column_id bigint not null references columns(id) on delete cascade,
  content text not null,
  position int not null default 0,
  created_at timestamptz not null default now()
);
