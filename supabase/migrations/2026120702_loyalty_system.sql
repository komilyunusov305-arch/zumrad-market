begin;

create table if not exists public.profiles (
    id uuid primary key references auth.users(id) on delete cascade,
    full_name text not null default '' check (length(full_name) <= 100),
    email text,
    phone text,
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now()
);

create unique index if not exists profiles_phone_verified_idx
    on public.profiles (phone)
    where phone is not null;

create table if not exists public.loyalty_admin_users (
    store_id uuid not null references public.stores(id) on delete cascade,
    user_id uuid not null references auth.users(id) on delete cascade,
    role text not null check (role in ('cashier', 'admin', 'owner')),
    created_at timestamptz not null default now(),
    primary key (store_id, user_id)
);

create table if not exists public.loyalty_cards (
    id uuid primary key default gen_random_uuid(),
    store_id uuid not null references public.stores(id) on delete cascade,
    customer_id uuid not null references auth.users(id) on delete restrict,
    public_code uuid not null unique default gen_random_uuid(),
    stamps_balance integer not null default 0 check (stamps_balance >= 0),
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now(),
    unique (store_id, customer_id),
    unique (id, store_id, customer_id)
);

create table if not exists public.purchase_requests (
    id uuid primary key default gen_random_uuid(),
    store_id uuid not null references public.stores(id) on delete cascade,
    loyalty_card_id uuid not null,
    customer_id uuid not null references auth.users(id) on delete restrict,
    amount_uzs bigint not null check (amount_uzs > 0),
    receipt_reference text not null check (length(btrim(receipt_reference)) between 1 and 120),
    receipt_reference_key text generated always as (lower(btrim(receipt_reference))) stored,
    status text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
    stamp_awarded boolean not null default false,
    submitted_by uuid not null references auth.users(id),
    reviewed_by uuid references auth.users(id),
    reviewed_at timestamptz,
    review_note text check (review_note is null or length(review_note) <= 500),
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now(),
    foreign key (loyalty_card_id, store_id, customer_id)
        references public.loyalty_cards(id, store_id, customer_id) on delete cascade,
    unique (id, store_id),
    unique (store_id, receipt_reference_key)
);

create table if not exists public.reward_requests (
    id uuid primary key default gen_random_uuid(),
    store_id uuid not null references public.stores(id) on delete cascade,
    loyalty_card_id uuid not null,
    customer_id uuid not null references auth.users(id) on delete restrict,
    reward text not null check (reward in ('pepsi_1_5l', 'fanta_1_5l')),
    status text not null default 'pending' check (status in ('pending', 'approved', 'delivered', 'rejected')),
    requested_at timestamptz not null default now(),
    approved_by uuid references auth.users(id),
    approved_at timestamptz,
    delivered_by uuid references auth.users(id),
    delivered_at timestamptz,
    rejected_by uuid references auth.users(id),
    rejected_at timestamptz,
    review_note text check (review_note is null or length(review_note) <= 500),
    foreign key (loyalty_card_id, store_id, customer_id)
        references public.loyalty_cards(id, store_id, customer_id) on delete cascade,
    unique (id, store_id)
);

create unique index if not exists reward_requests_one_open_per_card_idx
    on public.reward_requests (loyalty_card_id)
    where status in ('pending', 'approved');

create table if not exists public.stamp_transactions (
    id uuid primary key default gen_random_uuid(),
    store_id uuid not null references public.stores(id) on delete cascade,
    loyalty_card_id uuid not null,
    customer_id uuid not null references auth.users(id) on delete restrict,
    delta smallint not null check (delta in (1, -10)),
    transaction_type text not null check (transaction_type in ('purchase', 'reward')),
    purchase_request_id uuid,
    reward_request_id uuid,
    created_by uuid not null references auth.users(id),
    created_at timestamptz not null default now(),
    foreign key (loyalty_card_id, store_id, customer_id)
        references public.loyalty_cards(id, store_id, customer_id) on delete cascade,
    foreign key (purchase_request_id, store_id)
        references public.purchase_requests(id, store_id) on delete cascade,
    foreign key (reward_request_id, store_id)
        references public.reward_requests(id, store_id) on delete cascade,
    check (
        (transaction_type = 'purchase' and delta = 1 and purchase_request_id is not null and reward_request_id is null)
        or
        (transaction_type = 'reward' and delta = -10 and reward_request_id is not null and purchase_request_id is null)
    )
);

