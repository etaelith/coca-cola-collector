import { chromium } from "playwright";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
const base = "http://127.0.0.1:3197";
const server = spawn(
  process.execPath,
  ["node_modules/next/dist/bin/next", "start", "-H", "127.0.0.1", "-p", "3197"],
  {
    env: {
      ...process.env,
      ALLOW_LOCAL: "1",
      MUSEUM_E2E: "1",
      DATABASE_URL: "",
      SUPABASE_URL: "",
    },
    stdio: "inherit",
    windowsHide: true,
  },
);
let browser, page;
try {
  for (let i = 0; i < 50; i++) {
    if (server.exitCode != null) throw Error("Error de servidor");
    try {
      if ((await fetch(base)).ok) break;
    } catch {}
    await new Promise((r) => setTimeout(r, 300));
  }
  browser = await chromium.launch({ channel: "chrome" });
  page = await browser.newPage();
  page.setDefaultTimeout(8500);
  page.on("pageerror", (e) => console.log("Browser error", e.message));
  page.on("response", (r) => {
    if (r.status() >= 400) console.log(r.status(), r.url());
  });
  const go = async (path) => {
    const res = await page.goto(base + path);
    assert.equal(res.status(), 200);
    await page.waitForTimeout(400);
  };
  const submit = async (label) =>
    page.getByRole("button", { name: label, exact: true }).first().click();
  const fill = (name, v) =>
    page
      .locator('[name="' + name + '"]')
      .last()
      .fill(v);
  const check = (name) =>
    page
      .locator('[name="' + name + '"]')
      .first()
      .check();
  const expand = async (s) =>
    page.locator("summary").filter({ hasText: s }).first().click();
  for (const path of [
    "/catalogo?q=prueba",
    "/archivo",
    "/comunidad",
    "/mapa",
    "/cronologia",
    "/cuenta",
  ])
    await go(path);
  await fill("username", "prueba_local");
  await fill("email", "prueba@example.invalid");
  await fill("password", "test-only-001");
  await submit("Registrarme");
  await page.getByText("Mis aportes", { exact: false }).first().waitFor();
  console.log("registro OK");
  await expand("Editar perfil");
  await fill("bio", "Texto de prueba");
  await check("visible");
  await submit("Guardar perfil");
  await page.getByText("Perfil actualizado").waitFor();
  await go("/colecciones");
  await expand("Crear colección");
  await fill("name", "Colección de prueba");
  await check("visible");
  await submit("Crear colección");
  await page.waitForURL("**/coleccion/*");
  await go("/aportar");
  await fill("name", "Botella de prueba");
  await page.locator("select[name=category]").selectOption("1");
  await fill("year", "1999");
  await fill("capacity", "500 ml");
  await page
    .locator("input[name=photos]")
    .setInputFiles("node_modules/leaflet/dist/images/marker-icon.png");
  await fill("photos0caption", "Prueba temporal de carga");
  await submit("Guardar ficha");
  await page.waitForURL("**/pieza/*");
  const thumb = await page.locator("img.preview").first().getAttribute("src");
  assert.equal((await page.request.get(base + thumb)).status(), 200);
  const original = await page
    .getByText("Descargar original")
    .getAttribute("href");
  assert.equal((await page.request.get(base + original)).status(), 200);
  console.log("alta de ficha, imagen y miniatura OK");
  await expand("Agregar ejemplar");
  await page.locator("[name=collection]").selectOption({ index: 1 });
  await fill("price", "765.43");
  await check("visible");
  await submit("Guardar ejemplar");
  await page.waitForURL("**/coleccion/*");
  await page.getByText("Precio privado", { exact: false }).waitFor();
  const url = page.url();
  for (const k of ["PDF", "CSV"]) {
    const link = await page.getByText("Descargar " + k).getAttribute("href");
    const res = await page.request.get(base + link);
    assert.equal(res.status(), 200);
    assert.ok((await res.body()).length > 50);
  }
  console.log("colección y exportaciones OK");
  const other = await browser.newPage();
  assert.equal((await other.request.get(base + original)).status(), 404);
  await other.goto(url);
  const txt = await other.locator("body").innerText();
  assert.ok(txt.includes("Botella de prueba") && !txt.includes("765.43"));
  await go("/catalogo?q=Botela&category=1&capacity=500&decade=1990");
  await page.getByText("Botella de prueba").waitFor();
  console.log("privacidad y búsqueda OK");
  await go("/cuenta");
  await submit("Cerrar sesión");
  await page.waitForURL(base + "/");
  await go("/cuenta");
  await page.getByText("Crear cuenta").waitFor();
  await page
    .locator("input[name=email]")
    .first()
    .fill("prueba@example.invalid");
  await page.locator("input[name=password]").first().fill("test-only-001");
  await submit("Ingresar");
  await page.getByText("Mis aportes", { exact: false }).first().waitFor();
  await go("/colecciones");
  await page.getByText("Colección de prueba").first().waitFor();
  await go("/cuenta");
  await expand("Datos personales");
  await fill("confirm", "ELIMINAR");
  await submit("Eliminar definitivamente mi cuenta");
  await page.waitForURL(base + "/");
  console.log("sesión OK");
} catch (e) {
  if (page) console.log((await page.locator("body").innerText()).slice(-1300));
  throw e;
} finally {
  await browser?.close();
  server.kill();
}
