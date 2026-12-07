import { Link } from "react-router";

import styles from "~/components/project.module.css";
import { REPO, RESULTS, TEST_SET, TRAIN_REVIEWS } from "~/steam/results";
import { ScoreTable } from "~/steam/score-table";
import type { Route } from "./+types/steam";
import { SentimentDemo } from "~/steam/demo";
import { ReviewCards } from "~/steam/review-card";
import { ALL_RIGHT, ALL_WRONG } from "~/steam/example";

export function meta({}: Route.MetaArgs) {
  return [
    { title: "Steam Review Sentiment" },
    {
      name: "description",
      content:
        "Four models, from Naive Bayes to a fine-tuned BERT, judging whether Steam reviews recommend the game. Three of them run in your browser.",
    },
  ];
}

const fmt = (n: number) => n.toLocaleString("en-US");

export default function Steam() {
  const { textcnn, bilstm, bert } = RESULTS;
  const gap = (a: number, b: number) => (b - a).toFixed(4);
  const recommended = Math.round(TEST_SET.recommendedShare * 100);
  const allWrong = ((TEST_SET.allWrong / TEST_SET.reviews) * 100).toFixed(1);

  return (
    <main>
      <Link to="/projects" className={styles.back}>
        &larr; All projects
      </Link>

      <header className={styles.intro}>
        <p className={styles.eyebrow}>
          Natural Language Processing &middot; Solo academic project
        </p>
        <h1 className={styles.title}>Steam review sentiment</h1>
        <p className={styles.lede}>
          Can a model tell from the words alone whether a Steam review
          recommends the game? I trained four, from a Naive Bayes baseline to a
          fine-tuned BERT, on {fmt(TRAIN_REVIEWS)} reviews. Then I tested them
          on {fmt(TEST_SET.reviews)} reviews of {TEST_SET.games} games released
          in 2025&ndash;26, newer than anything they trained on.
        </p>
        <a href={REPO} className={styles.repo}>
          View the code on GitHub
        </a>
      </header>

      <section className={styles.section}>
        <h2>Try it</h2>
        <p className={styles.text}>
          Write a review or pick a sample, and three of the models judge it
          live. Each one says &ldquo;Recommended&rdquo; when its score reaches
          its own threshold, the tick on its bar.
        </p>
        <SentimentDemo />
      </section>

      <section className={styles.section}>
        <h2>Results</h2>
        <p className={styles.text}>
          Each model&rsquo;s decision threshold was tuned on validation data,
          then frozen before testing. The main score is macro-F1, the average of
          the F1 for each verdict. {recommended}% of test reviews are
          recommendations, so a model that always said &ldquo;Recommended&rdquo;
          would look fine on accuracy while never catching a single complaint.
        </p>
        <ScoreTable />
        <ul className={styles.findings}>
          <li>
            Each more complex model scored higher, but the steps are uneven.
            Reading the reviews in both directions (BiLSTM) added{" "}
            {gap(textcnn.macroF1, bilstm.macroF1)} macro-F1 over TextCNN, while
            BERT&rsquo;s pretraining added {gap(bilstm.macroF1, bert.macroF1)}.
          </li>
          <li>
            {fmt(TEST_SET.allWrong)} reviews ({allWrong}%) fooled all four
            models, a rough ceiling on judging a review from its text alone.
          </li>
        </ul>
      </section>

      <section className={styles.section}>
        <h2>Easy calls and hard ones</h2>
        <p className={styles.text}>
          Real Steam reviews from the test set, shown with the reviewer&rsquo;s
          own thumb and each model&rsquo;s verdict and score. Usernames are left
          out.
        </p>
        <h3 className={styles.subhead}>All four models got these right</h3>
        <ReviewCards examples={ALL_RIGHT} />
        <h3 className={styles.subhead}>All four models got these wrong</h3>
        <p className={styles.text}>
          The first warns the players away, then calls it &ldquo;probably the
          best shooter ever made,&rdquo; and the models believed the praise. The
          second is sarcasm, upbeat words wrapped around a complaint. The third
          is a compliment that leans on knowing Call of Duty&rsquo;s campaigns,
          and the models read it as a complaint.
        </p>
        <ReviewCards examples={ALL_WRONG} />
      </section>
    </main>
  );
}
