import { useId } from "react";
import { LuDices, LuMinus, LuPlus } from "react-icons/lu";

import {
  ABILITIES,
  abilityModifier,
  formatModifier,
  ORIGIN_TOTAL,
  POINT_BUY_BUDGET,
  POINT_BUY_COST,
  POINT_BUY_MAX,
  POINT_BUY_MIN,
  pointBuySpent,
  rollAbilityPool,
  STD_ARR,
} from "./abilities";
import {
  getBg,
  getClass,
  getRace,
  type Background,
  type CharacterClass,
} from "./catalog";
import type {
  Ability,
  AbilityMethod,
  AbilityScores,
  Character,
  CharacterTypePreset,
} from "./character";
import {
  adviceWeights,
  cheaperScore,
  presetOptions,
  recommend,
} from "./optimizer";
import { PRESETS } from "./presets";
import {
  setAbilityMethod,
  setAbilityScore,
  setCharacterTypePresetChoice,
  setOriginBonuses,
  setRolledPool,
} from "./progress";
import { abilityRows, derived } from "./sheets";
import {
  andList,
  Aside,
  Choices,
  Figure,
  type Choice,
  type StepProps,
} from "./steps";
import styles from "./steps.module.css";
import ui from "./ui.module.css";

const METHODS: Choice<AbilityMethod>[] = [
  { id: "standard", name: "Standard array", meta: STD_ARR.join(" ") },
  { id: "pointbuy", name: "Point buy", meta: `${POINT_BUY_BUDGET} points` },
  { id: "roll", name: "Roll", meta: "4d6, drop the lowest" },
];

const withArticle = (word: string) =>
  `${/^[aeiou]/i.test(word) ? "an" : "a"} ${word}`;

const shownModifier = (modifier: number | undefined) =>
  modifier === undefined ? "\u2014" : formatModifier(modifier);

function remainingPool(
  pool: readonly number[],
  c: Character,
  ability: Ability,
): number[] {
  const left = [...pool];
  for (const other of ABILITIES) {
    const taken = c.abilities.base[other];
    if (other === ability || taken === undefined) continue;
    const at = left.indexOf(taken);
    if (at !== -1) left.splice(at, 1);
  }
  return left;
}

function withBonus(
  bonuses: Partial<AbilityScores>,
  ability: Ability,
  amount: number,
): Partial<AbilityScores> {
  const next = { ...bonuses };
  if (amount <= 0) delete next[ability];
  else next[ability] = amount;
  return next;
}

function Stepper({
  label,
  value,
  shown = String(value),
  canLower,
  canRaise,
  onSet,
}: {
  label: string;
  value: number;
  shown?: string;
  canLower: boolean;
  canRaise: boolean;
  onSet: (value: number) => void;
}) {
  return (
    <span className={styles.stepper}>
      <button
        type="button"
        className={styles.small}
        aria-label={`Lower ${label}`}
        disabled={!canLower}
        onClick={() => onSet(value - 1)}
      >
        <LuMinus aria-hidden />
      </button>
      <span className={styles.stepValue}>{shown}</span>
      <button
        type="button"
        className={styles.small}
        aria-label={`Raise ${label}`}
        disabled={!canRaise}
        onClick={() => onSet(value + 1)}
      >
        <LuPlus aria-hidden />
      </button>
    </span>
  );
}

