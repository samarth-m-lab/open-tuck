import { inflateRawSync, inflateSync } from "node:zlib";

export type ExtractionResult = {
  text: string;
  format: "text" | "docx" | "pdf";
  warning?: string;
};

const MAX_INPUT_BYTES = 5 * 1024 * 1024; // 5 MB
const MAX_XML_BYTES = 2 * 1024 * 1024; // 2 MB decompressed cap (anti-zip-bomb)
const MAX_ZIP_ENTRIES = 256;
const MAX_PDF_STREAM_BYTES = 1024 * 1024; // 1 MB per stream cap
const MAX_OUTPUT_CHARS = 200_000;

function decodeXmlEntities(xml: string): string {
  return xml
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&#(\d+);/g, (_m, n) => {
      const cp = Number(n);
      return cp >= 0 && cp <= 0x10ffff ? String.fromCodePoint(cp) : "";
    })
    .replace(/&#x([0-9a-fA-F]+);/g, (_m, h) => {
      const cp = parseInt(h, 16);
      return cp >= 0 && cp <= 0x10ffff ? String.fromCodePoint(cp) : "";
    });
}

/**
 * Minimal, hardened ZIP central-directory reader for extracting `word/document.xml`
 * from .docx files with zero external dependencies and strict decompression caps.
 */
function readZipEntryText(buf: Buffer, targetEntry: string): string {
  // Locate End of Central Directory record (signature 0x06054b50) scanning last 65KB.
  const searchStart = Math.max(0, buf.length - 65557);
  let eocdOffset = -1;
  for (let i = buf.length - 22; i >= searchStart; i--) {
    if (buf.readUInt32LE(i) === 0x06054b50) {
      eocdOffset = i;
      break;
    }
  }
  if (eocdOffset === -1) {
    throw new Error("Invalid DOCX file: ZIP central directory not found.");
  }

  const totalEntries = buf.readUInt16LE(eocdOffset + 10);
  if (totalEntries > MAX_ZIP_ENTRIES) {
    throw new Error("DOCX rejected: archive contains too many entries.");
  }
  const cdOffset = buf.readUInt32LE(eocdOffset + 16);
  let pos = cdOffset;

  for (let i = 0; i < totalEntries; i++) {
    if (pos + 46 > buf.length || buf.readUInt32LE(pos) !== 0x02014b50) {
      throw new Error("Invalid DOCX file: malformed central directory entry.");
    }
    const method = buf.readUInt16LE(pos + 10);
    const compressedSize = buf.readUInt32LE(pos + 20);
    const uncompressedSize = buf.readUInt32LE(pos + 24);
    const nameLen = buf.readUInt16LE(pos + 28);
    const extraLen = buf.readUInt16LE(pos + 30);
    const commentLen = buf.readUInt16LE(pos + 32);
    const localHeaderOffset = buf.readUInt32LE(pos + 42);
    const name = buf.subarray(pos + 46, pos + 46 + nameLen).toString("utf8");
    pos += 46 + nameLen + extraLen + commentLen;

    if (name !== targetEntry) continue;
    if (name.includes("..") || name.startsWith("/")) {
      throw new Error("DOCX rejected: unsafe entry path.");
    }
    if (uncompressedSize > MAX_XML_BYTES) {
      throw new Error("DOCX rejected: document XML exceeds 2 MB safety limit.");
    }
    if (localHeaderOffset + 30 > buf.length || buf.readUInt32LE(localHeaderOffset) !== 0x04034b50) {
      throw new Error("Invalid DOCX file: malformed local file header.");
    }
    const localNameLen = buf.readUInt16LE(localHeaderOffset + 26);
    const localExtraLen = buf.readUInt16LE(localHeaderOffset + 28);
    const dataStart = localHeaderOffset + 30 + localNameLen + localExtraLen;
    const dataEnd = dataStart + compressedSize;
    if (dataEnd > buf.length) {
      throw new Error("Invalid DOCX file: truncated entry payload.");
    }
    const slice = buf.subarray(dataStart, dataEnd);
    let output: Buffer;
    if (method === 0) {
      if (slice.length > MAX_XML_BYTES) {
        throw new Error("DOCX rejected: document XML exceeds 2 MB safety limit.");
      }
      output = slice;
    } else if (method === 8) {
      output = inflateRawSync(slice, { maxOutputLength: MAX_XML_BYTES });
    } else {
      throw new Error(`Unsupported DOCX compression method: ${method}`);
    }
    return output.toString("utf8");
  }

  throw new Error(`Invalid DOCX file: missing ${targetEntry}.`);
}

