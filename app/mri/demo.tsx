import { useState } from "react";
import { LuShuffle } from "react-icons/lu";

import type { TumorCNN } from "./cnn";
import styles from "./demo.module.css";
import {
  MRI_BASE,
  loadImages,
  loadModel,
  readPixels,
  type EvalImage,
} from "./model";
import { FEATURED } from "./results";

type Scored = { image: EvalImage; p: number; seconds: number };

const LABELS = { no: "No tumor", yes: "Tumor" } as const;

const pct = (p: number) => `${Number((p * 100).toFixed(1))}%`;

const MISSED = new Set(FEATURED.misclassified.map((x) => x.source));

const nextPaint = () =>
  new Promise<void>((done) => requestAnimationFrame(() => setTimeout(done)));

export function MriDemo() {
  const [model, setModel] = useState<TumorCNN | null>(null);
  const [images, setImages] = useState<EvalImage[]>([]);
  const [status, setStatus] = useState<"idle" | "loading" | "error">("idle");
  const [progress, setProgress] = useState(0);
  const [image, setImage] = useState<EvalImage | null>(null);
  const [scored, setScored] = useState<Scored | null>(null);
  const [busy, setBusy] = useState(false);
  const [scanFailed, setScanFailed] = useState(false);

  const wrong = images.filter((i) => MISSED.has(i.source));

  async function load() {
    setStatus("loading");
    setProgress(0);
    try {
      const [cnn, list] = await Promise.all([
        loadModel(setProgress),
        loadImages(),
      ]);
      setImages(list);
      setModel(cnn);
    } catch {
      setStatus("error");
    }
  }

  async function classify(pool: EvalImage[]) {
    if (!model || !pool.length) return;
    const others = pool.filter((i) => i !== image);
    const choices = others.length ? others : pool;
    const next = choices[Math.floor(Math.random() * choices.length)];
    setImage(next);
    setScored(null);
    setScanFailed(false);
    setBusy(true);
    try {
      const pixels = await readPixels(next.file);
      await nextPaint();
      const start = performance.now();
      const p = model.predict(pixels);
      const seconds = (performance.now() - start) / 1000;
      setScored({ image: next, p, seconds });
    } catch {
      setScanFailed(true);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className={styles.demo}>
      {model ? (
        <>
          <div className={styles.controls}>
            <button
              type="button"
              className={styles.primary}
              disabled={busy}
              onClick={() => classify(images)}
            >
              <LuShuffle aria-hidden />
              {image ? "Another random scan" : "Pick a random scan"}
            </button>
            {wrong.length > 0 && (
              <button
                type="button"
                className={styles.secondary}
                disabled={busy}
                onClick={() => classify(wrong)}
              >
                One it got wrong
              </button>
            )}
          </div>
          {image && (
            <div className={styles.result}>
              <img
                className={styles.scan}
                src={MRI_BASE + image.file}
                width={224}
                height={224}
                alt="A brain MRI scan from the evaluation set"
              />
              <div aria-live="polite">
                {scored?.image === image ? (
                  <Verdict model={model} scored={scored} />
                ) : scanFailed ? (
                  <p className={styles.error}>
                    That scan didn&rsquo;t load. Try another.
                  </p>
                ) : (
                  <p className={styles.pending}>Classifying&hellip;</p>
                )}
              </div>
            </div>
          )}
        </>
      ) : (
        <>
          {status === "loading" ? (
            <div className={styles.loading}>
              <progress
                aria-label="Downloading the model"
                className={styles.progress}
                value={progress}
                max={1}
              />
              <span className={styles.loadingText}>
                {progress < 1
                  ? `Downloading the model... ${Math.round(progress * 100)}%`
                  : "Setting up..."}
              </span>
            </div>
          ) : (
            <button type="button" className={styles.primary} onClick={load}>
              Load the model (13 MB)
            </button>
          )}
          <p className={styles.note}>
            It downloads once, then runs entirely in your browser.
          </p>
          {status === "error" && (
            <p className={styles.error}>
              The model didn&rsquo;t load. Check your connection and try again.
            </p>
          )}
        </>
      )}
      <p className={styles.disclaimer}>
        A class project, not a medical device/tool. Its verdicts are not a
        diagnosis.
      </p>
    </div>
  );
}

function Verdict({ model, scored }: { model: TumorCNN; scored: Scored }) {
  const { image, p, seconds } = scored;
  const says = model.hasTumor(p) ? "yes" : "no";
  return (
    <>
      <dl className={styles.facts}>
        <dt>Model says</dt>
        <dd className={styles.verdict}>{LABELS[says]}</dd>
        <dt>Actually</dt>
        <dd>{LABELS[image.label]}</dd>
      </dl>
      <div aria-hidden className={styles.track}>
        <div className={styles.fill} style={{ width: pct(p) }} />
        <div
          className={styles.threshold}
          style={{ left: pct(model.threshold) }}
        />
      </div>
      <p className={styles.meta}>
        Tumor score {pct(p)} &middot; Tumor above {pct(model.threshold)}
      </p>
      <p className={styles.outcome}>
        The model got this one {says === image.label ? "right" : "wrong"}.
      </p>
      <p className={styles.meta}>
        Classified in {seconds.toFixed(1)} s, in your browser.
      </p>
    </>
  );
}
