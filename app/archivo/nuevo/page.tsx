import { user, query } from "@/lib/db";
import { Form, Field, Upload } from "@/components/Controls";
import { Page, Heading } from "@/components/Shared";
import { kinds, topics, types } from "@/lib/fields";
import { notFound } from "next/navigation";
export default async function NewArticle() {
  if (!(await user())?.editor) notFound();
  const items = await query(
    "select id,name from catalog_items where status not in ('Borrador','Archivada') order by name",
  );
  return (
    <Page>
      <Heading title="Propuesta editorial" />
      <div className="panel">
        <Form op="article" label="Enviar a revisión">
          <Field name="name" label="Título" required />
          <div className="fields">
            <Field name="kind" label="Sección" options={kinds} required />
            <Field
              name="topic"
              label="Tema o tipo de lugar"
              options={[...topics, ...types]}
            />
            <Field
              name="certainty"
              label="Naturaleza de la información"
              required
              options={[
                "Investigación documentada",
                "Hipótesis",
                "Testimonio sin confirmar",
              ]}
            />
            <Field name="item" label="Pieza vinculada" options={items} />
            <Field name="year" type="number" />
            <Field name="end_year" type="number" label="Año de cierre" />
            <Field name="starts" type="date" label="Fecha del encuentro" />
            <Field name="province" />
            <Field name="company" label="Empresa" />
            <Field name="lat" type="number" label="Latitud pública" />
            <Field name="lng" type="number" label="Longitud pública" />
          </div>
          <Field
            name="publicPlace"
            type="checkbox"
            label="Para el mapa confirmo que es un espacio público y no un domicilio particular"
          />
          <Field name="body" label="Desarrollo" type="textarea" />
          <Field name="source" type="textarea" required />
          <Upload title="Documentación fotográfica" />
        </Form>
      </div>
    </Page>
  );
}
