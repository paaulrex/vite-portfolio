import { useState, type CSSProperties, type ReactNode } from "react";
import { LuChevronLeft, LuChevronRight, LuPrinter } from "react-icons/lu";

import { formatModifier } from "./abilities";
import {
  getBg,
  getClass,
  getEquipment,
  getFeat,
  getRace,
  getSpell,
  spellLists,
  type Spell,
} from "./catalog";
import type { Ability, Character } from "./character";
import { armorTraining, weaponTraining } from "./content-detail";
import { CP_PER } from "./currency";
import { Markdown } from "./markdown";
import { isComplete } from "./progress";
import styles from "./sheet.module.css";
import {
  abilityRows,
  attackRows,
  derived,
  ownedItemIds,
  skillRows,
  spellDerived,
} from "./sheets";
import { andList } from "./steps";
import { useCharacters } from "./store";
import ui from "./ui.module.css";

const ABILITY_NAMES: Record<Ability, string> = {
  STR: "Strength",
  DEX: "Dexterity",
  CON: "Constitution",
  INT: "Intelligence",
  WIS: "Wisdom",
  CHA: "Charisma",
};

const COINS = ["GP", "SP", "CP"] as const;

const PAGES = ["Character", "Appearance and backstory", "Spells"];

const LOOKS = ["Age", "Height", "Weight", "Eyes", "Skin", "Hair"];

const signed = (n: number | undefined) =>
  n === undefined ? "" : formatModifier(n);

const short = (ability: Ability) =>
  ability.charAt(0) + ability.slice(1).toLowerCase();

const nameOf = (c: Character) => c.name.trim() || "Unnamed character";

function pad<T>(items: T[], length: number): (T | null)[] {
  return [
    ...items,
    ...Array<null>(Math.max(0, length - items.length)).fill(null),
  ];
}

function coins(cp: number): Record<(typeof COINS)[number], number> {
  return {
    GP: Math.floor(cp / CP_PER.GP),
    SP: Math.floor((cp % CP_PER.GP) / CP_PER.SP),
    CP: cp % CP_PER.SP,
  };
}

function inventory(c: Character): string[] {
  const counts = new Map<string, number>();
  for (const id of ownedItemIds(c)) {
    const name = getEquipment(id)?.name ?? id;
    counts.set(name, (counts.get(name) ?? 0) + 1);
  }
  return [...counts].map(([name, n]) => (n > 1 ? `${name} \u00d7${n}` : name));
}

type Feature = { name: string; desc: string; from: string };

function features(c: Character): Feature[] {
  const race = getRace(c.raceId);
  const cls = getClass(c.classId);
  const bg = getBg(c.backgroundId);
  const style = cls?.fightingStyles.find((s) => s.id === c.fightingStyleId);
  const feat = bg && getFeat(bg.featId);

  return [
    ...(race?.traits ?? []).map((t) => ({ ...t, from: race!.name })),
    ...(cls?.features ?? [])
      .filter((f) => f.level <= c.level)
      .map((f) =>
        f.name === "Fighting Style" && style
          ? { name: `Fighting Style: ${style.name}`, desc: style.note }
          : f,
      )
      .map(({ name, desc }) => ({ name, desc, from: cls!.name })),
    ...(feat ? [{ name: feat.name, desc: feat.desc, from: bg.name }] : []),
  ];
}

export function SheetPanel() {
  const { characters } = useCharacters();
  return <Sheets characters={characters} />;
}

export function Sheets({ characters }: { characters: Character[] }) {
  const [chosenId, setChosenId] = useState<string | null>(null);
  const [page, setPage] = useState(0);
  const finished = characters.filter(isComplete).reverse();
  const chosen = finished.find((c) => c.id === chosenId) ?? finished[0];

  if (!chosen) {
    return (
      <p className={styles.empty}>
        No finished characters yet. Finish one in the creator, or roll a random
        one above.
      </p>
    );
  }

  return (
    <>
      <div className={styles.toolbar}>
        <select
          aria-label="Character"
          className={ui.select}
          value={chosen.id}
          onChange={(e) => setChosenId(e.target.value)}
        >
          {finished.map((c) => (
            <option key={c.id} value={c.id}>
              {nameOf(c)}, {getRace(c.raceId)?.name} {getClass(c.classId)?.name}
            </option>
          ))}
        </select>
        <button
          type="button"
          className={ui.primary}
          onClick={() => window.print()}
        >
          <LuPrinter aria-hidden />
          Print or save as PDF
        </button>
      </div>
      <Pager page={page} onMove={setPage} />
      <div
        className={styles.scroll}
        tabIndex={0}
        role="region"
        aria-roledescription="carousel"
        aria-label={`${nameOf(chosen)}’s sheet`}
      >
        <div className={styles.viewport}>
          <CharacterSheet character={chosen} page={page} />
        </div>
      </div>
    </>
  );
}

