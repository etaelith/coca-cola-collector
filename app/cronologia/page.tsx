import { Page, Heading, More } from "@/components/Shared";
import { query } from "@/lib/db";
import { decades } from "@/lib/fields";
export default async function Timeline({
  searchParams,
}: {
  searchParams: Promise<{ decade: string }>;
}) {
  const { decade } = await searchParams;
  const rows = await query(
    "select id,year,kind,name,'archivo' route from historical_articles where published and year is not null union all select id,coalesce(year,decade),status,name,'pieza' from catalog_items where coalesce(year,decade) is not null and status not in ('Borrador','Archivada') order by 2",
  );
  const list = rows.filter(
    (r) => !decade || Math.floor(r.year / 10) * 10 === Number(decade),
  );
  return (
    <Page>
      <Heading title="Línea de tiempo" sub="Archivo histórico" />
      <div className="decades">
        {decades.map((n) => (
          <a
            className={String(n) === decade ? "underline" : ""}
            key={n}
            href={"?decade=" + n}
          >
            {n}
          </a>
        ))}
      </div>
      <More href="/cronologia">Todos los años</More>
      {list.length ? (
        list.map((r) => (
          <a className="panel row" href={"/" + r.route + "/" + r.id} key={r.id}>
            <h2>{r.year}</h2>
            <span>{r.kind}</span>
            <strong>{r.name}</strong>
          </a>
        ))
      ) : (
        <p>No hay registros fechados para este período.</p>
      )}
    </Page>
  );
}
