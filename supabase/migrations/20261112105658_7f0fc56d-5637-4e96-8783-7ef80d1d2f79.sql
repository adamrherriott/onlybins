create policy "Bin images upload own folder" on storage.objects for insert to authenticated
  with check (bucket_id = 'bin-images' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "Bin images read when bin visible" on storage.objects for select to anon, authenticated
  using (bucket_id = 'bin-images' and (
    ((storage.foldername(name))[1] = auth.uid()::text)
    or exists (select 1 from public.bins b where b.image_path = storage.objects.name)));
create policy "Bin images delete own" on storage.objects for delete to authenticated
  using (bucket_id = 'bin-images' and (storage.foldername(name))[1] = auth.uid()::text);

create policy "Avatars upload own folder" on storage.objects for insert to authenticated
  with check (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "Avatars update own" on storage.objects for update to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text)
  with check (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "Avatars read when profile visible" on storage.objects for select to anon, authenticated
  using (bucket_id = 'avatars' and (
    ((storage.foldername(name))[1] = auth.uid()::text)
    or exists (select 1 from public.profiles p where p.avatar_url = storage.objects.name)));
create policy "Avatars delete own" on storage.objects for delete to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);