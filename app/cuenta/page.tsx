import { query, user } from "@/lib/db";
import { Field, Form, Upload } from "@/components/Controls";
import { Heading, Page, More, Cards, photo } from "@/components/Shared";
import { profile } from "@/lib/fields";
export default async function Account({
  searchParams,
}: {
  searchParams: Promise<Record<string, string>>;
}) {
  const me = await user(),
    p = await searchParams;
  if (!me)
    return (
      <Page>
        <Heading title="Mi cuenta" sub="Comunidad de coleccionistas" />
        {p.confirmar && (
          <p>Revisá tu correo y confirmá el registro antes de ingresar.</p>
        )}
        <div className="halves">
          {["login", "register"].map((op, i) => (
            <div key={op} className="panel stack">
              <h2>{i ? "Crear cuenta" : "Ingresar"}</h2>
              <Form op={op} label={i ? "Registrarme" : "Ingresar"}>
                {!!i && (
                  <Field name="username" label="Nombre de usuario" required />
                )}
                <Field
                  name="email"
                  label="Correo electrónico"
                  type="email"
                  required
                />
                <Field
                  name="password"
                  label="Contraseña (8 caracteres como mínimo)"
                  type="password"
                  required
                />
                {!!i && (
                  <small>
                    Tu perfil comienza privado. Podés hacerlo público desde la
                    cuenta.
                  </small>
                )}
              </Form>
            </div>
          ))}
        </div>
      </Page>
    );
  const notices = await query(
    "select * from notifications order by id desc limit 30",
  );
  const messages = await query(
    "select m.*,p.username from messages m left join profiles p on p.id=case when m.owner=me() then m.target else m.owner end order by m.created desc limit 100",
  );
  const items = await query(
    "select c.*," +
      photo("item") +
      " from catalog_items c where owner=me() order by created desc",
  );
  return (
    <Page>
      <Heading title={me.username} sub={me.role}>
        <Form op="logout" label="Cerrar sesión" inline />
      </Heading>
      <div className="row">
        <More href="/colecciones">Mis colecciones y listas</More>
        <More href={"/perfil/" + me.id}>Mi perfil</More>
        {me.staff && <More href="/admin">Administración</More>}
        {me.editor && <More href="/archivo/nuevo">Contribuir al archivo</More>}
      </div>
      {(p.guardado || p.enviado || p.reporte) && (
        <p role="status">
          {p.guardado
            ? "Perfil actualizado"
            : p.enviado
              ? "Mensaje enviado"
              : "Enviado a moderación"}
        </p>
      )}
      <details>
        <summary>Editar perfil y privacidad</summary>
        <Form op="profile" label="Guardar perfil">
          <div className="fields">
            <Field
              name="username"
              label="Usuario"
              value={me.username}
              required
            />
            {profile.map((k) => (
              <Field
                name={k}
                type={
                  k === "bio" ? "textarea" : k === "since" ? "number" : "text"
                }
                key={k}
                value={me.data[k]}
              />
            ))}
          </div>
          <Upload slot="avatar" title="Foto de perfil" />
          <Upload slot="cover" title="Portada" />
          <Field
            name="visible"
            label="Perfil público con todos estos datos"
            type="checkbox"
            value={me.visible}
          />
          <small>
            Las fichas publicadas y las colecciones que marques como públicas
            tienen visibilidad independiente.
          </small>
        </Form>
      </details>
      <div className="halves">
        <details>
          <summary>Notificaciones · {notices.length}</summary>
          {notices.map((n) => (
            <p key={n.id}>{n.body}</p>
          ))}
        </details>
        <details>
          <summary>Mensajes privados · {messages.length}</summary>
          {messages.map((m) => (
            <div className="stack" key={m.id}>
              <strong>
                {m.owner === me.id ? "Para" : "De"}{" "}
                {m.username || "perfil privado"}
              </strong>
              <p>{m.body}</p>
              {m.owner !== me.id && (
                <Form op="message" id={m.owner} label="Responder">
                  <Field name="body" label="Respuesta" required />
                </Form>
              )}
            </div>
          ))}
        </details>
      </div>
      <div>
        <h2>Mis aportes · {items.length}</h2>
        <Cards rows={items} />
        <More href="/aportar">Aportar una pieza</More>
      </div>
      <details>
        <summary>Datos personales</summary>
        <div className="stack">
          <More href="/exportar">Descargar mis datos en JSON</More>
          <p>
            La baja elimina el acceso, los mensajes, las colecciones y los datos
            de perfil. Los aportes históricos, sus atribuciones y revisiones
            quedan en el archivo sin vínculo a un perfil público.
          </p>
          <Form op="erase" label="Eliminar definitivamente mi cuenta">
            <Field
              name="confirm"
              label="Para confirmar la baja escribí ELIMINAR"
              required
            />
          </Form>
        </div>
      </details>
    </Page>
  );
}
