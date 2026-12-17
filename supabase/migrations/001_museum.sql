create extension if not exists pg_trgm;
create schema museum;
set search_path=museum,public,extensions;
create role museum_web nologin nobypassrls;
grant museum_web to current_user;
grant usage on schema museum to museum_web;
create function me() returns uuid language sql stable as $$select nullif(current_setting('museum.uid',true),'')::uuid$$;
create table roles(name text primary key);
insert into roles values ('Coleccionista'),('Colaborador histórico'),('Moderador'),('Administrador');
create table profiles(id uuid primary key, username text unique not null check(username ~ '^[a-zA-Z0-9_-]{3,32}$'), role text not null references roles default 'Coleccionista', visible boolean not null default false, data jsonb not null default '{}');
create unique index usernames on profiles(lower(username));
create function staff() returns boolean language sql stable security definer set search_path=museum as $$select exists(select from profiles where id=me() and role in ('Moderador','Administrador'))$$;
create function editor() returns boolean language sql stable security definer set search_path=museum as $$select exists(select from profiles where id=me() and role <> 'Coleccionista')$$;
create table categories(id serial primary key,name text unique not null,fields text[] not null default '{}',parent int references categories);
insert into categories(name,fields) values ('Envases','{capacity,serial,edition}'),('Publicidad','{campaign,medium}'),('Equipamiento comercial','{serial,capacity,model}'),('Artículos promocionales','{edition,campaign}'),('Documentación histórica','{author,pages}');
insert into categories(parent,name) select id,unnest(case id
when 1 then array['Botellas de vidrio','Botellas de plástico','Latas','Botellas conmemorativas','Envases de edición limitada','Prototipos']
when 2 then array['Carteles enlozados','Carteles metálicos','Afiches','Publicidades en revistas y periódicos','Publicidades televisivas','Publicidades radiales','Exhibidores','Letreros luminosos']
when 3 then array['Heladeras','Máquinas expendedoras','Dispensadores','Cajones','Conservadoras','Equipamiento de embotellado']
when 4 then array['Vasos','Bandejas','Relojes','Juguetes','Vehículos a escala','Ropa','Insignias','Calendarios','Llaveros']
else array['Documentos empresariales','Correspondencia','Manuales','Facturas','Catálogos comerciales','Fotografías industriales','Planos','Registros de marcas','Recortes periodísticos'] end) from categories;
create table brands(name text primary key);
insert into brands values ('Coca-Cola'),('Fanta'),('Sprite'),('Schweppes'),('Fresca'),('TAB'),('Powerade'),('Aquarius'),('Cepita'),('Bonaqua'),('Kin');
create table companies(id uuid primary key default gen_random_uuid(),name text unique not null);
create table bottlers(id uuid primary key default gen_random_uuid(),company uuid references companies not null, country char(2) default 'AR');
create table brand_periods(id uuid primary key default gen_random_uuid(),brand text references brands, company uuid references companies,country char(2) default 'AR',relation text, since int, until_year int, source text not null,check(since<=until_year));
create table catalog_items(
id uuid primary key default gen_random_uuid(), owner uuid references profiles not null default me(),name text not null check(length(name) between 1 and 160), category int references categories,brand text references brands, year int check(year between 1800 and 2200), decade int check(decade%10=0), data jsonb not null default '{}', status text not null default 'Pendiente de revisión' check(status in ('Borrador','Pendiente de revisión','Identificación parcial','Información corroborada','Información en disputa','Archivada')), featured boolean default false, merged uuid references catalog_items,created timestamptz default now(),
document tsvector generated always as (to_tsvector('spanish',name||' '||coalesce(brand,'')||' '||data::text)) stored);
create index search_idx on catalog_items using gin(document);
create index fuzzy on catalog_items using gin(lower(name) gin_trgm_ops);
create index facets on catalog_items(category,brand,year);
create index by_owner on catalog_items(owner);
create table item_revisions(id serial primary key,item uuid references catalog_items,actor uuid references profiles, snapshot jsonb not null,created timestamptz default now());
create index versions on item_revisions(item,id desc);
create table verification_reviews(id serial primary key,item uuid references catalog_items,owner uuid references profiles default me(),note text not null,created timestamptz default now());
create table collections(id uuid primary key default gen_random_uuid(),owner uuid not null references profiles default me(), name text not null, description text,visible boolean default false,created timestamptz default now());
create table collection_items(id uuid primary key default gen_random_uuid(),collection uuid not null references collections on delete cascade,item uuid not null references catalog_items,visible boolean default false,condition text,acquired date,origin text,notes text,duplicate boolean,trade boolean,position int default 0);
create index copies on collection_items(item,collection);
create index shelves on collections(owner);
create table costs(copy uuid primary key references collection_items on delete cascade,price numeric(16,2) check(price>=0));
create table historical_articles(id uuid primary key default gen_random_uuid(),owner uuid not null default me() references profiles,kind text not null,name text not null, body text,source text,year int,end_year int,topic text,certainty text,province text,company text,lat float check(lat between -90 and 90),lng float check(lng between -180 and 180),item uuid references catalog_items,published boolean default false,starts date,created timestamptz default now());
create view historical_locations with(security_invoker=true) as select * from historical_articles where kind='Lugar';
create view historical_events with(security_invoker=true) as select * from historical_articles where kind='Hito';
create view events with(security_invoker=true) as select * from historical_articles where kind='Encuentro';
create table manufacturing_plants(id uuid primary key default gen_random_uuid(),location uuid references historical_articles,bottler uuid references bottlers);
create table sources(id uuid primary key default gen_random_uuid(),reference text not null unique);
create table citations(id uuid primary key default gen_random_uuid(),source uuid not null references sources,item uuid references catalog_items,article uuid references historical_articles,check(num_nonnulls(item,article)=1));
create table item_variants(id uuid primary key default gen_random_uuid(),item uuid references catalog_items,description text not null);
create table item_images(id uuid primary key default gen_random_uuid(),owner uuid not null default me() references profiles,item uuid references catalog_items,profile uuid references profiles,collection uuid references collections,copy uuid references collection_items on delete cascade,article uuid references historical_articles,slot text,position int,caption text,author text,origin text,license text,bytes int,check(num_nonnulls(item,profile,collection,copy,article)=1));
create index photos on item_images(item,position);
create table favorites(owner uuid default me() references profiles,item uuid references catalog_items,primary key(owner,item));
create table wishlists(like favorites including all,foreign key(owner) references profiles, foreign key(item) references catalog_items);
create table follows(owner uuid default me() references profiles,target uuid references profiles,primary key(owner,target),check(owner<>target));
create table comments(id uuid primary key default gen_random_uuid(),owner uuid not null default me() references profiles,item uuid references catalog_items,thread uuid references comments,kind text,body text not null,created timestamptz default now());
create table reports(id uuid primary key default gen_random_uuid(),owner uuid not null default me() references profiles,item uuid references catalog_items,image uuid references item_images,body text not null,resolved boolean default false,created timestamptz default now());
create table messages(id uuid primary key default gen_random_uuid(),owner uuid not null default me() references profiles,target uuid not null references profiles,body text not null,created timestamptz default now());
create table notifications(id serial primary key,owner uuid references profiles,body text,created timestamptz default now());
create view trade_listings with(security_invoker=true) as select * from collection_items where trade and visible;
create table audit_log(id serial primary key,actor uuid,relation text,operation text,ref text,created timestamptz default now());
create index audit_rate on audit_log(actor,created);
create function log_change() returns trigger language plpgsql security definer set search_path=museum as $$
begin
insert into audit_log(actor,relation,operation,ref) values(me(),tg_table_name,tg_op,coalesce(to_jsonb(new),to_jsonb(old))->>'id');
if tg_table_name='catalog_items' and tg_op<>'DELETE' then
insert into item_revisions(item,actor,snapshot) values(new.id,me(),to_jsonb(new)-'document');
if new.owner<>me() then insert into notifications(owner,body) values(new.owner,'Ficha actualizada: '||new.name);end if;
elsif tg_table_name='messages' and tg_op='INSERT' then insert into notifications(owner,body) values(new.target,'Recibiste un mensaje privado.');
elsif tg_table_name='comments' and tg_op='INSERT' then insert into notifications(owner,body) select owner,'Nuevo comentario en '||name from catalog_items where id=new.item and owner<>me();
elsif tg_table_name='follows' and tg_op='INSERT' then insert into notifications(owner,body) values(new.target,'Alguien empezó a seguir tu perfil.');
end if;
return null;
end $$;
do $$declare t text; begin
for t in select tablename from pg_tables where schemaname='museum' loop
execute format('alter table museum.%I enable row level security',t);
if t not in ('audit_log','item_revisions','notifications') then execute format('create trigger audit after insert or update or delete on museum.%I for each row execute function museum.log_change()',t); end if;
end loop;
foreach t in array array['categories','brands','roles','companies','brand_periods','bottlers','manufacturing_plants','sources'] loop execute format('create policy reference on %I for select using(true)',t);end loop;
foreach t in array array['favorites','wishlists','follows','collections','costs','collection_items'] loop execute format('grant insert,update,delete on %I to museum_web',t);end loop;
foreach t in array array['favorites','wishlists','follows','collections'] loop execute format('create policy own on %I for all using(owner=me()) with check(owner=me())',t);end loop;
end$$;
grant select on all tables in schema museum to museum_web;
grant usage on all sequences in schema museum to museum_web;
grant insert(id,username),update(username,data,visible) on profiles to museum_web;
create policy profiles_read on profiles for select using(visible or id=me() or staff());
create policy profiles_add on profiles for insert with check(id=me());
create policy profiles_edit on profiles for update using(id=me()) with check(id=me());
grant insert,update on catalog_items,historical_articles,reports to museum_web;
create policy catalog_read on catalog_items for select using(status not in ('Borrador','Archivada') or owner=me() or staff() or merged is not null);
create policy catalog_add on catalog_items for insert with check(owner=me() and status in ('Borrador','Pendiente de revisión') and not featured and merged is null);
create policy catalog_edit on catalog_items for update using(staff() or (owner=me() and status in ('Borrador','Pendiente de revisión','Identificación parcial'))) with check(staff() or (owner=me() and status in ('Borrador','Pendiente de revisión') and not featured and merged is null));
create policy rev on item_revisions for select using(staff() or exists(select from catalog_items where id=item and (owner=me() or (snapshot->>'status' not in ('Borrador','Archivada')))));
grant insert on verification_reviews,item_images,comments,messages to museum_web;
create policy reviews on verification_reviews for all using(staff()) with check(staff() and owner=me());
create policy shelves on collections for select using(visible);
create policy copies on collection_items for select using(visible and exists(select from collections where id=collection and visible));
create policy manage_copy on collection_items for all using(exists(select from collections where id=collection and owner=me())) with check(exists(select from collections where id=collection and owner=me()) and exists(select from catalog_items where id=item));
create policy merge_copy on collection_items for select using(staff() and current_setting('museum.merging',true)='yes');
create policy merge_edit on collection_items for update using(staff() and current_setting('museum.merging',true)='yes');
create policy price on costs for all using(exists(select from collection_items i join collections c on c.id=i.collection where i.id=copy and c.owner=me()));
create policy articles on historical_articles for select using(published or owner=me() or staff());
create policy submit on historical_articles for insert with check(editor() and owner=me() and (not published or staff()));
create policy publish on historical_articles for update using(staff());
create policy variants on item_variants for select using(exists(select from catalog_items where id=item));
create policy cites on citations for select using(exists(select from catalog_items where id=item) or exists(select from historical_articles where id=article));
create policy pictures on item_images for select using(exists(select from catalog_items where id=item) or exists(select from profiles where id=profile) or exists(select from collections where id=collection) or exists(select from collection_items where id=copy) or exists(select from historical_articles where id=article));
create policy upload on item_images for insert with check(owner=me() and (profile=me() or exists(select from catalog_items where id=item and (owner=me() or staff())) or exists(select from collections where id=collection and owner=me()) or exists(select from collection_items i join collections c on c.id=i.collection where i.id=copy and c.owner=me()) or exists(select from historical_articles where id=article and owner=me())));
create policy talk on comments for select using(item is null or exists(select from catalog_items where id=item));
create policy reply on comments for insert with check(owner=me() and (item is null or exists(select from catalog_items where id=item)));
grant delete on comments to museum_web;
create policy remove_comment on comments for delete using(owner=me() or staff());
create policy inbox on messages for select using(owner=me() or target=me());
create policy send on messages for insert with check(owner=me());
create policy notices on notifications for select using(owner=me());
create policy flag on reports for insert with check(owner=me());
create policy flags on reports for select using(owner=me() or staff());
create policy resolve on reports for update using(staff());
create policy audit on audit_log for select using(staff());
reset search_path;
