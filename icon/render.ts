import { chromium } from "@playwright/test";

/**
 * Makes the pictures in public/ from icon.svg. Run it after changing the drawing:
 * node icon/render.ts
 */
const pictures = [
  // For places that show the icon as it is: larger, and with round corners.
  { file: "icon-192.png", size: 192, zoom: 1.3, corner: "22%" },
  { file: "icon-512.png", size: 512, zoom: 1.3, corner: "22%" },
  // Android and iPhone cut out their own shape, so these fill the whole square.
  { file: "icon-maskable-512.png", size: 512, zoom: 1, corner: "0" },
  { file: "icon-apple-180.png", size: 180, zoom: 1.15, corner: "0" },
];

const browser = await chromium.launch();
const page = await browser.newPage();
for (const { file, size, zoom, corner } of pictures) {
  await page.setViewportSize({ width: size, height: size });
  await page.goto(new URL("icon.svg", import.meta.url).href);
  await page.evaluate(
    ([zoom, corner]) => {
      const drawing = document.documentElement;
      const side = 100 / zoom;
      const start = (100 - side) / 2;
      drawing.setAttribute("viewBox", `${start} ${start} ${side} ${side}`);
      drawing.style.borderRadius = corner;
      drawing.style.overflow = "hidden";
    },
    [zoom, corner] as const,
  );
  await page.screenshot({ path: `public/${file}`, omitBackground: true });
}
await browser.close();
