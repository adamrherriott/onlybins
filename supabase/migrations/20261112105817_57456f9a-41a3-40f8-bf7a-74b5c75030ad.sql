create policy "Admins delete bin images" on storage.objects for delete to authenticated
  using (bucket_id = 'bin-images' and public.has_role(auth.uid(), 'admin'));