import styles from "./model-card.module.css";
import { MRI_BASE } from "./model";
import {
  counts,
  modelName,
  rank,
  worstMistakes,
  type Mistake,
  type ModelResult,
  type Training,
} from "./results";

const pct = (v: number) => `${(v * 100).toFixed(1)}%`;
const score = (p: number) => `${Number((p * 100).toFixed(1))}%`;

export function ModelCards({ models }: { models: ModelResult[] }) {
  return (
    <ul className={styles.cards}>
      {models.map((m) => (
        <li key={m.id}>
          <ModelCard model={m} />
        </li>
      ))}
    </ul>
  );
}

function ModelCard({ model: m }: { model: ModelResult }) {
  const { found, missed, cleared, falseAlarms } = counts(m);
  const worst = worstMistakes(m);
  const t = m.training;
  return (
    <article className={styles.card}>
      <div className={styles.summary}>
        <header className={styles.head}>
          <span className={styles.rank}>#{rank(m)}</span>
          <h4 className={styles.name}>{modelName(m)}</h4>
        </header>
        <dl className={styles.stats}>
          <div>
            <dt>Evaluation</dt>
            <dd>{pct(m.accuracy)}</dd>
          </div>
          <div>
            <dt>AUC</dt>
            <dd>{m.auc.toFixed(3)}</dd>
          </div>
          <div>
            <dt>Validation</dt>
            <dd>{pct(t.valAccuracy)}</dd>
          </div>
          <div>
            <dt>Tumors missed</dt>
            <dd>
              {missed} of {found + missed}
            </dd>
          </div>
          <div>
            <dt>False alarms</dt>
            <dd>
              {falseAlarms} of {cleared + falseAlarms}
            </dd>
          </div>
          <div>
            <dt>Training</dt>
            <dd>{pct(t.trainAccuracy)}</dd>
          </div>
        </dl>
        <Curve training={t} />
      </div>
      <div className={styles.mistakes}>
        <Scans title="Missed tumors, lowest scores" items={worst.missed} />
        <Scans title="False alarms, highest scores" items={worst.falseAlarms} />
      </div>
    </article>
  );
}

const Y_MIN = 0.5;
const Y_MAX = 1;

function Curve({ training: t }: { training: Training }) {
  const { accuracy, valAccuracy } = t.history;
  const points = (values: number[]) =>
    values
      .map((v, i) => {
        const x = (i / (values.length - 1)) * 100;
        const clamped = Math.min(Y_MAX, Math.max(Y_MIN, v));
        const y = ((Y_MAX - clamped) / (Y_MAX - Y_MIN)) * 40;
        return `${x.toFixed(2)},${y.toFixed(2)}`;
      })
      .join(" ");
  return (
    <figure className={styles.curve}>
      <svg
        viewBox="0 0 100 40"
        preserveAspectRatio="none"
        role="img"
        aria-label={`Accuracy over ${accuracy.length} epochs: training ends at ${pct(t.trainAccuracy)}, validation at ${pct(t.valAccuracy)}`}
      >
        {[0.6, 0.8].map((g) => (
          <line
            key={g}
            className={styles.curveGrid}
            x1="0"
            x2="100"
            y1={((Y_MAX - g) / (Y_MAX - Y_MIN)) * 40}
            y2={((Y_MAX - g) / (Y_MAX - Y_MIN)) * 40}
          />
        ))}
        <polyline className={styles.val} points={points(valAccuracy)} />
        <polyline className={styles.train} points={points(accuracy)} />
      </svg>
      <figcaption className={styles.curveKey}>
        <span>
          <span className={`${styles.key} ${styles.keyTrain}`} />
          Training
        </span>
        <span>
          <span className={`${styles.key} ${styles.keyVal}`} />
          Validation
        </span>
        <span className={styles.epochs}>
          {accuracy.length} epochs, 50&ndash;100%
        </span>
      </figcaption>
    </figure>
  );
}

function Scans({ title, items }: { title: string; items: Mistake[] }) {
  return (
    <div>
      <p className={styles.scansTitle}>{title}</p>
      {items.length ? (
        <ul className={styles.thumbs}>
          {items.map((x) => (
            <li key={x.file}>
              <img
                className={styles.thumb}
                src={MRI_BASE + x.file}
                width={224}
                height={224}
                loading="lazy"
                alt={
                  x.label === "yes"
                    ? "MRI scan with a tumor"
                    : "MRI scan without a tumor"
                }
              />
              <span className={styles.score}>Tumor score {score(x.pYes)}</span>
            </li>
          ))}
        </ul>
      ) : (
        <p className={styles.none}>None</p>
      )}
    </div>
  );
}
