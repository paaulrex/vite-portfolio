import { useId, useState, type ReactNode } from "react";
import { LuCheck } from "react-icons/lu";

import { formatModifier } from "./abilities";
import {
  catalog,
  classSkillOptions,
  equipmentInGroup,
  expertiseCounts,
  getBg,
  getClass,
  getEquipment,
  getRace,
  getSkill,
  getSpell,
  purchaseableEquipment,
  spellBudget,
  spellLists,
  spellOptions,
} from "./catalog";
import type { Character } from "./character";
import { ContentDetail } from "./content-detail";
import { formatCoins } from "./currency";
import {
  buyItem,
  resetMarket,
  sellItem,
  setBackground,
  setClass,
  setEquipmentChoice,
  setFightingStyle,
  setName,
  setRace,
  setSizeChoice,
  setToolChoice,
  toggleExpertise,
  toggleSkill,
  toggleSpell,
} from "./progress";
import { KIND_NAMES, type Entry } from "./search";
import {
  armorStealthDisadvantage,
  derived,
  skillRows,
  spellDerived,
} from "./sheets";
import styles from "./steps.module.css";
import ui from "./ui.module.css";

export type StepProps = {
  character: Character;
  onChange: (next: Character) => void;
};

const joined = (parts: (string | false)[]) =>
  parts.filter(Boolean).join(" \u00b7 ");

export type Choice<T extends string> = { id: T; name: string; meta?: string };

export function Choices<T extends string>({
  legend,
  choices,
  chosen,
  onChoose,
  rows = false,
}: {
  legend: string;
  choices: Choice<T>[];
  chosen: T | null;
  onChoose: (id: T) => void;
  rows?: boolean;
}) {
  const group = useId();
  return (
    <fieldset className={styles.choices}>
      <legend className={styles.legend}>{legend}</legend>
      <div className={rows ? styles.rows : styles.tiles}>
        {choices.map((choice) => (
          <label key={choice.id} className={styles.tile}>
            <input
              type="radio"
              name={group}
              className={styles.radio}
              checked={choice.id === chosen}
              onChange={() => onChoose(choice.id)}
            />
            <span className={styles.tileName}>{choice.name}</span>
            {choice.meta && (
              <span className={styles.tileMeta}>{choice.meta}</span>
            )}
            {choice.id === chosen && (
              <LuCheck aria-hidden className={styles.check} />
            )}
          </label>
        ))}
      </div>
    </fieldset>
  );
}

function Chosen({
  entry,
  empty,
  children,
}: {
  entry: Entry | null;
  empty: string;
  children?: ReactNode;
}) {
  if (entry === null) return <p className={styles.empty}>{empty}</p>;
  return (
    <div className={styles.chosen}>
      <div>
        <p className={styles.eyebrow}>
          Chosen {KIND_NAMES[entry.kind].one.toLowerCase()}
        </p>
        <p className={styles.chosenName}>{entry.value.name}</p>
      </div>
      {children}
      <ContentDetail entry={entry} />
    </div>
  );
}

export function NameStep({ character, onChange }: StepProps) {
  const id = useId();
  return (
    <div className={styles.field}>
      <label htmlFor={id} className={styles.label}>
        Character name
      </label>
      <input
        id={id}
        type="text"
        className={styles.input}
        autoComplete="off"
        placeholder="Arkes Doomhammer"
        value={character.name}
        onChange={(e) => onChange(setName(character, e.target.value))}
      />
      <p className={styles.hint}>You can change it later.</p>
    </div>
  );
}

export function RaceStep({ character, onChange }: StepProps) {
  const race = getRace(character.raceId);
  return (
    <>
      <p className={styles.intro}>
        Your race sets your size, speed, and senses, and gives you a few traits.
      </p>
      <div className={styles.split}>
        <Choices
          legend="Race"
          choices={catalog.races.map((r) => ({
            id: r.id,
            name: r.name,
            meta: joined([
              `${r.speed} ft`,
              r.darkvisionFt !== null && "Darkvision",
            ]),
          }))}
          chosen={character.raceId}
          onChoose={(id) => onChange(setRace(character, id))}
        />
        <Chosen
          entry={race ? { kind: "races", value: race } : null}
          empty="Pick a race to see its traits."
        >
          {race && race.sizes.length > 1 && (
            <Choices
              legend="Size"
              choices={race.sizes.map((size) => ({
                id: size,
                name: size,
                meta: race.heightHints[size],
              }))}
              chosen={character.sizeChoice ?? race.sizes[0]}
              onChoose={(size) => onChange(setSizeChoice(character, size))}
            />
          )}
        </Chosen>
      </div>
    </>
  );
}

