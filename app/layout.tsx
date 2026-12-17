import "@fontsource-variable/dm-sans";
import "@fontsource-variable/source-serif-4";
import "@fontsource-variable/source-serif-4/wght-italic.css";
import "leaflet/dist/leaflet.css";
import "./globals.css";
import { Landmark, UserRound, Plus } from "lucide-react";
import { Nav, Theme } from "@/components/Controls";
import { Button } from "@/components/ui/button";
import { user, site } from "@/lib/db";
export const dynamic = "force-dynamic";
export const metadata = {
  metadataBase: new URL(site),
  title: {
    default: "Archivo Cola · Museo virtual de Coca-Cola en Argentina",
    template: "%s | Archivo Cola",
  },
  description:
    "Museo virtual independiente y archivo colaborativo de coleccionistas de Coca-Cola en Argentina.",
};
function Logo() {
  return (
    <a href="/" className="logo">
      <span>
        <Landmark size={26} strokeWidth={1.8} />
      </span>
      Archivo Cola
    </a>
  );
}
export default async function Layout({
  children,
}: {
  children: React.ReactNode;
}) {
  const me = await user();
  return (
    <html lang="es-AR" suppressHydrationWarning>
      <body>
        <script
          dangerouslySetInnerHTML={{
            __html:
              "try{if(localStorage.theme==='dark')document.documentElement.classList.add('dark')}catch{}",
          }}
        />
        <a className="sr-only focus:not-sr-only" href="#principal">
          Saltar al contenido
        </a>
        <header>
          <div className="wrap bar">
            <Logo />
            <Nav />
            <div className="actions">
              <Theme />
              <a className="login" href="/cuenta" aria-label="Cuenta">
                <UserRound size={19} />
                <span>{me ? "Mi cuenta" : "Ingresar"}</span>
              </a>
              <Button asChild>
                <a href="/aportar">
                  <Plus size={18} />
                  Aportar
                </a>
              </Button>
            </div>
          </div>
        </header>
        <main id="principal">{children}</main>
        <footer>
          <div className="wrap stack">
            <div className="row">
              <Logo />
              <a href="/colecciones">Colecciones</a>
              <a href="/cronologia">Cronología</a>
              <a href="/comunidad">Comunidad</a>
              {me?.staff && <a href="/admin">Administración</a>}
            </div>
            <small>
              Proyecto independiente, sin afiliación oficial con The Coca-Cola
              Company. Las marcas pertenecen a sus titulares. La publicación de
              una pieza no certifica su autenticidad.
            </small>
          </div>
        </footer>
      </body>
    </html>
  );
}
