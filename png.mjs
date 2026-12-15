// SVG to PNG with the bundled font, optionally scaled to a width (small e-ink frames).
import path from "node:path";
import zlib from "node:zlib";
import { Resvg } from "@resvg/resvg-js";

const font = {
  fontFiles: ["Regular", "Bold"].map((w) => path.join(import.meta.dirname, `fonts/JetBrainsMono-${w}.ttf`)),
  loadSystemFonts: false,
  defaultFontFamily: "JetBrains Mono",
};

const chunk = (type, data) => {
  const body = Buffer.concat([Buffer.from(type), data]);
  const size = Buffer.alloc(4), crc = Buffer.alloc(4);
  size.writeUInt32BE(data.length);
  crc.writeUInt32BE(zlib.crc32(body));
  return Buffer.concat([size, body, crc]);
};

/** 8-bit gray PNG: a third of resvg's RGBA file, which matters on a Kindle's slow link. */
export const toPng = (svg, width) => {
  const { pixels, width: w, height: h } =
    new Resvg(svg, { font, ...(width && { fitTo: { mode: "width", value: width } }) }).render();
  const rows = Buffer.alloc((w + 1) * h); // each row starts with filter type 0
  // Pages are opaque black, white and grays, so red alone is the gray level.
  for (let y = 0, i = 0; y < h; y++) for (let x = 1; x <= w; x++, i += 4) rows[y * (w + 1) + x] = pixels[i];
  const header = Buffer.alloc(13); // color type 0 (gray), no interlace
  header.writeUInt32BE(w, 0);
  header.writeUInt32BE(h, 4);
  header[8] = 8;
  return Buffer.concat([Buffer.from("\x89PNG\r\n\x1a\n", "latin1"),
    chunk("IHDR", header), chunk("IDAT", zlib.deflateSync(rows)), chunk("IEND", Buffer.alloc(0))]);
};