create unique index if not exists stamp_transactions_purchase_once_idx
    on public.stamp_transactions (purchase_request_id)
    where purchase_request_id is not null;

create unique index if not exists stamp_transactions_reward_once_idx
    on public.stamp_transactions (reward_request_id)
    where reward_request_id is not null;

create index if not exists purchase_requests_store_status_idx
    on public.purchase_requests (store_id, status, created_at desc);
create index if not exists reward_requests_store_status_idx
    on public.reward_requests (store_id, status, requested_at desc);
create index if not exists stamp_transactions_card_created_idx
    on public.stamp_transactions (loyalty_card_id, created_at desc);

create table if not exists public.loyalty_audit_logs (
    id uuid primary key default gen_random_uuid(),
    store_id uuid not null references public.stores(id) on delete cascade,
    actor_user_id uuid not null references auth.users(id),
    action text not null,
    entity_type text not null,
    entity_id uuid,
    details jsonb not null default '{}'::jsonb,
    created_at timestamptz not null default now()
);

create index if not exists loyalty_audit_logs_store_created_idx
    on public.loyalty_audit_logs (store_id, created_at desc);

create or replace function public.loyalty_purchase_stamp_count(p_amount_uzs bigint)
returns integer
language sql
immutable
strict
set search_path = pg_catalog
as $$
    select case when p_amount_uzs >= 200000 then 1 else 0 end;
$$;

create or replace function public.has_loyalty_role(target_store_id uuid, allowed_roles text[])
returns boolean
language sql
stable
security definer
set search_path = pg_catalog, public, auth
as $$
    select exists (
        select 1
        from public.loyalty_admin_users lau
        where lau.store_id = target_store_id
          and lau.user_id = auth.uid()
          and lau.role = any (allowed_roles)
    );
$$;

create or replace function public.loyalty_admin_role(p_store_id uuid)
returns text
language sql
stable
security definer
set search_path = pg_catalog, public, auth
as $$
    select lau.role
    from public.loyalty_admin_users lau
    where lau.store_id = p_store_id
      and lau.user_id = auth.uid();
$$;

create or replace function public.sync_loyalty_profile_from_auth()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
    metadata_name text;
begin
    metadata_name := coalesce(
        nullif(btrim(new.raw_user_meta_data ->> 'full_name'), ''),
        nullif(btrim(new.raw_user_meta_data ->> 'name'), ''),
        ''
    );

    insert into public.profiles (id, full_name, email, phone)
    values (
        new.id,
        metadata_name,
        case when new.email_confirmed_at is not null then new.email else null end,
        case when new.phone_confirmed_at is not null then new.phone else null end
    )
    on conflict (id) do update
    set full_name = case
            when public.profiles.full_name = '' then excluded.full_name
            else public.profiles.full_name
        end,
        email = excluded.email,
        phone = excluded.phone,
        updated_at = now();

    return new;
end;
$$;

drop trigger if exists auth_user_sync_loyalty_profile on auth.users;
create trigger auth_user_sync_loyalty_profile
after insert or update on auth.users
for each row execute function public.sync_loyalty_profile_from_auth();

insert into public.profiles (id, full_name, email, phone)
select
    u.id,
    coalesce(nullif(btrim(u.raw_user_meta_data ->> 'full_name'), ''), nullif(btrim(u.raw_user_meta_data ->> 'name'), ''), ''),
    case when u.email_confirmed_at is not null then u.email else null end,
    case when u.phone_confirmed_at is not null then u.phone else null end
from auth.users u
on conflict (id) do nothing;

drop trigger if exists profiles_set_updated_at on public.profiles;
create trigger profiles_set_updated_at before update on public.profiles
for each row execute function public.set_updated_at();

