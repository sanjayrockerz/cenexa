import { PDFDocument, PDFPage, PDFFont, rgb, RGB } from "pdf-lib";

export async function fetchCompanyLogoBytes(
  supabase: { storage: { from: (b: string) => { download: (p: string) => Promise<{ data: Blob | null }> } } },
  logoPath?: string | null
): Promise<Uint8Array | undefined> {
  if (!logoPath) return undefined;
  try {
    const { data } = await supabase.storage.from("custom-field-attachments").download(logoPath);
    if (!data) return undefined;
    return new Uint8Array(await data.arrayBuffer());
  } catch {
    return undefined;
  }
}

export async function drawCompanyBadgeOrLogo(
  pdfDoc: PDFDocument,
  page: PDFPage,
  opts: {
    x: number;
    yTop: number;
    size?: number;
    companyName: string;
    logoBytes?: Uint8Array;
    badgeColor: RGB;
    fontBold: PDFFont;
  }
) {
  const size = opts.size ?? 24;
  if (opts.logoBytes && opts.logoBytes.length >= 4) {
    try {
      const isPng =
        opts.logoBytes[0] === 0x89 &&
        opts.logoBytes[1] === 0x50 &&
        opts.logoBytes[2] === 0x4e &&
        opts.logoBytes[3] === 0x47;
      const isJpg = opts.logoBytes[0] === 0xff && opts.logoBytes[1] === 0xd8;
      if (isPng || isJpg) {
        const img = isPng ? await pdfDoc.embedPng(opts.logoBytes) : await pdfDoc.embedJpg(opts.logoBytes);
        page.drawImage(img, { x: opts.x, y: opts.yTop - size, width: size, height: size });
        return;
      }
    } catch {
      // Fallback to dynamic initial badge if image embedding fails
    }
  }

  const initial = (opts.companyName || "C").trim().charAt(0).toUpperCase() || "C";
  page.drawRectangle({ x: opts.x, y: opts.yTop - size, width: size, height: size, color: opts.badgeColor });
  page.drawText(initial, {
    x: opts.x + size * 0.3,
    y: opts.yTop - size * 0.74,
    size: size * 0.58,
    font: opts.fontBold,
    color: rgb(1, 1, 1),
  });
}
