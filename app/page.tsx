import { query, taxonomy } from "@/lib/db";
import {
  Blank,
  Cards,
  SearchBar,
  More,
  photo,
  publicItems,
} from "@/components/Shared";
import { decades } from "@/lib/fields";
import {
  BottleWine,
  Megaphone,
  Refrigerator,
  Gift,
  Files,
  ArrowUpRight,
  MapPinned,
  Boxes,
  ImageIcon,
  SlidersHorizontal,
} from "lucide-react";
export default async function Home() {
  const { categories } = await taxonomy();
  const groups = categories.filter((c) => !c.parent);
  const icons = [BottleWine, Megaphone, Refrigerator, Gift, Files];
  const items =
    "select c.*," +
    photo("item") +
    " from catalog_items c where " +
    publicItems;
  const featured = await query(
    items + " and featured order by created desc limit 4",
  );
  const recent = await query(items + " order by created desc limit 4");
  const collections = await query(
    "select c.*," +
      photo("collection") +
      " from collections c where visible order by created desc limit 4",
  );
  const articles = await query(
    "select c.*," +
      photo("article") +
      " from historical_articles c where published and kind='Artículo' order by created desc limit 4",
  );
  const events = await query(
    "select * from events where published and starts>=current_date order by starts limit 4",
  );
  const [stats] = await query(
    "select (select count(*) from catalog_items c where " +
      publicItems +
      ") items,(select count(*) from profiles where visible) profiles,(select count(*) from collections where visible) collections",
  );
  const hero = featured.find((f) => f.photo);
  return (
    <>
      <section className="hero">
        <div className="wrap heroGrid">
          <div className="intro">
            <div className="eyebrow">Museo virtual independiente</div>
            <h1>
              Coca-Cola en
              <br />
              <em>Argentina</em>
            </h1>
            <p>
              Un archivo histórico colaborativo para descubrir, documentar y
              preservar el patrimonio de Coca-Cola en el país.
            </p>
            <form action="/catalogo">
              <SearchBar />
            </form>
            <a href="/catalogo?filtros=1" className="advanced">
              <SlidersHorizontal size={16} />
              Búsqueda avanzada
            </a>
          </div>
          <div className="mount">
            {hero ? (
              <a href={"/pieza/" + hero.id}>
                <img src={"/media/" + hero.photo} alt={hero.name} />
              </a>
            ) : (
              <div
                className="plate"
                aria-label="Espacio para fotografía de portada"
              >
                <i />
                <i />
                <i />
                <i />
                <ImageIcon strokeWidth={1.1} size={64} />
              </div>
            )}
            <div className="caption">
              <span>{hero?.name || "Fotografía de portada"}</span>
              <span>ARCHIVO COLA · AR</span>
            </div>
          </div>
        </div>
      </section>
      <section className="wrap section">
        <div className="sectionTitle">
          <h2>Explorá por categoría</h2>
          <More href="/catalogo">Ver catálogo</More>
        </div>
        <div className="categories">
          {groups.map((g, i) => {
            const Icon = icons[i] || Boxes;
            return (
              <a href={"/catalogo?category=" + g.id} key={g.id}>
                <Icon size={36} strokeWidth={1.55} />
                <ArrowUpRight size={18} />
                <strong>{g.name}</strong>
              </a>
            );
          })}
        </div>
      </section>
      <section className="wrap section lined">
        <div className="sectionTitle">
          <h2>Explorá por década</h2>
          <More href="/cronologia">Línea de tiempo</More>
        </div>
        <div className="decades">
          {decades.map((n) => (
            <a key={n} href={"/catalogo?decade=" + n}>
              {n}
            </a>
          ))}
        </div>
      </section>
      {[
        { title: "Piezas destacadas", rows: featured, route: "pieza" },
        { title: "Últimas incorporaciones", rows: recent, route: "pieza" },
        {
          title: "Colecciones públicas",
          rows: collections,
          route: "coleccion",
        },
        { title: "Investigaciones", rows: articles, route: "archivo" },
      ].map((s) =>
        s.rows.length ? (
          <section key={s.title} className="wrap section lined">
            <h2>{s.title}</h2>
            <Cards {...s} />
          </section>
        ) : null,
      )}
      <div className="wrap section lined halves">
        <div className="stack">
          <h2>El archivo en cifras</h2>
          <div className="stats">
            {[
              [stats.items, "Piezas"],
              [stats.profiles, "Perfiles públicos"],
              [stats.collections, "Colecciones públicas"],
            ].map(([n, l]) => (
              <div key={l}>
                <h2>{String(n)}</h2>
                <small>{l}</small>
              </div>
            ))}
          </div>
          <More href="/aportar">Aportar una pieza</More>
        </div>
        <a className="panel stack" href="/mapa">
          <MapPinned />
          <h2>Mapa histórico</h2>
          <p>Explorá los lugares documentados por la comunidad.</p>
        </a>
      </div>
      <section className="wrap section lined">
        <h2>Próximos encuentros</h2>
        {events.length ? (
          events.map((e) => (
            <a key={e.id} href={"/archivo/" + e.id}>
              {new Date(e.starts).toISOString().slice(0, 10)} · {e.name}
            </a>
          ))
        ) : (
          <p>Todavía no hay exposiciones ni convenciones anunciadas.</p>
        )}
      </section>
    </>
  );
}
