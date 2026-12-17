import { ImageIcon, Search, ArrowRight } from "lucide-react";
import { Button } from "./ui/button";
import type { Row } from "@/lib/db";
export function Blank({ id, alt = "" }: { id?: string; alt?: string }) {
  return id ? (
    <img className="photo" src={"/media/" + id + "?thumb"} alt={alt} />
  ) : (
    <div className="skeleton" aria-label="Sin fotografía">
      <ImageIcon size={32} strokeWidth={1.3} />
    </div>
  );
}
export function Heading({
  title,
  sub = "Archivo Cola",
  children,
}: {
  title: string;
  sub?: string;
  children?: React.ReactNode;
}) {
  return (
    <div className="heading">
      <div>
        <div className="eyebrow">{sub}</div>
        <h1>{title}</h1>
      </div>
      {children}
    </div>
  );
}
export function SearchBar({ value = "" }: { value?: string }) {
  return (
    <div className="search">
      <Search size={22} />
      <input
        aria-label="Buscar en el catálogo"
        type="search"
        name="q"
        placeholder="Buscar piezas, marcas, años…"
        defaultValue={value}
      />
      <Button>Buscar</Button>
    </div>
  );
}
export function Cards({
  rows,
  route = "pieza",
}: {
  rows: Row[];
  route?: string;
}) {
  return (
    <div className="gridCards">
      {rows.map((r) => (
        <a className="card" key={r.id} href={"/" + route + "/" + r.id}>
          <Blank id={r.photo} alt={r.name} />
          <div>
            <small>
              {[
                r.brand || r.kind,
                r.year || (r.decade && r.decade + "s"),
                r.status,
              ]
                .filter(Boolean)
                .join(" · ")}
            </small>
            <h3>{r.name}</h3>
          </div>
        </a>
      ))}
    </div>
  );
}
export function More({
  href,
  children,
}: {
  href: string;
  children: React.ReactNode;
}) {
  return (
    <a className="more" href={href}>
      {children}
      <ArrowRight size={17} />
    </a>
  );
}
export function Page({ children }: { children: React.ReactNode }) {
  return <div className="wrap page stack">{children}</div>;
}
export const photo = (field: string, alias = "c") =>
  "(select id from item_images im where im." +
  field +
  "=" +
  alias +
  ".id order by position,id limit 1) photo";
export const publicItems = "c.status not in ('Archivada','Borrador')";
