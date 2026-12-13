import { StreamableFile } from '@nestjs/common';
import type { Response } from 'express';

export function serveCvPdf(
  response: Response,
  pdf: { bytes: Buffer; sha256: string; filename: string },
) {
  response.setHeader('X-Content-SHA256', pdf.sha256);
  response.setHeader('X-Content-Type-Options', 'nosniff');
  return new StreamableFile(pdf.bytes, {
    type: 'application/pdf',
    disposition: `attachment; filename="${pdf.filename}"`,
    length: pdf.bytes.length,
  });
}