drop trigger if exists loyalty_cards_set_updated_at on public.loyalty_cards;
create trigger loyalty_cards_set_updated_at before update on public.loyalty_cards
for each row execute function public.set_updated_at();

create or replace function public.loyalty_ensure_card(p_store_id uuid)
returns table (card_id uuid, public_code uuid, stamps_balance integer)
language plpgsql
security definer
set search_path = pg_catalog, public, auth
as $$
begin
    if auth.uid() is null then
        raise exception 'Authentication is required.';
    end if;
    if not exists (
        select 1 from public.stores s
        where s.id = p_store_id and s.is_published = true
    ) then
        raise exception 'This store is not available for loyalty registration.';
    end if;
    if not exists (select 1 from public.profiles p where p.id = auth.uid()) then
        raise exception 'Customer profile is not ready.';
    end if;
    if not exists (
        select 1 from public.profiles p
        where p.id = auth.uid() and (p.email is not null or p.phone is not null)
    ) then
        raise exception 'Verify your email address or phone number before opening a loyalty card.';
    end if;

    insert into public.loyalty_cards (store_id, customer_id)
    values (p_store_id, auth.uid())
    on conflict (store_id, customer_id) do nothing;

    return query
    select lc.id, lc.public_code, lc.stamps_balance
    from public.loyalty_cards lc
    where lc.store_id = p_store_id and lc.customer_id = auth.uid();
end;
$$;

create or replace function public.loyalty_update_customer_name(p_full_name text)
returns void
language plpgsql
security invoker
set search_path = pg_catalog, public, auth
as $$
begin
    if auth.uid() is null or length(btrim(p_full_name)) not between 1 and 100 then
        raise exception 'A valid customer name is required.';
    end if;

    update public.profiles
    set full_name = btrim(p_full_name)
    where id = auth.uid();

    if not found then
        raise exception 'Customer profile was not found.';
    end if;
end;
$$;

create or replace function public.loyalty_submit_purchase(
    p_store_id uuid,
    p_customer_identifier text,
    p_amount_uzs bigint,
    p_receipt_reference text
)
returns jsonb
language plpgsql
security definer
set search_path = pg_catalog, public, auth
as $$
declare
    v_customer_id uuid;
    v_card_id uuid;
    v_customer_name text;
    v_customer_phone text;
    v_identifier text;
    v_request_id uuid;
begin
    if not public.has_loyalty_role(p_store_id, array['cashier', 'admin', 'owner']) then
        raise exception 'You are not authorized to submit purchases for this store.';
    end if;
    if p_amount_uzs is null or p_amount_uzs <= 0 then
        raise exception 'Purchase amount must be greater than zero.';
    end if;
    if p_receipt_reference is null or length(btrim(p_receipt_reference)) not between 1 and 120 then
        raise exception 'Receipt/reference must contain 1 to 120 characters.';
    end if;
    if p_customer_identifier is null or length(btrim(p_customer_identifier)) < 3 then
        raise exception 'Enter a customer phone number or scan their loyalty QR code.';
    end if;

    v_identifier := btrim(p_customer_identifier);
    if left(upper(v_identifier), 8) = 'ZUMRAD: ' then
        v_identifier := btrim(substr(v_identifier, 9));
    elsif left(upper(v_identifier), 7) = 'ZUMRAD:' then
        v_identifier := btrim(substr(v_identifier, 8));
    end if;

    if left(upper(btrim(p_customer_identifier)), 7) = 'ZUMRAD:' then
        select lc.customer_id, lc.id, p.full_name, p.phone
        into v_customer_id, v_card_id, v_customer_name, v_customer_phone
        from public.loyalty_cards lc
        join public.profiles p on p.id = lc.customer_id
        where lc.store_id = p_store_id
          and lc.public_code::text = v_identifier;
    else
        select lc.customer_id, lc.id, p.full_name, p.phone
        into v_customer_id, v_card_id, v_customer_name, v_customer_phone
        from public.profiles p
        join public.loyalty_cards lc on lc.customer_id = p.id and lc.store_id = p_store_id
        where regexp_replace(coalesce(p.phone, ''), '[^0-9+]', '', 'g')
            = regexp_replace(btrim(p_customer_identifier), '[^0-9+]', '', 'g');
    end if;

    if v_card_id is null then
        raise exception 'No verified loyalty customer was found for this phone number or QR code.';
    end if;

    insert into public.purchase_requests (
        store_id, loyalty_card_id, customer_id, amount_uzs,
        receipt_reference, submitted_by
    )
    values (
        p_store_id, v_card_id, v_customer_id, p_amount_uzs,
        btrim(p_receipt_reference), auth.uid()
    )
    returning id into v_request_id;

    insert into public.loyalty_audit_logs (
        store_id, actor_user_id, action, entity_type, entity_id, details
    )
    values (
        p_store_id, auth.uid(), 'purchase_submitted', 'purchase_request', v_request_id,
        jsonb_build_object('amount_uzs', p_amount_uzs, 'customer_id', v_customer_id)
    );

    return jsonb_build_object(
        'request_id', v_request_id,
        'customer_id', v_customer_id,
        'customer_name', v_customer_name,
        'customer_phone', v_customer_phone,
        'status', 'pending'
    );
