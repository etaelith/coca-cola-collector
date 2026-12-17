insert into storage.buckets(id,name,public,file_size_limit) values ('museum','museum',false,12582912) on conflict do nothing;
