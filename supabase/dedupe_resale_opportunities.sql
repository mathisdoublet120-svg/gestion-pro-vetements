-- Resale Bot Pro: empêcher atomiquement les annonces en double.
-- À exécuter une seule fois dans Supabase SQL Editor.
begin;

-- Conserver l'opportunité la plus récente pour chaque URL déjà dupliquée.
with ranked as (
  select
    ctid,
    row_number() over (
      partition by user_id, listing_url
      order by created_at desc nulls last, id desc
    ) as duplicate_rank
  from public.resale_opportunities
  where listing_url is not null and btrim(listing_url) <> ''
)
delete from public.resale_opportunities as opportunities
using ranked
where opportunities.ctid = ranked.ctid
  and ranked.duplicate_rank > 1;

-- Les valeurs NULL restent autorisées pour les anciennes lignes sans URL.
create unique index if not exists resale_opportunities_user_listing_url_uidx
  on public.resale_opportunities (user_id, listing_url);

commit;
