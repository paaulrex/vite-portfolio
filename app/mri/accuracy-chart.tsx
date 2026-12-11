import styles from "./accuracy-chart.module.css";
import { RANKED, counts, modelName, type ModelResult } from "./results";

const SERIES = [
  {
    key: "eval",
    label: "Evaluation",
    color: "var(--acc-eval)",
    value: (m: ModelResult) => m.accuracy,
  },
  {
    key: "val",
    label: "Validation",
    color: "var(--acc-val)",
    value: (m: ModelResult) => m.training.valAccuracy,
  },
  {
    key: "train",
    label: "Training",
    color: "var(--acc-train)",
    value: (m: ModelResult) => m.training.trainAccuracy,
  },
] as const;

const MIN = 0.8;
const MAX = 1;
const TICKS = [0.8, 0.85, 0.9, 0.95, 1];

const at = (v: number) => `${((Math.max(v, MIN) - MIN) / (MAX - MIN)) * 100}%`;
const pct = (v: number) => `${(v * 100).toFixed(1)}%`;

export function AccuracyChart() {
  return (
    <figure className={styles.card}>
      <figcaption>
        <p className={styles.title}>Accuracy of all 18 models</p>
        <p className={styles.subtitle}>
          Ranked by evaluation accuracy. The axis starts at 80%; the four models
          that never learned score below it.
        </p>
      </figcaption>
      <ul className={styles.legend} aria-label="Legend">
        {SERIES.map((s) => (
          <li key={s.key}>
            <span
              aria-hidden
              className={styles.swatch}
              style={{ background: s.color }}
            />
            {s.label}
          </li>
        ))}
      </ul>

      <div className={styles.axis} aria-hidden>
        <span />
        <div className={styles.ticks}>
          {TICKS.map((t) => (
            <span key={t} style={{ left: at(t) }}>
              {Math.round(t * 100)}%
            </span>
          ))}
        </div>
      </div>
      <ol className={styles.rows}>
        {RANKED.map((m, i) => (
          <Row key={m.id} model={m} rank={i + 1} />
        ))}
      </ol>

      <details className={styles.details}>
        <summary>Show as table</summary>
        <div className={styles.tableScroll}>
          <Table />
        </div>
      </details>
    </figure>
  );
}

function Row({ model: m, rank }: { model: ModelResult; rank: number }) {
  const values = SERIES.map((s) => s.value(m));
  const low = Math.min(...values);
  const high = Math.max(...values);
  const summary = SERIES.map((s, i) => `${s.label} ${pct(values[i])}`).join(
    ", ",
  );

  return (
    <li className={styles.row} tabIndex={0}>
      <span className={styles.name}>
        <span className={styles.rank}>{rank}</span>
        {modelName(m)}
      </span>
      <div className={styles.plot} aria-hidden>
        {TICKS.map((t) => (
          <span key={t} className={styles.grid} style={{ left: at(t) }} />
        ))}
        {high < MIN ? (
          <span className={styles.below}>
            Below {MIN * 100}%: never learned
          </span>
        ) : (
          <>
            <span
              className={styles.span}
              style={{ left: at(low), width: `calc(${at(high)} - ${at(low)})` }}
            />
            {[...SERIES].reverse().map((s) => (
              <span
                key={s.key}
                className={styles.dot}
                style={{ left: at(s.value(m)), background: s.color }}
              />
            ))}
          </>
        )}
      </div>
      <span className={styles.value}>{pct(m.accuracy)}</span>
      <span className={styles.srOnly}>{summary}</span>
      <span className={styles.tip} aria-hidden>
        <strong>{modelName(m)}</strong>
        {SERIES.map((s, i) => (
          <span key={s.key} className={styles.tipRow}>
            <span className={styles.swatch} style={{ background: s.color }} />
            {s.label} {pct(values[i])}
          </span>
        ))}
      </span>
    </li>
  );
}

function Table() {
  return (
    <table className={styles.table}>
      <thead>
        <tr>
          <th scope="col">#</th>
          <th scope="col">Conv / dense / output</th>
          <th scope="col">Training</th>
          <th scope="col">Validation</th>
          <th scope="col">Evaluation</th>
          <th scope="col">AUC</th>
          <th scope="col">Tumors missed</th>
          <th scope="col">False alarms</th>
        </tr>
      </thead>
      <tbody>
        {RANKED.map((m, i) => {
          const { missed, falseAlarms } = counts(m);
          return (
            <tr key={m.id}>
              <td>{i + 1}</td>
              <th scope="row">{modelName(m)}</th>
              <td>{pct(m.training.trainAccuracy)}</td>
              <td>{pct(m.training.valAccuracy)}</td>
              <td>{pct(m.accuracy)}</td>
              <td>{m.auc.toFixed(3)}</td>
              <td>{missed}</td>
              <td>{falseAlarms}</td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}
