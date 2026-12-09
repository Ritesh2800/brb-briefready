import 'server-only'

import type { AttachmentExtractStatus, BriefAttachment } from '@/types/brief'

export const ATTACHMENT_BUCKET = 'brief-attachments'
export const MAX_ATTACHMENT_BYTES = 10 * 1024 * 1024
export const MAX_EXTRACTED_CHARS = 15000
/** Images larger than this are not sent to the model. */
export const MAX_IMAGE_BYTES_FOR_MODEL = 4 * 1024 * 1024

const TEXT_EXT = /\.(txt|md|markdown|csv|json|rtf|html?)$/i
const IMAGE_EXT = /\.(png|jpe?g|webp|gif)$/i

export function inferKind(filename: string, mimeType: string): BriefAttachment['kind'] {
  if (mimeType.startsWith('image/') || IMAGE_EXT.test(filename)) return 'image'
  if (/brief|scope|spec|rfp|requirement/i.test(filename)) return 'brief'
  return 'document'
}

function clip(text: string) {
  const clean = text.replace(/\r\n?/g, '\n').replace(/[ \t]+\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim()
  return clean.length > MAX_EXTRACTED_CHARS ? `${clean.slice(0, MAX_EXTRACTED_CHARS)}\n[...truncated]` : clean
}

/** Read the text content of an uploaded file so it can be quoted by the analysis. */
export async function extractText(
  bytes: ArrayBuffer,
  filename: string,
  mimeType: string,
): Promise<{ text: string; status: AttachmentExtractStatus }> {
  try {
    if (mimeType === 'application/pdf' || /\.pdf$/i.test(filename)) {
      const { extractText: pdfText, getDocumentProxy } = await import('unpdf')
      const pdf = await getDocumentProxy(new Uint8Array(bytes))
      const { text } = await pdfText(pdf, { mergePages: true })
      const out = clip(Array.isArray(text) ? text.join('\n') : text)
      return { text: out, status: out ? 'ok' : 'empty' }
    }
    if (
      mimeType === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' ||
      /\.docx$/i.test(filename)
    ) {
      const mammoth = await import('mammoth')
      const { value } = await mammoth.extractRawText({ buffer: Buffer.from(bytes) })
      const out = clip(value)
      return { text: out, status: out ? 'ok' : 'empty' }
    }
    if (mimeType.startsWith('text/') || TEXT_EXT.test(filename)) {
      const out = clip(new TextDecoder('utf-8', { fatal: false }).decode(bytes))
      return { text: out, status: out ? 'ok' : 'empty' }
    }
    if (mimeType.startsWith('image/') || IMAGE_EXT.test(filename)) {
      // Images are passed to the vision model at analysis time; there is no text to store.
      return { text: '', status: 'skipped' }
    }
    return { text: '', status: 'unsupported' }
  } catch (error) {
    console.error('[attachments] text extraction failed:', filename, error)
    return { text: '', status: 'failed' }
  }
}

export function formatSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}

/** Strip anything that could escape the user's storage folder. */
export function safeFileName(name: string): string {
  const base = name.split(/[\\/]/).pop() ?? 'file'
  const cleaned = base.replace(/[^\w.\- ()]+/g, '_').replace(/\s+/g, ' ').trim()
  return (cleaned || 'file').slice(0, 120)
}
