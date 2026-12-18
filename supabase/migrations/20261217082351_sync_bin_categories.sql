-- Bring the historical category enum into line with the upload form.
alter type public.bin_category add value if not exists 'bin_stores';
alter type public.bin_category add value if not exists 'reverse_vending_machines';
alter type public.bin_category add value if not exists 'bin_truck';
alter type public.bin_category add value if not exists 'bring_banks';
