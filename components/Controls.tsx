"use client";
import {
  useState,
  useEffect,
  useActionState,
  useRef,
  startTransition,
  type ReactNode,
} from "react";
import {
  Moon,
  Sun,
  Menu,
  X,
  UploadCloud,
  ArrowUp,
  ArrowDown,
  ZoomIn,
  ImageIcon,
} from "lucide-react";
import { usePathname } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Button } from "./ui/button";
import { submit } from "@/app/actions";
import { common, itemSchema, labels, decades } from "@/lib/fields";
import type { Row } from "@/lib/db";
export function Nav() {
  const path = usePathname(),
    [open, set] = useState(false);
  const entries = [
    ["/", "Inicio"],
    ["/catalogo", "Catálogo"],
    ["/archivo", "Archivo histórico"],
    ["/mapa", "Mapa"],
    ["/comunidad", "Comunidad"],
  ];
  return (
    <>
      <button
        aria-expanded={open}
        aria-label="Menú"
        className="hamb"
        onClick={() => set(!open)}
      >
        {open ? <X /> : <Menu />}
      </button>
      <nav className={open ? "open" : ""}>
        {entries.map(([href, label]) => (
          <a
            key={href}
            href={href}
            aria-current={path === href ? "page" : undefined}
          >
            {label}
          </a>
        ))}
      </nav>
    </>
  );
}
export function Theme() {
  const [dark, set] = useState(false);
  useEffect(() => {
    set(document.documentElement.classList.contains("dark"));
  }, []);
  return (
    <button
      className="theme"
      aria-label={dark ? "Modo claro" : "Modo oscuro"}
      onClick={() => {
        document.documentElement.classList.toggle("dark", !dark);
        localStorage.theme = dark ? "light" : "dark";
        set(!dark);
      }}
    >
      {dark ? <Sun size={20} /> : <Moon size={20} />}
    </button>
  );
}
export function Form({
  op,
  id = "",
  children,
  label = "Guardar",
  inline = false,
}: {
  op: string;
  id?: string;
  children?: ReactNode;
  label?: ReactNode;
  inline?: boolean;
}) {
  const [msg, action, busy] = useActionState(submit, "");
  return (
    <form
      className={inline ? "inlineForm" : "stack"}
      onSubmit={(e) => {
        e.preventDefault();
        const f = new FormData(e.currentTarget);
        startTransition(() => action(f));
      }}
    >
      <input type="hidden" name="op" value={op} />
      <input type="hidden" name="id" value={id} />
      {children}
      <Button
        disabled={busy}
        variant={inline ? "outline" : "default"}
        size={inline ? "sm" : "default"}
      >
        {busy ? "Guardando…" : label}
      </Button>
      {msg && (!inline || msg !== "Guardado") && (
        <small role="status">{msg}</small>
      )}
    </form>
  );
}
export function Field({
  name,
  label = labels[name] || name,
  value,
  options,
  type = "text",
  required = false,
}: {
  name: string;
  label?: string;
  value?: any;
  options?: (string | number | Row)[];
  type?: string;
  required?: boolean;
}) {
  const props = { name, required, defaultValue: value ?? "" };
  return (
    <label className={type === "checkbox" ? "check" : ""}>
      {type === "checkbox" ? (
        <input name={name} type="checkbox" defaultChecked={!!value} />
      ) : null}
      {label}
      {required ? " *" : ""}
      {options ? (
        <select {...props}>
          <option value="">Seleccionar…</option>
          {options.map((o) =>
            typeof o === "object" ? (
              <option value={o.id ?? o.name} key={o.id ?? o.name}>
                {o.name}
              </option>
            ) : (
              <option key={o}>{o}</option>
            ),
          )}
        </select>
      ) : type === "textarea" ? (
        <textarea {...props} />
      ) : type !== "checkbox" ? (
        <input
          {...props}
          type={type}
          step={type === "number" ? "any" : undefined}
        />
      ) : null}
    </label>
  );
}
export function Upload({
  slot = "photos",
  title = "Fotografías",
}: {
  slot?: string;
  title?: string;
}) {
  const [list, set] = useState<{ file: File; url: string }[]>([]),
    ref = useRef<HTMLInputElement>(null);
  const single = slot !== "photos";
  function update(next: typeof list) {
    const dt = new DataTransfer();
    next.forEach((x) => dt.items.add(x.file));
    ref.current!.files = dt.files;
    set(next);
  }
  function add(files: FileList) {
    const ok = Array.from(files).filter(
      (f) =>
        ["image/png", "image/webp", "image/jpeg"].includes(f.type) &&
        f.size <= 12582912,
    );
    if (
      ok.length !== files.length ||
      list.length + ok.length > (single ? 1 : 6)
    ) {
      alert("Revisá el tamaño, la cantidad y el formato.");
      update(list);
      return;
    }
    update([
      ...list,
      ...ok.map((file) => ({ file, url: URL.createObjectURL(file) })),
    ]);
  }
  function move(a: number, b: number) {
    const n = list.slice();
    n.splice(b, 0, ...n.splice(a, 1));
    update(n);
  }
  return (
    <div className="stack">
      <label
        className="drop"
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => {
          e.preventDefault();
          add(e.dataTransfer.files);
        }}
      >
        <UploadCloud />
        {title} · Arrastrá o elegí {single ? "una imagen" : "hasta 6 imágenes"}
        <small>JPG, PNG o WebP · 12 MB por foto · 48 MB en total</small>
        <input
          name={slot}
          type="file"
          ref={ref}
          className="sr-only"
          accept="image/jpeg,image/png,image/webp"
          multiple={!single}
          onChange={(e) => add(e.target.files!)}
        />
      </label>
      {list.map(({ url }, i) => (
        <div key={url} className="panel stack">
          <div className="row">
            <img className="preview" src={url} alt="Vista previa" />
            <button type="button" onClick={() => move(i, 0)}>
              {i ? "Hacer principal" : "Principal"}
            </button>
            <button
              type="button"
              aria-label="Subir"
              disabled={!i}
              onClick={() => move(i, i - 1)}
            >
              <ArrowUp />
            </button>
            <button
              aria-label="Bajar"
              type="button"
              disabled={i === list.length - 1}
              onClick={() => move(i, i + 1)}
            >
              <ArrowDown />
            </button>
            <button
              aria-label="Quitar"
              type="button"
              onClick={() => {
                URL.revokeObjectURL(url);
                update(list.filter((l) => l.url !== url));
              }}
            >
              <X />
            </button>
          </div>
          <div className="fields">
            {Object.entries({
              caption: "Descripción",
              author: "Autor",
              origin: "Procedencia",
              license: "Licencia",
            }).map(([key, l]) => (
              <Field key={key} name={slot + i + key} label={l} />
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}
export function ItemForm({
  item = {},
  categories,
  brands,
}: {
  item?: Row;
  categories: Row[];
  brands: Row[];
}) {
  const initial = categories.find((c) => c.id === item.category);
  const [parent, set] = useState(String(initial?.parent || initial?.id || ""));
  const [msg, action, busy] = useActionState(submit, "");
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm({
    resolver: zodResolver(itemSchema),
    defaultValues: { name: String(item.name || "") },
  });
  const data = item.data || {},
    cat = categories.find((c) => String(c.id) === parent);
  return (
    <form
      className="stack panel"
      onSubmit={(e) => {
        const f = new FormData(e.currentTarget);
        void handleSubmit(() => startTransition(() => action(f)))(e);
      }}
    >
      <input type="hidden" name="op" value="item" />
      <input type="hidden" name="id" value={item.id || ""} />
      <label>
        Nombre *<input {...register("name")} maxLength={160} />
        {errors.name?.message}
      </label>
      <div className="fields">
        <label>
          Categoría
          <select
            name="category"
            value={parent}
            onChange={(e) => set(e.target.value)}
          >
            <option value="">Seleccionar…</option>
            {categories
              .filter((c) => !c.parent)
              .map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
          </select>
        </label>
        <Field
          key={parent}
          name="child"
          label="Subcategoría"
          options={categories.filter((c) => c.parent === cat?.id)}
          value={item.category}
        />
        <Field name="brand" options={brands} value={item.brand} />
        <Field name="year" type="number" value={item.year} />
        <Field
          name="decade"
          label="Década si no sabés el año"
          options={decades}
          value={item.decade}
        />
        <Field
          name="approx"
          type="checkbox"
          label="Año aproximado"
          value={data.approx}
        />
        {[
          ...common,
          ...(cat?.fields || []),
          "variants",
          "history",
          "source",
          "license",
          "estimated",
        ].map((name) => (
          <Field
            key={name}
            name={name}
            value={data[name]}
            type={
              ["history", "description", "source", "estimated"].includes(name)
                ? "textarea"
                : "text"
            }
          />
        ))}
      </div>
      <Upload title={item.id ? "Agregar fotografías" : "Fotografías"} />
      <Field
        name="draft"
        label="Guardar como borrador privado"
        type="checkbox"
        value={item.status === "Borrador"}
      />
      <Button disabled={busy}>{busy ? "Guardando…" : "Guardar ficha"}</Button>
      <span role="status">{msg}</span>
    </form>
  );
}
export function Gallery({ images }: { images: Row[] }) {
  const [index, set] = useState(0),
    [zoom, toggle] = useState(false),
    dialog = useRef<HTMLDialogElement>(null);
  if (!images.length)
    return (
      <div className="skeleton">
        <ImageIcon />
      </div>
    );
  const img = images[index],
    src = "/media/" + img.id;
  return (
    <div className="stack">
      <button className="zoom" onClick={() => dialog.current?.showModal()}>
        <img src={src} alt={img.caption || "Ampliar fotografía"} />
        <ZoomIn />
      </button>
      <div className="row">
        {images.map((im, i) => (
          <button key={im.id} onClick={() => set(i)}>
            <img
              src={"/media/" + im.id + "?thumb"}
              className="preview"
              alt={"Foto " + (i + 1)}
            />
          </button>
        ))}
      </div>
      <small>
        {[img.caption, img.author, img.origin, img.license]
          .filter(Boolean)
          .join(" · ")}{" "}
        {img.mine && <a href={src + "?original"}>Descargar original</a>}
      </small>
      <dialog ref={dialog}>
        <button aria-label="Cerrar" onClick={() => dialog.current?.close()}>
          <X />
        </button>
        <img
          className={zoom ? "enlarged" : ""}
          src={src}
          alt={img.caption}
          onClick={() => toggle(!zoom)}
        />
      </dialog>
    </div>
  );
}
