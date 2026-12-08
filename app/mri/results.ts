import type { Activation } from "./model";
import data from "./results.json";

type ByClass = { no: number; yes: number };

export type Mistake = {
  file: string;
  source: string;
  label: "no" | "yes";
  pYes: number;
};

export type Training = {
  trainAccuracy: number;
  valAccuracy: number;
  trainLoss: number;
  valLoss: number;
  history: {
    accuracy: number[];
    valAccuracy: number[];
    loss: number[];
    valLoss: number[];
  };
};

export type ModelResult = {
  id: string;
  conv: Activation;
  dense: Activation;
  output: "sigmoid" | "softmax";
  accuracy: number;
  auc: number;
  precision: ByClass;
  recall: ByClass;
  f1: ByClass;
  confusion: number[][];
  kerasLoss: number;
  kerasAccuracy: number;
  misclassified: Mistake[];
  training: Training;
};

export const RESULTS = data as {
  trainImages: number;
  valImages: number;
  evalImages: number;
  classes: ["no", "yes"];
  featured: string;
  models: ModelResult[];
};

export const RANKED = [...RESULTS.models].sort(
  (a, b) => b.accuracy - a.accuracy || b.auc - a.auc,
);

export const rank = (m: ModelResult) => RANKED.indexOf(m) + 1;

export function collapsed(m: ModelResult): boolean {
  const [[noNo, noYes], [yesNo, yesYes]] = m.confusion;
  return noYes + yesYes === 0 || noNo + yesNo === 0;
}

export const COLLAPSED = RANKED.filter(collapsed);
export const TOP = RANKED.slice(0, 3);
export const BOTTOM = RANKED.filter((m) => !collapsed(m)).slice(-3);

const featured = RESULTS.models.find((m) => m.id === RESULTS.featured);
if (!featured) throw new Error(`results.json has no model ${RESULTS.featured}`);

export const FEATURED = featured;

export const SIGMOID_THRESHOLD = 0.35;

export const EVAL_COPIES = 248;
export const REMOVED_COPIES = 443;

export const REPO = "https://github.com/paaulrex/image-rec";

export const DATASETS = {
  train: "https://www.kaggle.com/datasets/preetviradiya/brian-tumor-dataset",
  eval: "https://www.kaggle.com/datasets/navoneel/brain-mri-images-for-brain-tumor-detection",
};

export const ACTIVATION_NAMES: Record<Activation, string> = {
  relu: "ReLU",
  tanh: "tanh",
  elu: "ELU",
};

export function modelName(m: ModelResult): string {
  return `${ACTIVATION_NAMES[m.conv]} / ${ACTIVATION_NAMES[m.dense]} / ${m.output}`;
}

export function counts(m: ModelResult) {
  const [[cleared, falseAlarms], [missed, found]] = m.confusion;
  return { cleared, falseAlarms, missed, found };
}

export function worstMistakes(m: ModelResult, n = 3) {
  const of = (label: "no" | "yes") =>
    m.misclassified.filter((x) => x.label === label);
  return {
    missed: of("yes")
      .sort((a, b) => a.pYes - b.pYes)
      .slice(0, n),
    falseAlarms: of("no")
      .sort((a, b) => b.pYes - a.pYes)
      .slice(0, n),
  };
}
