import { useId, useState } from "react";
import { LuDices, LuMinus, LuPlus, LuRotateCcw, LuUndo2 } from "react-icons/lu";

import { formatModifier } from "./abilities";
import { getClass, getRace } from "./catalog";
import type { Character } from "./character";
import {
  heal,
  record,
  rollDie,
  setTemp,
  spendHitdie,
  startSession,
  takeDmg,
  undo,
  type HpSession,
} from "./hitPoints";
import styles from "./hp-simulator.module.css";
import { isComplete } from "./progress";
import { abilityRows, derived } from "./sheets";
import { useCharacters } from "./store";
import ui from "./ui.module.css";

const DICE = [4, 6, 8, 10, 12] as const;

export type Mode = "damage" | "heal";

const MODES = [
  ["damage", "Take damage"],
  ["heal", "Heal"],
] as const;

export type Sim = {
  session: HpSession;
  mode: Mode;
  amount: string;
  rolled: string | null;
};

const nameOf = (c: Character) => c.name.trim() || "Unnamed character";

export const freshSim = (max: number, hitDice: number): Sim => ({
  session: startSession(max, hitDice),
  mode: "damage",
  amount: "",
  rolled: null,
});

export function points({ amount }: Sim): number | null {
  const n = Number(amount);
  return amount !== "" && Number.isInteger(n) && n > 0 ? n : null;
}

export const switchMode = (sim: Sim, mode: Mode): Sim => ({
  ...sim,
  mode,
  amount: "",
  rolled: null,
});

export const typeAmount = (sim: Sim, amount: string): Sim => ({
  ...sim,
  amount,
  rolled: null,
});

export const rollAmount = (sim: Sim, sides: number, roll: number): Sim => ({
  ...sim,
  amount: String(roll),
  rolled: `d${sides} [${roll}]`,
});

export function apply(sim: Sim): Sim {
  const n = points(sim);
  if (n === null) return sim;
  const { session, mode, rolled } = sim;
  const damage = mode === "damage";
  const label = damage
    ? `Took ${n}${rolled ? ` \u00b7 ${rolled}` : ""}`
    : `Healed ${n}`;
  const next = damage ? takeDmg(session.state, n) : heal(session.state, n);
  return {
    ...sim,
    session: record(session, label, next),
    amount: "",
    rolled: null,
  };
}

export function spendDie(
  sim: Sim,
  hitDie: number,
  roll: number,
  conMod: number,
): Sim {
  const { session } = sim;
  const label = `Hit die d${hitDie} [${roll}] ${formatModifier(conMod)}`;
  const next = spendHitdie(session.state, roll, conMod);
  return { ...sim, session: record(session, label, next) };
}

export function changeTemp(sim: Sim, by: 1 | -1): Sim {
  const { session } = sim;
  const label = `Temp HP ${by > 0 ? "+" : "\u2212"}1`;
  const next = setTemp(session.state, session.state.temp + by);
  return { ...sim, session: record(session, label, next) };
}

export const undoLast = (sim: Sim): Sim => ({
  ...sim,
  session: undo(sim.session),
});

export function HpPanel() {
  const { characters } = useCharacters();
  return <HpSimulators characters={characters} />;
}

export function HpSimulators({ characters }: { characters: Character[] }) {
  const [chosenId, setChosenId] = useState<string | null>(null);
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
      </div>
      <HpSimulator
        key={`${chosen.id}@${chosen.updatedAt}`}
        character={chosen}
      />
    </>
  );
}

