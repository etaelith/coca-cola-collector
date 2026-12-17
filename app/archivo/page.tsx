import { query, user } from "@/lib/db";
import { Page, Heading, Cards, More, photo } from "@/components/Shared";
export default async function Archive() {
  const me = await user();
  const rows = await query(
    "select c.*," +
      photo("article") +
      " from historical_articles c where published order by created desc",
  );
  const periods = await query(
    "select b.*,c.name from brand_periods b left join companies c on c.id=b.company order by b.since",
  );
  return (
    <Page>
      <Heading title="Archivo histórico" sub="Investigación y memoria">
        {me?.editor && (
          <More href="/archivo/nuevo">Proponer investigación</More>
        )}
      </Heading>
      <div className="row">
        <More href="/cronologia">Línea de tiempo</More>
        <More href="/mapa">Mapa histórico</More>
      </div>
      <div className="stack">
        <h2>Investigaciones y documentos</h2>
        <p>
          Las fuentes y el grado de certeza acompañan cada publicación. Los
          testimonios e hipótesis se identifican por separado.
        </p>
        {rows.length ? (
          <Cards rows={rows} route="archivo" />
        ) : (
          <p>Aún no hay publicaciones revisadas.</p>
        )}
      </div>
      {periods.length > 0 && (
        <div>
          <h2>Marcas y empresas</h2>
          {periods.map((p) => (
            <p key={p.id}>
              {[
                p.brand,
                p.country,
                p.name,
                p.relation,
                p.since,
                p.until_year,
                p.source,
              ]
                .filter(Boolean)
                .join(" · ")}
            </p>
          ))}
        </div>
      )}
    </Page>
  );
}
