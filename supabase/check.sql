-- Sur un projet dédié, après le rattachement des deux comptes, avant la première synchronisation.
-- Le test est annulé à la fin de la transaction.
begin;
do $$
begin
  if (select count(*) from stats_private.journals) <> 2
     or exists (select 1 from stats_private.journals where rev <> 0) then
    raise exception 'Deux comptes vierges nécessaires';
  end if;
  if has_function_privilege('anon','public.stats_v18(text,text,bigint,text,jsonb,boolean)','EXECUTE')
    or has_table_privilege('authenticated','stats_private.journals','SELECT,INSERT,UPDATE,DELETE')
    or has_table_privilege('anon','stats_private.journals','SELECT,INSERT,UPDATE,DELETE')
    then raise exception 'Droits excessifs'; end if;
  perform set_config('stats_test.a',(select owner_id::text from stats_private.journals where slot='mass'),true);
  perform set_config('stats_test.b',(select owner_id::text from stats_private.journals where slot='recomp'),true);
end $$;
set local role authenticated;
do $$
declare
  r jsonb;
  sample text := '{"sessions":[],"body":{"entries":[]},"private":"local"}';
begin
  perform set_config('request.jwt.claim.sub',gen_random_uuid()::text,true);
  begin
    perform public.stats_v18('read','mass');
    raise exception 'Compte tiers accepté';
  exception when insufficient_privilege then null;
  end;
  perform set_config('request.jwt.claim.sub',current_setting('stats_test.a'),true);
  perform public.stats_v18('save','mass',0,sample,'{"name":"test"}');
  begin
    perform public.stats_v18('save','mass',0,sample,'{}');
    raise exception 'Conflit non détecté';
  exception when sqlstate 'PT409' then null;
  end;
  perform set_config('request.jwt.claim.sub',current_setting('stats_test.b'),true);
  if public.stats_v18('partner','recomp')->>'partner' is not null then raise exception 'Partage par défaut'; end if;
  begin
    perform public.stats_v18('save','mass',1,sample,'{}');
    raise exception 'Écriture croisée';
  exception when insufficient_privilege then null;
  end;
  perform set_config('request.jwt.claim.sub',current_setting('stats_test.a'),true);
  perform public.stats_v18('share','mass',consent=>true);
  perform set_config('request.jwt.claim.sub',current_setting('stats_test.b'),true);
  r := public.stats_v18('partner','recomp');
  if r#>>'{partner,details,name}' is distinct from 'test' or r::text like '%private%' then
    raise exception 'Résumé incorrect';
  end if;
  perform set_config('request.jwt.claim.sub',current_setting('stats_test.a'),true);
  perform public.stats_v18('share','mass',consent=>false);
  perform set_config('request.jwt.claim.sub',current_setting('stats_test.b'),true);
  if public.stats_v18('partner','recomp')->>'partner' is not null then raise exception 'Révocation ignorée'; end if;
end $$;
rollback;
