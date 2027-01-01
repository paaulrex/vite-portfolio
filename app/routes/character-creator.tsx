import { useState, type ReactNode } from "react";
import { LuArrowLeft } from "react-icons/lu";
import { Link } from "react-router";

import type { Character } from "~/cc/character";
import { Creator } from "~/cc/creator";
import { useCatalog, type CatalogState } from "~/cc/load";
import { SavedCharacters } from "~/cc/saved-characters";
import { SearchPanel } from "~/cc/search-panel";
import { SheetPanel } from "~/cc/sheet";
import { HpPanel } from "~/cc/hp-simulator";
import styles from "~/components/project.module.css";
import type { Route } from "./+types/character-creator";

const CREDIT =
  "The full app, Adventurer’s Forge, was a team capstone with Kaz I., Lucas V., and Jafreen R. I built most of its React frontend and some of its FastAPI backend. The rest of the team built most of the backend and some of the frontend.";

export function meta({}: Route.MetaArgs) {
  return [
    { title: "Character creator | Paul De Silos" },
    {
      name: "description",
      content:
        "A lightweight build of a full-stack tabletop RPG character creator. Build a character or roll a random one, print its sheet, and put it through a fight, all in your browser.",
    },
  ];
}

export default function CharacterCreator() {
  const content = useCatalog();
  const [editing, setEditing] = useState<{ n: number; character?: Character }>({
    n: 0,
  });

  return (
    <main>
      <Link to="/projects" className={styles.back}>
        <LuArrowLeft aria-hidden />
        All projects
      </Link>

      <header className={styles.intro}>
        <p className={styles.eyebrow}>
          Software Engineering Capstone &middot; Team project
        </p>
        <h1 className={styles.title}>Character creator</h1>
        <p className={styles.lede}>
          A character creator for tabletop role-playing games. This is a
          lightweight build of the actual app, only showcasing the vital parts.
          Everything runs in your browser.
        </p>
        <p className={styles.credit}>{CREDIT}</p>
      </header>

      <section className={styles.section}>
        <h2>Create a character</h2>
        <p className={styles.text}>
          Build a character one step at a time, as in the original app. Continue
          unlocks once a step is done, and saves your progress to the list
          below.
        </p>
        <Loaded content={content}>
          <Creator key={editing.n} start={editing.character} />
        </Loaded>
      </section>

      <section className={styles.section}>
        <h2>Saved characters</h2>
        <p className={styles.text}>
          Characters are saved in your browser, standing in for the original
          app&rsquo;s database. Pure random makes any legal character; strict
          random builds one that plays the role you pick. Each card sits beside
          the JSON it&rsquo;s drawn from, and Edit opens it in the creator.
        </p>
        <Loaded content={content}>
          <SavedCharacters
            onEdit={(character) =>
              setEditing(({ n }) => ({ n: n + 1, character }))
            }
          />
        </Loaded>
      </section>

      <section className={styles.section}>
        <h2>Character sheet</h2>
        <p className={styles.text}>
          Every finished character gets a sheet laid out like the paper one,
          with each number worked out from its JSON. Print it, or save it as a
          PDF.
        </p>
        <Loaded content={content}>
          <SheetPanel />
        </Loaded>
      </section>

      <section className={styles.section}>
        <h2>Hit point simulator</h2>
        <p className={styles.text}>
          Put a finished character through a fight. Take damage, let temporary
          hit points soak it, heal, and spend hit dice on a short rest. Every
          step is logged, so you can undo it. Nothing here is saved.
        </p>
        <Loaded content={content}>
          <HpPanel />
        </Loaded>
      </section>

      <section className={styles.section}>
        <h2>Browse the content</h2>
        <p className={styles.text}>
          Search every race, class, background, skill, spell, item, feat,
          monster, and condition the creator draws on. All of it was written for
          this build.
        </p>
        <Loaded content={content}>
          <SearchPanel />
        </Loaded>
      </section>
    </main>
  );
}

function Loaded({
  content,
  children,
}: {
  content: CatalogState;
  children: ReactNode;
}) {
  if (content.status === "ready") return children;
  if (content.status === "loading") {
    return (
      <p className={styles.text} role="status">
        Loading the content&hellip;
      </p>
    );
  }
  return (
    <p className={styles.text} role="alert">
      {content.message} Reload the page to try again.
    </p>
  );
}
