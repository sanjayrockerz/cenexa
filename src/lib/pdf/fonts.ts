import { readFile } from "node:fs/promises";
import path from "node:path";
import * as fontkit from "@pdf-lib/fontkit";
import type { PDFFont, PDFDocument } from "pdf-lib";

let fontBytesPromise: Promise<[Uint8Array, Uint8Array]> | null = null;

async function loadFontBytes(): Promise<[Uint8Array, Uint8Array]> {
  if (!fontBytesPromise) {
    const fontDirectory = path.join(process.cwd(), "public", "fonts");
    fontBytesPromise = Promise.all([
      readFile(path.join(fontDirectory, "cenexa-pdf-regular.ttf")),
      readFile(path.join(fontDirectory, "cenexa-pdf-bold.ttf")),
    ]).then(([regular, bold]) => [new Uint8Array(regular), new Uint8Array(bold)]);
  }
  return fontBytesPromise;
}

export async function embedCenexaPdfFonts(pdf: PDFDocument): Promise<{ regular: PDFFont; bold: PDFFont }> {
  const [regularBytes, boldBytes] = await loadFontBytes();
  pdf.registerFontkit(fontkit);
  const [regular, bold] = await Promise.all([
    pdf.embedFont(regularBytes, { subset: true }),
    pdf.embedFont(boldBytes, { subset: true }),
  ]);
  return { regular, bold };
}
