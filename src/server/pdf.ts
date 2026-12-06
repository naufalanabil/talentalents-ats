import { extractText } from 'unpdf';
import { isPdfMagicBytes, validateExtractedPdfText } from '../lib/ats-logic.ts';

export async function extractAndValidatePdfBuffer(
  bytes: Uint8Array
): Promise<{ ok: true; text: string; totalPages: number } | { ok: false; error: string }> {
  if (!isPdfMagicBytes(bytes)) {
    return {
      ok: false,
      error: 'File yang diunggah bukan dokumen PDF yang valid. Pastikan file benar-benar berformat PDF.',
    };
  }

  try {
    const result = await extractText(new Uint8Array(bytes), { mergePages: true });
    const rawText = Array.isArray(result.text) ? result.text.join('\n') : String(result.text ?? '');
    const validation = validateExtractedPdfText(rawText);

    if (!validation.ok) {
      return { ok: false, error: validation.error };
    }

    return {
      ok: true,
      text: validation.text,
      totalPages: result.totalPages ?? 1,
    };
  } catch {
    return {
      ok: false,
      error:
        'Gagal membaca isi file PDF (kemungkinan file rusak, terenkripsi kata sandi, atau format tidak didukung).',
    };
  }
}
