"use server";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { z } from "zod";
import { auth, username } from "@/lib/auth";
import { uid, asUser, internal, cloud, supa, digest } from "@/lib/db";
import { itemSchema, profile, common, kinds } from "@/lib/fields";
import { upload, cleanup } from "@/lib/media";
const rates = new Map<string, number[]>();
function limit(key: string, cap: number) {
  const now = Date.now(),
    list = (rates.get(key) || []).filter((t) => now - t < 60000);
  if (list.length >= cap) throw Error("rate");
  if (rates.size > 10000) rates.clear();
  rates.set(key, [...list, now]);
}
const required = z
  .string()
  .trim()
  .min(1, "Falta completar un campo obligatorio.")
  .max(6000);
export async function submit(_: string, f: FormData): Promise<string> {
  let to = "";
  const keys: string[] = [];
  try {
    const d = Object.fromEntries(
      [...f.entries()]
        .filter(([k, v]) => typeof v === "string" && !k.startsWith("$"))
        .map(([k, v]) => [k, z.string().max(6000).parse(v).trim()]),
    ) as Record<string, string>;
    const { op, id } = d;
    if (["register", "login", "logout"].includes(op)) {
      limit(
        digest((await headers()).get("x-real-ip") || d.email || "guest"),
        14,
      );
      to = await auth(op, { ...d, password: String(f.get("password")) });
      if (!to) return "Revisá el correo y la contraseña o confirmá tu cuenta.";
    } else {
      const actor = await uid();
      if (!actor) return "Ingresá para continuar.";
      limit(actor, 35);
      if (op === "erase") {
        if (d.confirm !== "ELIMINAR") return "Escribí ELIMINAR para confirmar.";
        const media = await internal(async (q) => {
          const ids = await q(
            "select id from museum.item_images where owner=$1 and item is null and article is null",
            [actor],
          );
          for (const t of [
            "messages",
            "follows",
            "notifications",
            "favorites",
            "wishlists",
            "reports",
          ])
            await q(
              "delete from museum." +
                t +
                " where owner=$1" +
                (["messages", "follows"].includes(t) ? " or target=$1" : ""),
              [actor],
            );
          await q(
            "update museum.comments set body='[eliminado]' where owner=$1",
            [actor],
          );
          await q(
            "delete from museum.item_images where owner=$1 and item is null and article is null",
            [actor],
          );
          await q("delete from museum.collections where owner=$1", [actor]);
          await q(
            "update museum.profiles set username='baja_'||substr(replace(id::text,'-',''),1,24),data='{}',visible=false,role='Coleccionista' where id=$1",
            [actor],
          );
          if (!cloud) await q("delete from local_users where id=$1", [actor]);
          return ids.flatMap((x) =>
            ["thumb", "full", "original"].map((k) => x.id + "-" + k),
          );
        });
        await cleanup(media);
        if (cloud) {
          const { error } = await supa(true).auth.admin.deleteUser(actor);
          if (error) throw error;
        }
        to = await auth("logout", {});
      } else
        to = await asUser(actor, async (q) => {
          const data = (fields: string[]) =>
            JSON.stringify(
              Object.fromEntries(
                fields.filter((k) => d[k]).map((k) => [k, d[k]]),
              ),
            );
          const flag = (k: string) => d[k] === "on";
          const { staff, editor } = (await q("select staff(),editor()"))[0];
          switch (op) {
            case "profile":
              await q(
                "update profiles set username=$1,data=$2,visible=$3 where id=me()",
                [username.parse(d.username), data(profile), flag("visible")],
              );
              for (const key of ["avatar", "cover"])
                await upload(q, f, "profile", actor, keys, key);
              return "/cuenta?guardado=1";
            case "item": {
              const name = itemSchema.parse(d).name;
              const [cat] = await q(
                "select coalesce(p.fields,c.fields) fields from categories c left join categories p on p.id=c.parent where c.id=$1",
                [d.child || d.category || null],
              );
              const year = d.year
                ? z.coerce
                    .number()
                    .int()
                    .min(1800)
                    .max(new Date().getFullYear())
                    .parse(d.year)
                : null;
              const args = [
                name,
                d.child || d.category || null,
                d.brand || null,
                year,
                year ? Math.floor(year / 10) * 10 : d.decade || null,
                data([
                  ...common,
                  ...(cat?.fields || []),
                  "variants",
                  "history",
                  "source",
                  "license",
                  "estimated",
                  "approx",
                ]),
                flag("draft") ? "Borrador" : "Pendiente de revisión",
              ];
              const [row] = id
                ? await q(
                    "update catalog_items set name=$1,category=$2,brand=$3,year=$4,decade=$5,data=$6,status=$7,featured=false where id=$8 and merged is null returning id",
                    [...args, id],
                  )
                : await q(
                    "insert into catalog_items(name,category,brand,year,decade,data,status) values($1,$2,$3,$4,$5,$6,$7) returning id",
                    args,
                  );
              if (!row) throw Error("denied");
              await upload(q, f, "item", row.id, keys);
              return "/pieza/" + row.id;
            }
            case "collection": {
              const [c] = await q(
                "insert into collections(name,description,visible) values($1,$2,$3) returning id",
                [required.parse(d.name), d.description, flag("visible")],
              );
              await upload(q, f, "collection", c.id, keys, "cover");
              return "/coleccion/" + c.id;
            }
            case "copy": {
              const [copy] = await q(
                "insert into collection_items(collection,item,visible,condition,acquired,origin,notes,duplicate,trade,position) values($1,$2,$3,$4,$5,$6,$7,$8,$9,$10) returning id",
                [
                  d.collection,
                  id,
                  flag("visible"),
                  d.condition,
                  d.acquired || null,
                  d.origin,
                  d.notes,
                  flag("duplicate"),
                  flag("trade"),
                  d.position || 0,
                ],
              );
              if (d.price)
                await q("insert into costs values($1,$2)", [copy.id, d.price]);
              await upload(q, f, "copy", copy.id, keys);
              return "/coleccion/" + d.collection;
            }
            case "remove":
              await q("delete from collection_items where id=$1", [id]);
              break;
            case "visibility":
              await q(
                "update collections set visible=not visible where id=$1",
                [id],
              );
              break;
            case "favorites":
            case "wishlists":
            case "follows": {
              const col = op === "follows" ? "target" : "item";
              if (
                !(
                  await q(
                    "delete from " +
                      op +
                      " where owner=me() and " +
                      col +
                      "=$1 returning owner",
                    [id],
                  )
                ).length
              )
                await q("insert into " + op + "(" + col + ") values($1)", [id]);
              break;
            }
            case "message":
              await q("insert into messages(target,body) values($1,$2)", [
                id,
                required.parse(d.body),
              ]);
              return "/cuenta?enviado=1";
            case "comment":
              await q(
                "insert into comments(item,thread,kind,body) values($1,$2,$3,$4)",
                [
                  id || null,
                  d.thread || null,
                  d.kind || "Comentario",
                  required.parse(d.body),
                ],
              );
              break;
            case "deleteComment":
              await q("delete from comments where id=$1", [id]);
              break;
            case "report":
              await q("insert into reports(item,image,body) values($1,$2,$3)", [
                id || null,
                d.image || null,
                required.parse(d.body),
              ]);
              return "/cuenta?reporte=1";
            case "article": {
              if (!editor) throw Error();
              const kind = z.enum(kinds).parse(d.kind);
              if (
                kind === "Lugar" &&
                (!d.lat || !d.lng || !flag("publicPlace"))
              )
                throw Error("place");
              if (kind === "Encuentro") required.parse(d.starts);
              const [a] = await q(
                "insert into historical_articles(kind,name,body,source,year,end_year,topic,certainty,province,company,lat,lng,item,starts) values($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14) returning id",
                [
                  kind,
                  required.parse(d.name),
                  d.body,
                  required.parse(d.source),
                  d.year || null,
                  d.end_year || null,
                  d.topic,
                  d.certainty,
                  d.province,
                  d.company,
                  d.lat || null,
                  d.lng || null,
                  d.item || null,
                  d.starts || null,
                ],
              );
              await upload(q, f, "article", a.id, keys);
              return "/archivo?enviado=1";
            }
            default:
              if (!staff) throw Error("denied");
              switch (op) {
                case "role":
                  await q("select assign_role($1,$2)", [d.target, d.role]);
                  break;
                case "category":
                  await q(
                    "insert into categories(name,parent,fields) values($1,$2,coalesce(string_to_array(nullif($3,''),','),'{}'))",
                    [
                      required.parse(d.name),
                      d.parent || null,
                      d.fields.replace(/[^a-zA-Z0-9_,]/g, ""),
                    ],
                  );
                  break;
                case "period": {
                  const brand = required.parse(d.brand);
                  await q(
                    "insert into brands values($1) on conflict do nothing",
                    [brand],
                  );
                  await q(
                    "insert into companies(name) values($1) on conflict do nothing",
                    [required.parse(d.company)],
                  );
                  await q(
                    "insert into brand_periods(brand,company,country,relation,since,until_year,source) select $1,id,$2,$3,$4,$5,$6 from companies where name=$7",
                    [
                      brand,
                      z
                        .string()
                        .regex(/^[A-Z]{2}$/)
                        .parse(d.country),
                      required.parse(d.relation),
                      d.since || null,
                      d.until_year || null,
                      required.parse(d.source),
                      d.company,
                    ],
                  );
                  break;
                }
                case "publish":
                  await q(
                    "update historical_articles set published=not published where id=$1",
                    [id],
                  );
                  break;
                case "resolve":
                  await q("update reports set resolved=true where id=$1", [id]);
                  break;
                case "restore":
                  await q(
                    "update catalog_items c set (name,year,decade,brand,category,data,status,featured)=(v.name,v.year,v.decade,v.brand,v.category,v.data,'Pendiente de revisión',false) from item_revisions r cross join lateral jsonb_populate_record(null::catalog_items,r.snapshot) v where r.id=$1 and c.id=r.item and c.merged is null",
                    [id],
                  );
                  break;
                case "review": {
                  if (
                    d.status === "Información corroborada" ||
                    flag("featured")
                  )
                    required.parse(d.note);
                  await q(
                    "insert into verification_reviews(item,note) values($1,$2)",
                    [id, required.parse(d.note)],
                  );
                  if (d.merge) {
                    const targets = await q(
                      "select id from catalog_items where id in ($1,$2) and merged is null and status not in ('Borrador','Archivada') order by id for update",
                      [id, d.merge],
                    );
                    if (targets.length !== 2) throw Error("denied");
                    await q("select set_config('museum.merging','yes',true)");
                    await q(
                      "update collection_items set item=$1 where item=$2",
                      [d.merge, id],
                    );
                  }
                  await q(
                    "update catalog_items set status=$1,featured=$2,merged=$3 where id=$4 and merged is null",
                    [
                      d.merge ? "Archivada" : d.status,
                      flag("featured"),
                      d.merge || null,
                      id,
                    ],
                  );
                  break;
                }
                default:
                  throw Error("denied");
              }
          }
          return "";
        });
    }
  } catch (e: any) {
    await cleanup(keys);
    if (e instanceof z.ZodError) return e.issues[0].message;
    if (e.code === "23505") return "Ese correo o nombre ya está en uso.";
    if (e.message === "rate") return "Demasiados intentos. Esperá un minuto.";
    if (e.message === "place")
      return "Indicá coordenadas y confirmá que es un lugar público.";
    if (e.message === "media")
      return "Revisá el formato, el tamaño o el límite de almacenamiento.";
    if (process.env.NODE_ENV === "development")
      console.error(e.code, e.message);
    return "No se pudo guardar. Revisá los datos y tus permisos.";
  }
  revalidatePath("/", "layout");
  if (to) redirect(to);
  return "Guardado";
}
