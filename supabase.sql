create table peliculas (id bigint primary key, data jsonb not null);
alter table peliculas enable row level security;
create policy "leer" on peliculas for select to anon using (true);
create policy "crear" on peliculas for insert to anon with check (true);
create policy "editar" on peliculas for update to anon using (true) with check (true);
grant select, insert, update on peliculas to anon;
