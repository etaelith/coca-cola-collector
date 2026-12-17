import { z } from "zod";
export const labels: Record<string, string> = {
  description: "Descripción",
  country: "País de origen",
  province: "Provincia",
  town: "Localidad",
  bottler: "Embotelladora",
  maker: "Fabricante",
  material: "Material",
  dimensions: "Dimensiones",
  capacity: "Capacidad",
  serial: "Número de serie",
  edition: "Edición",
  variants: "Variantes conocidas",
  history: "Historia",
  source: "Referencias documentales",
  campaign: "Campaña",
  medium: "Medio",
  model: "Modelo",
  author: "Autor",
  pages: "Páginas",
  license: "Licencia",
  real: "Nombre real",
  bio: "Biografía",
  since: "Coleccionista desde",
  specialties: "Especialidades",
  social: "Redes sociales",
  estimated: "Datos estimados",
  name: "Nombre",
  brand: "Marca",
  year: "Año",
  category: "Categoría",
};
export const common = [
  "description",
  "country",
  "province",
  "town",
  "bottler",
  "maker",
  "material",
  "dimensions",
];
export const profile = [
  "real",
  "bio",
  "province",
  "town",
  "since",
  "specialties",
  "social",
];
export const statuses = [
  "Borrador",
  "Pendiente de revisión",
  "Identificación parcial",
  "Información corroborada",
  "Información en disputa",
  "Archivada",
];
export const types = [
  "Planta embotelladora",
  "Centro de distribución",
  "Fábrica",
  "Oficina comercial",
  "Publicidad en edificio",
  "Hallazgo",
  "Exposición",
  "Convención",
];
export const topics = [
  "Llegada a Argentina",
  "Embotelladoras",
  "Plantas industriales",
  "Distribuidores",
  "Productos",
  "Marcas discontinuadas",
  "Envases",
  "Campañas",
  "Vehículos",
  "Fotografías",
  "Documentos",
  "Adquisiciones",
  "Ediciones especiales",
  "Otros",
];
export const kinds = [
  "Artículo",
  "Hito",
  "Lugar",
  "Encuentro",
  "Club regional",
];
export const itemSchema = z.object({
  name: z.string().trim().min(1, "Escribí un nombre").max(160),
});
export const locales = {
  es: { catalog: "Catálogo", home: "Inicio" },
  en: { catalog: "Catalog", home: "Home" },
  pt: { catalog: "Catálogo", home: "Início" },
};
export const decades = Array.from(
  { length: Math.floor(new Date().getFullYear() / 10) - 193 },
  (_, i) => 1940 + i * 10,
);
