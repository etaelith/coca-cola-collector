import "server-only";
import { internal, cloud, digest, supa, asUser } from "./db";
import { cookies } from "next/headers";
import { randomUUID, scrypt, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";
import { z } from "zod";
const hash = promisify(scrypt);
export const username = z
  .string()
  .regex(
    /^[a-zA-Z0-9_-]{3,32}$/,
    "Usá de 3 a 32 letras sin tildes, números, guion o guion bajo.",
  );
export async function auth(op: string, d: Record<string, string>) {
  const jar = await cookies();
  if (op === "logout") {
    const t = jar.get("museum")?.value;
    if (t && !cloud)
      await internal((q) =>
        q("delete from local_sessions where token=$1", [digest(t)]),
      );
    jar.delete("museum");
    return "/";
  }
  const email = z
    .email("Ingresá un correo válido.")
    .parse(d.email?.trim().toLowerCase());
  const password = z
    .string()
    .min(8, "La contraseña requiere al menos 8 caracteres.")
    .max(128)
    .parse(d.password);
  const register = op === "register";
  const name = register ? username.parse(d.username) : "";
  let id = "",
    token = "",
    age = 86400;
  if (cloud) {
    const api = supa().auth;
    const result = register
      ? await api.signUp({
          email,
          password,
          options: { data: { username: name } },
        })
      : await api.signInWithPassword({ email, password });
    if (result.error) return "";
    const session = result.data.session;
    if (!session) return "/cuenta?confirmar=1";
    id = session.user.id;
    token = session.access_token;
    age = session.expires_in;
    const alias = username.safeParse(session.user.user_metadata.username);
    await asUser(id, async (q) => {
      if (!(await q("select id from profiles where id=me()")).length) {
        const created = await q(
          "insert into profiles(id,username) values(me(),$1) on conflict do nothing returning id",
          [alias.success ? alias.data : "usuario_" + id.slice(0, 10)],
        );
        if (!created.length)
          await q(
            "insert into profiles(id,username) values(me(),$1) on conflict do nothing",
            ["usuario_" + id.slice(0, 12)],
          );
      }
    });
  } else {
    const salt = randomUUID();
    token = randomUUID() + randomUUID();
    if (register) {
      id = randomUUID();
      const encoded = ((await hash(password, salt, 64)) as Buffer).toString(
        "hex",
      );
      await internal(async (q) => {
        await q("insert into local_users values($1,$2,$3,$4)", [
          id,
          email,
          encoded,
          salt,
        ]);
        await q("insert into museum.profiles(id,username) values($1,$2)", [
          id,
          name,
        ]);
      });
    } else {
      const [u] = await internal((q) =>
        q("select * from local_users where email=$1", [email]),
      );
      const computed = (await hash(password, u?.salt || salt, 64)) as Buffer;
      if (!u || !timingSafeEqual(computed, Buffer.from(u.hash, "hex")))
        return "";
      id = u.id;
    }
    await internal((q) =>
      q("insert into local_sessions values($1,$2,now()+interval '1 day')", [
        digest(token),
        id,
      ]),
    );
  }
  jar.set("museum", token, {
    httpOnly: true,
    sameSite: "lax",
    secure: cloud && process.env.NODE_ENV === "production",
    path: "/",
    maxAge: age,
  });
  return "/cuenta";
}