function extractDocxText(buf: Buffer): ExtractionResult {
  const xml = readZipEntryText(buf, "word/document.xml");
  // Convert paragraph/break markers to newlines, strip remaining XML tags, decode entities.
  const withBreaks = xml
    .replace(/<\/w:p>/g, "\n")
    .replace(/<w:br[^>]*\/>/g, "\n")
    .replace(/<w:tab[^>]*\/>/g, "\t")
    .replace(/<[^>]+>/g, "");
  const cleaned = decodeXmlEntities(withBreaks)
    .replace(/\r\n/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim()
    .slice(0, MAX_OUTPUT_CHARS);
  if (!cleaned) {
    return {
      text: "",
      format: "docx",
      warning: "No readable text found inside word/document.xml."
    };
  }
  return { text: cleaned, format: "docx" };
}

function unescapePdfString(raw: string): string {
  return raw
    .replace(/\\n/g, "\n")
    .replace(/\\r/g, "\r")
    .replace(/\\t/g, "\t")
    .replace(/\\([()\\])/g, "$1")
    .replace(/\\([0-7]{1,3})/g, (_m, oct) => String.fromCharCode(parseInt(oct, 8)));
}

function extractTextFromPdfStream(content: string): string[] {
  const chunks: string[] = [];
  const btBlocks = content.match(/BT[\s\S]*?ET/g) ?? [];
  for (const block of btBlocks) {
    // Match literal string operands: (Hello) Tj
    for (const m of block.matchAll(/\(((?:\\.|[^\\()])*)\)\s*Tj/g)) {
      chunks.push(unescapePdfString(m[1]));
    }
    // Match array operands: [(Hello) -20 (world)] TJ
    for (const arr of block.matchAll(/\[((?:\\.|[^\]])*)\]\s*TJ/g)) {
      const inner: string[] = [];
      for (const sm of arr[1].matchAll(/\(((?:\\.|[^\\()])*)\)/g)) {
        inner.push(unescapePdfString(sm[1]));
      }
      if (inner.length) chunks.push(inner.join(""));
    }
  }
  return chunks;
}

/**
 * Best-effort pure-TypeScript PDF text extractor with strict decompression limits.
 * Handles plain and FlateDecode text streams; honestly reports scanned/image-only
 * or complex font-encoded PDFs instead of fabricating output.
 */
function extractPdfText(buf: Buffer): ExtractionResult {
  const rawLatin = buf.toString("latin1");
  const pieces: string[] = [];
  const streamRegex = /stream\r?\n([\s\S]*?)\r?\nendstream/g;

  for (const match of rawLatin.matchAll(streamRegex)) {
    const startOffset = (match.index ?? 0) + match[0].indexOf("\n") + 1;
    const rawStreamLen = match[1].length;
    const streamBuf = buf.subarray(startOffset, startOffset + rawStreamLen);
    if (streamBuf.length === 0 || streamBuf.length > MAX_INPUT_BYTES) continue;

    let decoded: string;
    try {
      decoded = inflateSync(streamBuf, { maxOutputLength: MAX_PDF_STREAM_BYTES }).toString("latin1");
    } catch {
      // Not FlateDecode (or exceeded cap): try raw text stream only if small.
      if (streamBuf.length > MAX_PDF_STREAM_BYTES) continue;
      decoded = streamBuf.toString("latin1");
    }
    const found = extractTextFromPdfStream(decoded);
    if (found.length) pieces.push(found.join(" "));
    if (pieces.join("\n").length > MAX_OUTPUT_CHARS) break;
  }

  const text = pieces.join("\n").replace(/\n{3,}/g, "\n\n").trim().slice(0, MAX_OUTPUT_CHARS);
  if (!text) {
    return {
      text: "",
      format: "pdf",
      warning:
        "No plain text streams extracted. Scanned/image-only PDFs or PDFs using custom font encodings require external OCR or manual text paste."
    };
  }
  return {
    text,
    format: "pdf",
    warning: "Best-effort local PDF extraction. Verify completeness before relying on this text."
  };
}

export function extractLocalDocumentText(fileName: string, data: Buffer): ExtractionResult {
  if (!Buffer.isBuffer(data) || data.length === 0) {
    throw new Error("File payload is empty.");
  }
  if (data.length > MAX_INPUT_BYTES) {
    throw new Error("File exceeds the 5 MB local extraction limit.");
  }
  const lower = fileName.trim().toLowerCase();
  if (lower.endsWith(".docx")) {
    return extractDocxText(data);
  }
  if (lower.endsWith(".pdf")) {
    return extractPdfText(data);
  }
  return {
    text: data.toString("utf8").slice(0, MAX_OUTPUT_CHARS),
    format: "text"
  };
}
