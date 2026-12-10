import { createHash } from 'node:crypto';
import { NodiaAiAdapterError, type NodiaAiAdapterRequest } from './types/nodia-ai-adapter.types.js';

export const NODIA_AI_NATIVE_ATTACHMENT_COUNT = 4;
const attachmentBytes = 20 * 1024 * 1024;
const totalBytes = 40 * 1024 * 1024;
const encodedAttachmentLimit = Math.ceil(attachmentBytes / 3) * 4;

export function assertNativeAttachments(
  attachments: NodiaAiAdapterRequest['attachments'],
  maximumTotalBytes = totalBytes,
): void {
  if (attachments === undefined) return;
  const invalid = () => new NodiaAiAdapterError('adapter_invalid_attachments', 'not_dispatched');
  if (!Array.isArray(attachments) || attachments.length > NODIA_AI_NATIVE_ATTACHMENT_COUNT)
    throw invalid();

  let decodedLength = 0;
  for (const file of attachments) {
    if (!file || typeof file.content_base64 !== 'string' ||
        file.content_base64.length > encodedAttachmentLimit ||
        typeof file.sha256 !== 'string' || typeof file.media_type !== 'string' ||
        !['image', 'pdf', 'audio'].includes(file.kind))
      throw invalid();
    const bytes = Buffer.from(file.content_base64, 'base64');
    decodedLength += bytes.length;
    if (!bytes.length || bytes.length > attachmentBytes || decodedLength > maximumTotalBytes ||
        bytes.toString('base64') !== file.content_base64 ||
        createHash('sha256').update(bytes).digest('hex') !== file.sha256)
      throw invalid();
  }
}
