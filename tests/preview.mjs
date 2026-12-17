import { chromium } from "playwright";
const browser = await chromium.launch({ channel: "chrome" });
try {
  const page = await browser.newPage({
    viewport: { width: 1440, height: 960 },
  });
  page.on("pageerror", (err) => console.log(err.message));
  for (const url of ["/", "/catalogo?q=botella", "/cuenta", "/aportar"]) {
    const res = await page.goto("http://127.0.0.1:3000" + url, {
      timeout: 60000,
    });
    console.log(
      url,
      res.status(),
      (await page.locator("body").innerText()).slice(0, 180),
    );
    if (url === "/") {
      await page.screenshot({ path: ".local/home.png" });
      await page.setViewportSize({ width: 390, height: 844 });
      await page.screenshot({ path: ".local/mobile.png" });
    }
  }
} finally {
  await browser.close();
}
