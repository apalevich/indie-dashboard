// The gray PNG encoder: right header, and each pixel keeps its gray level.
import assert from "node:assert/strict";
import zlib from "node:zlib";
import { toPng } from "../png.mjs";

const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="3" height="2"><rect width="3" height="2" fill="#fff"/>
<rect width="1" height="1" fill="#000"/><rect x="2" y="1" width="1" height="1" fill="#888"/></svg>`;
const png = toPng(svg);
assert.deepEqual([png.readUInt32BE(16), png.readUInt32BE(20), png[24], png[25]], [3, 2, 8, 0]); // 3x2, 8 bits, gray
const size = png.readUInt32BE(33); // IDAT follows the 33 bytes of signature and IHDR
assert.equal(png.readUInt32BE(41 + size), zlib.crc32(png.subarray(37, 41 + size)));
assert.deepEqual([...zlib.inflateSync(png.subarray(41, 41 + size))], [0, 0, 255, 255, 0, 255, 255, 0x88]);
assert.equal(toPng(svg, 6).readUInt32BE(16), 6);