end;
$$;

create or replace function public.loyalty_review_purchase(
    p_request_id uuid,
    p_decision text,
    p_note text default null
)
returns jsonb
language plpgsql
security definer
set search_path = pg_catalog, public, auth
as $$
declare
    v_request public.purchase_requests%rowtype;
    v_stamp_count integer;
    v_balance integer;
begin
    select * into v_request
    from public.purchase_requests
    where id = p_request_id
    for update;
    if not found then
        raise exception 'Purchase request was not found.';
    end if;
    if not public.has_loyalty_role(v_request.store_id, array['admin', 'owner']) then
        raise exception 'Only store administrators can approve or reject purchases.';
    end if;
    if v_request.customer_id = auth.uid() then
        raise exception 'You cannot approve or reject your own purchase.';
    end if;
    if v_request.status <> 'pending' then
        raise exception 'Only pending purchase requests can be reviewed.';
    end if;
    if p_decision is null or p_decision not in ('approve', 'reject') then
        raise exception 'Decision must be approve or reject.';
    end if;
    if p_note is not null and length(p_note) > 500 then
        raise exception 'Review note cannot exceed 500 characters.';
    end if;

    v_stamp_count := case
        when p_decision = 'approve' then public.loyalty_purchase_stamp_count(v_request.amount_uzs)
        else 0
    end;

    update public.purchase_requests
    set status = case when p_decision = 'approve' then 'approved' else 'rejected' end,
        stamp_awarded = v_stamp_count = 1,
        reviewed_by = auth.uid(),
        reviewed_at = now(),
        review_note = nullif(btrim(p_note), '')
    where id = p_request_id;

    if v_stamp_count = 1 then
        update public.loyalty_cards
        set stamps_balance = stamps_balance + 1
        where id = v_request.loyalty_card_id
          and store_id = v_request.store_id
          and customer_id = v_request.customer_id
        returning stamps_balance into v_balance;
        if not found then
            raise exception 'Customer loyalty card was not found.';
        end if;

        insert into public.stamp_transactions (
            store_id, loyalty_card_id, customer_id, delta, transaction_type,
            purchase_request_id, created_by
        )
        values (
            v_request.store_id, v_request.loyalty_card_id, v_request.customer_id,
            1, 'purchase', p_request_id, auth.uid()
        );
    end if;

    insert into public.loyalty_audit_logs (
        store_id, actor_user_id, action, entity_type, entity_id, details
    )
    values (
        v_request.store_id, auth.uid(),
        case when p_decision = 'approve' then 'purchase_approved' else 'purchase_rejected' end,
        'purchase_request', p_request_id,
        jsonb_build_object(
            'amount_uzs', v_request.amount_uzs,
            'stamps_awarded', v_stamp_count,
            'note', nullif(btrim(p_note), '')
        )
    );

    return jsonb_build_object(
        'request_id', p_request_id,
        'status', case when p_decision = 'approve' then 'approved' else 'rejected' end,
        'stamps_awarded', v_stamp_count,
        'balance', v_balance
    );
