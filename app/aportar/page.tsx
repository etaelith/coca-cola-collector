import { taxonomy, user } from "@/lib/db";
import { ItemForm } from "@/components/Controls";
import { Heading, Page, More } from "@/components/Shared";
export default async function Add({ item }: any) {
  const me = await user();
  return (
    <Page>
      <Heading
        title={item ? "Editar ficha" : "Aportar una pieza"}
        sub="Catálogo comunitario"
      />
      {me ? (
        <>
          <p>
            Completá solo lo que conocés. Los campos vacíos se consideran
            desconocidos. Indicá qué datos son estimados y citá las fuentes.
            Subí solamente fotos que tengas derecho a compartir.
          </p>
          <ItemForm item={item} {...await taxonomy()} />
        </>
      ) : (
        <div className="panel stack">
          <h2>Sumate al archivo</h2>
          <p>
            Necesitás una cuenta para atribuir tus aportes y guardar borradores.
          </p>
          <More href="/cuenta">Ingresar o registrarme</More>
        </div>
      )}
    </Page>
  );
}
