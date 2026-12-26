import { readFile } from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";

/** Rasterizes the approved animated Cenexa SVG for use in static PDF documents. */
export async function getCenexaInvoiceLogoBytes(): Promise<Uint8Array> {
  const svg = await readFile(path.join(process.cwd(), "public", "cenexa-logo.svg"));
  const png = await sharp(svg, { density: 300 }).png().toBuffer();
  return new Uint8Array(png);
}
