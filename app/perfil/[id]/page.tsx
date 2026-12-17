import { query, user } from "@/lib/db";
import { Page, Heading, Cards, photo, publicItems } from "@/components/Shared";
import { Form, Field } from "@/components/Controls";
import { notFound } from "next/navigation";
export default async function Profile({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params,
    me = await user();
  const [r] = await query(
    "select *,exists(select from follows where target=p.id) followed from profiles p where id::text=$1",
    [id],
  );
  if (!r) notFound();
  const items = await query(
    "select c.*," +
      photo("item") +
      " from catalog_items c where c.owner=$1 and " +
      publicItems,
    [id],
  );
  const collections = await query(
    "select c.*," +
      photo("collection") +
      " from collections c where c.owner=$1 and visible",
    [id],
  );
  const images = await query(
    "select * from item_images where profile=$1 order by created desc",
    [id],
  );
  const cover = images.find((i) => i.slot === "cover"),
    avatar = images.find((i) => i.slot === "avatar");
  return (
    <Page>
      {cover && (
        <img
          className="photo max-h-64"
          alt="Portada"
          src={"/media/" + cover.id}
        />
      )}
      {avatar && (
        <img className="preview" alt="Perfil" src={"/media/" + avatar.id} />
      )}
      <Heading title={r.username} sub={r.role}>
        {me && me.id !== id && (
          <Form
            inline
            op="follows"
            id={id}
            label={r.followed ? "Dejar de seguir" : "Seguir"}
          />
        )}
      </Heading>
      <p>
        {[
          r.data.real,
          r.data.town,
          r.data.province,
          r.data.since && "Desde " + r.data.since,
          r.data.specialties,
          r.data.social,
        ]
          .filter(Boolean)
          .join(" · ")}
      </p>
      <p>{r.data.bio}</p>
      {me && me.id !== id && (
        <details>
          <summary>Mensaje privado</summary>
          <Form op="message" id={id} label="Enviar">
            <Field name="body" label="Mensaje" type="textarea" required />
          </Form>
        </details>
      )}
      <h2>Colecciones públicas · {collections.length}</h2>
      <Cards rows={collections} route="coleccion" />
      <h2>Aportes · {items.length}</h2>
      <Cards rows={items} />
    </Page>
  );
}
