import type { Size } from "../../editor/components/DiagramCanvas/geometry";

/** PDF image XObject and byte offsets per the Adobe PDF Reference, sections 3.4 and 4.8. */
export function pdfFromJpeg(image: Blob, size: Size, page: Size): Blob {
  const text = new TextEncoder();
  const output: BlobPart[] = [];
  let position = 0;
  const offsets: number[] = [];
  const append = (part: string | Blob | Uint8Array<ArrayBuffer>) => {
    const data = typeof part === "string" ? text.encode(part) : part;
    position += data instanceof Blob ? data.size : data.byteLength;
    output.push(data);
  };
  const begin = (number: number) => {
    offsets.push(position);
    append(`${number} 0 obj\n`);
  };
  const object = (number: number, value: string) => {
    begin(number);
    append(`${value}\nendobj\n`);
  };

  // A binary comment signals that the file contains data outside ASCII.
  append("%PDF-1.4\n");
  append(new Uint8Array([0x25, 0xe2, 0xe3, 0xcf, 0xd3, 0x0a]));
  const width = (page.width * 0.75).toFixed(2);
  const height = (page.height * 0.75).toFixed(2);
  object(1, "<< /Type /Catalog /Pages 2 0 R >>");
  object(2, "<< /Type /Pages /Kids [3 0 R] /Count 1 >>");
  object(3, `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${width} ${height}] /Resources << /XObject << /Im0 4 0 R >> >> /Contents 5 0 R >>`);
  begin(4);
  append(`<< /Type /XObject /Subtype /Image /Width ${size.width} /Height ${size.height} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${image.size} >>\nstream\n`);
  append(image);
  append("\nendstream\nendobj\n");
  const commands = text.encode(`q\n${width} 0 0 ${height} 0 0 cm\n/Im0 Do\nQ\n`);
  begin(5);
  append(`<< /Length ${commands.byteLength} >>\nstream\n`);
  append(commands);
  append("endstream\nendobj\n");

  const xref = position;
  append("xref\n0 6\n0000000000 65535 f \n");
  for (const offset of offsets) append(`${String(offset).padStart(10, "0")} 00000 n \n`);
  append(`trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`);
  return new Blob(output, { type: "application/pdf" });
}
