-- Zumrad Market MVP schema
-- Run this file in Supabase SQL Editor.
create extension if not exists pgcrypto;

create table if not exists public.stores (
    id uuid primary key default gen_random_uuid(),
    name text not null,
    slug text not null unique,
    description text,
    address text,
    phone text,
    is_published boolean not null default false,
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now()
);

create table if not exists public.store_admins (
    store_id uuid not null references public.stores(id) on delete cascade,
    user_id uuid not null references auth.users(id) on delete cascade,
    created_at timestamptz not null default now(),
    primary key (store_id, user_id)
);

create table if not exists public.categories (
    id uuid primary key default gen_random_uuid(),
    store_id uuid not null references public.stores(id) on delete cascade,
    name text not null,
    sort_order integer not null default 0,
    created_at timestamptz not null default now(),
    unique (store_id, name),
    unique (id, store_id)
);

create unique index if not exists categories_store_name_ci_idx
    on public.categories (store_id, lower(btrim(name)));

create table if not exists public.products (
    id uuid primary key default gen_random_uuid(),
    store_id uuid not null references public.stores(id) on delete cascade,
    category_id uuid,
    name text not null,
    description text,
    quantity numeric(12,3) not null default 1 check (quantity > 0),
    unit text not null check (unit in ('dona','g','kg','ml','L','m','qadoq','to''plam')),
    price_uzs bigint not null check (price_uzs >= 0),
    availability text not null default 'unknown'
        check (availability in ('in_stock','out_of_stock','unknown')),
    image_url text,
    image_path text,
    is_active boolean not null default true,
    updated_at timestamptz not null default now(),
    created_at timestamptz not null default now(),
    foreign key (category_id, store_id)
        references public.categories(id, store_id) on delete set null (category_id)
);

create index if not exists products_store_active_idx
    on public.products(store_id, is_active);
create index if not exists products_category_idx
    on public.products(category_id);
create index if not exists products_name_idx
    on public.products using gin (to_tsvector('simple', name));

-- Keep updated_at current on edits.
create or replace function public.set_updated_at()
returns trigger language plpgsql as $$
begin
    new.updated_at = now();
    return new;
end;
$$;

drop trigger if exists stores_set_updated_at on public.stores;
create trigger stores_set_updated_at before update on public.stores
for each row execute function public.set_updated_at();

drop trigger if exists products_set_updated_at on public.products;
create trigger products_set_updated_at before update on public.products
for each row execute function public.set_updated_at();

-- Public catalogue can only read published stores and active products.
alter table public.stores enable row level security;
alter table public.store_admins enable row level security;
alter table public.categories enable row level security;
alter table public.products enable row level security;

create or replace function public.is_store_admin(target_store_id uuid)
returns boolean
language sql
stable
security definer
set search_path = pg_catalog, public, auth
as $$
    select exists (
        select 1
        from public.store_admins sa
        where sa.store_id = target_store_id
          and sa.user_id = auth.uid()
    );
$$;

revoke all on function public.is_store_admin(uuid) from public;
grant execute on function public.is_store_admin(uuid) to anon, authenticated;

drop policy if exists "Public can view published stores" on public.stores;
create policy "Public can view published stores"
on public.stores for select
using (is_published = true);

drop policy if exists "Store admins can view assigned stores" on public.stores;
create policy "Store admins can view assigned stores"
on public.stores for select
using (public.is_store_admin(id));

drop policy if exists "Store admins can update store information" on public.stores;
create policy "Store admins can update store information"
on public.stores for update
using (public.is_store_admin(id))
with check (public.is_store_admin(id));

drop policy if exists "Public can view categories of published stores" on public.categories;
create policy "Public can view categories of published stores"
on public.categories for select
using (
    exists (
        select 1 from public.stores s
        where s.id = categories.store_id and s.is_published = true
    )
);

drop policy if exists "Public can view active products of published stores" on public.products;
create policy "Public can view active products of published stores"
on public.products for select
using (
    is_active = true and exists (
        select 1 from public.stores s
        where s.id = products.store_id and s.is_published = true
    )
);

-- Explicit read grants let the browser use the public anon key; RLS still
-- limits the rows to published stores and active products.
grant select on public.stores, public.categories, public.products to anon, authenticated;
revoke insert, update, delete on public.stores from public, anon, authenticated;
revoke update (id, name, slug, description, address, phone, is_published, created_at, updated_at)
    on public.stores from public, anon, authenticated;
grant update (description, address, phone) on public.stores to authenticated;
revoke all on public.store_admins from public, anon, authenticated;

-- Bot uses the Supabase service_role key, which bypasses RLS.
-- Do not expose that key to the public website.

-- Private demo store: remains unpublished until owner approves launch.
insert into public.stores (name, slug, description, is_published)
values ('Zumrad Market', 'pilot-store', null, false)
on conflict (slug) do nothing;

-- Create a public image bucket. Uploading should be done by trusted admin tooling.
insert into storage.buckets (id, name, public)
values ('product-images', 'product-images', true)
on conflict (id) do nothing;