export function HpSimulator({
  character,
  start,
}: {
  character: Character;
  start?: Partial<Sim>;
}) {
  const amountId = useId();
  const max = derived(character).hitPoints ?? 0;
  const hitDie = getClass(character.classId)?.hitDie ?? 0;
  const conMod =
    abilityRows(character).find((row) => row.ability === "CON")?.modifier ?? 0;
  const [sim, setSim] = useState<Sim>(() => ({
    ...freshSim(max, character.level),
    ...start,
  }));

  const { session, mode, amount, rolled } = sim;
  const hp = session.state;
  const n = points(sim);
  const damage = mode === "damage";
  const preview = n === null ? null : damage ? takeDmg(hp, n) : heal(hp, n);
  const percent = max > 0 ? Math.round((hp.current / max) * 100) : 0;
  const verb = damage ? "Take damage" : "Heal";
  const submit = n === null ? verb : damage ? `Take ${n} damage` : `Heal ${n}`;

  function roll(sides: number) {
    const value = rollDie(sides);
    setSim((s) => rollAmount(s, sides, value));
  }

  function rest() {
    const value = rollDie(hitDie);
    setSim((s) => spendDie(s, hitDie, value, conMod));
  }

  return (
    <div className={styles.sim}>
      <div className={styles.main}>
        <section className={styles.meter} aria-label="Hit points">
          <div className={styles.row}>
            <p className={styles.eyebrow}>Hit points</p>
            <p className={styles.eyebrow}>
              {`Hit dice ${hp.hitDiceLeft} / ${character.level} \u00b7 `}
              <span className={styles.die}>{`d${hitDie}`}</span>
            </p>
          </div>

          <div className={styles.row}>
            <p className={styles.count} aria-live="polite">
              <span className={styles.current}>{hp.current}</span>
              <span className={styles.max}>/ {max}</span>
            </p>

            <div className={styles.temp}>
              <span className={styles.eyebrow}>Temp HP</span>
              <span className={styles.stepper}>
                <button
                  type="button"
                  className={`${ui.button} ${styles.small}`}
                  aria-label="Remove a temporary hit point"
                  disabled={hp.temp === 0}
                  onClick={() => setSim((s) => changeTemp(s, -1))}
                >
                  <LuMinus aria-hidden />
                </button>
                <span className={styles.tempValue}>{hp.temp}</span>
                <button
                  type="button"
                  className={`${ui.button} ${styles.small}`}
                  aria-label="Add a temporary hit point"
                  onClick={() => setSim((s) => changeTemp(s, 1))}
                >
                  <LuPlus aria-hidden />
                </button>
              </span>
            </div>
          </div>

          <div className={styles.bar} aria-hidden>
            <div className={styles.fill} style={{ width: `${percent}%` }} />
          </div>

          {hp.current === 0 && (
            <p className={styles.down} role="status">
              At 0 hit points the character falls unconscious. Death saves
              aren’t simulated.
            </p>
          )}
        </section>

        <div className={styles.modes} role="group" aria-label="Action">
          {MODES.map(([id, label]) => (
            <button
              key={id}
              type="button"
              className={styles.mode}
              aria-pressed={mode === id}
              onClick={() => setSim((s) => switchMode(s, id))}
            >
              {label}
            </button>
          ))}
        </div>

        {!damage && (
          <div className={styles.rest}>
            <div>
              <p className={styles.eyebrow}>
                Spend a hit die &middot; short rest
              </p>
              <p className={styles.muted}>
                {`d${hitDie} ${formatModifier(conMod)} CON \u00b7 ${hp.hitDiceLeft} of ${character.level} left`}
              </p>
            </div>
            <button
              type="button"
              className={ui.button}
              disabled={hp.hitDiceLeft === 0 || hp.current === max}
              onClick={rest}
            >
              <LuDices aria-hidden />
              {`Roll d${hitDie}`}
            </button>
          </div>
        )}

        <form
          className={styles.form}
          onSubmit={(e) => {
            e.preventDefault();
            setSim(apply);
          }}
        >
          <div className={styles.field}>
            <label htmlFor={amountId}>
              {damage ? "Damage taken" : "Healing received"}
            </label>
            <input
              id={amountId}
              className={styles.input}
              type="number"
              inputMode="numeric"
              min={1}
              step={1}
              value={amount}
              onChange={(e) => {
                const typed = e.target.value;
                setSim((s) => typeAmount(s, typed));
              }}
            />
          </div>

          {damage && (
            <div
              className={styles.dice}
              role="group"
              aria-label="Roll what the DM called"
            >
              <p className={styles.eyebrow}>Or roll what the DM called</p>
              {DICE.map((sides) => (
                <button
                  key={sides}
                  type="button"
                  className={styles.chip}
                  onClick={() => roll(sides)}
                >
                  d{sides}
                </button>
              ))}
              {rolled && <span className={styles.muted}>rolled {rolled}</span>}
            </div>
          )}

          <div className={styles.apply}>
            <p className={styles.preview}>
              {preview ? (
                <>
                  {`HP ${hp.current} \u2192 `}
                  <strong>{preview.current}</strong>
                  {preview.temp !== hp.temp &&
                    ` \u00b7 temp ${hp.temp} \u2192 ${preview.temp}`}
                  {!damage && ` \u00b7 never above ${max}`}
                </>
              ) : (
                "\u00a0"
              )}
            </p>
            <button type="submit" className={ui.primary} disabled={n === null}>
              {submit}
            </button>
          </div>
        </form>
      </div>

      <aside className={styles.log} aria-label="This session">
        <div className={styles.row}>
          <p className={styles.eyebrow}>This session</p>
          <button
            type="button"
            className={ui.button}
            disabled={session.log.length === 0}
            onClick={() => setSim(undoLast)}
          >
            <LuUndo2 aria-hidden />
            Undo last
          </button>
        </div>

        {session.log.length === 0 ? (
          <p className={styles.muted}>Nothing yet.</p>
        ) : (
          <ol className={styles.entries}>
            {session.log.map((entry, i) => {
              const delta = entry.after.current - entry.before.current;
              return (
                <li key={session.log.length - i}>
                  <span
                    className={
                      delta < 0
                        ? `${styles.delta} ${styles.loss}`
                        : styles.delta
                    }
                  >
                    {delta > 0
                      ? `+${delta}`
                      : delta < 0
                        ? `\u2212${-delta}`
                        : "\u2014"}
                  </span>
                  <span>{entry.label}</span>
                  <span className={styles.eyebrow}>
                    {`${entry.before.current} \u2192 ${entry.after.current}`}
                  </span>
                </li>
              );
            })}
          </ol>
        )}

        <p className={styles.note}>
          Nothing here is saved. Picking another character starts again at full
          and clears this list.
        </p>
      </aside>

      <div className={styles.foot}>
        <p className={styles.eyebrow}>
          {`Always starts at full \u00b7 ${max} / ${max}`}
        </p>
        <button
          type="button"
          className={ui.button}
          disabled={session.log.length === 0}
          onClick={() =>
            setSim((s) => ({
              ...s,
              session: startSession(max, character.level),
            }))
          }
        >
          <LuRotateCcw aria-hidden />
          Reset to full
        </button>
      </div>
    </div>
  );
}
