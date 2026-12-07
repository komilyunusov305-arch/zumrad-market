-- Run after supabase/migrations/2026120702_loyalty_system.sql.
-- These checks exercise the same database rule used by purchase approval.
do $$
begin
    if public.loyalty_purchase_stamp_count(199999) <> 0 then
        raise exception '199,999 UZS must award zero stamps.';
    end if;
    if public.loyalty_purchase_stamp_count(200000) <> 1 then
        raise exception '200,000 UZS must award exactly one stamp.';
    end if;
    if public.loyalty_purchase_stamp_count(450000) <> 1 then
        raise exception '450,000 UZS must award exactly one stamp.';
    end if;
    if public.loyalty_purchase_stamp_count(1000000) <> 1 then
        raise exception '1,000,000 UZS must award exactly one stamp.';
    end if;
    if has_table_privilege('authenticated', 'public.loyalty_cards', 'UPDATE') then
        raise exception 'Authenticated customers must not be able to change loyalty card balances.';
    end if;
    if has_table_privilege('authenticated', 'public.stamp_transactions', 'INSERT') then
        raise exception 'Authenticated customers must not be able to insert stamp transactions.';
    end if;
    if has_table_privilege('authenticated', 'public.purchase_requests', 'INSERT') then
        raise exception 'Customers must not be able to create purchase requests directly.';
    end if;
    if has_function_privilege('anon', 'public.loyalty_review_purchase(uuid,text,text)', 'EXECUTE') then
        raise exception 'Anonymous users must not execute purchase review functions.';
    end if;
    raise notice 'Loyalty threshold and direct-write privilege checks passed.';
end;
$$;
