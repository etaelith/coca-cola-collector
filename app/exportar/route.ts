import { query, user } from "@/lib/db";
import { PDFDocument, StandardFonts } from "pdf-lib";
export async function GET(req: Request) {
  const params = new URL(req.url).searchParams,
    id = params.get("id");
  const headers = { "Cache-Control": "private, no-store" };
  if (!id) {
    const me = await user();
    if (!me) return new Response(null, { status: 401 });
    const data: Record<string, unknown> = { profile: me };
    for (const table of [
      "collections",
      "catalog_items",
      "favorites",
      "wishlists",
      "reports",
      "messages",
      "comments",
      "historical_articles",
      "notifications",
      "follows",
      "item_images",
    ])
      data[table] = await query("select * from " + table + " where owner=me()");
    data.copies = await query(
      "select i.*,k.price from collection_items i join collections c on i.collection=c.id left join costs k on i.id=k.copy where c.owner=me()",
    );
    return Response.json(data, {
      headers: {
        ...headers,
        "Content-Disposition": "attachment; filename=archivo.json",
      },
    });
  }
  const [shelf] = await query("select * from collections where id::text=$1", [
    id,
  ]);
  if (!shelf) return new Response(null, { status: 404 });
  const copies = await query(
    "select c.name,c.year,i.condition,i.origin,i.notes,i.duplicate,i.trade,i.acquired from collection_items i join catalog_items c on c.id=i.item where collection=$1 order by position,c.name",
    [id],
  );
  const rows = [
    [
      "Nombre",
      "Año",
      "Estado",
      "Procedencia",
      "Observaciones",
      "Repetido",
      "Intercambio",
      "Adquisición",
    ],
    ...copies.map((c) =>
      [
        c.name,
        c.year,
        c.condition,
        c.origin,
        c.notes,
        c.duplicate ? "Sí" : "No",
        c.trade ? "Sí" : "No",
        c.acquired && new Date(c.acquired).toISOString().slice(0, 10),
      ].map((x) => String(x ?? "")),
    ),
  ];
  if (params.has("pdf")) {
    const pdf = await PDFDocument.create(),
      font = await pdf.embedFont(StandardFonts.Helvetica);
    let page = pdf.addPage(),
      y = 780;
    for (const line of [shelf.name, ...rows.map((row) => row.join("  |  "))]) {
      for (const part of String(line)
        .replace(/[^ -~À-ÿ]/g, " ")
        .match(/.{1,60}/g) || []) {
        if (y < 50) {
          page = pdf.addPage();
          y = 780;
        }
        page.drawText(part, { x: 40, y, size: 10, font });
        y -= 15;
      }
      y -= 8;
    }
    return new Response(new Uint8Array(await pdf.save()), {
      headers: {
        ...headers,
        "Content-Type": "application/pdf",
        "Content-Disposition": "attachment; filename=coleccion.pdf",
      },
    });
  }
  return new Response(
    "\ufeff" +
      rows
        .map((row) =>
          row
            .map(
              (s) =>
                '"' +
                (/^[\s]*[=+@-]/.test(s) ? "'" : "") +
                s.replaceAll('"', '""') +
                '"',
            )
            .join(";"),
        )
        .join("\r\n"),
    {
      headers: {
        ...headers,
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": "attachment; filename=coleccion.csv",
      },
    },
  );
}
