# Archivo Cola Argentina · plan previo

## Entregas y aceptación
1. Modelo relacional, migración reproducible y diseño editorial con temas y navegación móvil.
2. Registro y sesión con Supabase Auth, perfil editable y privacidad por defecto. Probar dos titulares.
3. Alta de ficha mínima y fotos con derivados, atribución y original protegido en Storage. Una alta sin evidencia no implica autenticidad.
4. Vincular dos ejemplares a una misma ficha y comprobar aislamiento del costo.
5. Búsqueda FTS y trigramas, URL reproducible y filtros acumulativos. Corte MVP al poder registrar, consultar, revisar, coleccionar y volver a abrir los datos persistidos.
6. Moderación con versiones, correcciones, restauración y fusión sin pérdida de relaciones.
7. Investigaciones, fuentes, mapa Leaflet de espacios públicos y cronología vinculada.
8. Comunidad centrada en la pieza, clubes, agenda, mensajes, intercambio y avisos.
9. Pruebas cruzadas RLS, límites, accesibilidad, carga y privacidad.
10. Despliegue con secretos en servidor, backups, prueba de recuperación y guía operativa.

## Modelo objetivo
```mermaid
erDiagram
 auth_users ||--|| profiles : identifica
 roles ||--o{ profiles : autoriza
 profiles ||--o{ collections : organiza
 collections ||--o{ collection_items : incluye
 collection_items ||--o| costs : protege
 catalog_items ||--o{ collection_items : describe
 categories ||--o{ categories : subdivide
 categories ||--o{ catalog_items : clasifica
 brands ||--o{ catalog_items : identifica
 companies ||--o{ bottlers : opera
 bottlers ||--o{ manufacturing_plants : posee
 historical_locations ||--o{ manufacturing_plants : ubica
 companies ||--o{ brand_periods : comercializa
 brands ||--o{ brand_periods : registra
 catalog_items ||--o{ item_images : ilustra
 catalog_items ||--o{ item_variants : distingue
 catalog_items ||--o{ item_revisions : versiona
 catalog_items ||--o{ verification_reviews : revisa
 catalog_items ||--o{ comments : recibe
 catalog_items ||--o{ favorites : guarda
 catalog_items ||--o{ wishlists : interesa
 collection_items ||--o{ trade_listings : ofrece
 catalog_items ||--o{ historical_events : contextualiza
 historical_articles ||--o{ citations : documenta
 sources ||--o{ citations : respalda
 profiles ||--o{ reports : denuncia
 profiles ||--o{ notifications : recibe
 profiles ||--o{ events : propone
```

## Rutas y componentes
Inicio /, /catalogo?..., /pieza/[id], /aportar, /editar/[id], /cuenta, /perfil/[id], /colecciones, /coleccion/[id], /archivo, /mapa, /cronologia, /comunidad, /admin. UUID permanentes. Lecturas en Server Components. Mutaciones en acciones validadas y transacciones. Componentes compartidos Header, ThemeSwitch, Search, Filters, Card, Gallery, Upload, Form, Field, Badge, Button, Map y Timeline.

## Matriz RLS
Denegación por defecto y rol SQL sin bypass. Identidad derivada del token validado en servidor. Taxonomías públicas, edición administrativa. Perfil público optativo y escritura propia sin cambio de rol. Fichas visibles según estado y titularidad, originales y borradores restringidos. Revisores controlan corroboración, disputas y fusiones. Revisiones y auditoría solo anexadas por triggers. Colección y ejemplar requieren ambas visibilidades, costos aislados para titular. Favoritos, deseos y avisos solo propios, mensajes solo participantes. Comentarios públicos, denuncias al equipo. Investigación y ubicaciones públicas tras revisión, creación editorial autorizada. Objetos binarios en bucket privado con lectura mediada por la fila padre. Evitar domicilios mediante puntos públicos revisados. País inicial AR, períodos con país y empresa, cadenas de interfaz en español con extensión en/pt.