export function Pager({
  page,
  onMove,
}: {
  page: number;
  onMove: (page: number) => void;
}) {
  return (
    <div className={styles.pager}>
      <button
        type="button"
        className={ui.button}
        disabled={page === 0}
        onClick={() => onMove(page - 1)}
      >
        <LuChevronLeft aria-hidden />
        Previous
      </button>
      <p className={styles.pageName} aria-live="polite">
        {`Page ${page + 1} of ${PAGES.length} \u00b7 ${PAGES[page]}`}
      </p>
      <button
        type="button"
        className={ui.button}
        disabled={page === PAGES.length - 1}
        onClick={() => onMove(page + 1)}
      >
        Next
        <LuChevronRight aria-hidden />
      </button>
    </div>
  );
}

function Field({ label, value }: { label: string; value?: ReactNode }) {
  return (
    <div className={styles.field}>
      <span className={styles.value}>{value}</span>
      <span className={styles.label}>{label}</span>
    </div>
  );
}

function Box({
  label,
  className,
  children,
}: {
  label: string;
  className?: string;
  children?: ReactNode;
}) {
  return (
    <div className={className ? `${styles.box} ${className}` : styles.box}>
      <h4 className={styles.caption}>{label}</h4>
      <div className={styles.boxBody}>{children}</div>
    </div>
  );
}

function Dot({ on, expert = false }: { on: boolean; expert?: boolean }) {
  if (!on) return <span className={styles.dot} aria-hidden />;
  return (
    <span
      className={
        expert ? `${styles.dot} ${styles.expert}` : `${styles.dot} ${styles.on}`
      }
      role="img"
      aria-label={expert ? "Expertise" : "Proficient"}
    />
  );
}

function Marks({ count }: { count: number }) {
  return (
    <span className={styles.marks} aria-hidden>
      {Array.from({ length: count }, (_, i) => (
        <span key={i} />
      ))}
    </span>
  );
}

function SpellCard({ spell }: { spell: Spell }) {
  const kind =
    spell.level === 0
      ? `${spell.school} cantrip`
      : `Level ${spell.level} ${spell.school.toLowerCase()}`;
  return (
    <li className={styles.spell}>
      <p className={styles.spellName}>{spell.name}</p>
      <p className={styles.spellMeta}>
        {[
          kind,
          spell.castingTime,
          spell.range,
          spell.components,
          spell.duration,
          spell.ritual && "Ritual",
        ]
          .filter(Boolean)
          .join(" \u00b7 ")}
      </p>
      <div className={styles.spellText}>
        <Markdown source={spell.desc} />
      </div>
    </li>
  );
}

