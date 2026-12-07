begin;

create table if not exists public.store_admins (
    store_id uuid not null references public.stores(id) on delete cascade,
    user_id uuid not null references auth.users(id) on delete cascade,
    created_at timestamptz not null default now(),
    primary key (store_id, user_id)
);

alter table public.store_admins enable row level security;
revoke all on public.store_admins from public, anon, authenticated;

do $$
begin
    if exists (
        select 1
        from public.categories
        group by store_id, lower(btrim(name))
        having count(*) > 1
    ) then
        raise exception 'Category names are duplicated ignoring case/whitespace. Resolve duplicates without deleting products, then rerun this migration.';
    end if;
end;
$$;

create unique index if not exists categories_store_name_ci_idx
    on public.categories (store_id, lower(btrim(name)));

do $$
declare
    category_fk record;
begin
    for category_fk in
        select conname
        from pg_constraint
        where conrelid = 'public.products'::regclass
          and confrelid = 'public.categories'::regclass
          and contype = 'f'
    loop
        execute format('alter table public.products drop constraint %I', category_fk.conname);
    end loop;

    alter table public.products
        add constraint products_category_id_store_id_fkey
        foreign key (category_id, store_id)
        references public.categories(id, store_id)
        on delete set null (category_id);
end;
$$;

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

drop policy if exists "Store admins can view assigned stores" on public.stores;
create policy "Store admins can view assigned stores"
on public.stores for select
using (public.is_store_admin(id));

drop policy if exists "Store admins can update store information" on public.stores;
create policy "Store admins can update store information"
on public.stores for update
using (public.is_store_admin(id))
with check (public.is_store_admin(id));

revoke insert, update, delete on public.stores from public, anon, authenticated;
revoke update (id, name, slug, description, address, phone, is_published, created_at, updated_at)
    on public.stores from public, anon, authenticated;
grant update (description, address, phone) on public.stores to authenticated;

update public.stores
set name = 'Zumrad Market',
    description = case
        when description = 'Demo store for development' then null
        else description
    end,
    updated_at = now()
where slug = 'pilot-store'
  and (
      name <> 'Zumrad Market'
      or description = 'Demo store for development'
  );

commit;
