import { query, user } from "@/lib/db";
import { Form, Field, Upload } from "@/components/Controls";
import { Page, Heading, Cards, photo, More } from "@/components/Shared";
export default async function Collections() {
  const me = await user();
  const rows = await query(
    "select c.*," +
      photo("collection") +
      " from collections c order by created desc",
  );
  return (
    <Page>
      <Heading title="Colecciones" sub="Ejemplares personales" />
      {me ? (
        <>
          <details>
            <summary>Crear colección</summary>
            <Form op="collection" label="Crear colección">
              <Field name="name" required />
              <Field name="description" type="textarea" />
              <Upload slot="cover" title="Portada" />
              <Field name="visible" type="checkbox" label="Colección pública" />
            </Form>
          </details>
          <h2>Mis colecciones</h2>
          <Cards
            rows={rows.filter((r) => r.owner === me.id)}
            route="coleccion"
          />
          <More href="/catalogo">Agregar ejemplares desde el catálogo</More>
          {await Promise.all(
            ["favorites", "wishlists", "repeated"].map(async (t, i) => {
              const list = await query(
                "select c.*," +
                  photo("item") +
                  " from catalog_items c where id in (" +
                  (i === 2
                    ? "select i.item from collection_items i join collections s on i.collection=s.id where i.duplicate and s.owner=me()"
                    : "select item from " + t) +
                  ")",
              );
              return (
                <details key={t}>
                  <summary>
                    {["Favoritos", "Deseados", "Repetidos"][i]} · {list.length}
                  </summary>
                  <Cards rows={list} />
                </details>
              );
            }),
          )}
        </>
      ) : (
        <More href="/cuenta">Ingresá para crear tu colección</More>
      )}
      <h2>Colecciones públicas</h2>
      <Cards rows={rows.filter((r) => r.visible)} route="coleccion" />
    </Page>
  );
}
