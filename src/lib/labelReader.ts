/**
 * Turning a photo of a nutrition panel into per-100 g values for review.
 * With an Anthropic API key saved in this browser it asks Claude; otherwise it runs Tesseract OCR
 * in the browser and parses the text. Both libraries load only when a photo is first read.
 */
import type { NutrientKey } from './afcd';
import { LABEL_FIELDS, parseLabelText, type ParsedLabel } from './label';

const KEY_STORAGE = 'nutrition-dashboard:anthropic-key';

/** Kept apart from the app state so it never ends up in an exported backup. */
export function getApiKey(): string {
  try {
    return localStorage.getItem(KEY_STORAGE) ?? '';
  } catch {
    return '';
  }
}

export function setApiKey(key: string) {
  if (key.trim()) localStorage.setItem(KEY_STORAGE, key.trim());
  else localStorage.removeItem(KEY_STORAGE);
}

export interface LabelReading extends ParsedLabel {
  name?: string;
  brand?: string;
  method: 'claude' | 'ocr';
  /** OCR text, shown so a misread can be spotted. */
  text?: string;
}

/** Downscale to at most `max` px on the long side and re-encode as JPEG. */
async function shrink(file: Blob, max = 1568): Promise<{ blob: Blob; base64: string }> {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, max / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  canvas.getContext('2d')!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  const blob: Blob = await new Promise((ok, fail) => canvas.toBlob((b) => (b ? ok(b) : fail(new Error('Could not read that image.'))), 'image/jpeg', 0.9));
  const bytes = new Uint8Array(await blob.arrayBuffer());
  let bin = '';
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return { blob, base64: btoa(bin) };
}

async function readWithOcr(file: Blob, onProgress?: (msg: string) => void): Promise<LabelReading> {
  onProgress?.('Loading the text reader (first time only)…');
  const { createWorker } = await import('tesseract.js');
  const { blob } = await shrink(file, 2400);
  const worker = await createWorker('eng', 1, {
    logger: (m: { status: string; progress: number }) => {
      if (m.status === 'recognizing text') onProgress?.(`Reading the label… ${Math.round(m.progress * 100)}%`);
    },
  });
  try {
    const { data } = await worker.recognize(blob);
    return { ...parseLabelText(data.text), method: 'ocr', text: data.text };
  } finally {
    await worker.terminate();
  }
}

const nullableNumber = { type: ['number', 'null'] } as const;

function labelSchema() {
  const nutrients: Record<string, typeof nullableNumber> = {};
  LABEL_FIELDS.forEach((f) => (nutrients[f.key] = nullableNumber));
  return {
    type: 'object',
    properties: {
      name: { type: ['string', 'null'] },
      brand: { type: ['string', 'null'] },
      serving_g: nullableNumber,
      per_100g: { type: 'object', properties: nutrients, required: Object.keys(nutrients), additionalProperties: false },
    },
    required: ['name', 'brand', 'serving_g', 'per_100g'],
    additionalProperties: false,
  } as const;
}

function prompt(): string {
  const units = LABEL_FIELDS.map((f) => `${f.key}: ${f.label.replace(/^– /, '')} in ${f.unit}`).join('\n');
  return `This photo shows a food or drink package, usually an Australian nutrition information panel.
Read the values per 100 g (or per 100 mL). If the panel only shows per-serve values, convert them using the serving size.
Give energy in kJ (convert from Calories/kcal with 1 kcal = 4.184 kJ only if no kJ value is printed).
Use null for anything not printed on the label. Don't estimate values that aren't shown.
Also give the product name and brand if they're visible, and the serving size in grams (or mL).
Nutrient keys and units:
${units}`;
}

async function readWithClaude(file: Blob, apiKey: string, onProgress?: (msg: string) => void): Promise<LabelReading> {
  onProgress?.('Sending the photo to Claude…');
  const [{ default: Anthropic }, { jsonSchemaOutputFormat }, { base64 }] = await Promise.all([
    import('@anthropic-ai/sdk'),
    import('@anthropic-ai/sdk/helpers/json-schema'),
    shrink(file),
  ]);
  // The key belongs to the person using this page and stays in their browser.
  const client = new Anthropic({ apiKey, dangerouslyAllowBrowser: true });
  const response = await client.beta.messages.parse({
    model: 'claude-opus-5-5',
    max_tokens: 4000,
    betas: ['server-side-fallback-2026-07-01'],
    fallbacks: 'default',
    output_config: { effort: 'low', format: jsonSchemaOutputFormat(labelSchema()) },
    messages: [
      {
        role: 'user',
        content: [
          { type: 'image', source: { type: 'base64', media_type: 'image/jpeg', data: base64 } },
          { type: 'text', text: prompt() },
        ],
      },
    ],
  });
  if (response.stop_reason === 'refusal') throw new Error('Claude declined to read this image.');
  const out = response.parsed_output as {
    name: string | null;
    brand: string | null;
    serving_g: number | null;
    per_100g: Record<string, number | null>;
  } | null;
  if (!out) throw new Error('Claude’s answer could not be read. Try again, or enter the values by hand.');
  const per100: Partial<Record<NutrientKey, number>> = {};
  for (const f of LABEL_FIELDS) {
    const v = out.per_100g[f.key];
    if (typeof v === 'number' && v >= 0) per100[f.key] = v;
  }
  return {
    name: out.name ?? undefined,
    brand: out.brand ?? undefined,
    servingG: out.serving_g ?? undefined,
    per100,
    unsure: [],
    method: 'claude',
  };
}

export async function readLabel(file: Blob, onProgress?: (msg: string) => void): Promise<LabelReading> {
  const key = getApiKey();
  return key ? readWithClaude(file, key, onProgress) : readWithOcr(file, onProgress);
}
