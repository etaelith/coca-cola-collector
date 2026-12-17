import test from "node:test";
import assert from "node:assert/strict";
import { PGlite } from "@electric-sql/pglite";
import { pg_trgm } from "@electric-sql/pglite/contrib/pg_trgm";
import { readFileSync } from "node:fs";
import { randomUUID } from "node:crypto";
import { mkdirSync } from "node:fs";

test("PostgreSQL en disco conserva los datos al reabrir", async () => {
  mkdirSync(".local", { recursive: true });
  const path = "./.local/test-persistence";
  const id = randomUUID();
  const first = new PGlite(path);
  await first.exec("create table if not exists probe(id uuid primary key)");
  await first.query("insert into probe values ($1)", [id]);
  await first.close();
  const second = new PGlite(path);
  try {
    const saved = await second.query("select id from probe where id=$1", [id]);
    assert.equal(saved.rows[0].id, id);
    await second.query("delete from probe where id=$1", [id]);
  } finally {
    await second.close();
  }
});
test("Migración, acceso cruzado, auditoría y privacidad", async () => {
  let db = new PGlite({ extensions: { pg_trgm } });
  await db.exec(readFileSync("supabase/migrations/001_museum.sql", "utf8"));
  await db.exec(readFileSync("supabase/migrations/003_editorial.sql", "utf8"));
  let a = randomUUID(),
    b = randomUUID(),
    i = randomUUID(),
    j = randomUUID(),
    c = randomUUID(),
    x = randomUUID();
  let run = (s) => db.exec(s),
    rows = async (table) => (await db.query("select * from " + table)).rows;
  await run(
    `set search_path=museum,public;set role museum_web;set museum.uid='${a}';insert into profiles(id,username) values(me(),'primero');insert into catalog_items(id,name) values('${i}','Prueba');insert into catalog_items(id,name,status) values('${j}','Privada','Borrador');insert into collections(id,name,visible) values('${c}','Prueba',true);insert into collection_items(id,collection,item,visible) values('${x}','${c}','${i}',true);insert into costs values('${x}',12)`,
  );
  assert.equal((await rows("costs")).length, 1);
  assert.equal((await rows("categories")).length, 43);
  await assert.rejects(run("update profiles set role='Administrador'"));
  await assert.rejects(
    run("update catalog_items set status='Información corroborada'"),
  );
  await run(
    `set museum.uid='${b}';insert into profiles(id,username) values(me(),'segundo')`,
  );
  assert.equal((await rows("profiles")).length, 1);
  assert.equal((await rows("catalog_items")).length, 1);
  assert.equal((await rows("collection_items")).length, 1);
  assert.equal((await rows("costs")).length, 0);
  assert.equal((await rows("item_revisions")).length, 1);
  await run(
    "update catalog_items set name='Intruso';delete from collection_items",
  );
  assert.equal((await rows("catalog_items"))[0].name, "Prueba");
  assert.equal((await rows("collection_items")).length, 1);
  await run(
    `set museum.uid='${a}';update collections set visible=false;set museum.uid=''`,
  );
  assert.equal((await rows("collection_items")).length, 0);
  await run(
    `set museum.uid='${a}';update catalog_items set data='{"variants":"variante","source":"fuente privada"}' where id='${j}'`,
  );
  assert.equal((await rows("sources")).length, 1);
  await assert.rejects(run(`select assign_role('${b}','Administrador')`));
  await run(`set museum.uid='${b}'`);
  assert.equal((await rows("sources")).length, 0);
  assert.equal((await rows("item_variants")).length, 0);
  await run(
    `reset role;update profiles set role='Administrador' where id='${a}';set role museum_web;set museum.uid='${a}';select assign_role('${b}','Moderador');set museum.uid='${b}';update catalog_items set status='Información corroborada' where id='${i}'`,
  );
  assert.equal(
    (await rows("catalog_items where status='Información corroborada'")).length,
    1,
  );
  assert.equal((await rows("costs")).length, 0);
  await db.close();
});
