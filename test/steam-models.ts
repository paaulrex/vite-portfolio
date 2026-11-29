/** Builds the Steam models from public/models/steam, the way loadModels does
 * in the browser, for the tests that need them. */
import { readFileSync } from 'node:fs';

import { buildModels, type Manifest } from '../app/steam/models';

const MODELS = new URL('../public/models/steam/', import.meta.url);
const text = (file: string) => readFileSync(new URL(file, MODELS), 'utf8');
const bytes = (file: string) =>
  new Uint8Array(readFileSync(new URL(file, MODELS))).buffer;

export const manifest: Manifest = JSON.parse(text('manifest.json'));

export const models = buildModels(manifest, {
  vocab: text(manifest.vocab),
  nbVocab: text(manifest.models.nb.vocab),
  nb: bytes(manifest.models.nb.file),
  textcnn: bytes(manifest.models.textcnn.file),
  bilstm: bytes(manifest.models.bilstm.file),
});
