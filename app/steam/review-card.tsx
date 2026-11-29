import type { Example } from './example';
import { RESULTS, type ModelKey } from './results';
import styles from './review-card.module.css';

const SHORT: Record<ModelKey, string> = {
  nb: 'Naive Bayes',
  textcnn: 'TextCNN',
  bilstm: 'BiLSTM',
  bert: 'BERT',
};
const KEYS = Object.keys(SHORT) as ModelKey[];

const fmt = (n: number) => n.toLocaleString('en-US');
const pct = (p: number) => `${Math.round(p * 100)}%`;

export function ReviewCards({ examples }: { examples: Example[] }) {
  return (
    <div className={styles.grid}>
      {examples.map((e) => (
        <ReviewCard key={e.review} example={e} />
      ))}
    </div>
  );
}

function ReviewCard({ example: e }: { example: Example }) {
  return (
    <article className={styles.card}>
      <header className={styles.head}>
        <Thumb up={e.recommended} className={styles.thumb} />
        <div>
          <p className={styles.title}>
            {e.recommended ? 'Recommended' : 'Not Recommended'}
          </p>
          <p className={styles.hours}>{fmt(e.hours)} hrs on record</p>
        </div>
      </header>
      <div className={styles.body}>
        <p className={styles.posted}>
          Posted {e.posted} &middot; {e.game}
        </p>
        <blockquote className={styles.review}>{e.review}</blockquote>
        <p className={styles.votes}>
          {fmt(e.helpful)} people found this review helpful
          <br />
          {fmt(e.funny)} people found this review funny
        </p>
      </div>
      <footer className={styles.models}>
        <p className={styles.modelsTitle}>What the models said</p>
        <ul className={styles.modelList}>
          {KEYS.map((k) => {
            const yes = e.scores[k] >= RESULTS[k].threshold;
            return (
              <li key={k}>
                <span>{SHORT[k]}</span>
                <span className={styles.verdict}>
                  <Thumb up={yes} className={styles.mini} />
                  <span className={styles.srOnly}>
                    {yes ? 'Recommended' : 'Not recommended'}
                  </span>
                  {pct(e.scores[k])}
                </span>
              </li>
            );
          })}
        </ul>
      </footer>
    </article>
  );
}

function Thumb({ up, className }: { up: boolean; className: string }) {
  return (
    <svg
      aria-hidden
      viewBox='0 0 24 24'
      className={`${className} ${up ? '' : styles.down}`}
    >
      <path
        fill='currentColor'
        d='M7 10v11H3V10h4Zm2 11h8.4a2 2 0 0 0 2-1.6l1.4-7a2 2 0 0 0-2-2.4H14V5.5A2.5 2.5 0 0 0 11.5 3L9 10v11Z'
      />
    </svg>
  );
}
