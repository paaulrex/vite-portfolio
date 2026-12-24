import { LuArrowLeft } from "react-icons/lu";
import { Link } from "react-router";

import { useCatalog } from "~/cc/load";
import { SearchPanel } from "~/cc/search-panel";
import styles from "./projects.module.css";
import type { Route } from "./+types/character-creator";

export function meta({}: Route.MetaArgs) {
  return [
    { title: "Character creator | Paul De Silos" },
    {
      name: "description",
      content:
        "A lightweight build of a full-stack tabletop RPG character creator. Browse its races, classes, spells, and monsters in your browser.",
    },
  ];
}

export default function CharacterCreator() {
  const content = useCatalog();

  return (
    <main>
      <Link to="/projects" className={styles.back}>
        <LuArrowLeft aria-hidden />
        All projects
      </Link>

      <header className={styles.intro}>
        <p className={styles.eyebrow}>
          Master&rsquo;s program capstone &middot; Team project
        </p>
        <h1 className={styles.title}>Character creator</h1>
        <p className={styles.lede}>
          A character creator for tabletop role-playing games. This is a
          lightweight build of the actual app, only showcasing the vital parts.
          Everything runs in your browser.
        </p>
      </header>

      <section className={styles.section}>
        <h2>Browse the content</h2>
        <p className={styles.text}>
          Search every race, class, background, skill, spell, item, feat,
          monster, and condition the creator draws on. All of it was written for
          this build.
        </p>
        {content.status === "ready" ? (
          <SearchPanel />
        ) : content.status === "loading" ? (
          <p className={styles.text} role="status">
            Loading the content&hellip;
          </p>
        ) : (
          <p className={styles.text} role="alert">
            {content.message} Reload the page to try again.
          </p>
        )}
      </section>
    </main>
  );
}