end;
$$;

create or replace function public.loyalty_request_reward(
    p_store_id uuid,
    p_reward text
)
returns jsonb
language plpgsql
security definer
set search_path = pg_catalog, public, auth
as $$
declare
    v_card public.loyalty_cards%rowtype;
    v_request_id uuid;
begin
    if auth.uid() is null then
        raise exception 'Authentication is required.';
    end if;
    if p_reward is null or p_reward not in ('pepsi_1_5l', 'fanta_1_5l') then
        raise exception 'Choose Pepsi 1.5L or Fanta 1.5L.';
    end if;

    select * into v_card
    from public.loyalty_cards
    where store_id = p_store_id and customer_id = auth.uid()
    for update;
    if not found then
        raise exception 'Loyalty card was not found.';
    end if;
    if v_card.stamps_balance < 10 then
        raise exception 'Ten stamps are required to request a reward.';
    end if;
    if exists (
        select 1 from public.reward_requests rr
        where rr.loyalty_card_id = v_card.id
          and rr.status in ('pending', 'approved')
    ) then
        raise exception 'A reward request is already in progress.';
    end if;

    insert into public.reward_requests (store_id, loyalty_card_id, customer_id, reward)
    values (p_store_id, v_card.id, auth.uid(), p_reward)
    returning id into v_request_id;

    return jsonb_build_object('request_id', v_request_id, 'status', 'pending');
end;
$$;

create or replace function public.loyalty_review_reward(
    p_request_id uuid,
    p_decision text,
    p_note text default null
)
returns jsonb
language plpgsql
security definer
set search_path = pg_catalog, public, auth
as $$
declare
    v_request public.reward_requests%rowtype;
begin
    select * into v_request
    from public.reward_requests
    where id = p_request_id
    for update;
    if not found then
        raise exception 'Reward request was not found.';
    end if;
    if not public.has_loyalty_role(v_request.store_id, array['admin', 'owner']) then
        raise exception 'Only store administrators can review reward requests.';
    end if;
    if v_request.customer_id = auth.uid() then
        raise exception 'You cannot review your own reward request.';
    end if;
    if v_request.status <> 'pending' then
        raise exception 'Only pending reward requests can be reviewed.';
    end if;
    if p_decision is null or p_decision not in ('approve', 'reject') then
        raise exception 'Decision must be approve or reject.';
    end if;
    if p_note is not null and length(p_note) > 500 then
        raise exception 'Review note cannot exceed 500 characters.';
    end if;

    if p_decision = 'approve' then
        update public.reward_requests
        set status = 'approved', approved_by = auth.uid(), approved_at = now()
        where id = p_request_id;
    else
        update public.reward_requests
        set status = 'rejected', rejected_by = auth.uid(), rejected_at = now(),
            review_note = nullif(btrim(p_note), '')
        where id = p_request_id;
    end if;

    insert into public.loyalty_audit_logs (
        store_id, actor_user_id, action, entity_type, entity_id, details
    )
    values (
        v_request.store_id, auth.uid(),
        case when p_decision = 'approve' then 'reward_approved' else 'reward_rejected' end,
        'reward_request', p_request_id,
        jsonb_build_object('reward', v_request.reward, 'note', nullif(btrim(p_note), ''))
    );

    return jsonb_build_object(
        'request_id', p_request_id,
        'status', case when p_decision = 'approve' then 'approved' else 'rejected' end
    );
end;
$$;

