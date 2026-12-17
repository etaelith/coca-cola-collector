import "server-only";
import { cache } from "react";
import { cookies } from "next/headers";
import { readFile, mkdir } from "node:fs/promises";
import postgres from "postgres";
import { createClient } from "@supabase/supabase-js";
import { createHash } from "node:crypto";
export type Row = Record<string, any>;
export type Query = (s: string, p?: any[]) => Promise<Row[]>;
type Engine = <T>(f: (q: Query) => Promise<T>) => Promise<T>;
export const cloud = !!process.env.DATABASE_URL;
export function supa(service = false) {
  return createClient(
    process.env.SUPABASE_URL!,
    service
      ? process.env.SUPABASE_SERVICE_ROLE_KEY!
      : process.env.SUPABASE_ANON_KEY!,
    { auth: { autoRefreshToken: false, persistSession: false } },
  );
}
async function init(): Promise<Engine> {
  if (cloud) {
    const sql = postgres(process.env.DATABASE_URL!, {
      max: 5,
      prepare: false,
      ssl: "require",
    });
    return async (f) =>
      sql.begin(async (tx) =>
        f(async (s, p = []) => [...(await tx.unsafe(s, p))]),
      ) as ReturnType<typeof f>;
  }
  if (
    process.env.SUPABASE_URL ||
    (process.env.NODE_ENV === "production" && process.env.ALLOW_LOCAL !== "1")
  )
    throw Error("Falta configurar Supabase");
  const { PGlite } = await import("@electric-sql/pglite");
  const { pg_trgm } = await import("@electric-sql/pglite/contrib/pg_trgm");
  await mkdir(".local", { recursive: true });
  const db = new PGlite(
    process.env.MUSEUM_E2E === "1" ? "memory://" : "./.local/postgres",
    { extensions: { pg_trgm } },
  );
  if (
    !(await db.query("select from pg_namespace where nspname='museum'")).rows
      .length
  ) {
    await db.exec(
      "begin;" +
        (await readFile("supabase/migrations/001_museum.sql", "utf8")) +
        `create table local_users(id uuid primary key,email text unique,hash text,salt text);
create table local_sessions(token text primary key,id uuid references local_users on delete cascade,expires timestamptz);commit;`,
    );
  }
  if (
    !(
      await db.query(
        "select from information_schema.columns where table_schema='museum' and table_name='item_images' and column_name='created'",
      )
    ).rows.length
  ) {
    await db.exec(
      "begin;" +
        (await readFile("supabase/migrations/003_editorial.sql", "utf8")) +
        "commit;",
    );
  }
  return (f) =>
    db.transaction((tx) =>
      f(async (s, p = []) => (await tx.query<Row>(s, p)).rows),
    );
}
const g = globalThis as typeof globalThis & { museum?: Promise<Engine> };
export async function internal<T>(f: (q: Query) => Promise<T>) {
  return (await (g.museum ??= init()))(f);
}
export const digest = (s: string) =>
  createHash("sha256").update(s).digest("hex");
export const uid = cache(async () => {
  let token = (await cookies()).get("museum")?.value;
  if (!token) return "";
  if (cloud) return (await supa().auth.getUser(token)).data.user?.id || "";
  return internal(async (q) =>
    String(
      (
        await q(
          "select id from local_sessions where token=$1 and expires>now()",
          [digest(token)],
        )
      )[0]?.id || "",
    ),
  );
});
export async function asUser<T>(id: string, fn: (q: Query) => Promise<T>) {
  return internal(async (q) => {
    await q("set local search_path=museum,public,extensions");
    await q("set local role museum_web");
    await q("select set_config('museum.uid',$1,true)", [id]);
    return fn(q);
  });
}
export const query: Query = async (s, p) => asUser(await uid(), (q) => q(s, p));
export const user = cache(
  async () =>
    (
      await query(
        "select *,staff() as staff,editor() as editor from profiles where id=me()",
      )
    )[0],
);
export const taxonomy = cache(async () => ({
  categories: await query("select * from categories order by id"),
  brands: await query("select name from brands order by name"),
}));
export const site = process.env.SITE_URL || "http://localhost:3000";
