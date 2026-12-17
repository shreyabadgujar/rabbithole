import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import zlib from "node:zlib";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const iconDirs = [
  path.resolve(__dirname, "../public/icons"),
  path.resolve(__dirname, "../dist/icons"),
];

function crc32(buf) {
  let crc = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    crc ^= buf[i];
    for (let j = 0; j < 8; j++) {
      crc = (crc >>> 1) ^ (crc & 1 ? 0xedb88320 : 0);
    }
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function makeChunk(type, data) {
  const typeBuf = Buffer.from(type, "ascii");
  const lenBuf = Buffer.alloc(4);
  lenBuf.writeUInt32BE(data.length, 0);
  const crcInput = Buffer.concat([typeBuf, data]);
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32(crcInput), 0);
  return Buffer.concat([lenBuf, typeBuf, data, crcBuf]);
}

function inEllipse(x, y, cx, cy, rx, ry) {
  const dx = (x - cx) / rx;
  const dy = (y - cy) / ry;
  return dx * dx + dy * dy <= 1;
}

function inRoundedSquare(x, y, inset, radius) {
  const left = inset;
  const right = 1 - inset;
  const top = inset;
  const bottom = 1 - inset;
  const nearestX = Math.max(left + radius, Math.min(x, right - radius));
  const nearestY = Math.max(top + radius, Math.min(y, bottom - radius));
  return (x - nearestX) ** 2 + (y - nearestY) ** 2 <= radius ** 2;
}

function getIconPixel(nx, ny) {
  const RIM = [200, 157, 108, 255]; // #C89D6C
  const CEDAR = [78, 50, 30, 255]; // #4E321E
  const CREAM = [250, 243, 230, 255]; // #FAF3E6
  const BARK = [38, 30, 24, 255]; // #261E18
  const LEAF = [74, 124, 68, 255]; // #4A7C44

  if (!inRoundedSquare(nx, ny, 0.035, 0.17)) return [0, 0, 0, 0];

  let color = inRoundedSquare(nx, ny, 0.105, 0.11) ? CEDAR : RIM;
  const bunny =
    inEllipse(nx, ny, 0.405, 0.33, 0.085, 0.22) ||
    inEllipse(nx, ny, 0.595, 0.33, 0.085, 0.22) ||
    inEllipse(nx, ny, 0.5, 0.625, 0.285, 0.235);
  if (bunny) color = CREAM;

  if (
    inEllipse(nx, ny, 0.415, 0.6, 0.022, 0.032) ||
    inEllipse(nx, ny, 0.585, 0.6, 0.022, 0.032)
  ) {
    color = BARK;
  }

  const leafX = nx - 0.725;
  const leafY = ny - 0.39;
  const angle = -0.65;
  const rotatedX = leafX * Math.cos(angle) - leafY * Math.sin(angle);
  const rotatedY = leafX * Math.sin(angle) + leafY * Math.cos(angle);
  if ((rotatedX / 0.045) ** 2 + (rotatedY / 0.105) ** 2 <= 1) {
    color = LEAF;
  }

  return color;
}

function createBunnyPng(size) {
  const signature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);

  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8;
  ihdr[9] = 6;
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  const stride = size * 4 + 1;
  const raw = Buffer.alloc(stride * size);
  const supersample = 4;

  for (let y = 0; y < size; y++) {
    raw[y * stride] = 0;
    for (let x = 0; x < size; x++) {
      const idx = y * stride + 1 + x * 4;
      const sample = [0, 0, 0, 0];
      for (let sy = 0; sy < supersample; sy++) {
        for (let sx = 0; sx < supersample; sx++) {
          const nx = (x + (sx + 0.5) / supersample) / size;
          const ny = (y + (sy + 0.5) / supersample) / size;
          const color = getIconPixel(nx, ny);
          sample[0] += color[0] * color[3] / 255;
          sample[1] += color[1] * color[3] / 255;
          sample[2] += color[2] * color[3] / 255;
          sample[3] += color[3];
        }
      }

      raw[idx + 3] = Math.round(sample[3] / supersample ** 2);
      for (let channel = 0; channel < 3; channel++) {
        raw[idx + channel] = sample[3]
          ? Math.round(sample[channel] * 255 / sample[3])
          : 0;
      }
    }
  }

  const compressed = zlib.deflateSync(raw);
  return Buffer.concat([
    signature,
    makeChunk("IHDR", ihdr),
    makeChunk("IDAT", compressed),
    makeChunk("IEND", Buffer.alloc(0)),
  ]);
}

for (const iconsDir of iconDirs) {
  fs.mkdirSync(iconsDir, { recursive: true });
  for (const size of [16, 48, 128]) {
    fs.writeFileSync(
      path.join(iconsDir, `icon-${size}.png`),
      createBunnyPng(size)
    );
  }
}
console.log("Generated cedar-and-meadow PNG icons (16, 48, 128) in public/icons and dist/icons.");
