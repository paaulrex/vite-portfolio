import { LuArrowLeft } from "react-icons/lu";
import { Link } from "react-router";

import { ExternalLink } from "~/components/external-link";
import styles from "~/components/project.module.css";
import { AccuracyChart } from "~/mri/accuracy-chart";
import { MriDemo } from "~/mri/demo";
import { ModelCards } from "~/mri/model-card";
import {
  BOTTOM,
  COLLAPSED,
  DATASETS,
  EVAL_COPIES,
  FEATURED,
  RANKED,
  REMOVED_COPIES,
  REPO,
  RESULTS,
  SIGMOID_THRESHOLD,
  TOP,
  collapsed,
  counts,
  modelName,
  type ModelResult,
} from "~/mri/results";
import type { Route } from "./+types/mri";

const CREDIT =
  "A team project for a graduate deep learning course, with Justin L. and Padma P. I built the model and its training pipeline: the CNN, the dataset setup, data augmentation and class weighting, the training and evaluation scripts, and the metrics and misclassification reports.";

export function meta({}: Route.MetaArgs) {
  return [
    { title: "Brain MRI Tumor CNN | Paul De Silos" },
    {
      name: "description",
      content:
        "One CNN trained with 18 combinations of activation functions on brain MRI scans, compared by how each learned and where it failed. The top model runs in your browser.",
    },
  ];
}

const pct = (v: number) => `${(v * 100).toFixed(1)}%`;
const average = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length;

export default function Mri() {
  const learned = RANKED.filter((m) => !collapsed(m));
  const missedBy = (output: ModelResult["output"]) =>
    Math.round(
      average(
        learned.filter((m) => m.output === output).map((m) => counts(m).missed),
      ),
    );
  const dropped = learned.filter((m) => m.accuracy < m.training.valAccuracy);
  const drop = average(learned.map((m) => m.training.valAccuracy - m.accuracy));
  const allYes = COLLAPSED.filter((m) => counts(m).cleared === 0);
  const allNo = COLLAPSED.filter((m) => counts(m).found === 0);

  return (
    <main>
      <Link to="/projects" className={styles.back}>
        <LuArrowLeft aria-hidden />
        All projects
      </Link>

      <header className={styles.intro}>
        <p className={styles.eyebrow}>Deep Learning &middot; Team project</p>
        <h1 className={styles.title}>Brain MRI tumor CNN</h1>
        <p className={styles.lede}>
          Does the choice of activation function change how a network behaves,
          not just how accurate it is? We trained the same small CNN 18 times on
          brain MRI scans, once for each mix of ReLU, tanh, and ELU in its
          convolution and dense layers and sigmoid or softmax at the output, and
          compared how each one learned and where it went wrong.
        </p>
        <ExternalLink href={REPO} className={styles.repo}>
          View the code on GitHub
        </ExternalLink>
        <p className={styles.credit}>{CREDIT}</p>
      </header>

      <section className={styles.section}>
        <h2>Try it</h2>
        <p className={styles.text}>
          Load the top-ranked model, {modelName(FEATURED)}, then pick a scan
          from the evaluation set. It scores each scan from 0 to 100% and calls
          it a tumor when the score passes the tick on the bar.
        </p>
        <MriDemo />
      </section>

      <section className={styles.section}>
        <h2>Results</h2>
        <p className={styles.text}>
          Each model trained for 15 epochs on{" "}
          {RESULTS.trainImages.toLocaleString("en-US")} scans, with{" "}
          {RESULTS.valImages} more held back for validation, then was tested on{" "}
          {RESULTS.evalImages} scans from a separate dataset. Training accuracy
          is measured with augmentation and dropout switched on, so it can sit
          below validation. Sigmoid models call a scan a tumor above{" "}
          {SIGMOID_THRESHOLD * 100}%; softmax models pick whichever class scores
          higher.
        </p>
        <AccuracyChart />
        <ul className={styles.findings}>
          <li>
            The top three all use ReLU in the convolution layers, and the bottom
            three that learned all use softmax at the output.
          </li>
          <li>
            The sigmoid models missed fewer tumors: {missedBy("sigmoid")} on
            average, against {missedBy("softmax")} for softmax. Part of that is
            the {SIGMOID_THRESHOLD * 100}% cutoff, which leans toward calling a
            tumor.
          </li>
          <li>
            {dropped.length} of the {learned.length} models that learned scored
            lower on the evaluation set than on validation, by{" "}
            {(drop * 100).toFixed(1)} points on average. The evaluation scans
            come from a different dataset.
          </li>
        </ul>

        <h3 className={styles.subhead}>Top 3</h3>
        <p className={styles.text}>
          Each card shows the model&rsquo;s scores, its accuracy after every
          training epoch, and the mistakes it was most sure about: the tumors it
          scored lowest and the healthy scans it scored highest.
        </p>
        <ModelCards models={TOP} />

        <h3 className={styles.subhead}>Bottom 3 that learned</h3>
        <ModelCards models={BOTTOM} />

        <h3 className={styles.subhead}>
          The {COLLAPSED.length} that never did
        </h3>
        <p className={styles.text}>
          Every model with a tanh dense layer after tanh or ELU convolutions
          gave every scan the same answer. The sigmoid versions (
          {allYes.map(modelName).join(" and ")}) called every scan a tumor,
          scoring {pct(allYes[0].accuracy)}; the softmax versions (
          {allNo.map(modelName).join(" and ")}) called none, scoring{" "}
          {pct(allNo[0].accuracy)}.
        </p>
      </section>

      <section className={styles.section}>
        <h2>The data</h2>
        <p className={styles.text}>
          The training scans come from a{" "}
          <ExternalLink href={DATASETS.train}>
            Kaggle dataset by Preet Viradiya
          </ExternalLink>{" "}
          and the evaluation scans from a separate{" "}
          <ExternalLink href={DATASETS.eval}>
            dataset by Navoneel Chakrabarty
          </ExternalLink>
          .
        </p>
        <p className={styles.text}>
          Comparing the SHA-256 hash of every file showed that the training
          dataset already contained {EVAL_COPIES} of the {RESULTS.evalImages}{" "}
          evaluation scans, as {REMOVED_COPIES} renamed, byte-for-byte copies.
          These were removed and all 18 models were retrained, so every number
          on this page comes from the retrained models. A hash only matches
          identical files, so edited copies (re-saved, cropped or
          contrast-adjusted) can still be in the training set, and the
          evaluation scores may still be somewhat optimistic. The scans shown
          here belong to their original authors.
        </p>
      </section>
    </main>
  );
}
