# Archivo Cola · Argentina

Museo virtual independiente para documentar piezas, gestionar ejemplares y aportar fuentes. La instalación comienza sin fichas, fotos, perfiles, eventos ni cifras simuladas. Los nombres de marca son vocabulario de carga, no evidencia de su comercialización. El marco rojo de la portada es un espacio reservado en CSS. Se sustituye al destacar una ficha con foto.

[Plan, diagrama ER, rutas y matriz de acceso](docs/plan.md) · [Migraciones](supabase/migrations)

## Ejecutar en Windows o Linux

Usar Node 22.14 o compatible y pnpm 10.5.2. Desde la raíz ejecutar

```sh
pnpm install --frozen-lockfile
pnpm dev
```

Abrir [la aplicación local](http://127.0.0.1:3000). Sin variables utiliza PostgreSQL embebido con PGlite y pg_trgm, autenticación local con scrypt, sesiones opacas de un día y archivos en .local/media. Los datos quedan en .local/postgres. Usar un solo servidor por directorio y detenerlo antes de respaldar o abrir los datos desde otro proceso. Evitar sincronizar .local y .env.local a carpetas compartidas. El modo local se limita a desarrollo y no migra cuentas automáticamente a Supabase.

1. En Ingresar, crear una cuenta y editar su visibilidad.
2. En Mi cuenta → Mis colecciones y listas, crear una colección.
3. Usar Aportar para crear una ficha. Si se marca Borrador solo la ven el autor y el equipo. Una ficha pendiente ya aparece en búsquedas con su estado visible. No implica autenticidad.
4. Abrir la ficha, elegir Agregar ejemplar y completar los datos particulares. Deben ser públicos tanto la colección como el ejemplar para que otro usuario los vea. El precio va en una tabla separada, accesible solo al titular.
5. Para habilitar la primera administración en local, detener el servidor, ejecutar `node scripts/local-role.mjs TU_USUARIO` y volver a ejecutar `pnpm dev`. En /admin se pueden asignar roles a otras cuentas. No hay administrador predefinido.
6. Como colaborador histórico, proponer un artículo, hito, lugar público, club o encuentro desde /archivo/nuevo. Moderación revisa las fuentes antes de publicar. Revisar coordenadas y descripciones para excluir domicilios privados. El mapa usa teselas de OpenStreetMap, por lo que requiere internet.

## Producción con Supabase

Usar un proyecto nuevo. Aplicar en orden las migraciones 001, 002 y 003 con la cuenta de migraciones en el editor SQL de Supabase. No exponer el esquema museum por PostgREST ni crear políticas públicas sobre el bucket museum. Configurar Auth por correo y contraseña, las URL de retorno y la confirmación de correo para el dominio definitivo. Copiar .env.example a .env.local para desarrollo conectado. En hosting usar secretos del entorno.

| Variable | Uso |
| --- | --- |
| DATABASE_URL | Conexión PostgreSQL TLS directa o pooler de sesión. Debe poder hacer SET LOCAL ROLE museum_web y las tareas internas de baja de cuenta. |
| SUPABASE_URL | URL del proyecto |
| SUPABASE_ANON_KEY | Clave de Auth para registro y validación de sesiones |
| SUPABASE_SERVICE_ROLE_KEY | Solo servidor, bucket privado y baja en Auth |
| SITE_URL | URL canónica HTTPS sin barra final |

No activar ALLOW_LOCAL ni MUSEUM_E2E en producción. Ninguna credencial usa el prefijo NEXT_PUBLIC. Tras registrar y verificar el primer usuario, comprobar su UUID en Auth y ejecutar con el UUID real

```sql
update museum.profiles set role='Administrador' where id='UUID_VERIFICADO';
```

Para desplegar, usar un servidor Node con `pnpm build` y `pnpm start`, TLS en el proxy, límites de cuerpo compatibles con las cargas y protección de frecuencia en el perímetro. El límite actual de acciones es 54 MB. Verificar el límite real del proveedor antes de habilitar las fotografías. Configurar backups y probar restauración de PostgreSQL y Storage juntos. Hacer una prueba de registro, confirmación, lectura privada, moderación y baja en un proyecto de ensayo antes de publicar.

## Estructura y seguridad

- app contiene rutas App Router, metadatos, sitemap, acciones y endpoints de exportación y medios. components agrupa formularios React Hook Form, controles, galería, mapa y botón con patrón shadcn/ui. Tailwind 4 y fuentes locales.
- lib/db.ts valida la sesión en servidor y limita cada transacción normal al rol museum_web sin bypass de RLS. La identidad se asigna en la transacción. La conexión privilegiada queda en el servidor, nunca en el navegador. El mecanismo depende de que nadie pueda enviar SQL arbitrario ni conectarse con credenciales internas.
- Migración 001 define el esquema, triggers de auditoría y versiones, índices y RLS. La 002 crea Storage. La 003 agrega administración y normalización de variantes y fuentes escritas una por línea. Lugares, hitos, agenda y ofertas son vistas con security_invoker. Los metadatos variables de la ficha están en JSONB. Los campos vacíos representan desconocidos. La estimación de otros campos además del año se consigna en texto. La corroboración requiere una revisión registrada.
- lib/media.ts valida JPEG/PNG/WebP con Sharp, hasta 40 megapíxeles y 12 MB por archivo, seis por lote y 256 MB por titular. Se conserva el original restringido. Se producen WebP de pantalla y miniatura sin retoque de contenido. Los originales pueden contener EXIF sensible. Las fotos de perfil son públicas si se publica el perfil.
- El texto se renderiza escapado y los puntos del mapa usan textContent. No se admite HTML enriquecido. Las exportaciones PDF/CSV excluyen precios. El JSON personal incluye los precios y metadatos propios, no los binarios.
- Los usuarios que eliminan su cuenta pierden el acceso. La baja conserva una identidad técnica anónima, auditoría y contribuciones históricas con atribuciones. Antes de publicar, definir el proceso de retiro de aportes, licencias y tratamiento de datos residuales en fuentes, textos y originales.

## Pruebas

```sh
pnpm test
pnpm build
pnpm test:e2e
```

La suite SQL usa PostgreSQL en memoria. La prueba E2E requiere Chrome y puerto 3197 libre. Inicia un proceso de producción aislado con base en memoria, usa un ícono existente de Leaflet como archivo de prueba y guarda derivados en .local/media-test. No utiliza cuentas de Supabase. Para revisar el diseño, con el servidor local activo ejecutar `node tests/preview.mjs`.

## Alcance y etapas pendientes

La versión es un MVP local. Antes de operar con público requiere validación de Supabase real y su política de sesiones, renovación automática de tokens, límites distribuidos de abuso, monitoreo, pruebas de carga, revisión de seguridad y accesibilidad y despliegue. Hoy la sesión de Supabase dura lo que dura su access token. No se envían correos propios ni avisos push.

La revisión y restauración versionan campos de ficha. La fusión redirige la ficha duplicada y reasigna ejemplares, sin consolidar físicamente todas las imágenes, conversaciones y referencias históricas. La edición de galerías después de subirlas, los archivos documentales no fotográficos, la certeza por atributo, la gestión integral de clubes, convenciones e intercambios, las conversaciones en tiempo real, las traducciones completas en/pt, los filtros territoriales internacionales y las interfaces de plantas y embotelladoras normalizadas son ampliaciones pendientes. El idioma de la interfaz es es-AR. El directorio lib/fields.ts centraliza vocabulario inicial y un esquema básico de idiomas.
