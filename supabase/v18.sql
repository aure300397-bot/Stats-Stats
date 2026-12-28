-- Projet dédié. Exécuter avec le propriétaire de la base.
begin;
create schema if not exists stats_private;
revoke all on schema stats_private from public, anon, authenticated;
create table if not exists stats_private.journals (
  owner_id uuid primary key references auth.users(id) on delete cascade,
  slot text unique not null check (slot in ('mass','recomp')),
  rev bigint not null default 0,
  changed timestamptz,
  journal text,
  preview jsonb,
  share_with uuid references auth.users(id) on delete set null,
  check (share_with is distinct from owner_id),
  check (octet_length(journal) <= 6291456),
  check (octet_length(preview::text) <= 6291456)
);
alter table stats_private.journals enable row level security;
revoke all on stats_private.journals from public, anon, authenticated;

-- Pas d'argument identifiant un autre utilisateur. Aucun droit direct sur les tables.
create or replace function public.stats_v18(
  action text, profile_slot text, expected bigint default null,
  payload text default null, summary jsonb default null, consent boolean default null
) returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  mine stats_private.journals%rowtype;
  partner jsonb;
  data jsonb;
begin
  select * into mine from stats_private.journals where owner_id = auth.uid() for update;
  if not found or mine.slot is distinct from profile_slot then
    raise exception 'account' using errcode = '42501';
  end if;
  if action = 'save' then
    if expected is distinct from mine.rev then raise exception 'conflict' using errcode = 'PT409'; end if;
    data := payload::jsonb;
    if jsonb_typeof(data) is distinct from 'object'
      or coalesce(data->>'mode','mass') <> mine.slot
      or jsonb_typeof(data->'sessions') is distinct from 'array'
      or jsonb_typeof(data->'body'->'entries') is distinct from 'array'
      or jsonb_typeof(summary) is distinct from 'object' then
      raise exception 'invalid journal' using errcode = '22023';
    end if;
    update stats_private.journals set journal = payload, preview = summary,
      rev = rev + 1, changed = now() where owner_id = auth.uid() returning * into mine;
  elsif action = 'share' then
    if consent is null or (consent and mine.rev = 0) then raise exception 'consent'; end if;
    if consent then
      select owner_id into mine.share_with from stats_private.journals where owner_id <> auth.uid();
      if not found then raise exception 'missing partner'; end if;
    else
      mine.share_with := null;
    end if;
    update stats_private.journals set share_with = mine.share_with
      where owner_id = auth.uid() returning * into mine;
  elsif action is null or action not in ('status','read','partner') then
    raise exception 'invalid action';
  end if;
  if action in ('status','partner') then
    select jsonb_build_object('slot',slot,'changed',changed,'name',preview->'name','photo',preview->'photo',
      'details',case when action = 'partner' then preview end)
      into partner from stats_private.journals
      where owner_id <> auth.uid() and share_with = auth.uid() and preview is not null;
  end if;
  return jsonb_build_object('slot',mine.slot,'rev',mine.rev,'sharing',mine.share_with is not null,
    'changed',mine.changed,'partner',partner,
    'journal',case when action = 'read' then mine.journal end);
end $$;
revoke all on function public.stats_v18(text,text,bigint,text,jsonb,boolean) from public,anon,authenticated;
grant execute on function public.stats_v18(text,text,bigint,text,jsonb,boolean) to authenticated;
commit;
