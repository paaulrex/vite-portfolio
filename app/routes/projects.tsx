import { Link } from "react-router";
import { ExternalLink } from "~/components/external-link";
import { Glyph } from "~/components/glyph";
import { PROJECTS } from "~/projects";
import type { Route } from "./+types/projects";
import styles from "./projects.module.css";
import { LuArrowRight } from "react-icons/lu";

export function meta({}: Route.MetaArgs) {
  return [
    { title: "Projects | Paul De Silos" },
    {
      name: "description",
      content:
        "Course projects from my Master's in Software Engineering at Penn State, each with a demo that runs in your browser.",
    },
  ];
}

export default function Projects() {
  return (
    <main>
      <header>
        <h1>Projects</h1>
        <p className={styles.lede}>
          The four course projects from my Master&rsquo;s in Software
          Engineering at Penn State. Each one gets a page with its results and a
          demo that runs entirely in your browser.
        </p>
      </header>

      <ul className={styles.list}>
        {PROJECTS.map((p) => (
          <li key={p.name} className={styles.item}>
            <Glyph name={p.glyph} muted={!p.to} />
            <div className={styles.body}>
              <p className={styles.meta}>
                {p.course} &middot; {p.team ? "Team project" : "Solo project"}
              </p>
              <h2 className={styles.name}>
                {p.to ? <Link to={p.to}>{p.name}</Link> : p.name}
              </h2>
              <p className={styles.summary}>{p.summary}</p>
              <ul className={styles.tags}>
                {p.tags.map((t) => (
                  <li key={t}>{t}</li>
                ))}
              </ul>
              <div className={styles.links}>
                {p.to ? (
                  <Link to={p.to} className={styles.demo}>
                    Open the demo
                    <LuArrowRight aria-hidden />
                  </Link>
                ) : (
                  <span className={styles.status}>Coming soon&hellip;</span>
                )}
                {p.repo && (
                  <ExternalLink href={p.repo} className={styles.code}>
                    Code
                  </ExternalLink>
                )}
              </div>
            </div>
          </li>
        ))}
      </ul>
    </main>
  );
}