export function AttributeStep({ character, onChange }: StepProps) {
  const roleId = useId();
  const cls = getClass(character.classId);
  const bg = getBg(character.backgroundId);
  if (!cls || !bg) {
    return <p className={styles.intro}>Pick a class and a background first.</p>;
  }

  const { method, base, rolled, originBonuses } = character.abilities;
  const pool = method === "standard" ? STD_ARR : rolled;
  const spent = pointBuySpent(base);
  const placed = ABILITIES.reduce((sum, a) => sum + (originBonuses[a] ?? 0), 0);
  const preset = character.characterTypePresetChoice;
  const roles = presetOptions(cls);
  const ready = method !== null && (method !== "roll" || rolled.length > 0);
  const race = getRace(character.raceId);
  const d = derived(character);

  function scoreCell(ability: Ability, assigned: number | undefined) {
    if (method === "pointbuy") {
      const score = assigned ?? POINT_BUY_MIN;
      const raised = spent - POINT_BUY_COST[score] + POINT_BUY_COST[score + 1];
      return (
        <Stepper
          label={ability}
          value={score}
          canLower={score > POINT_BUY_MIN}
          canRaise={score < POINT_BUY_MAX && raised <= POINT_BUY_BUDGET}
          onSet={(n) => onChange(setAbilityScore(character, ability, n))}
        />
      );
    }
    const free = [...new Set(remainingPool(pool, character, ability))].sort(
      (a, b) => b - a,
    );
    return (
      <select
        aria-label={`${ability} score`}
        className={ui.select}
        value={assigned ?? ""}
        onChange={(e) =>
          onChange(
            setAbilityScore(
              character,
              ability,
              e.target.value === "" ? undefined : Number(e.target.value),
            ),
          )
        }
      >
        <option value="">{"\u2014"}</option>
        {free.map((n) => (
          <option key={n} value={n}>
            {n}
          </option>
        ))}
      </select>
    );
  }

  return (
    <>
      <p className={styles.intro}>
        Choose how to set your six ability scores, then place the bonuses your
        background gives.
      </p>
      <div className={styles.withAside}>
        <div className={styles.stack}>
          <Choices
            legend="Method"
            choices={METHODS}
            chosen={method}
            onChoose={(m) => onChange(setAbilityMethod(character, m))}
          />

          {method === "roll" && (
            <div>
              <button
                type="button"
                className={ui.button}
                onClick={() =>
                  onChange(setRolledPool(character, rollAbilityPool()))
                }
              >
                <LuDices aria-hidden />
                {rolled.length > 0 ? "Roll again" : "Roll six scores"}
              </button>
              <p className={styles.tally} aria-live="polite">
                {rolled.length > 0 &&
                  `Rolled ${[...rolled].sort((a, b) => b - a).join(", ")}`}
              </p>
              {rolled.length > 0 && (
                <p className={styles.hint}>
                  Rolling again clears the scores you’ve placed.
                </p>
              )}
            </div>
          )}

          {method === "pointbuy" && (
            <div className={styles.field}>
              <label htmlFor={roleId} className={styles.label}>
                Role (optional)
              </label>
              <select
                id={roleId}
                className={ui.select}
                value={preset ?? ""}
                onChange={(e) =>
                  onChange(
                    setCharacterTypePresetChoice(
                      character,
                      roles.find((r) => r === e.target.value) ?? null,
                    ),
                  )
                }
              >
                <option value="">None</option>
                {roles.map((role) => (
                  <option key={role}>{role}</option>
                ))}
              </select>
              <p className={styles.hint}>
                {preset
                  ? `${PRESETS[preset].blurb} The advice below aims at this role, and the saved card checks the character against it.`
                  : "Pick one to aim the advice below at a play style."}
              </p>
              {cls.casterType === "NONE" && (
                <p className={styles.hint}>
                  Caster isn’t offered: {withArticle(cls.name)} casts no spells
                  of its own.
                </p>
              )}
            </div>
          )}

          {ready && (
            <div className={styles.scroll}>
              <table className={styles.table} aria-label="Ability scores">
                <thead>
                  <tr>
                    <th scope="col">Ability</th>
                    <th scope="col">Score</th>
                    <th scope="col">Bonus</th>
                    <th scope="col">Total</th>
                    <th scope="col">Mod</th>
                  </tr>
                </thead>
                <tbody>
                  {abilityRows(character).map(
                    ({ ability, assigned, origin, total, modifier }) => (
                      <tr key={ability}>
                        <th scope="row">{ability}</th>
                        <td>{scoreCell(ability, assigned)}</td>
                        <td>{origin === 0 ? "\u2014" : `+${origin}`}</td>
                        <td>{total ?? "\u2014"}</td>
                        <td>{shownModifier(modifier)}</td>
                      </tr>
                    ),
                  )}
                </tbody>
              </table>
              {method === "pointbuy" && (
                <p className={styles.tally} aria-live="polite">
                  {spent} of {POINT_BUY_BUDGET} points spent
                </p>
              )}
            </div>
          )}

          <fieldset className={styles.choices}>
            <legend className={styles.legend}>{bg.name} bonuses</legend>
            <p className={styles.hint}>
              Add +2 to one and +1 to another, or +1 to all three.
            </p>
            <div className={styles.bonuses}>
              {bg.abilityOptions.map((ability) => {
                const amount = originBonuses[ability] ?? 0;
                return (
                  <div key={ability} className={styles.bonus}>
                    <span className={styles.label}>{ability}</span>
                    <Stepper
                      label={`${ability} bonus`}
                      value={amount}
                      shown={`+${amount}`}
                      canLower={amount > 0}
                      canRaise={amount < 2 && placed < ORIGIN_TOTAL}
                      onSet={(n) =>
                        onChange(
                          setOriginBonuses(
                            character,
                            withBonus(originBonuses, ability, n),
                          ),
                        )
                      }
                    />
                  </div>
                );
              })}
            </div>
            <p className={styles.tally} aria-live="polite">
              {placed} of {ORIGIN_TOTAL} placed
            </p>
          </fieldset>

          {method === "pointbuy" && (
            <PointBuyAdvice
              character={character}
              cls={cls}
              bg={bg}
              onChange={onChange}
            />
          )}
        </div>

        <Aside title="Worked out for you">
          <dl className={styles.stats}>
            <Figure
              label="Hit points"
              value={d.hitPoints}
              from={`${cls.hitDie} + CON`}
            />
            <Figure
              label="Armor class"
              value={d.armorClass}
              from="Armor + DEX"
            />
            <Figure
              label="Speed"
              value={d.speed === undefined ? undefined : `${d.speed} ft`}
              from={race ? `${race.name}, ${d.size}` : "Race"}
            />
            <Figure
              label="Initiative"
              value={shownModifier(d.initiative)}
              from="DEX"
            />
            <Figure
              label="Proficiency"
              value={formatModifier(d.proficiencyBonus)}
              from={`Level ${character.level}`}
            />
            <Figure
              label="Passive Perception"
              value={d.passivePerception}
              from="10 + Perception"
            />
          </dl>
          {d.savingThrows.length > 0 && (
            <ul className={styles.saves} aria-label="Saving throws">
              {d.savingThrows.map(({ ability, modifier, proficient }) => (
                <li
                  key={ability}
                  className={proficient ? styles.proficient : undefined}
                >
                  {ability} {formatModifier(modifier)}
                </li>
              ))}
            </ul>
          )}
          <p className={styles.hint}>
            Proficient saves for {withArticle(cls.name)}:{" "}
            {andList(cls.savingThrows)}.
          </p>
          <p className={styles.hint}>
            None of this is saved. It’s worked out again from your picks.
          </p>
        </Aside>
      </div>
    </>
  );
}

