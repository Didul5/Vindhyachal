-- Vindhyachal Database Schema
-- Run this in the Supabase SQL editor to set up all tables.

-- Enable necessary extensions
create extension if not exists "uuid-ossp";
create extension if not exists "vector";

-- ── Users (extends Supabase auth.users) ──────────────

create table if not exists public.profiles (
    id uuid primary key references auth.users(id) on delete cascade,
    full_name text default '',
    preferred_language text default 'en',
    difficulty_level text default 'medium',
    study_goal_minutes int default 30,
    subjects_of_interest text[] default '{}',
    low_bandwidth_mode boolean default false,
    created_at timestamptz default now(),
    updated_at timestamptz default now()
);

-- auto-create profile on signup
create or replace function public.handle_new_user()
returns trigger as $$
begin
    insert into public.profiles (id, full_name)
    values (new.id, coalesce(new.raw_user_meta_data->>'full_name', ''));
    return new;
end;
$$ language plpgsql security definer;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
    after insert on auth.users
    for each row execute procedure public.handle_new_user();


-- ── Textbooks ────────────────────────────────────────

create table if not exists public.textbooks (
    id uuid primary key default uuid_generate_v4(),
    user_id uuid references auth.users(id) on delete cascade,
    title text not null,
    total_chapters int default 0,
    is_scanned boolean default false,
    raw_text_length int default 0,
    created_at timestamptz default now()
);

create index idx_textbooks_user on public.textbooks(user_id);


-- ── Chapters ─────────────────────────────────────────

create table if not exists public.chapters (
    id uuid primary key default uuid_generate_v4(),
    textbook_id uuid references public.textbooks(id) on delete cascade,
    chapter_number int not null,
    title text not null,
    content text not null,
    created_at timestamptz default now()
);

create index idx_chapters_textbook on public.chapters(textbook_id);


-- ── Chunks (with embeddings) ─────────────────────────

create table if not exists public.chunks (
    id uuid primary key default uuid_generate_v4(),
    chapter_id uuid references public.chapters(id) on delete cascade,
    textbook_id uuid references public.textbooks(id) on delete cascade,
    content text not null,
    chunk_index int default 0,
    embedding vector(384),  -- MiniLM-L6 produces 384-dim vectors
    created_at timestamptz default now()
);

create index idx_chunks_chapter on public.chunks(chapter_id);
create index idx_chunks_textbook on public.chunks(textbook_id);

-- similarity search function (used by the retrieval pipeline)
create or replace function match_chunks(
    query_embedding vector(384),
    match_textbook_id uuid,
    match_threshold float default 0.3,
    match_count int default 10
)
returns table (
    id uuid,
    chapter_id uuid,
    content text,
    chunk_index int,
    similarity float
)
language plpgsql
as $$
begin
    return query
    select
        chunks.id,
        chunks.chapter_id,
        chunks.content,
        chunks.chunk_index,
        1 - (chunks.embedding <=> query_embedding) as similarity
    from public.chunks
    where chunks.textbook_id = match_textbook_id
        and 1 - (chunks.embedding <=> query_embedding) > match_threshold
    order by chunks.embedding <=> query_embedding
    limit match_count;
end;
$$;


-- ── Query Logs ───────────────────────────────────────

create table if not exists public.query_logs (
    id uuid primary key default uuid_generate_v4(),
    user_id uuid references auth.users(id) on delete cascade,
    textbook_id uuid references public.textbooks(id) on delete set null,
    query text not null,
    answer text,
    tokens_used int default 0,
    tokens_saved int default 0,
    cost_usd numeric(10, 8) default 0,
    latency_ms numeric(10, 2) default 0,
    created_at timestamptz default now()
);

create index idx_query_logs_user on public.query_logs(user_id);
create index idx_query_logs_created on public.query_logs(created_at);


-- ── Cost Tracking ────────────────────────────────────

create table if not exists public.cost_tracking (
    id uuid primary key default uuid_generate_v4(),
    user_id uuid references auth.users(id) on delete cascade,
    query text,
    baseline_tokens int default 0,
    pruned_tokens int default 0,
    cost_saved_usd numeric(10, 8) default 0,
    latency_baseline_ms numeric(10, 2) default 0,
    latency_pruned_ms numeric(10, 2) default 0,
    created_at timestamptz default now()
);


-- ── Progress Tracking ────────────────────────────────

create table if not exists public.progress_tracking (
    id uuid primary key default uuid_generate_v4(),
    user_id uuid references auth.users(id) on delete cascade,
    textbook_id uuid references public.textbooks(id) on delete cascade,
    chapter_id uuid references public.chapters(id) on delete cascade,
    activity_type text not null, -- 'question', 'quiz', 'summary', 'review'
    score numeric(5, 2),
    metadata jsonb default '{}',
    created_at timestamptz default now()
);

create index idx_progress_user on public.progress_tracking(user_id);


-- ── Gamification ─────────────────────────────────────

create table if not exists public.gamification_data (
    id uuid primary key default uuid_generate_v4(),
    user_id uuid unique references auth.users(id) on delete cascade,
    xp_points int default 0,
    study_streak int default 0,
    questions_asked int default 0,
    quizzes_completed int default 0,
    perfect_quizzes int default 0,
    badges text[] default '{}',
    last_active timestamptz default now(),
    created_at timestamptz default now(),
    updated_at timestamptz default now()
);

create index idx_gamification_user on public.gamification_data(user_id);


-- ── Row Level Security ───────────────────────────────

alter table public.profiles enable row level security;
alter table public.textbooks enable row level security;
alter table public.query_logs enable row level security;
alter table public.gamification_data enable row level security;
alter table public.progress_tracking enable row level security;
alter table public.cost_tracking enable row level security;

-- users can only see/edit their own data
create policy "Users can view own profile" on public.profiles
    for select using (auth.uid() = id);

create policy "Users can update own profile" on public.profiles
    for update using (auth.uid() = id);

create policy "Users can view own textbooks" on public.textbooks
    for all using (auth.uid() = user_id);

create policy "Users can view own logs" on public.query_logs
    for all using (auth.uid() = user_id);

create policy "Users can view own gamification" on public.gamification_data
    for all using (auth.uid() = user_id);

create policy "Users can view own progress" on public.progress_tracking
    for all using (auth.uid() = user_id);

create policy "Users can view own costs" on public.cost_tracking
    for all using (auth.uid() = user_id);
