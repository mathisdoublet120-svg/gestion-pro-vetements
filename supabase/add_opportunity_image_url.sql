-- Extension des opportunités : URL de photo fournie manuellement au scanner.
alter table public.resale_opportunities
  add column if not exists image_url text;
