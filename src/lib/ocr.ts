import { downscaleImage } from './image';
import { cleanOcrText } from './ocrText';

export type OcrProgress = (info: { status: string; progress: number }) => void;

const abs = (p: string) => new URL(p, document.baseURI).href;

/** Reconoce el texto de una foto en el navegador. Tesseract.js se carga bajo demanda (import dinámico). */
export async function recognizeImage(file: File, onProgress: OcrProgress): Promise<string> {
  onProgress({ status: 'Preparando imagen', progress: 0 });
  const img = await downscaleImage(file);
  onProgress({ status: 'Cargando el reconocedor', progress: 0.02 });
  const { createWorker } = await import('tesseract.js');
  const worker = await createWorker(['eng', 'spa'], 1, {
    workerPath: abs('ocr/worker.min.js'),
    corePath: abs('ocr/core'),
    langPath: abs('ocr/lang'),
    logger: (m: { status: string; progress: number }) => {
      const label = m.status === 'recognizing text' ? 'Leyendo el texto' : m.status.startsWith('loading') ? 'Cargando idiomas' : 'Procesando';
      onProgress({ status: label, progress: m.progress });
    },
  });
  try {
    const { data } = await worker.recognize(img);
    return cleanOcrText(data.text);
  } finally {
    await worker.terminate();
  }
}
