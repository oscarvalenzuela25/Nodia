export const invoiceAttachmentMaxBytes = 10 * 1024 * 1024;
export const invoiceAttachmentMimeTypes = ["application/pdf", "image/png", "image/jpeg", "image/webp"] as const;

export function matchesInvoiceAttachmentHeader(bytes: Uint8Array, mimeType: string): boolean {
  const text = (from: number, to: number) => String.fromCharCode(...bytes.subarray(from, to));
  switch (mimeType) {
    case "application/pdf": return text(0, 5) === "%PDF-";
    case "image/png": return [137, 80, 78, 71, 13, 10, 26, 10].every((value, index) => bytes[index] === value);
    case "image/jpeg": return bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255;
    case "image/webp": return text(0, 4) === "RIFF" && text(8, 12) === "WEBP";
    default: return false;
  }
}

export async function isValidInvoiceAttachment(file: File): Promise<boolean> {
  if (file.size < 1 || file.size > invoiceAttachmentMaxBytes) return false;
  if (!invoiceAttachmentMimeTypes.some((mimeType) => mimeType === file.type)) return false;
  return new Promise((resolve) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      resolve(reader.result instanceof ArrayBuffer &&
        matchesInvoiceAttachmentHeader(new Uint8Array(reader.result), file.type));
    };
    reader.readAsArrayBuffer(file.slice(0, 12));
  });
}
