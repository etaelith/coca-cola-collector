import { site, asUser } from "@/lib/db";
export const dynamic = "force-dynamic";
export default async function sitemap() {
  const rows = await asUser("", (q) =>
    q(
      "select '/pieza/'||id as path from catalog_items where status not in ('Borrador','Archivada') union all select '/archivo/'||id from historical_articles where published union all select '/coleccion/'||id from collections where visible",
    ),
  );
  return [
    "",
    "/catalogo",
    "/archivo",
    "/mapa",
    "/cronologia",
    "/comunidad",
    ...rows.map((r) => r.path),
  ].map((path) => ({ url: site + path }));
}