const plus = (bonus: number) => (bonus ? ` + ${bonus}` : "");

function reason(
  cls: CharacterClass,
  preset: CharacterTypePreset | null,
  weight: number,
  ability: Ability,
  score: number,
  bonus: number,
): string {
  const role = preset
    ? `${weight === 3 ? "Top" : weight === 2 ? "Next" : "Low"} priority for the ${preset} role.`
    : cls.primaryAbilities.includes(ability)
      ? `Main ability for ${withArticle(cls.name)}.`
      : cls.savingThrows.includes(ability)
        ? `${cls.name} saving throw.`
        : ability === "CON"
          ? "Constitution adds hit points for every class."
          : `Low priority for ${withArticle(cls.name)}.`;

  const effect =
    bonus === 2
      ? "Takes the +2."
      : bonus === 1 && score % 2 === 1
        ? `Odd on purpose: the +1 makes it ${score + 1}.`
        : bonus === 1
          ? "Takes the +1."
          : score === POINT_BUY_MIN
            ? "Left at 8 to spend the points elsewhere."
            : "";

  return effect ? `${role} ${effect}` : role;
}

function PointBuyAdvice({
  character,
  cls,
  bg,
  onChange,
}: StepProps & { cls: CharacterClass; bg: Background }) {
  const { base, originBonuses } = character.abilities;
  const preset = character.characterTypePresetChoice;
  const weights = adviceWeights(cls, preset);
  const rec = recommend(weights, bg.abilityOptions);
  const wasted = ABILITIES.flatMap((ability) => {
    const score = base[ability] ?? POINT_BUY_MIN;
    const bonus = originBonuses[ability] ?? 0;
    const cheaper = cheaperScore(score, bonus);
    return cheaper === null ? [] : [{ ability, score, bonus, cheaper }];
  });
  const inUse =
    rec !== null &&
    ABILITIES.every(
      (a) =>
        base[a] === rec.base[a] &&
        (originBonuses[a] ?? 0) === (rec.bonuses[a] ?? 0),
    );

  function applyAdvice() {
    if (!rec) return;
    const scored = ABILITIES.reduce(
      (c, ability) => setAbilityScore(c, ability, rec.base[ability]),
      character,
    );
    onChange(setOriginBonuses(scored, rec.bonuses));
  }

  return (
    <details className={styles.advice} open>
      <summary className={styles.summary}>
        Point-buy advice
        <span className={wasted.length > 0 ? styles.over : styles.count}>
          {wasted.length === 0
            ? "No wasted points"
            : `${wasted.length} ${wasted.length === 1 ? "score wastes" : "scores waste"} points`}
        </span>
      </summary>

      {wasted.length > 0 && (
        <ul className={styles.wasted} aria-label="Wasted points">
          {wasted.map(({ ability, score, bonus, cheaper }) => {
            const saved = POINT_BUY_COST[score] - POINT_BUY_COST[cheaper];
            return (
              <li key={ability}>
                <strong>
                  {ability} {score}
                  {plus(bonus)}
                </strong>{" "}
                gives {formatModifier(abilityModifier(score + bonus))}, the same
                as {cheaper}
                {plus(bonus)}, which costs {saved}{" "}
                {saved === 1 ? "point" : "points"} less.
              </li>
            );
          })}
        </ul>
      )}

      {rec && (
        <>
          <p className={styles.hint}>
            The best spread for {withArticle(cls.name)} with the {bg.name}{" "}
            background{preset && ` in the ${preset} role`}, using {rec.spent} of{" "}
            {POINT_BUY_BUDGET} points:
          </p>
          <div className={styles.scroll}>
            <table className={styles.table} aria-label="Recommended scores">
              <thead>
                <tr>
                  <th scope="col">Ability</th>
                  <th scope="col">Score</th>
                  <th scope="col">Bonus</th>
                  <th scope="col">Total</th>
                  <th scope="col">Mod</th>
                  <th scope="col">Why</th>
                </tr>
              </thead>
              <tbody>
                {ABILITIES.map((ability) => {
                  const score = rec.base[ability];
                  const bonus = rec.bonuses[ability] ?? 0;
                  return (
                    <tr key={ability}>
                      <th scope="row">{ability}</th>
                      <td>{score}</td>
                      <td>{bonus ? `+${bonus}` : "\u2014"}</td>
                      <td>{score + bonus}</td>
                      <td>{formatModifier(abilityModifier(score + bonus))}</td>
                      <td className={styles.why}>
                        {reason(
                          cls,
                          preset,
                          weights[ability],
                          ability,
                          score,
                          bonus,
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <p className={styles.hint}>
            Weights for {preset ? `the ${preset} role` : withArticle(cls.name)}:{" "}
            {ABILITIES.map((a) => `${a} ${weights[a]}`).join(", ")}. The advice
            multiplies each modifier by its weight and picks the spread with the
            highest total.
          </p>
          <div className={styles.use}>
            <button
              type="button"
              className={ui.button}
              disabled={inUse}
              onClick={applyAdvice}
            >
              Use these scores
            </button>
            <p className={styles.hint}>
              {inUse
                ? "These are your scores now."
                : "Replaces your scores and your background bonuses."}
            </p>
          </div>
        </>
      )}
    </details>
  );
}
