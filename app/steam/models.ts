import { BiLSTM, NaiveBayes, TextCNN } from './classifiers';
import { readTensors, type TensorSpec } from './nn';
import { encode, tokenize } from './tokenize';

export type ModelId = 'nb' | 'textcnn' | 'bilstm';

type ModelSpec = {
  label: string;
  threshold: number;
  file: string;
  sizeBytes: number;
  tensors: TensorSpec[];
};

/** public/models/steam/manifest.json */
export type Manifest = {
  version: number;
  maxLen: number;
  padId: number;
  unkId: number;
  vocab: string;
  models: Record<'textcnn' | 'bilstm', ModelSpec> & {
    nb: ModelSpec & { vocab: string; logPriorDelta: number };
  };
};

export type ModelFiles = {
  vocab: string;
  nbVocab: string;
  nb: ArrayBuffer;
  textcnn: ArrayBuffer;
  bilstm: ArrayBuffer;
};

const lines = (text: string) => text.split(/\r?\n/);

export function buildModels(m: Manifest, files: ModelFiles) {
  const { nb, textcnn, bilstm } = m.models;
  return {
    manifest: m,
    vocab: new Map(lines(files.vocab).map((token, id) => [token, id] as const)),
    nb: new NaiveBayes(
      lines(files.nbVocab),
      readTensors(files.nb, nb.tensors),
      nb.logPriorDelta,
    ),
    textcnn: new TextCNN(
      readTensors(files.textcnn, textcnn.tensors),
      m.maxLen,
      m.padId,
    ),
    bilstm: new BiLSTM(readTensors(files.bilstm, bilstm.tensors)),
  };
}

export type Models = ReturnType<typeof buildModels>;

async function readBytes(
  res: Response,
  onChunk: (bytes: number) => void,
): Promise<ArrayBuffer> {
  if (!res.body) return res.arrayBuffer();
  const reader = res.body.getReader();
  const chunks: Uint8Array[] = [];
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    chunks.push(value);
    size += value.length;
    onChunk(value.length);
  }
  const out = new Uint8Array(size);
  let offset = 0;
  for (const chunk of chunks) {
    out.set(chunk, offset);
    offset += chunk.length;
  }
  return out.buffer;
}

/** Downloads everything the manifest lists and builds the models. */
export async function loadModels(
  onProgress: (fraction: number) => void = () => {},
  base = '/models/steam/',
): Promise<Models> {
  const get = async (file: string) => {
    const res = await fetch(base + file);
    if (!res.ok) throw new Error(`${file}: HTTP ${res.status}`);
    return res;
  };

  const m: Manifest = await (await get('manifest.json')).json();
  const weights = [m.models.nb, m.models.textcnn, m.models.bilstm];
  const total = weights.reduce((sum, w) => sum + w.sizeBytes, 0);
  let received = 0;
  const count = (n: number) => {
    received += n;
    onProgress(Math.min(1, received / total));
  };

  const text = (file: string) => get(file).then((r) => r.text());
  const bytes = (file: string) => get(file).then((r) => readBytes(r, count));

  const [vocab, nbVocab, nb, textcnn, bilstm] = await Promise.all([
    text(m.vocab),
    text(m.models.nb.vocab),
    bytes(m.models.nb.file),
    bytes(m.models.textcnn.file),
    bytes(m.models.bilstm.file),
  ]);
  return buildModels(m, { vocab, nbVocab, nb, textcnn, bilstm });
}

export type Judgement = {
  text: string;
  scores: Record<ModelId, number>;
  tokens: string[];
  attention: number[];
};

export function judge(models: Models, text: string): Judgement {
  const { maxLen, unkId } = models.manifest;
  const ids = encode(text, models.vocab, maxLen, unkId);
  const { prob, attention } = models.bilstm.predict(ids);
  return {
    text,
    scores: {
      nb: models.nb.predict(text),
      textcnn: models.textcnn.predict(ids),
      bilstm: prob,
    },
    tokens: tokenize(text).slice(0, maxLen),
    attention,
  };
}
