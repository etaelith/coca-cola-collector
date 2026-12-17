import { query, taxonomy } from "@/lib/db";
import { Field } from "@/components/Controls";
import {
  Heading,
  Page,
  SearchBar,
  Cards,
  photo,
  publicItems,
  More,
} from "@/components/Shared";
import { statuses, decades } from "@/lib/fields";
export const metadata = { title: "Catálogo" };
export default async function Catalog({
  searchParams,
}: {
  searchParams: Promise<Record<string, string>>;
}) {
  const p = Object.fromEntries(
    Object.entries(await searchParams)
      .filter(([, v]) => typeof v === "string" && v)
      .map(([k, v]) => [k, v.slice(0, 120)]),
  );
  const { categories, brands } = await taxonomy();
  const where = [publicItems],
    args: string[] = [];
  function add(v: string) {
    args.push(v);
    return "$" + args.length;
  }
  let rank = "c.created desc";
  if (p.q) {
    const k = add(p.q);
    const ts = "websearch_to_tsquery('spanish'," + k + ")";
    where.push(
      `(document @@ ${ts} or lower(c.name) % lower(${k}) or word_similarity(lower(${k}),lower(c.name))>0.52 or c.name ilike '%'||${k}||'%' or c.year::text=${k})`,
    );
    rank = `ts_rank(document,${ts})+similarity(lower(c.name),lower(${k})) desc,c.created desc`;
  }
  if (p.category) {
    const k = add(p.category);
    where.push("(c.category::text=" + k + " or g.parent::text=" + k + ")");
  }
  for (const key of ["year", "brand", "decade", "status"])
    if (p[key]) where.push("c." + key + "::text=" + add(p[key]));
  const attrs = [
    "province",
    "town",
    "bottler",
    "maker",
    "material",
    "capacity",
  ];
  for (const key of attrs)
    if (p[key])
      where.push("c.data->>'" + key + "' ilike '%'||" + add(p[key]) + "||'%'");
  if (p.condition)
    where.push(
      "exists(select from collection_items i where i.item=c.id and i.condition ilike '%'||" +
        add(p.condition) +
        "||'%')",
    );
  if (p.order === "Antigüedad") rank = "coalesce(c.year,c.decade),c.created";
  if (p.order === "Incorporación") rank = "c.created desc";
  const page = Math.max(1, Math.min(100000, parseInt(p.page) || 1));
  const rows = await query(
    "select c.*,count(*) over() total," +
      photo("item") +
      " from catalog_items c left join categories g on g.id=c.category where " +
      where.join(" and ") +
      " order by " +
      rank +
      ",c.id limit 24 offset " +
      (page - 1) * 24,
    args,
  );
  const link = (n: number) =>
    "?" + new URLSearchParams({ ...p, page: String(n) });
  return (
    <Page>
      <Heading title="Catálogo" sub="Archivo de piezas">
        <More href="/aportar">Aportar una pieza</More>
      </Heading>
      <form className="stack">
        <SearchBar value={p.q} />
        <div className="filters">
          <Field name="category" options={categories} value={p.category} />
          <Field name="brand" options={brands} value={p.brand} />
          <Field
            name="decade"
            label="Década"
            options={decades}
            value={p.decade}
          />
          <Field
            name="order"
            label="Ordenar por"
            options={["Relevancia", "Antigüedad", "Incorporación"]}
            value={p.order || "Relevancia"}
          />
        </div>
        <details
          open={
            !!p.filtros ||
            attrs.concat("year", "condition", "status").some((k) => p[k])
          }
        >
          <summary>Filtros avanzados</summary>
          <div className="filters">
            {["year", ...attrs].map((k) => (
              <Field name={k} key={k} value={p[k]} />
            ))}
            <Field
              name="condition"
              label="Estado de conservación"
              value={p.condition}
            />
            <Field
              name="status"
              label="Verificación"
              value={p.status}
              options={statuses.slice(1, -1)}
            />
          </div>
        </details>
        <div className="row">
          <button className="btn solid">Aplicar filtros</button>
          <a href="/catalogo">Limpiar búsqueda</a>
        </div>
      </form>
      {rows.length ? (
        <div>
          <h2>
            {String(rows[0].total)}{" "}
            {Number(rows[0].total) === 1 ? "resultado" : "resultados"}
          </h2>
          <Cards rows={rows} />
        </div>
      ) : (
        <div className="panel stack">
          <h2>Sin piezas para mostrar</h2>
          <p>Podés cambiar la búsqueda o aportar una ficha al archivo.</p>
          <More href="/aportar">Crear ficha</More>
        </div>
      )}
      <div className="row">
        {page > 1 && <a href={link(page - 1)}>Anterior</a>}
        {Number(rows[0]?.total) > page * 24 && (
          <a href={link(page + 1)}>Siguiente</a>
        )}
      </div>
    </Page>
  );
}
