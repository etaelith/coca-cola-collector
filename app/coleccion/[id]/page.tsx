import { query, user } from "@/lib/db";
import { Form, Gallery } from "@/components/Controls";
import { Page, Heading, More, photo } from "@/components/Shared";
import { notFound } from "next/navigation";
export default async function Shelf({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params,
    me = await user();
  const [c] = await query(
    "select c.*," +
      photo("collection") +
      " from collections c where id::text=$1",
    [id],
  );
  if (!c) notFound();
  const own = c.owner === me?.id;
  const copies = await query(
    "select i.*,c.name,k.price from collection_items i join catalog_items c on c.id=i.item left join costs k on k.copy=i.id where i.collection=$1 order by position,c.name",
    [id],
  );
  const images = await query(
    "select im.*,im.owner=me() mine from item_images im join collection_items i on i.id=im.copy where i.collection=$1 order by im.position",
    [id],
  );
  return (
    <Page>
      <Heading
        title={c.name}
        sub={c.visible ? "Colección pública" : "Colección privada"}
      >
        {own && (
          <Form
            op="visibility"
            id={id}
            inline
            label={c.visible ? "Hacer privada" : "Hacer pública"}
          />
        )}
      </Heading>
      {c.photo && (
        <img
          className="photo max-h-72"
          src={"/media/" + c.photo}
          alt={c.name}
        />
      )}
      <p>{c.description}</p>
      <div className="row">
        {own && <More href="/catalogo">Agregar desde catálogo</More>}
        <More href={"/exportar?id=" + id}>Descargar CSV</More>
        <More href={"/exportar?pdf=1&id=" + id}>Descargar PDF</More>
      </div>
      <h2>Ejemplares · {copies.length}</h2>
      <div className="gridCards">
        {copies.map((i) => (
          <div key={i.id} className="panel stack">
            <Gallery images={images.filter((im) => im.copy === i.id)} />
            <h3>
              <a href={"/pieza/" + i.item}>{i.name}</a>
            </h3>
            <p>
              {[
                i.condition,
                i.origin,
                i.acquired && new Date(i.acquired).toISOString().slice(0, 10),
                i.notes,
                i.duplicate && "Repetido",
                i.trade && "Disponible para intercambio",
                !i.visible && "Privado",
              ]
                .filter(Boolean)
                .join(" · ")}
            </p>
            {own && (
              <>
                {i.price != null && (
                  <small>Precio privado · ARS {i.price}</small>
                )}
                <Form op="remove" id={i.id} inline label="Quitar ejemplar" />
              </>
            )}
          </div>
        ))}
      </div>
    </Page>
  );
}
