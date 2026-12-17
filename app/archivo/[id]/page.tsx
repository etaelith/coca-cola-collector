import { query, user } from "@/lib/db";
import { Form, Gallery, Field } from "@/components/Controls";
import { Page, Heading, More } from "@/components/Shared";
import { notFound } from "next/navigation";
export default async function Article({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params,
    me = await user();
  const [a] = await query(
    "select * from historical_articles where id::text=$1",
    [id],
  );
  if (!a) notFound();
  const media = await query(
    "select *,owner=me() mine from item_images where article=$1 order by position",
    [id],
  );
  return (
    <Page>
      <Heading title={a.name} sub={a.kind} />
      <div className="halves">
        <Gallery images={media} />
        <article className="stack">
          <strong>
            {a.certainty} · {a.published ? "Revisado" : "En revisión"}
          </strong>
          <p>
            {[
              a.topic,
              a.company,
              a.province,
              a.year,
              a.end_year,
              a.starts && new Date(a.starts).toISOString().slice(0, 10),
              a.lat,
              a.lng,
            ]
              .filter(Boolean)
              .join(" · ")}
          </p>
          <p>{a.body}</p>
          <h3>Fuentes</h3>
          <p>{a.source}</p>
          {a.item && (
            <More href={"/pieza/" + a.item}>Ver pieza relacionada</More>
          )}
          {me?.staff && (
            <Form
              op="publish"
              id={id}
              label={a.published ? "Retirar publicación" : "Aprobar y publicar"}
            />
          )}
        </article>
      </div>
      {me && (
        <Form op="report" label="Reportar derechos de autor">
          <Field
            name="image"
            label="Fotografía"
            options={media.map((im, i) => ({
              id: im.id,
              name: "Foto " + (i + 1),
            }))}
            required
          />
          <Field name="body" label="Reclamo" required />
        </Form>
      )}
    </Page>
  );
}
