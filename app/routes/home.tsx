import { Link } from "react-router";

import type { Route } from "./+types/home";
import styles from "./home.module.css";
import { LuArrowRight } from "react-icons/lu";

export function meta({}: Route.MetaArgs) {
  return [
    { title: "Paul De Silos | Portfolio" },
    {
      name: "description",
      content:
        "Master's projects in machine learning, each with a live demo that runs in your browser.",
    },
  ];
}

export default function Home() {
  return (
    <main className={styles.page}>
      <section className={styles.hero}>
        <div className={styles.intro}>
          <h1 className={styles.name}>Paul De Silos</h1>
          <p className={styles.lede}>
            Projects from my Master&rsquo;s in Software Engineering at Penn
            State, each with a live demo that runs right in your browser.
          </p>
          <Link to="/projects" className={styles.cta}>
            See the projects
            <LuArrowRight aria-hidden />
          </Link>
        </div>
        <svg className={styles.motif} viewBox="0 0 360 300" aria-hidden>
          <circle className={styles.sun} cx="150" cy="160" r="96" />
          <circle className={styles.orbit} cx="222" cy="132" r="96" />
          <circle className={styles.moon} cx="292" cy="236" r="10" />
          <line className={styles.horizon} x1="24" y1="280" x2="336" y2="280" />
        </svg>
      </section>
    </main>
  );
}
