create table if not exists public.indicators (
 id uuid primary key default gen_random_uuid(),
 user_id uuid not null references auth.users(id) on delete cascade,
 name text not null,
 script text not null,
 updated_at timestamptz not null default now(),
 unique(user_id,name)
);
alter table public.indicators enable row level security;
create policy "Users can read own indicators" on public.indicators for select using (auth.uid()=user_id);
create policy "Users can insert own indicators" on public.indicators for insert with check (auth.uid()=user_id);
create policy "Users can update own indicators" on public.indicators for update using (auth.uid()=user_id) with check (auth.uid()=user_id);
create policy "Users can delete own indicators" on public.indicators for delete using (auth.uid()=user_id);

-- For production push, store subscriptions in a private table keyed by auth.uid().
-- Do not expose subscription endpoints or auth tokens through public read policies.
