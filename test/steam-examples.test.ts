import { describe, expect, it } from "vitest";

import { ALL_RIGHT, ALL_WRONG, type Example } from "../app/steam/example";
import { judge } from "../app/steam/models";
import { RESULTS, type ModelKey } from "../app/steam/results";
import { models } from "./steam-models";

const KEYS = Object.keys(RESULTS) as ModelKey[];
const LIVE = ["nb", "textcnn", "bilstm"] as const;

const says = (e: Example, k: ModelKey) => e.scores[k] >= RESULTS[k].threshold;
const named = (list: Example[]) => list.map((e) => [e.game, e] as const);

describe("example reviews", () => {
  it("shows three of each", () => {
    expect(ALL_RIGHT).toHaveLength(3);
    expect(ALL_WRONG).toHaveLength(3);
  });

  it.each(named(ALL_RIGHT))("every model agrees: %s", (_, e) => {
    for (const k of KEYS) expect(says(e, k)).toBe(e.recommended);
  });

  it.each(named(ALL_WRONG))("every model disagrees: %s", (_, e) => {
    for (const k of KEYS) expect(says(e, k)).toBe(!e.recommended);
  });

  it.each(named([...ALL_RIGHT, ...ALL_WRONG]))(
    "the browser models score it as Python did: %s",
    (_, e) => {
      const { scores } = judge(models, e.review);
      expect(scores.nb).toBeCloseTo(e.scores.nb, 3);
      // int8 embeddings move the neural scores by up to about 0.004
      expect(scores.textcnn).toBeCloseTo(e.scores.textcnn, 2);
      expect(scores.bilstm).toBeCloseTo(e.scores.bilstm, 2);
      for (const k of LIVE) {
        expect(scores[k] >= RESULTS[k].threshold).toBe(says(e, k));
      }
    },
  );
});