export function ClassStep({ character, onChange }: StepProps) {
  const cls = getClass(character.classId);
  const styleId = useId();
  const style = cls?.fightingStyles.find(
    (s) => s.id === character.fightingStyleId,
  );

  return (
    <>
      <p className={styles.intro}>
        Your class sets your hit points, your training, and whether you cast
        spells. Casters get a Spells step at the end.
      </p>
      <div className={styles.split}>
        <Choices
          legend="Class"
          choices={catalog.classes.map((k) => ({
            id: k.id,
            name: k.name,
            meta: joined([
              `d${k.hitDie}`,
              k.primaryAbilities.join("/"),
              k.casterType !== "NONE" && "Caster",
            ]),
          }))}
          chosen={character.classId}
          onChoose={(id) => onChange(setClass(character, id))}
        />
        <Chosen
          entry={cls ? { kind: "classes", value: cls } : null}
          empty="Pick a class to see its features."
        >
          {cls?.fightingStyleAt === 1 && (
            <div className={styles.field}>
              <label htmlFor={styleId} className={styles.label}>
                Fighting style
              </label>
              <select
                id={styleId}
                className={ui.select}
                value={character.fightingStyleId ?? ""}
                onChange={(e) =>
                  onChange(setFightingStyle(character, e.target.value || null))
                }
              >
                <option value="">Choose a style</option>
                {cls.fightingStyles.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
              {style && <p className={styles.hint}>{style.note}</p>}
            </div>
          )}
        </Chosen>
      </div>
    </>
  );
}

export function BackgroundStep({ character, onChange }: StepProps) {
  const bg = getBg(character.backgroundId);
  const toolId = useId();
  const group = bg?.tool.choosableFrom ?? null;
  const tools = group === null ? [] : equipmentInGroup(group);

  return (
    <>
      <p className={styles.intro}>
        Your background raises three of your abilities, and gives you two
        skills, a feat, and a tool.
      </p>
      <div className={styles.split}>
        <Choices
          legend="Background"
          choices={catalog.backgrounds.map((b) => ({
            id: b.id,
            name: b.name,
            meta: b.abilityOptions.join(" "),
          }))}
          chosen={character.backgroundId}
          onChoose={(id) => onChange(setBackground(character, id))}
        />
        <Chosen
          entry={bg ? { kind: "backgrounds", value: bg } : null}
          empty="Pick a background to see what it gives."
        >
          {bg && tools.length > 0 && (
            <div className={styles.field}>
              <label htmlFor={toolId} className={styles.label}>
                {bg.tool.text}
              </label>
              <select
                id={toolId}
                className={ui.select}
                value={character.toolChoiceId ?? ""}
                onChange={(e) =>
                  onChange(setToolChoice(character, e.target.value || null))
                }
              >
                <option value="">Choose one</option>
                {tools.map((tool) => (
                  <option key={tool.id} value={tool.id}>
                    {tool.name}
                  </option>
                ))}
              </select>
            </div>
          )}
        </Chosen>
      </div>
    </>
  );
}

export function EquipmentStep({ character, onChange }: StepProps) {
  const [query, setQuery] = useState("");
  const marketId = useId();
  const cls = getClass(character.classId);
  const bg = getBg(character.backgroundId);
  if (!cls || !bg) {
    return <p className={styles.intro}>Pick a class and a background first.</p>;
  }

  const purse = character.walletCp;
  const bought = new Map<string, number>();
  for (const id of character.purchasedItemIds) {
    bought.set(id, (bought.get(id) ?? 0) + 1);
  }
  const stock = purchaseableEquipment();
  const needle = query.trim().toLowerCase();
  const shown = stock.filter((item) =>
    item.name.toLowerCase().includes(needle),
  );

  return (
    <>
      <p className={styles.intro}>
        Take your class’s and your background’s gear, or the gold instead, then
        spend what’s left at the market.
      </p>
      <div className={styles.kits}>
        <Choices
          legend={`${cls.name} gear`}
          rows
          choices={cls.startingEquipment.map((o) => ({
            id: o.key,
            name: o.label,
          }))}
          chosen={character.equipmentChoice.class?.key ?? null}
          onChoose={(key) =>
            onChange(setEquipmentChoice(character, "class", key))
          }
        />
        <Choices
          legend={`${bg.name} gear`}
          rows
          choices={bg.startingEquipment.map((o) => ({
            id: o.key,
            name: o.label,
          }))}
          chosen={character.equipmentChoice.background?.key ?? null}
          onChoose={(key) =>
            onChange(setEquipmentChoice(character, "background", key))
          }
        />
      </div>

      <section className={styles.market} aria-labelledby={marketId}>
        <div className={styles.marketHead}>
          <h4 id={marketId} className={styles.legend}>
            Market
          </h4>
          <p className={purse < 0 ? styles.over : styles.purse}>
            {purse < 0
              ? `Overspent by ${formatCoins(-purse)}`
              : `${formatCoins(purse)} to spend`}
          </p>
        </div>

        {bought.size > 0 && (
          <>
            <ul className={styles.cart} aria-label="Bought">
              {[...bought].map(([id, count]) => {
                const name = getEquipment(id)?.name ?? id;
                return (
                  <li key={id}>
                    <span className={styles.itemName}>
                      {count > 1 && `${count} \u00d7 `}
                      {name}
                    </span>
                    <button
                      type="button"
                      className={styles.small}
                      aria-label={`Sell one ${name}`}
                      onClick={() => onChange(sellItem(character, id))}
                    >
                      Sell one
                    </button>
                  </li>
                );
              })}
            </ul>
            <button
              type="button"
              className={styles.small}
              onClick={() => onChange(resetMarket(character))}
            >
              Sell everything
            </button>
          </>
        )}

        <input
          type="search"
          aria-label="Search the market"
          className={styles.input}
          placeholder="Rope, torch, dagger&hellip;"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
        <p className={styles.count} aria-live="polite">
          {shown.length} of {stock.length} items
        </p>
        {shown.length === 0 ? (
          <p className={styles.hint}>Nothing matches “{query.trim()}”.</p>
        ) : (
          <ul className={styles.stock} aria-label="For sale">
            {shown.map((item) => (
              <li key={item.id}>
                <span className={styles.itemName}>{item.name}</span>
                <span className={styles.cost}>{formatCoins(item.costCp)}</span>
                <button
                  type="button"
                  className={styles.small}
                  aria-label={`Buy ${item.name}`}
                  disabled={item.costCp > purse}
                  onClick={() => onChange(buyItem(character, item.id))}
                >
                  Buy
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>
    </>
  );
}

export const andList = (items: string[]) =>
  items.length < 3
    ? items.join(" and ")
    : `${items.slice(0, -1).join(", ")}, and ${items.at(-1)}`;

function Picks({
  legend,
  choices,
  picked,
  max,
  note,
  onToggle,
}: {
  legend: string;
  choices: Choice<string>[];
  picked: readonly string[];
  max: number;
  note?: string;
  onToggle: (id: string) => void;
}) {
  const count = choices.filter((choice) => picked.includes(choice.id)).length;
  const full = count >= max;
  return (
    <fieldset className={styles.choices}>
      <legend className={styles.legend}>{legend}</legend>
      <div className={styles.tiles}>
        {choices.map((choice) => {
          const on = picked.includes(choice.id);
          return (
            <label key={choice.id} className={styles.tile}>
              <input
                type="checkbox"
                className={styles.radio}
                checked={on}
                disabled={!on && full}
                onChange={() => onToggle(choice.id)}
              />
              <span className={styles.tileName}>{choice.name}</span>
              {choice.meta && (
                <span className={styles.tileMeta}>{choice.meta}</span>
              )}
              {on && <LuCheck aria-hidden className={styles.check} />}
            </label>
          );
        })}
      </div>
      <p className={styles.tally} aria-live="polite">
        {count} of {max} picked
        {full && ". Clear one to pick another."}
      </p>
      {note && <p className={styles.hint}>{note}</p>}
    </fieldset>
  );
}

export function Aside({
  title,
  children,
}: {
  title: string;
  children: ReactNode;
}) {
  const id = useId();
  return (
    <section className={styles.aside} aria-labelledby={id}>
      <h4 id={id} className={styles.legend}>
        {title}
      </h4>
      {children}
    </section>
  );
}

export function Figure({
  label,
  value,
  from,
}: {
  label: string;
  value: number | string | undefined;
  from: string;
}) {
  return (
    <div>
      <dt>{label}</dt>
      <dd className={styles.value}>{value ?? "\u2014"}</dd>
      <dd className={styles.from}>{from}</dd>
    </div>
  );
}

export function SkillsStep({ character, onChange }: StepProps) {
  const cls = getClass(character.classId);
  const bg = getBg(character.backgroundId);
  if (!cls || !bg) {
    return <p className={styles.intro}>Pick a class and a background first.</p>;
  }

  const max = cls.skillChoices.count;
  const experts = expertiseCounts(cls, character.level);
  const d = derived(character);
  const stealth = armorStealthDisadvantage(character);
  const granted = bg.skillIds.map((id) => getSkill(id)?.name ?? id);
  const tile = (id: string) => ({
    id,
    name: getSkill(id)?.name ?? id,
    meta: getSkill(id)?.ability,
  });
  const trained = catalog.skills
    .map((skill) => skill.id)
    .filter(
      (id) =>
        bg.skillIds.includes(id) || character.proficientSkillIds.includes(id),
    );

  return (
    <>
      <p className={styles.intro}>
        Your {bg.name} background already trains you in {andList(granted)}, so
        they’re left off the list. Pick {max} more from the {cls.name} list.
      </p>
      <div className={styles.withAside}>
        <div className={styles.stack}>
          <Picks
            legend={`${cls.name} skills`}
            choices={classSkillOptions(cls, bg).map(tile)}
            picked={character.proficientSkillIds}
            max={max}
            onToggle={(id) => onChange(toggleSkill(character, id, max))}
          />
          {experts > 0 && (
            <Picks
              legend="Expertise"
              choices={trained.map(tile)}
              picked={character.expertiseIds}
              max={experts}
              note={`Expertise doubles your proficiency bonus on a skill, so ${formatModifier(d.proficiencyBonus)} becomes ${formatModifier(d.proficiencyBonus * 2)}.`}
              onToggle={(id) =>
                onChange(toggleExpertise(character, id, experts))
              }
            />
          )}
        </div>

        <Aside title="Skill bonuses">
          <table className={styles.table}>
            <thead>
              <tr>
                <th scope="col">Skill</th>
                <th scope="col">Bonus</th>
              </tr>
            </thead>
            <tbody>
              {skillRows(character).map((row) => (
                <tr
                  key={row.id}
                  className={row.source ? undefined : styles.untrained}
                >
                  <th scope="row">
                    <span className={styles.cellName}>{row.name}</span>
                    <span className={styles.cellMeta}>
                      {joined([
                        row.ability,
                        row.source?.label ?? false,
                        row.source?.expert === true && "Expertise",
                        row.stealthDisadvantage && "Disadvantage",
                      ])}
                    </span>
                  </th>
                  <td>
                    {row.bonus === undefined
                      ? "\u2014"
                      : formatModifier(row.bonus)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <dl className={styles.stats}>
            <Figure
              label="Passive Perception"
              value={d.passivePerception}
              from="10 + Perception"
            />
          </dl>
          {stealth && (
            <p className={styles.hint}>
              {stealth} gives disadvantage on Stealth checks.
            </p>
          )}
        </Aside>
      </div>
    </>
  );
}

export function SpellsStep({ character, onChange }: StepProps) {
  const cls = getClass(character.classId);
  const bg = getBg(character.backgroundId);
  const options = spellOptions(cls, bg);
  if (options.length === 0) {
    return <p className={styles.intro}>This character doesn’t cast spells.</p>;
  }

  const budget = spellBudget(cls, bg);
  const lists = spellLists(cls, bg).map((id) => getClass(id)?.name ?? id);
  const magic = spellDerived(character);
  const ability = magic.ability ?? "ability";
  const last = getSpell(character.spellIds.at(-1) ?? "");
  const groups = [
    {
      legend: "Cantrips",
      one: "cantrip",
      spells: options.filter((spell) => spell.level === 0),
      max: budget.cantrips,
    },
    {
      legend: "1st-level spells",
      one: "1st-level spell",
      spells: options.filter((spell) => spell.level > 0),
      max: budget.prepared,
    },
  ].filter((group) => group.max > 0 && group.spells.length > 0);

  return (
    <>
      <p className={styles.intro}>
        Your spells come from the {andList(lists)}{" "}
        {lists.length === 1 ? "list" : "lists"}. Pick{" "}
        {andList(
          groups.map(
            (g) => `${g.max} ${g.max === 1 ? g.one : g.legend.toLowerCase()}`,
          ),
        )}
        .
      </p>
      <div className={styles.withAside}>
        <div className={styles.stack}>
          {groups.map((group) => (
            <Picks
              key={group.legend}
              legend={group.legend}
              choices={group.spells.map((spell) => ({
                id: spell.id,
                name: spell.name,
                meta: joined([
                  spell.school,
                  spell.concentration && "Concentration",
                ]),
              }))}
              picked={character.spellIds}
              max={group.max}
              onToggle={(id) => onChange(toggleSpell(character, id))}
            />
          ))}
        </div>

        <div className={styles.stack}>
          <Aside title="Worked out for you">
            <dl className={styles.stats}>
              <Figure
                label="Spell save DC"
                value={magic.saveDC}
                from={`8 + proficiency + ${ability}`}
              />
              <Figure
                label="Spell attack"
                value={
                  magic.attackBonus === undefined
                    ? undefined
                    : formatModifier(magic.attackBonus)
                }
                from={`Proficiency + ${ability}`}
              />
              {magic.slots > 0 && (
                <Figure
                  label="1st-level slots"
                  value={magic.slots}
                  from={`${cls?.name} table`}
                />
              )}
            </dl>
          </Aside>
          <Chosen
            entry={last ? { kind: "spells", value: last } : null}
            empty="Pick a spell to read what it does here."
          />
        </div>
      </div>
    </>
  );
}
