import { Page, Heading, More } from "@/components/Shared";
import { query } from "@/lib/db";
import { Field } from "@/components/Controls";
import Map from "@/components/Map";
import { decades, types } from "@/lib/fields";
export default async function Locations({
  searchParams,
}: {
  searchParams: Promise<Record<string, string>>;
}) {
  const p = await searchParams;
  const all = await query(
    "select * from historical_locations where published and lat is not null and lng is not null",
  );
  const rows = all.filter(
    (r) =>
      ["province", "company", "topic"].every((k) => !p[k] || p[k] === r[k]) &&
      (!p.decade ||
        (r.year &&
          r.year < Number(p.decade) + 10 &&
          (!r.end_year || r.end_year >= Number(p.decade)))),
  );
  return (
    <Page>
      <Heading title="Mapa histórico" sub="Territorio argentino" />
      <form className="filters">
        <Field
          name="decade"
          label="Década"
          options={decades}
          value={p.decade}
        />
        <Field
          name="province"
          options={[...new Set(all.map((r) => r.province).filter(Boolean))]}
          value={p.province}
        />
        <Field
          name="company"
          label="Empresa"
          options={[...new Set(all.map((r) => r.company).filter(Boolean))]}
          value={p.company}
        />
        <Field
          name="topic"
          label="Tipo"
          options={[
            ...new Set([...types, ...all.map((r) => r.topic).filter(Boolean)]),
          ]}
          value={p.topic}
        />
        <button className="btn solid self-end">Filtrar mapa</button>
      </form>
      <Map
        places={rows.map(({ id, lat, lng, name }) => ({ id, lat, lng, name }))}
      />
      <p>
        {rows.length} ubicaciones públicas documentadas. Se excluyen domicilios
        particulares.
      </p>
      {rows.map((r) => (
        <More key={r.id} href={"/archivo/" + r.id}>
          {r.name}
        </More>
      ))}
    </Page>
  );
}
