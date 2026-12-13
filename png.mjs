// SVG to PNG with the bundled font, optionally scaled to a width (small e-ink frames).
import path from "node:path";
import { Resvg } from "@resvg/resvg-js";

const font = {
  fontFiles: ["Regular", "Bold"].map((w) => path.join(import.meta.dirname, `fonts/JetBrainsMono-${w}.ttf`)),
  loadSystemFonts: false,
  defaultFontFamily: "JetBrains Mono",
};

export const toPng = (svg, width) =>
  new Resvg(svg, { font, ...(width && { fitTo: { mode: "width", value: width } }) }).render().asPng();
