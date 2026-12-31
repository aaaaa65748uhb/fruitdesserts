/** Applied once each, in order. Never edit a published entry: append a new one. */
export const MIGRATIONS: string[] = [
  `
  create table teachers (
    id uuid primary key default gen_random_uuid(),
    email text not null unique,
    name text not null,
    password_hash text not null,
    recovery_hash text not null,
    timezone text not null default 'Asia/Jerusalem',
    settings jsonb not null default '{}',
    created_at timestamptz not null default now()
  );

  create table sessions (
    token_hash text primary key,
    teacher_id uuid not null references teachers(id) on delete cascade,
    created_at timestamptz not null default now(),
    expires_at timestamptz not null
  );
  create index on sessions (teacher_id);

  create table students (
    id uuid primary key default gen_random_uuid(),
    teacher_id uuid not null references teachers(id) on delete cascade,
    name text not null,
    phone text not null default '',
    email text not null default '',
    subject text not null default '',
    price int not null default 0 check (price >= 0),
    duration int not null default 60 check (duration between 5 and 720),
    notes text not null default '',
    archived boolean not null default false,
    created_at timestamptz not null default now(),
    unique (teacher_id, id)
  );

  -- The composite foreign keys make it impossible for a row of one teacher to
  -- point at a student or a lesson of another.
  create table lessons (
    id uuid primary key default gen_random_uuid(),
    teacher_id uuid not null references teachers(id) on delete cascade,
    student_id uuid not null,
    date date not null,
    start_min int not null check (start_min between 0 and 1439),
    duration int not null check (duration between 5 and 720),
    price int not null check (price >= 0),
    status text not null default 'scheduled' check (status in ('scheduled','completed','no_show','cancelled')),
    billable boolean not null default false,
    status_reason text not null default '',
    learned text not null default '',
    topics text not null default '',
    improve text not null default '',
    notes text not null default '',
    documented_at timestamptz,
    series_id uuid,
    created_at timestamptz not null default now(),
    unique (teacher_id, student_id, id),
    check (status <> 'completed' or billable),
    check (status <> 'scheduled' or not billable),
    foreign key (teacher_id, student_id) references students(teacher_id, id) on delete cascade
  );
  create index on lessons (teacher_id, date, start_min);
  create index on lessons (series_id) where series_id is not null;

  create table payments (
    id uuid primary key default gen_random_uuid(),
    teacher_id uuid not null references teachers(id) on delete cascade,
    student_id uuid not null,
    lesson_id uuid,
    amount int not null check (amount > 0),
    method text not null check (method in ('cash','bit','paybox','transfer','card','other')),
    paid_on date not null,
    note text not null default '',
    client_ref text,
    created_at timestamptz not null default now(),
    unique (teacher_id, client_ref),
    foreign key (teacher_id, student_id) references students(teacher_id, id) on delete cascade,
    foreign key (teacher_id, student_id, lesson_id) references lessons(teacher_id, student_id, id)
      on update cascade on delete set null (lesson_id)
  );
  create index on payments (teacher_id, paid_on);
  create index on payments (lesson_id);

  create table homework (
    id uuid primary key default gen_random_uuid(),
    teacher_id uuid not null references teachers(id) on delete cascade,
    student_id uuid not null,
    lesson_id uuid,
    details text not null,
    given_on date not null,
    due_on date,
    status text not null default 'pending' check (status in ('pending','submitted','reviewed')),
    submitted_on date,
    reviewed_on date,
    grade text not null default '',
    feedback text not null default '',
    created_at timestamptz not null default now(),
    foreign key (teacher_id, student_id) references students(teacher_id, id) on delete cascade,
    foreign key (teacher_id, student_id, lesson_id) references lessons(teacher_id, student_id, id)
      on update cascade on delete set null (lesson_id)
  );
  create index on homework (teacher_id, status, due_on);
  create index on homework (lesson_id);

  create table student_notes (
    id uuid primary key default gen_random_uuid(),
    teacher_id uuid not null references teachers(id) on delete cascade,
    student_id uuid not null,
    date date not null,
    text text not null,
    created_at timestamptz not null default now(),
    foreign key (teacher_id, student_id) references students(teacher_id, id) on delete cascade
  );
  create index on student_notes (teacher_id, student_id);

  create table notifications (
    id uuid primary key default gen_random_uuid(),
    teacher_id uuid not null references teachers(id) on delete cascade,
    kind text not null check (kind in ('lesson','payment','homework')),
    key text not null,
    title text not null,
    body text not null,
    student_id uuid references students(id) on delete cascade,
    ref_id uuid,
    created_at timestamptz not null default now(),
    read_at timestamptz,
    unique (teacher_id, key)
  );

  create table push_subscriptions (
    endpoint text primary key,
    teacher_id uuid not null references teachers(id) on delete cascade,
    p256dh text not null,
    auth text not null,
    created_at timestamptz not null default now()
  );
  create index on push_subscriptions (teacher_id);

  create table snapshots (
    id uuid primary key default gen_random_uuid(),
    teacher_id uuid not null references teachers(id) on delete cascade,
    kind text not null check (kind in ('auto','before_restore')),
    data text not null,
    counts jsonb not null,
    created_at timestamptz not null default now()
  );
  create index on snapshots (teacher_id, created_at desc);

  create table app_config (key text primary key, value text not null);

  -- What each lesson costs and how much of it is covered. A payment tied to a
  -- lesson covers that lesson first; whatever is left over, together with
  -- payments not tied to any lesson, covers the oldest unpaid lessons in order.
  -- Derived on every read, so editing or deleting anything can never leave a
  -- stale "paid" mark behind.
  create function lesson_ledger(t uuid)
  returns table (lesson_id uuid, charge int, paid int)
  language sql stable as $fn$
    with tied as (
      select p.lesson_id as id, sum(p.amount) as amount
      from payments p where p.teacher_id = t and p.lesson_id is not null group by p.lesson_id
    ), base as (
      select l.id, l.student_id, l.date, l.start_min, l.billable,
        case when l.billable or l.status = 'scheduled' then l.price else 0 end as charge,
        least(coalesce(tied.amount, 0), case when l.billable or l.status = 'scheduled' then l.price else 0 end) as direct
      from lessons l left join tied on tied.id = l.id where l.teacher_id = t
    ), received as (
      select p.student_id, sum(p.amount) as amount from payments p where p.teacher_id = t group by p.student_id
    ), used as (
      select b.student_id, sum(b.direct) as amount from base b group by b.student_id
    ), queued as (
      select b.*, case when b.billable then b.charge - b.direct else 0 end as rest,
        sum(case when b.billable then b.charge - b.direct else 0 end)
          over (partition by b.student_id order by b.date, b.start_min, b.id) as running
      from base b
    )
    select q.id, q.charge::int,
      (q.direct + greatest(0, least(q.rest,
        coalesce(r.amount, 0) - coalesce(u.amount, 0) - (q.running - q.rest))))::int
    from queued q
    left join received r on r.student_id = q.student_id
    left join used u on u.student_id = q.student_id
  $fn$;

  -- debt: still owed for lessons already charged. credit: received but not yet used.
  create function student_balances(t uuid)
  returns table (student_id uuid, debt int, credit int, open_lessons int, since date)
  language sql stable as $fn$
    with g as (
      select l.student_id, l.date, l.billable, x.charge, x.paid
      from lesson_ledger(t) x join lessons l on l.id = x.lesson_id
    ), owed as (
      select g.student_id,
        sum(case when g.billable then g.charge - g.paid else 0 end) as debt,
        sum(case when g.billable then g.paid else 0 end) as used,
        count(*) filter (where g.billable and g.paid < g.charge) as open_lessons,
        min(g.date) filter (where g.billable and g.paid < g.charge) as since
      from g group by g.student_id
    ), received as (
      select p.student_id, sum(p.amount) as amount from payments p where p.teacher_id = t group by p.student_id
    )
    select s.id, coalesce(o.debt, 0)::int, (coalesce(r.amount, 0) - coalesce(o.used, 0))::int,
      coalesce(o.open_lessons, 0)::int, o.since
    from students s
    left join owed o on o.student_id = s.id
    left join received r on r.student_id = s.id
    where s.teacher_id = t
  $fn$;
  `,
];
