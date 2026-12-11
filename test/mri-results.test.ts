import { existsSync, readFileSync } from "node:fs";

import { describe, expect, it } from "vitest";

import type { EvalImage } from "../app/mri/model";
import {
  BOTTOM,
  COLLAPSED,
  FEATURED,
  RANKED,
  RESULTS,
  SIGMOID_THRESHOLD,
  TOP,
  collapsed,
  counts,
  worstMistakes,
} from "../app/mri/results";

const MODELS = new URL("../public/models/mri/", import.meta.url);
const IMAGES: EvalImage[] = JSON.parse(
  readFileSync(new URL("images.json", MODELS), "utf8"),
);
const ACTS = ["relu", "tanh", "elu"];

describe("MRI results", () => {
  it("has one model per activation configuration", () => {
    const expected = ["sigmoid", "softmax"]
      .flatMap((o) => ACTS.flatMap((c) => ACTS.map((d) => `${c}_${d}_${o}`)))
      .sort();
    expect(RESULTS.models.map((m) => m.id).sort()).toEqual(expected);
    for (const m of RESULTS.models) {
      expect(m.id).toBe(`${m.conv}_${m.dense}_${m.output}`);
    }
  });

  it("keeps each model's scores consistent with its confusion matrix", () => {
    const tumors = IMAGES.filter((i) => i.label === "yes").length;
    const clear = IMAGES.length - tumors;
    for (const m of RESULTS.models) {
      const { cleared, falseAlarms, missed, found } = counts(m);
      expect([cleared + falseAlarms, missed + found], m.id).toEqual([
        clear,
        tumors,
      ]);
      expect(m.accuracy, m.id).toBeCloseTo(
        (cleared + found) / IMAGES.length,
        10,
      );
      expect(m.misclassified, m.id).toHaveLength(falseAlarms + missed);
    }
  });

  it("records each mistake with its scan and a score on the wrong side of the cutoff", () => {
    const byFile = new Map(IMAGES.map((i) => [i.file, i]));
    for (const m of RESULTS.models) {
      const cutoff = m.output === "sigmoid" ? SIGMOID_THRESHOLD : 0.5;
      for (const x of m.misclassified) {
        expect(byFile.get(x.file), x.file).toMatchObject({
          label: x.label,
          source: x.source,
        });
        if (x.label === "yes") expect(x.pYes).toBeLessThanOrEqual(cutoff);
        else expect(x.pYes).toBeGreaterThan(cutoff);
      }
    }
  });

  it("carries each model's training log: 15 epochs ending at the final numbers", () => {
    expect([RESULTS.trainImages, RESULTS.valImages]).toEqual([3257, 814]);
    for (const m of RESULTS.models) {
      const { history, trainAccuracy, valAccuracy } = m.training;
      expect(history.accuracy, m.id).toHaveLength(15);
      expect(history.valAccuracy, m.id).toHaveLength(15);
      expect(history.accuracy.at(-1)).toBe(trainAccuracy);
      expect(history.valAccuracy.at(-1)).toBe(valAccuracy);
    }
  });
});

describe("MRI ranking", () => {
  it("ranks by eval accuracy, then AUC, with the demo's model first", () => {
    for (let i = 1; i < RANKED.length; i++) {
      const [a, b] = [RANKED[i - 1], RANKED[i]];
      expect(
        a.accuracy > b.accuracy ||
          (a.accuracy === b.accuracy && a.auc >= b.auc),
      ).toBe(true);
    }
    expect(FEATURED).toBe(RANKED[0]);
  });

  it("picks the expected top 3 and bottom 3 that learned", () => {
    expect(TOP.map((m) => m.id)).toEqual([
      "relu_relu_softmax",
      "relu_relu_sigmoid",
      "relu_tanh_sigmoid",
    ]);
    expect(BOTTOM.map((m) => m.id)).toEqual([
      "elu_elu_softmax",
      "relu_elu_softmax",
      "relu_tanh_softmax",
    ]);
  });

  it("can show 3 missed tumors and 3 false alarms for each featured card", () => {
    for (const m of [...TOP, ...BOTTOM]) {
      const { missed, falseAlarms } = worstMistakes(m);
      expect([missed.length, falseAlarms.length], m.id).toEqual([3, 3]);
      expect(missed.map((x) => x.pYes)).toEqual(
        missed.map((x) => x.pYes).sort((a, b) => a - b),
      );
      expect(falseAlarms.map((x) => x.pYes)).toEqual(
        falseAlarms.map((x) => x.pYes).sort((a, b) => b - a),
      );
      for (const x of [...missed, ...falseAlarms]) {
        expect(existsSync(new URL(x.file, MODELS)), x.file).toBe(true);
      }
    }
  });
});

// The page states these in words; check them against the data.
describe("MRI page claims", () => {
  it("the top three all use ReLU convolutions; the bottom three all use softmax", () => {
    expect(TOP.every((m) => m.conv === "relu")).toBe(true);
    expect(BOTTOM.every((m) => m.output === "softmax")).toBe(true);
  });

  it("exactly the tanh-dense models after tanh or ELU convolutions collapsed", () => {
    const expected = RESULTS.models
      .filter((m) => m.dense === "tanh" && m.conv !== "relu")
      .map((m) => m.id)
      .sort();
    expect(COLLAPSED.map((m) => m.id).sort()).toEqual(expected);
    expect(RANKED.filter(collapsed)).toHaveLength(4);
    for (const m of COLLAPSED) {
      const { cleared, found } = counts(m);
      // sigmoid ones call every scan a tumor, softmax ones call none
      expect(m.output === "sigmoid" ? cleared : found, m.id).toBe(0);
    }
  });
});

describe("MRI eval images", () => {
  it("lists all 253 scans, each a file the site serves", () => {
    expect(IMAGES).toHaveLength(RESULTS.evalImages);
    for (const i of IMAGES) {
      expect(existsSync(new URL(i.file, MODELS)), i.file).toBe(true);
      expect(i.file.startsWith(`images/${i.label}-`)).toBe(true);
    }
  });
});
