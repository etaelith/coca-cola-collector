import { query, user } from "@/lib/db";
import { Page, Heading, More, Cards } from "@/components/Shared";
import { Form, Field } from "@/components/Controls";
import { notFound } from "next/navigation";
export default async function Admin() {
  const me = await user();
  if (!me?.staff) notFound();
  const items = await query(
    "select * from catalog_items where status not in ('Borrador','Archivada') order by (status='Pendiente de revisión') desc,created desc",
  );
  const articles = await query(
    "select * from historical_articles order by published,created desc",
  );
  const reports = await query(
    "select * from reports where not resolved order by created",
  );
  const audit = await query(
    "select * from audit_log order by id desc limit 100",
  );
  const reviews = await query(
    "select * from verification_reviews order by id desc limit 100",
  );
  const admin = me.role === "Administrador";
  const members = admin
    ? await query(
        "select id,username||' · '||role name from profiles where id<>me() order by username",
      )
    : [];
  const groups = admin
    ? await query("select * from categories where parent is null order by id")
    : [];
  return (
    <Page>
      <Heading title="Moderación" sub={me.role} />
      <More href="/archivo/nuevo">Nuevo contenido editorial</More>
      {admin && (
        <>
          <details>
            <summary>Asignar rol</summary>
            <Form op="role" label="Asignar rol">
              <Field name="target" label="Usuario" options={members} required />
              <Field
                name="role"
                label="Rol"
                options={[
                  "Coleccionista",
                  "Colaborador histórico",
                  "Moderador",
                  "Administrador",
                ]}
                required
              />
            </Form>
          </details>
          <details>
            <summary>Agregar categoría</summary>
            <Form op="category">
              <Field name="name" required />
              <Field
                name="parent"
                label="Categoría superior si corresponde"
                options={groups}
              />
              <Field
                name="fields"
                label="Campos para categorías principales, separados por coma (capacity, serial, edition…)"
              />
            </Form>
          </details>
          <details>
            <summary>Documentar marca y período</summary>
            <Form op="period">
              <div className="fields">
                <Field name="brand" required />
                <Field name="company" label="Empresa" required />
                <Field
                  name="country"
                  label="Código de país"
                  value="AR"
                  required
                />
                <Field name="relation" label="Relación comercial" required />
                <Field name="since" type="number" label="Desde" />
                <Field name="until_year" type="number" label="Hasta" />
              </div>
              <Field name="source" required />
            </Form>
          </details>
        </>
      )}
      <h2>Denuncias y correcciones · {reports.length}</h2>
      {reports.map((r) => (
        <div className="panel stack" key={r.id}>
          <p>{r.body}</p>
          {r.item && <More href={"/pieza/" + r.item}>Revisar ficha</More>}
          {r.image && <More href={"/media/" + r.image}>Revisar imagen</More>}
          <Form op="resolve" id={r.id} label="Marcar como resuelta" />
        </div>
      ))}
      <h2>Archivo editorial</h2>
      {articles.map((a) => (
        <More key={a.id} href={"/archivo/" + a.id}>
          {a.published ? "Publicado" : "Pendiente"} · {a.name}
        </More>
      ))}
      <h2>Revisión de fichas</h2>
      <Cards rows={items} />
      <details>
        <summary>Dictámenes</summary>
        {reviews.map((r) => (
          <p key={r.id}>
            {r.item} · {r.note}
          </p>
        ))}
      </details>
      <details>
        <summary>Auditoría · últimas 100 operaciones</summary>
        {audit.map((a) => (
          <p key={a.id}>
            {new Date(a.created).toLocaleString("es-AR")} · {a.actor} ·{" "}
            {a.operation} · {a.relation} · {a.ref}
          </p>
        ))}
      </details>
    </Page>
  );
}