export function CharacterSheet({
  character,
  page = 0,
}: {
  character: Character;
  page?: number;
}) {
  const race = getRace(character.raceId);
  const cls = getClass(character.classId);
  const bg = getBg(character.backgroundId);
  const d = derived(character);
  const magic = spellDerived(character);
  const purse = coins(character.walletCp);
  const spells = character.spellIds.flatMap((id) => getSpell(id) ?? []);
  const lists = spellLists(cls, bg).map((id) => getClass(id)?.name ?? id);
  const tool =
    bg &&
    (getEquipment(character.toolChoiceId ?? bg.tool.itemId ?? "")?.name ??
      bg.tool.text);

  const proficiencies: [string, string | undefined][] = [
    ["Armor", cls && armorTraining(cls.proficiencies.armor)],
    ["Weapons", cls && weaponTraining(cls.proficiencies.weapons)],
    ["Tools", tool],
  ];

  return (
    <div className={styles.sheet} style={{ "--page": page } as CSSProperties}>
      <article className={styles.page} aria-label={PAGES[0]} inert={page !== 0}>
        <header className={styles.head}>
          <div className={styles.banner}>
            <h3 className={styles.name}>{nameOf(character)}</h3>
            <span className={styles.label}>Character name</span>
          </div>
          <div className={styles.fields}>
            <Field
              label="Class & level"
              value={cls && `${cls.name} ${character.level}`}
            />
            <Field label="Background" value={bg?.name} />
            <Field label="Role" value={character.characterTypePresetChoice} />
            <Field label="Race" value={race?.name} />
            <Field label="Size" value={d.size} />
            <Field label="Player name" />
          </div>
        </header>

        <div className={styles.body}>
          <div className={styles.column}>
            <div className={styles.core}>
              <ul className={styles.abilities} aria-label="Ability scores">
                {abilityRows(character).map((row) => (
                  <li key={row.ability} className={styles.ability}>
                    <span className={styles.label}>
                      {ABILITY_NAMES[row.ability]}
                    </span>
                    <span className={styles.abilityMod}>
                      {signed(row.modifier)}
                    </span>
                    <span className={styles.abilityScore}>{row.total}</span>
                  </li>
                ))}
              </ul>

              <div className={styles.coreRight}>
                <div className={styles.pill}>
                  <span className={styles.pillValue}>
                    {formatModifier(d.proficiencyBonus)}
                  </span>
                  <span className={styles.label}>Proficiency bonus</span>
                </div>

                <Box label="Saving throws" className={styles.list}>
                  <ul>
                    {d.savingThrows.map((save) => (
                      <li key={save.ability}>
                        <Dot on={save.proficient} />
                        <span className={styles.listValue}>
                          {formatModifier(save.modifier)}
                        </span>
                        <span>{ABILITY_NAMES[save.ability]}</span>
                      </li>
                    ))}
                  </ul>
                </Box>

                <Box label="Skills" className={`${styles.list} ${styles.grow}`}>
                  <ul>
                    {skillRows(character).map((row) => (
                      <li key={row.id}>
                        <Dot
                          on={row.source !== null}
                          expert={row.source?.expert}
                        />
                        <span className={styles.listValue}>
                          {signed(row.bonus)}
                        </span>
                        <span>
                          {row.name}{" "}
                          <span className={styles.muted}>
                            ({short(row.ability)})
                          </span>
                        </span>
                      </li>
                    ))}
                  </ul>
                  <p className={styles.key} aria-hidden>
                    <span>
                      <span className={`${styles.dot} ${styles.on}`} />
                      Proficient
                    </span>
                    <span>
                      <span className={`${styles.dot} ${styles.expert}`} />
                      Expertise
                    </span>
                  </p>
                </Box>
              </div>
            </div>

            <div className={styles.pill}>
              <span className={styles.pillValue}>{d.passivePerception}</span>
              <span className={styles.label}>Passive Perception</span>
            </div>

            <Box label="Proficiencies" className={styles.grow}>
              {proficiencies.map(([label, value]) => (
                <p key={label}>
                  <strong>{label}.</strong> {value ?? "None"}
                </p>
              ))}
            </Box>
          </div>

          <div className={styles.column}>
            <div className={styles.panel}>
              <div className={styles.stats}>
                <div className={`${styles.stat} ${styles.shield}`}>
                  <span className={styles.statValue}>{d.armorClass}</span>
                  <span className={styles.label}>Armor class</span>
                </div>
                <div className={styles.stat}>
                  <span className={styles.statValue}>
                    {signed(d.initiative)}
                  </span>
                  <span className={styles.label}>Initiative</span>
                </div>
                <div className={styles.stat}>
                  <span className={styles.statValue}>{d.speed}</span>
                  <span className={styles.label}>Speed (ft)</span>
                </div>
              </div>

              <Box label="Current hit points" className={styles.grow}>
                <p className={styles.hint}>
                  Hit point maximum{" "}
                  <span className={styles.hintValue}>{d.hitPoints}</span>
                </p>
              </Box>
              <Box label="Temporary hit points" className={styles.grow} />

              <div className={styles.pair}>
                <Box label="Hit dice">
                  <p className={styles.hint}>
                    Total{" "}
                    <span className={styles.hintValue}>
                      {cls && `${character.level}d${cls.hitDie}`}
                    </span>
                  </p>
                </Box>
                <Box label="Death saves">
                  <div className={styles.death}>
                    {["Successes", "Failures"].map((kind) => (
                      <p key={kind}>
                        <span className={styles.label}>{kind}</span>
                        <Marks count={3} />
                      </p>
                    ))}
                  </div>
                </Box>
              </div>
            </div>

            <Box label="Attacks & spellcasting" className={styles.attacks}>
              <table>
                <thead>
                  <tr>
                    <th scope="col">Name</th>
                    <th scope="col">Atk bonus</th>
                    <th scope="col">Damage/type</th>
                  </tr>
                </thead>
                <tbody>
                  {pad(attackRows(character), 4).map((row, i) => (
                    <tr key={row?.id ?? `blank-${i}`}>
                      <td>{row?.name}</td>
                      <td>{row?.bonus}</td>
                      <td>{row?.damage}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </Box>

            <Box
              label="Equipment"
              className={`${styles.equipment} ${styles.grow}`}
            >
              <ul className={styles.coins} aria-label="Coins">
                {COINS.map((coin) => (
                  <li key={coin}>
                    <span className={styles.label}>{coin}</span>
                    <span className={styles.coin}>{purse[coin]}</span>
                  </li>
                ))}
              </ul>
              <ul className={styles.items}>
                {inventory(character).map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
            </Box>
          </div>

          <div className={styles.column}>
            <Box label="Features & traits" className={styles.grow}>
              <ul className={styles.features}>
                {features(character).map((f) => (
                  <li key={`${f.from}-${f.name}`}>
                    <p>
                      <strong>{f.name}</strong>{" "}
                      <span className={styles.muted}>{f.from}</span>
                    </p>
                    <Markdown source={f.desc} />
                  </li>
                ))}
              </ul>
            </Box>
          </div>
        </div>
      </article>

      <article className={styles.page} aria-label={PAGES[1]} inert={page !== 1}>
        <header className={styles.head}>
          <div className={styles.banner}>
            <p className={styles.name}>{nameOf(character)}</p>
            <span className={styles.label}>Character name</span>
          </div>
          <div className={styles.fields}>
            {LOOKS.map((label) => (
              <Field key={label} label={label} />
            ))}
          </div>
        </header>

        <div className={styles.story}>
          <Box label="Character appearance" className={styles.appearance} />
          <Box label="Allies & organizations" className={styles.allies}>
            <div className={styles.symbol}>
              <span className={styles.label}>Name</span>
              <span className={styles.symbolName} />
              <span className={styles.symbolArt} />
              <span className={`${styles.label} ${styles.symbolCaption}`}>
                Symbol
              </span>
            </div>
          </Box>
          <Box label="Character backstory" className={styles.backstory} />
          <Box
            label="Additional features & traits"
            className={styles.additional}
          />
          <Box label="Treasure" className={styles.treasure} />
        </div>
      </article>

      <article className={styles.page} aria-label={PAGES[2]} inert={page !== 2}>
        <header className={styles.head}>
          <div className={styles.banner}>
            <p className={styles.name}>{andList(lists)}</p>
            <span className={styles.label}>
              {lists.length > 1 ? "Spell lists" : "Spell list"}
            </span>
          </div>
          <div className={styles.headStats}>
            <div className={styles.headStat}>
              <span className={styles.statBox}>
                {magic.ability && ABILITY_NAMES[magic.ability]}
              </span>
              <span className={styles.label}>Spellcasting ability</span>
            </div>
            <div className={styles.headStat}>
              <span className={styles.statBox}>{magic.saveDC}</span>
              <span className={styles.label}>Spell save DC</span>
            </div>
            <div className={styles.headStat}>
              <span className={styles.statBox}>
                {signed(magic.attackBonus)}
              </span>
              <span className={styles.label}>Spell attack bonus</span>
            </div>
            {magic.slots > 0 && (
              <div className={styles.headStat}>
                <span className={styles.statBox}>
                  {magic.slots}
                  <Marks count={magic.slots} />
                </span>
                <span className={styles.label}>1st-level slots</span>
              </div>
            )}
          </div>
        </header>

        {[0, 1].map((level) => {
          const shown = spells.filter((spell) => spell.level === level);
          return (
            <section key={level}>
              <h4 className={styles.group}>
                {level === 0 ? "Cantrips" : "1st-level spells"}
              </h4>
              {shown.length > 0 && (
                <ul className={styles.spells}>
                  {shown.map((spell) => (
                    <SpellCard key={spell.id} spell={spell} />
                  ))}
                </ul>
              )}
            </section>
          );
        })}
      </article>
    </div>
  );
}
