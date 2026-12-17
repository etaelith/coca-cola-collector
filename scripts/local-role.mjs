import { PGlite } from "@electric-sql/pglite";
import { pg_trgm } from "@electric-sql/pglite/contrib/pg_trgm";
import { existsSync } from "node:fs";
if (!existsSync(".local/postgres/PG_VERSION") || existsSync(".next/dev/lock"))
  throw Error("Primero registrá la cuenta y detené el servidor local.");
const db = new PGlite("./.local/postgres", { extensions: { pg_trgm } });
try {
  const result = await db.query(
    "update museum.profiles set role=$2 where username=$1 returning username,role",
    [process.argv[2], process.argv[3] || "Administrador"],
  );
  if (!result.rows.length) throw Error("Usuario inexistente");
  console.log(result.rows[0]);
} finally {
  await db.close();
}
