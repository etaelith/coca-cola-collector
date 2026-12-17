import { query, user, site } from "@/lib/db";
import { Field, Form, Gallery, Upload } from "@/components/Controls";
import { Heading, Page, More } from "@/components/Shared";
import { labels, statuses } from "@/lib/fields";
import { notFound, redirect } from "next/navigation";
import { z } from "zod";
import { cache } from "react";
type Props = { params: Promise<{ id: string }> };
const find = cache(async (id: string) => {
  if (!z.uuid().safeParse(id).success) notFound();
  const [r] = await query(
    "select c.*,g.name category_name,p.username from catalog_items c left join categories g on c.category=g.id left join profiles p on p.id=c.owner where c.id=$1",
    [id],
  );
  if (!r) notFound();
  if (r.merged) redirect("/pieza/" + r.merged);
  return r;
});
export async function generateMetadata({ params }: Props) {
  const r = await find((await params).id);
  const url = site + "/pieza/" + r.id;
  return {
    title: r.name,
    description: r.data.description,
    alternates: { canonical: url },
    robots: { index: !["Borrador", "Archivada"].includes(r.status) },
    openGraph: { title: r.name, url, description: r.data.description },
  };
}
export default async function Piece({ params }: Props) {
  const { id } = await params,
    r = await find(id),
    me = await user();
  const images = await query(
    "select *,owner=me() mine from item_images where item=$1 order by position,id",
    [id],
  );
  const shelves = await query("select * from collections where owner=me()");
  const [flags] = await query(
    "select exists(select from favorites where item=$1) fav,exists(select from wishlists where item=$1) wish",
    [id],
  );
  const versions = await query(
    "select v.*,p.username from item_revisions v left join profiles p on p.id=v.actor where item=$1 order by v.id desc",
    [id],
  );
  const comments = await query(
    "select c.*,p.username from comments c left join profiles p on p.id=c.owner where item=$1 order by created desc",
    [id],
  );
  return (
    <Page>
      <Heading title={r.name} sub={r.category_name || "Ficha de catálogo"}>
        <span className="badge">{r.status}</span>
      </Heading>
      <div className="halves">
        <Gallery images={images} />
        <div className="stack">
          <p>{r.data.description}</p>
          <dl className="fields">
            {Object.entries({
              brand: r.brand || "Desconocida",
              year: r.year
                ? (r.data.approx ? "c. " : "") + r.year
                : r.decade
                  ? "Década de " + r.decade
                  : "Desconocido",
              ...r.data,
            })
              .filter(([k]) => !["approx", "description"].includes(k))
              .map(([k, v]) => (
                <div key={k}>
                  <dt>{labels[k] || k}</dt>
                  <dd>{String(v)}</dd>
                </div>
              ))}
          </dl>
          <small>
            Aporte de {r.username || "perfil privado"} ·{" "}
            {new Date(r.created).toLocaleDateString("es-AR")}
            <br />
            La revisión documental no certifica la autenticidad del ejemplar.
          </small>
          {me ? (
            <div className="row">
              <Form
                inline
                op="favorites"
                id={id}
                label={
                  flags.fav ? "Quitar de favoritos" : "Guardar en favoritos"
                }
              />
              <Form
                inline
                op="wishlists"
                id={id}
                label={flags.wish ? "Quitar de deseados" : "Lo quiero"}
              />
              {(me.staff ||
                (me.id === r.owner &&
                  statuses.slice(0, 3).includes(r.status))) && (
                <More href={"/editar/" + id}>Editar ficha</More>
              )}
            </div>
          ) : (
            <More href="/cuenta">Ingresá para coleccionar o comentar</More>
          )}
        </div>
      </div>
      {me && (
        <details>
          <summary>Agregar ejemplar a mi colección</summary>
          {shelves.length ? (
            <Form op="copy" id={id} label="Guardar ejemplar">
              <div className="fields">
                <Field
                  name="collection"
                  label="Colección"
                  options={shelves}
                  required
                />
                <Field name="condition" label="Conservación" />
                <Field
                  name="acquired"
                  type="date"
                  label="Fecha de adquisición"
                />
                <Field name="origin" label="Procedencia" />
                <Field name="notes" label="Observaciones" />
                <Field
                  name="price"
                  type="number"
                  label="Precio privado (ARS)"
                />
                <Field name="position" label="Orden" type="number" />
                <Field
                  name="visible"
                  label="Ejemplar público"
                  type="checkbox"
                />
                <Field name="duplicate" type="checkbox" label="Repetido" />
                <Field
                  name="trade"
                  type="checkbox"
                  label="Disponible para intercambio"
                />
              </div>
              <Upload />
            </Form>
          ) : (
            <More href="/colecciones">Crear una colección primero</More>
          )}
        </details>
      )}
      <details>
        <summary>Historial de modificaciones · {versions.length}</summary>
        {versions.map((v) => (
          <div key={v.id} className="stack">
            <strong>
              {v.username || "Perfil privado"} ·{" "}
              {new Date(v.created).toLocaleString("es-AR")} ·{" "}
              {v.snapshot.status}
            </strong>
            <p>
              {[
                v.snapshot.name,
                v.snapshot.brand,
                v.snapshot.year,
                ...Object.values(v.snapshot.data),
              ]
                .filter(Boolean)
                .join(" · ")}
            </p>
            {me?.staff && (
              <Form
                op="restore"
                inline
                id={String(v.id)}
                label="Restaurar versión"
              />
            )}
          </div>
        ))}
      </details>
      {me?.staff && (
        <details>
          <summary>Revisión histórica</summary>
          <Form op="review" id={id} label="Registrar revisión">
            <Field
              name="status"
              label="Estado"
              options={statuses}
              value={r.status}
              required
            />
            <Field name="note" label="Fundamentos y fuentes" required />
            <Field
              name="featured"
              type="checkbox"
              label="Destacar en portada"
              value={r.featured}
            />
            <Field
              name="merge"
              label="Fusionar con otra ficha (UUID de destino, acción permanente)"
            />
          </Form>
        </details>
      )}
      {me && (
        <details>
          <summary>Proponer corrección o denunciar contenido</summary>
          <Form op="report" id={id} label="Enviar a moderación">
            <Field
              name="image"
              label="Fotografía en caso de reclamo de derechos"
              options={images.map((im, i) => ({
                id: im.id,
                name: "Foto " + (i + 1),
              }))}
            />
            <Field
              name="body"
              label="Descripción del problema y fuentes"
              type="textarea"
              required
            />
          </Form>
        </details>
      )}
      <h2>Comentarios</h2>
      {comments.map((c) => (
        <div key={c.id}>
          <strong>{c.username || "Perfil privado"}</strong>
          <p>{c.body}</p>
          {(me?.staff || c.owner === me?.id) && (
            <Form inline op="deleteComment" id={c.id} label="Eliminar" />
          )}
        </div>
      ))}
      {me && (
        <Form op="comment" id={id} label="Comentar">
          <Field
            name="body"
            type="textarea"
            label="Sumá información sobre esta pieza"
            required
          />
        </Form>
      )}
    </Page>
  );
}
