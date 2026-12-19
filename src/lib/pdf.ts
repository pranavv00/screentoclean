/** Single-page PDF writer that embeds one baseline or progressive JPEG with DCTDecode. */

export type PdfPage = "image" | "a4" | "letter";

const pageSizes = { a4: [595.28, 841.89], letter: [612, 792] } as const;
const margin = 36;

/** Width, height and colour components from the JPEG's start-of-frame marker. */
export function jpegInfo(jpeg: Uint8Array) {
  if (jpeg[0] !== 0xff || jpeg[1] !== 0xd8) throw new Error("Not a JPEG");
  let offset = 2;
  while (offset + 9 < jpeg.length) {
    if (jpeg[offset] !== 0xff) throw new Error("Corrupt JPEG");
    const marker = jpeg[offset + 1];
    const length = (jpeg[offset + 2] << 8) | jpeg[offset + 3];
    const isFrame = marker >= 0xc0 && marker <= 0xcf && marker !== 0xc4 && marker !== 0xc8 && marker !== 0xcc;
    if (isFrame)
      return {
        height: (jpeg[offset + 5] << 8) | jpeg[offset + 6],
        width: (jpeg[offset + 7] << 8) | jpeg[offset + 8],
        components: jpeg[offset + 9],
      };
    offset += 2 + length;
  }
  throw new Error("JPEG has no frame header");
}

/** PDF text string as UTF-16BE hex with a byte order mark, so any project name survives. */
function textString(text: string) {
  let hex = "FEFF";
  for (let i = 0; i < text.length; i++) hex += text.charCodeAt(i).toString(16).padStart(4, "0").toUpperCase();
  return `<${hex}>`;
}

const number = (n: number) => String(Math.round(n * 100) / 100);

/** Page box and image placement in points; "image" maps one pixel to one point (72 dpi). */
export function layout(width: number, height: number, page: PdfPage) {
  if (page === "image") return { box: [width, height], x: 0, y: 0, w: width, h: height };
  const [short, long] = pageSizes[page];
  const box = width > height ? [long, short] : [short, long];
  const fit = Math.min((box[0] - 2 * margin) / width, (box[1] - 2 * margin) / height);
  const w = width * fit;
  const h = height * fit;
  return { box, x: (box[0] - w) / 2, y: (box[1] - h) / 2, w, h };
}

export function jpegToPdf(jpeg: Uint8Array, title: string, page: PdfPage): Uint8Array<ArrayBuffer> {
  const { width, height, components } = jpegInfo(jpeg);
  const { box, x, y, w, h } = layout(width, height, page);
  const colorSpace = components === 1 ? "/DeviceGray" : components === 4 ? "/DeviceCMYK" : "/DeviceRGB";
  const content = `q ${number(w)} 0 0 ${number(h)} ${number(x)} ${number(y)} cm /Im0 Do Q`;
  const encoder = new TextEncoder();
  const chunks: Uint8Array[] = [];
  const offsets: number[] = [];
  let size = 0;
  const write = (part: string | Uint8Array) => {
    const bytes = typeof part === "string" ? encoder.encode(part) : part;
    chunks.push(bytes);
    size += bytes.length;
  };
  const object = (body: string, stream?: Uint8Array) => {
    offsets.push(size);
    write(`${offsets.length} 0 obj\n${body}\n`);
    if (stream) {
      write("stream\n");
      write(stream);
      write("\nendstream\n");
    }
    write("endobj\n");
  };

  write("%PDF-1.4\n");
  write(new Uint8Array([0x25, 0xe2, 0xe3, 0xcf, 0xd3, 0x0a]));
  object("<< /Type /Catalog /Pages 2 0 R >>");
  object("<< /Type /Pages /Kids [3 0 R] /Count 1 >>");
  object(
    `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${number(box[0])} ${number(box[1])}] ` +
      "/Resources << /XObject << /Im0 4 0 R >> >> /Contents 5 0 R >>",
  );
  object(
    `<< /Type /XObject /Subtype /Image /Width ${width} /Height ${height} /ColorSpace ${colorSpace} ` +
      `/BitsPerComponent 8 /Filter /DCTDecode /Length ${jpeg.length} >>`,
    jpeg,
  );
  const contentBytes = encoder.encode(content);
  object(`<< /Length ${contentBytes.length} >>`, contentBytes);
  object(`<< /Title ${textString(title)} /Producer (ScreenToClean) >>`);

  const xref = size;
  const count = offsets.length + 1;
  write(`xref\n0 ${count}\n0000000000 65535 f \n`);
  for (const offset of offsets) write(`${String(offset).padStart(10, "0")} 00000 n \n`);
  write(`trailer\n<< /Size ${count} /Root 1 0 R /Info ${count - 1} 0 R >>\nstartxref\n${xref}\n%%EOF\n`);

  const pdf = new Uint8Array(size);
  let at = 0;
  for (const chunk of chunks) {
    pdf.set(chunk, at);
    at += chunk.length;
  }
  return pdf;
}
