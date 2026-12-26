import { useId, useState, type ReactNode } from "react";
import { LuCheck } from "react-icons/lu";

import {
  catalog,
  equipmentInGroup,
  getBg,
  getClass,
  getEquipment,
  getRace,
  purchaseableEquipment,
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
} from "./progress";
import { KIND_NAMES, type Entry } from "./search";
import styles from "./steps.module.css";
import ui from "./ui.module.css";

export type StepProps = {
  character: Character;
  onChange: (next: Character) => void;
};

const joined = (parts: (string | false)[]) =>
  parts.filter(Boolean).join(" \u00b7 ");

type Choice<T extends string> = { id: T; name: string; meta?: string };

function Choices<T extends string>({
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
