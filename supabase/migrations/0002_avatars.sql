-- Profile pictures. Paste into the Supabase SQL Editor and run once, after 0001_init.sql.
--
-- Public bucket: a profile picture shows in Who's going and the header, so anyone with its link can
-- view it (like a Google profile photo). Only you can add, replace or delete files in your own folder,
-- "avatars/{your user id}/…".

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('avatars', 'avatars', true, 2097152, array['image/jpeg', 'image/png', 'image/webp']);

create policy "Upload own avatar" on storage.objects for insert to authenticated
  with check (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "Replace own avatar" on storage.objects for update to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "Delete own avatar" on storage.objects for delete to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);
-- Listing your own folder, so old pictures can be cleaned up when you upload a new one
create policy "List own avatars" on storage.objects for select to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);

-- Names: 1–60 characters, no blank names
alter table public.profiles
  add constraint display_name_length check (display_name is null or char_length(btrim(display_name)) between 1 and 60);

-- Lets the app create the profile row itself if the sign-up trigger ever missed one
create policy "Create own profile" on public.profiles for insert to authenticated
  with check (id = auth.uid());
