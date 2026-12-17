import { query, user } from "@/lib/db";
import { Form, Field } from "@/components/Controls";
import { Page, Heading, More, Cards } from "@/components/Shared";
export default async function Community() {
  const me = await user();
  const people = await query(
    "select p.id,username as name,(select id from item_images where profile=p.id and slot='avatar' order by created desc limit 1) photo,exists(select from follows where target=p.id) following from profiles p where visible order by username",
  );
  const posts = await query(
    "select c.*,p.username from comments c left join profiles p on p.id=c.owner where item is null order by created desc",
  );
  const trades = await query(
    "select i.item,i.id,c.name,s.owner,p.username from trade_listings i join catalog_items c on c.id=i.item join collections s on s.id=i.collection join profiles p on p.id=s.owner where p.visible and s.visible and c.status not in ('Borrador','Archivada')",
  );
  const clubs = await query(
    "select * from historical_articles where published and kind in ('Club regional','Encuentro')",
  );
  return (
    <Page>
      <Heading title="Comunidad" sub="Coleccionistas de Argentina">
        <More href="/colecciones">Explorar colecciones</More>
      </Heading>
      {!me && <More href="/cuenta">Ingresar o crear perfil</More>}
      <h2>Perfiles públicos · {people.length}</h2>
      <Cards rows={people} route="perfil" />
      {me && (
        <details>
          <summary>Perfiles que sigo</summary>
          <Cards rows={people.filter((p) => p.following)} route="perfil" />
        </details>
      )}
      <h2>Consultas e identificaciones</h2>
      {me && (
        <details>
          <summary>Abrir consulta</summary>
          <Form op="comment" label="Publicar">
            <Field
              name="kind"
              label="Tipo"
              options={["Identificación", "Consulta histórica"]}
              required
            />
            <Field
              name="body"
              type="textarea"
              label="Describí la pieza o tu consulta"
              required
            />
          </Form>
        </details>
      )}
      {posts
        .filter((c) => !c.thread)
        .map((c) => (
          <div className="panel stack" key={c.id}>
            <strong>
              {c.kind} · {c.username || "Perfil privado"}
            </strong>
            <p>{c.body}</p>
            {posts
              .filter((r) => r.thread === c.id)
              .map((r) => (
                <p key={r.id}>
                  {r.username || "Perfil privado"} · {r.body}
                </p>
              ))}
            {me && (
              <Form op="comment" label="Responder">
                <input type="hidden" name="thread" value={c.id} />
                <Field name="body" label="Respuesta" required />
              </Form>
            )}
          </div>
        ))}
      <h2>Intercambios · {trades.length}</h2>
      <p>
        Se muestran los ejemplares disponibles en colecciones y perfiles
        públicos. Coordiná el intercambio por mensaje privado.
      </p>
      {trades.map((t) => (
        <div key={t.id} className="panel row">
          <More href={"/pieza/" + t.item}>{t.name}</More>
          <More href={"/perfil/" + t.owner}>Contactar a {t.username}</More>
        </div>
      ))}
      <h2>Clubes regionales y encuentros · {clubs.length}</h2>
      <Cards rows={clubs} route="archivo" />
    </Page>
  );
}
