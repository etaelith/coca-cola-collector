import "server-only";
import sharp from "sharp";
import { writeFile, readFile, mkdir, unlink } from "node:fs/promises";
import { randomUUID } from "node:crypto";
import { cloud, supa, Query } from "./db";
const root =
  process.env.MUSEUM_E2E === "1" ? ".local/media-test" : ".local/media";
export async function file(key: string) {
  if (!cloud) return readFile(root + "/" + key);
  const { data, error } = await supa(true).storage.from("museum").download(key);
  if (error) throw error;
  return Buffer.from(await data.arrayBuffer());
}
export async function cleanup(keys: string[]) {
  if (!keys.length) return;
  if (cloud) await supa(true).storage.from("museum").remove(keys);
  else await Promise.allSettled(keys.map((key) => unlink(root + "/" + key)));
}
export async function upload(
  q: Query,
  f: FormData,
  parent: "item" | "profile" | "collection" | "copy" | "article",
  ref: string,
  keys: string[],
  slot = "photos",
) {
  const files = f
    .getAll(slot)
    .filter((v): v is File => typeof v !== "string" && v.size > 0);
  if (!files.length) return;
  if (
    files.length > 6 ||
    files.reduce((s, v) => s + v.size, 0) > 48 * 1024 ** 2
  )
    throw Error("media");
  await q("select pg_advisory_xact_lock(hashtext(me()::text))");
  let total = Number(
    (
      await q(
        "select coalesce(sum(bytes),0) as n from item_images where owner=me()",
      )
    )[0].n,
  );
  if (!cloud) await mkdir(root, { recursive: true });
  for (const [i, img] of files.entries()) {
    if (
      img.size > 12 * 1024 ** 2 ||
      !["image/png", "image/jpeg", "image/webp"].includes(img.type)
    )
      throw Error("media");
    const raw = Buffer.from(await img.arrayBuffer());
    const source = sharp(raw, { limitInputPixels: 40000000 });
    const meta = await source.metadata();
    if (
      !["jpeg", "png", "webp"].includes(meta.format) ||
      (meta.pages && meta.pages > 1)
    )
      throw Error("media");
    const id = randomUUID();
    const parts: [string, Buffer][] = [["original", raw]];
    for (const [name, width] of [
      ["full", 2400],
      ["thumb", 600],
    ] as const)
      parts.push([
        name,
        await source
          .clone()
          .rotate()
          .resize({ width, withoutEnlargement: true })
          .webp({ quality: 92 })
          .toBuffer(),
      ]);
    const size = parts.reduce((n, p) => n + p[1].length, 0);
    total += size;
    if (total > 256 * 1024 ** 2) throw Error("media");
    const field = (k: string) =>
      String(f.get(slot + i + k) || "").slice(0, 300);
    await q(
      "insert into item_images(id," +
        parent +
        ",position,slot,caption,author,origin,license,bytes) values($1,$2,$3,$4,$5,$6,$7,$8,$9)",
      [
        id,
        ref,
        i,
        slot,
        field("caption"),
        field("author"),
        field("origin"),
        field("license") || "Derechos reservados",
        size,
      ],
    );
    for (const [suffix, b] of parts) {
      const key = id + "-" + suffix;
      if (cloud) {
        const { error } = await supa(true)
          .storage.from("museum")
          .upload(key, b, {
            contentType: suffix === "original" ? img.type : "image/webp",
          });
        if (error) throw error;
      } else await writeFile(root + "/" + key, b);
      keys.push(key);
    }
  }
}
