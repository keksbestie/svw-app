-- Bilder im Feedback-Formular: eigener Speicher-Ordner (Bucket) in Supabase.
-- Im Supabase SQL-Editor ausführen.
-- Jede:r darf Bilder hochladen (auch ohne Anmeldung), aber nur JPG/PNG/WebP bis 2 MB.
-- Ansehen geht nur über den langen, zufälligen Link in der Mail; eine Liste aller Bilder gibt es nicht.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('feedback-images', 'feedback-images', true, 2097152, array['image/jpeg','image/png','image/webp'])
on conflict (id) do update
  set public = true, file_size_limit = 2097152, allowed_mime_types = array['image/jpeg','image/png','image/webp'];

drop policy if exists "feedback_images_upload" on storage.objects;
create policy "feedback_images_upload" on storage.objects
  for insert to anon, authenticated
  with check (bucket_id = 'feedback-images');
