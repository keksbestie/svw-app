-- Bilder im Feedback-Formular (nur für angemeldete Nutzer:innen, automatische Löschung nach 7 Tagen).
-- Im Supabase SQL-Editor ausführen. Schritt 3 (Löschjob) braucht einmalig den "service_role"-Schlüssel
-- (Supabase → Project Settings → API). Er wird nur verschlüsselt im Supabase-Tresor (Vault) abgelegt.

-- 1) Privater Ordner: nur JPG/PNG/WebP bis 2 MB, keine öffentlichen Links
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('feedback-images', 'feedback-images', false, 2097152, array['image/jpeg','image/png','image/webp'])
on conflict (id) do update
  set public = false, file_size_limit = 2097152, allowed_mime_types = array['image/jpeg','image/png','image/webp'];

-- 2) Nur angemeldete Nutzer:innen, nur im eigenen Unterordner (Name = eigene Nutzer-ID)
drop policy if exists "feedback_images_upload" on storage.objects;
create policy "feedback_images_upload" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'feedback-images' and (storage.foldername(name))[1] = auth.uid()::text);

drop policy if exists "feedback_images_own_read" on storage.objects;
create policy "feedback_images_own_read" on storage.objects
  for select to authenticated
  using (bucket_id = 'feedback-images' and (storage.foldername(name))[1] = auth.uid()::text);

-- 3) Täglich um 03:17 Uhr alle Bilder löschen, die älter als 7 Tage sind
create extension if not exists pg_cron;
create extension if not exists pg_net;
select vault.create_secret('HIER_SERVICE_ROLE_SCHLUESSEL_EINFUEGEN', 'service_role_key');

create or replace function public.feedback_images_cleanup() returns void
language plpgsql security definer set search_path = public as $$
declare names text[]; k text;
begin
  select array_agg(name) into names from storage.objects
   where bucket_id = 'feedback-images' and created_at < now() - interval '7 days';
  if names is null then return; end if;
  select decrypted_secret into k from vault.decrypted_secrets where name = 'service_role_key';
  perform net.http_delete(
    url := 'https://vgfboblfpulgvqiotlog.supabase.co/storage/v1/object/feedback-images',
    headers := jsonb_build_object('Authorization', 'Bearer ' || k, 'apikey', k, 'Content-Type', 'application/json'),
    body := jsonb_build_object('prefixes', to_jsonb(names)));
end $$;
revoke all on function public.feedback_images_cleanup() from public, anon, authenticated;

select cron.schedule('feedback-images-cleanup', '17 3 * * *', 'select public.feedback_images_cleanup()');
