import { useId, useMemo, useState } from "react";
import { LuSearch } from "react-icons/lu";

import { catalog } from "./catalog";
import { ContentDetail } from "./content-detail";
import {
  countByKind,
  entryKey,
  indexCatalog,
  KIND_NAMES,
  KINDS,
  search,
  type Kind,
} from "./search";
import styles from "./search-panel.module.css";

export function SearchPanel() {
  const index = useMemo(() => indexCatalog(catalog), []);
  const [query, setQuery] = useState("");
  const [kind, setKind] = useState<Kind | "all">("all");
  const [chosenKey, setChosenKey] = useState<string | null>(null);
  const titleId = useId();

  const matches = useMemo(() => search(index, query), [index, query]);
  const counts = countByKind(matches);

  const active = kind !== "all" && counts[kind] === 0 ? "all" : kind;
  const shown =
    active === "all" ? matches : matches.filter((e) => e.kind === active);

  const chosen = shown.find((e) => entryKey(e) === chosenKey) ?? shown[0];

  return (
    <div className={styles.panel}>
      <div className={styles.searchBox}>
        <LuSearch aria-hidden className={styles.icon} />
        <input
          type="search"
          aria-label="Search the content"
          className={styles.input}
          placeholder="Try 'longsword', 'fire', or 'dwarf'"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
      </div>

      <div className={styles.chips} role="group" aria-label="Filter by type">
        <Chip
          label="Everything"
          count={matches.length}
          pressed={active === "all"}
          onClick={() => setKind("all")}
        />
        {KINDS.map((k) => (
          <Chip
            key={k}
            label={KIND_NAMES[k].many}
            count={counts[k]}
            pressed={active === k}
            onClick={() => setKind(k)}
          />
        ))}
      </div>

      <p className={styles.count} aria-live="polite">
        {shown.length === 1 ? "1 result" : `${shown.length} results`}
      </p>

      {shown.length === 0 ? (
        <p className={styles.empty}>Nothing matches “{query.trim()}”.</p>
      ) : (
        <div className={styles.split}>
          <ul className={styles.results} aria-label="Results">
            {shown.map((entry) => {
              const key = entryKey(entry);
              return (
                <li key={key}>
                  <button
                    type="button"
                    className={styles.result}
                    aria-pressed={entry === chosen}
                    onClick={() => setChosenKey(key)}
                  >
                    <span>{entry.value.name}</span>
                    <span className={styles.kind}>
                      {KIND_NAMES[entry.kind].one}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>

          <article className={styles.detail} aria-labelledby={titleId}>
            <p className={styles.eyebrow}>{KIND_NAMES[chosen.kind].one}</p>
            <h3 id={titleId} className={styles.title}>
              {chosen.value.name}
            </h3>
            <ContentDetail entry={chosen} />
          </article>
        </div>
      )}
    </div>
  );
}

function Chip({
  label,
  count,
  pressed,
  onClick,
}: {
  label: string;
  count: number;
  pressed: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      className={styles.chip}
      aria-pressed={pressed}
      disabled={count === 0}
      onClick={onClick}
    >
      {label}
      <span className={styles.chipCount}>{count}</span>
    </button>
  );
}