create or replace function public.loyalty_deliver_reward(p_request_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = pg_catalog, public, auth
as $$
declare
    v_request public.reward_requests%rowtype;
    v_balance integer;
begin
    select * into v_request
    from public.reward_requests
    where id = p_request_id
    for update;
    if not found then
        raise exception 'Reward request was not found.';
    end if;
    if not public.has_loyalty_role(v_request.store_id, array['admin', 'owner']) then
        raise exception 'Only store administrators can mark rewards as delivered.';
    end if;
    if v_request.customer_id = auth.uid() then
        raise exception 'You cannot deliver your own reward request.';
    end if;
    if v_request.status <> 'approved' then
        raise exception 'Only approved reward requests can be delivered.';
    end if;

    update public.loyalty_cards
    set stamps_balance = stamps_balance - 10
    where id = v_request.loyalty_card_id
      and store_id = v_request.store_id
      and customer_id = v_request.customer_id
      and stamps_balance >= 10
    returning stamps_balance into v_balance;
    if not found then
        raise exception 'The customer no longer has enough stamps for this reward.';
    end if;

    update public.reward_requests
    set status = 'delivered', delivered_by = auth.uid(), delivered_at = now()
    where id = p_request_id;

    insert into public.stamp_transactions (
        store_id, loyalty_card_id, customer_id, delta, transaction_type,
        reward_request_id, created_by
    )
    values (
        v_request.store_id, v_request.loyalty_card_id, v_request.customer_id,
        -10, 'reward', p_request_id, auth.uid()
    );

    insert into public.loyalty_audit_logs (
        store_id, actor_user_id, action, entity_type, entity_id, details
    )
    values (
        v_request.store_id, auth.uid(), 'reward_delivered', 'reward_request', p_request_id,
        jsonb_build_object('reward', v_request.reward, 'stamps_deducted', 10, 'balance', v_balance)
    );

    return jsonb_build_object(
        'request_id', p_request_id,
        'status', 'delivered',
        'stamps_deducted', 10,
        'balance', v_balance
    );
end;
$$;

create or replace function public.loyalty_admin_pending_purchases(p_store_id uuid)
returns table (
    request_id uuid,
    customer_id uuid,
    customer_name text,
    customer_email text,
    customer_phone text,
    amount_uzs bigint,
    receipt_reference text,
    status text,
    created_at timestamptz
)
language plpgsql
security definer
set search_path = pg_catalog, public, auth
as $$
begin
    if not public.has_loyalty_role(p_store_id, array['admin', 'owner']) then
        raise exception 'Only store administrators can view pending purchase approvals.';
    end if;
    return query
    select pr.id, pr.customer_id, p.full_name, p.email, p.phone,
           pr.amount_uzs, pr.receipt_reference, pr.status, pr.created_at
    from public.purchase_requests pr
    join public.profiles p on p.id = pr.customer_id
    where pr.store_id = p_store_id and pr.status = 'pending'
    order by pr.created_at asc;
end;
$$;

create or replace function public.loyalty_admin_pending_rewards(p_store_id uuid)
returns table (
    request_id uuid,
    customer_id uuid,
    customer_name text,
    customer_email text,
    customer_phone text,
    reward text,
    status text,
    requested_at timestamptz
)
language plpgsql
security definer
set search_path = pg_catalog, public, auth
as $$
begin
    if not public.has_loyalty_role(p_store_id, array['admin', 'owner']) then
        raise exception 'Only store administrators can view pending reward approvals.';
    end if;
    return query
    select rr.id, rr.customer_id, p.full_name, p.email, p.phone,
           rr.reward, rr.status, rr.requested_at
    from public.reward_requests rr
    join public.profiles p on p.id = rr.customer_id
    where rr.store_id = p_store_id and rr.status in ('pending', 'approved')
    order by rr.requested_at asc;
end;
$$;

create or replace function public.loyalty_admin_search_customers(p_store_id uuid, p_query text)
returns table (
    customer_id uuid,
    customer_name text,
    customer_email text,
    customer_phone text,
    card_id uuid,
    public_code uuid,
    stamps_balance integer
)
language plpgsql
security definer
set search_path = pg_catalog, public, auth
as $$
declare
    v_query text := lower(btrim(coalesce(p_query, '')));
    v_phone_query text := regexp_replace(coalesce(p_query, ''), '[^0-9+]', '', 'g');
begin
    if not public.has_loyalty_role(p_store_id, array['cashier', 'admin', 'owner']) then
        raise exception 'You are not authorized to search loyalty customers.';
    end if;
    if length(v_query) < 2 then
        raise exception 'Enter at least two characters to search.';
    end if;
    return query
    select lc.customer_id, p.full_name, p.email, p.phone,
           lc.id, lc.public_code, lc.stamps_balance
    from public.loyalty_cards lc
    join public.profiles p on p.id = lc.customer_id
    where lc.store_id = p_store_id
      and (
        strpos(lower(p.full_name), v_query) > 0
        or strpos(lower(coalesce(p.email, '')), v_query) > 0
        or (length(v_phone_query) >= 2 and
            strpos(regexp_replace(coalesce(p.phone, ''), '[^0-9+]', '', 'g'), v_phone_query) > 0)
        or lc.public_code::text = v_query
      )
    order by p.full_name
    limit 25;
end;
$$;

create or replace function public.loyalty_admin_customer_history(p_store_id uuid, p_customer_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = pg_catalog, public, auth
as $$
declare
    v_card public.loyalty_cards%rowtype;
    v_profile public.profiles%rowtype;
begin
    if not public.has_loyalty_role(p_store_id, array['cashier', 'admin', 'owner']) then
        raise exception 'You are not authorized to view loyalty history.';
    end if;

    select * into v_card from public.loyalty_cards
    where store_id = p_store_id and customer_id = p_customer_id;
    if not found then
        raise exception 'Loyalty customer was not found.';
    end if;
    select * into v_profile from public.profiles where id = p_customer_id;

    return jsonb_build_object(
        'profile', jsonb_build_object(
            'id', v_profile.id,
            'full_name', v_profile.full_name,
            'email', v_profile.email,
            'phone', v_profile.phone
        ),
        'card', jsonb_build_object(
            'id', v_card.id,
            'public_code', v_card.public_code,
            'stamps_balance', v_card.stamps_balance
        ),
        'purchases', coalesce((
            select jsonb_agg(to_jsonb(pr) - 'receipt_reference_key' order by pr.created_at desc)
            from public.purchase_requests pr
            where pr.store_id = p_store_id and pr.customer_id = p_customer_id
        ), '[]'::jsonb),
        'transactions', coalesce((
            select jsonb_agg(to_jsonb(st) order by st.created_at desc)
            from public.stamp_transactions st
            where st.store_id = p_store_id and st.customer_id = p_customer_id
        ), '[]'::jsonb),
        'rewards', coalesce((
            select jsonb_agg(to_jsonb(rr) order by rr.requested_at desc)
            from public.reward_requests rr
            where rr.store_id = p_store_id and rr.customer_id = p_customer_id
        ), '[]'::jsonb)
    );
end;
$$;

alter table public.profiles enable row level security;
alter table public.loyalty_admin_users enable row level security;
alter table public.loyalty_cards enable row level security;
alter table public.purchase_requests enable row level security;
alter table public.reward_requests enable row level security;
alter table public.stamp_transactions enable row level security;
alter table public.loyalty_audit_logs enable row level security;

drop policy if exists "Customers can view their own profile" on public.profiles;
create policy "Customers can view their own profile"
on public.profiles for select to authenticated
using (id = auth.uid());

drop policy if exists "Customers can update their own name" on public.profiles;
create policy "Customers can update their own name"
on public.profiles for update to authenticated
using (id = auth.uid())
with check (id = auth.uid());

drop policy if exists "Customers and loyalty staff can view cards" on public.loyalty_cards;
create policy "Customers and loyalty staff can view cards"
on public.loyalty_cards for select to authenticated
using (
    customer_id = auth.uid()
    or public.has_loyalty_role(store_id, array['cashier', 'admin', 'owner'])
);

drop policy if exists "Customers can view their own purchase requests" on public.purchase_requests;
create policy "Customers can view their own purchase requests"
on public.purchase_requests for select to authenticated
using (customer_id = auth.uid());

drop policy if exists "Loyalty staff can view purchase requests" on public.purchase_requests;
create policy "Loyalty staff can view purchase requests"
on public.purchase_requests for select to authenticated
using (public.has_loyalty_role(store_id, array['cashier', 'admin', 'owner']));

drop policy if exists "Customers can view their own reward requests" on public.reward_requests;
create policy "Customers can view their own reward requests"
on public.reward_requests for select to authenticated
using (customer_id = auth.uid());

drop policy if exists "Loyalty staff can view reward requests" on public.reward_requests;
create policy "Loyalty staff can view reward requests"
on public.reward_requests for select to authenticated
using (public.has_loyalty_role(store_id, array['cashier', 'admin', 'owner']));

drop policy if exists "Customers and staff can view stamp transactions" on public.stamp_transactions;
create policy "Customers and staff can view stamp transactions"
on public.stamp_transactions for select to authenticated
using (
    customer_id = auth.uid()
    or public.has_loyalty_role(store_id, array['cashier', 'admin', 'owner'])
);

drop policy if exists "Store administrators can view loyalty audit logs" on public.loyalty_audit_logs;
create policy "Store administrators can view loyalty audit logs"
on public.loyalty_audit_logs for select to authenticated
using (public.has_loyalty_role(store_id, array['admin', 'owner']));

drop policy if exists "Loyalty staff can view assigned stores" on public.stores;
create policy "Loyalty staff can view assigned stores"
on public.stores for select to authenticated
using (public.has_loyalty_role(id, array['cashier', 'admin', 'owner']));

revoke all on public.profiles, public.loyalty_admin_users, public.loyalty_cards,
    public.purchase_requests, public.reward_requests, public.stamp_transactions,
    public.loyalty_audit_logs
from public, anon, authenticated;

grant select on public.profiles, public.loyalty_cards, public.purchase_requests,
    public.reward_requests, public.stamp_transactions, public.loyalty_audit_logs
to authenticated;
grant update (full_name) on public.profiles to authenticated;

revoke all on function public.loyalty_purchase_stamp_count(bigint) from public, anon, authenticated;
grant execute on function public.loyalty_purchase_stamp_count(bigint) to anon, authenticated;

revoke all on function public.has_loyalty_role(uuid, text[]) from public, anon, authenticated;
grant execute on function public.has_loyalty_role(uuid, text[]) to authenticated;

revoke all on function public.loyalty_admin_role(uuid) from public, anon, authenticated;
grant execute on function public.loyalty_admin_role(uuid) to authenticated;

revoke all on function public.loyalty_ensure_card(uuid) from public, anon, authenticated;
grant execute on function public.loyalty_ensure_card(uuid) to authenticated;

revoke all on function public.loyalty_update_customer_name(text) from public, anon, authenticated;
grant execute on function public.loyalty_update_customer_name(text) to authenticated;

revoke all on function public.loyalty_submit_purchase(uuid, text, bigint, text) from public, anon, authenticated;
grant execute on function public.loyalty_submit_purchase(uuid, text, bigint, text) to authenticated;

revoke all on function public.loyalty_review_purchase(uuid, text, text) from public, anon, authenticated;
grant execute on function public.loyalty_review_purchase(uuid, text, text) to authenticated;

revoke all on function public.loyalty_request_reward(uuid, text) from public, anon, authenticated;
grant execute on function public.loyalty_request_reward(uuid, text) to authenticated;

revoke all on function public.loyalty_review_reward(uuid, text, text) from public, anon, authenticated;
grant execute on function public.loyalty_review_reward(uuid, text, text) to authenticated;

revoke all on function public.loyalty_deliver_reward(uuid) from public, anon, authenticated;
grant execute on function public.loyalty_deliver_reward(uuid) to authenticated;

revoke all on function public.loyalty_admin_pending_purchases(uuid) from public, anon, authenticated;
grant execute on function public.loyalty_admin_pending_purchases(uuid) to authenticated;

revoke all on function public.loyalty_admin_pending_rewards(uuid) from public, anon, authenticated;
grant execute on function public.loyalty_admin_pending_rewards(uuid) to authenticated;

revoke all on function public.loyalty_admin_search_customers(uuid, text) from public, anon, authenticated;
grant execute on function public.loyalty_admin_search_customers(uuid, text) to authenticated;

revoke all on function public.loyalty_admin_customer_history(uuid, uuid) from public, anon, authenticated;
grant execute on function public.loyalty_admin_customer_history(uuid, uuid) to authenticated;

commit;
