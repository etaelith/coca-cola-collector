set search_path=museum,public,extensions;
do $$begin
if exists(select from pg_namespace where nspname='extensions') then grant usage on schema extensions to museum_web; end if;
end$$;
alter table item_images add column created timestamptz not null default clock_timestamp();
create index image_profile on item_images(profile,slot,created desc);
create index messages_receiver on messages(target,created desc);
create index comments_thread on comments(item,thread,created desc);
create index publishing on historical_articles(kind,published,year);
create index reference_lookup on citations(item,article);
create function admin() returns boolean language sql stable security definer set search_path=museum as $$select exists(select from profiles where id=me() and role='Administrador')$$;
create function assign_role(target_id uuid,value text) returns void language plpgsql security definer set search_path=museum as $$
begin
if not admin() or target_id=me() then raise exception 'Usuario sin permiso';end if;
update profiles set role=value where id=target_id and username not like 'baja\_%' escape '\';
end$$;
revoke execute on function assign_role(uuid,text) from public;
grant execute on function assign_role(uuid,text) to museum_web;
grant insert on brands,companies,brand_periods,categories to museum_web;
create policy add_brand on brands for insert with check(admin());
create policy add_company on companies for insert with check(admin());
create policy add_period on brand_periods for insert with check(admin());
create policy add_category on categories for insert with check(admin());
alter policy copies on collection_items using(visible and exists(select from collections where id=collection and visible) and exists(select from catalog_items where id=item and status not in ('Borrador','Archivada')));
drop policy reference on sources;
create policy linked on sources for select using(exists(select from citations c where c.source=sources.id));
create function references_for_record() returns trigger language plpgsql security definer set search_path=museum as $$
declare src uuid; reference_string text; obj uuid;doc uuid;part text;
begin
if tg_table_name='catalog_items' then
obj:=new.id;
reference_string:=new.data->>'source';
delete from item_variants where item=obj;
for part in select regexp_split_to_table(new.data->>'variants',E'\n') loop
if trim(part)<>'' then insert into item_variants(item,description) values(obj,trim(part));end if;
end loop;
else
doc:=new.id;
reference_string:=new.source;
end if;
delete from citations where item=obj or article=doc;
for part in select regexp_split_to_table(reference_string,E'\n') loop
if trim(part)<>'' then
insert into sources(reference) values(trim(part)) on conflict(reference) do update set reference=excluded.reference returning id into src;
insert into citations(source,item,article) values(src,obj,doc);
end if;
end loop;
return new;
end$$;
create trigger sync_refs after insert or update of data on catalog_items for each row execute function references_for_record();
create trigger sync_refs after insert or update of source on historical_articles for each row execute function references_for_record();
reset search_path;
