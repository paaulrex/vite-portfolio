import { useId, useState } from "react";
import {
  LuCheck,
  LuCopy,
  LuDices,
  LuPencil,
  LuShuffle,
  LuTrash2,
} from "react-icons/lu";

import { formatModifier } from "./abilities";
import { getBg, getClass, getRace, getSpell } from "./catalog";
import {
  CHARACTER_TYPE_PRESETS,
  STEPS,
  type Character,
  type CharacterTypePreset,
} from "./character";
import { formatCoins } from "./currency";
import { PRESETS } from "./presets";
import { duplicateCharacter, firstIncompleteStep } from "./progress";
import { playableIssues, pureRandom, strictRandom } from "./random";
import styles from "./saved-characters.module.css";
import { abilityRows, derived, skillRows } from "./sheets";
import { useCharacters } from "./store";
import ui from "./ui.module.css";

export function SavedCharacters({
  onEdit,
}: {
  onEdit: (character: Character) => void;
}) {
  const { characters, save, remove } = useCharacters();
  const [preset, setPreset] = useState<CharacterTypePreset>("Tank");
  const [notice, setNotice] = useState("");

  function keep(character: Character) {
    try {
      setNotice(`Saved ${save(character).name}.`);
    } catch {
      setNotice(
        "This browser won’t let the page save. Check that it allows site data.",
      );
    }
  }

  return (
    <>
      <div className={styles.panel}>
        <div className={styles.modes}>
          <div className={styles.mode}>
            <div className={styles.row}>
              <button
                type="button"
                className={ui.button}
                onClick={() => keep(pureRandom())}
              >
                <LuShuffle aria-hidden />
                Pure random
              </button>
            </div>
            <p className={styles.note}>
              Any legal character. It may not be any good.
            </p>
          </div>

          <div className={styles.mode}>
            <div className={styles.row}>
              <select
                className={ui.select}
                aria-label="Role"
                value={preset}
                onChange={(e) =>
                  setPreset(e.target.value as CharacterTypePreset)
                }
              >
                {CHARACTER_TYPE_PRESETS.map((p) => (
                  <option key={p}>{p}</option>
                ))}
              </select>
              <button
                type="button"
                className={ui.primary}
                onClick={() => keep(strictRandom(preset))}
              >
                <LuDices aria-hidden />
                Strict random
              </button>
            </div>
            <p className={styles.note}>{PRESETS[preset].blurb}</p>
          </div>
        </div>

        <p className={styles.notice} role="status">
          {notice}
        </p>
      </div>

      {characters.length === 0 ? (
        <p className={styles.empty}>
          Nothing saved yet. Roll a character to see one here.
        </p>
      ) : (
        <ul className={styles.list}>
          {[...characters].reverse().map((c) => (
            <li key={c.id}>
              <CharacterCard
                character={c}
                onEdit={() => onEdit(c)}
                onDuplicate={() => keep(duplicateCharacter(c))}
                onDelete={() => remove(c.id)}
              />
            </li>
          ))}
        </ul>
      )}
    </>
  );
}

export function lineage(c: Character): string {
  const who = [getRace(c.raceId)?.name, getClass(c.classId)?.name]
    .filter(Boolean)
    .join(" ");
  const bg = getBg(c.backgroundId)?.name;
  return [`Level ${c.level}`, who, bg && `${bg} background`]
    .filter(Boolean)
    .join(" \u00b7 ");
}

export function CharacterCard({
  character: c,
  onEdit,
  onDuplicate,
  onDelete,
}: {
  character: Character;
  onEdit: () => void;
  onDuplicate: () => void;
  onDelete: () => void;
}) {
  const [confirming, setConfirming] = useState(false);
  const titleId = useId();
  const name = c.name.trim() || "Unnamed character";
  const next = firstIncompleteStep(c);
  const d = derived(c);
  const skills = skillRows(c)
    .filter((row) => row.source !== null)
    .map((row) => row.name);
  const spells = c.spellIds.map((id) => getSpell(id)?.name ?? id);

  return (
    <article className={styles.item} aria-labelledby={titleId}>
      <div className={styles.card}>
        <p className={next === null ? styles.done : styles.status}>
          {next === null
            ? "Complete"
            : `Next: ${STEPS.find((s) => s.id === next)?.label}`}
        </p>
        <div>
          <h3 id={titleId} className={styles.name}>
            {name}
          </h3>
          <p className={styles.meta}>{lineage(c)}</p>
        </div>

        <dl className={styles.stats}>
          <Stat label="Hit points" value={d.hitPoints} />
          <Stat label="Armor class" value={d.armorClass} />
          <Stat
            label="Speed"
            value={d.speed === undefined ? undefined : `${d.speed} ft`}
          />
          <Stat
            label="Initiative"
            value={
              d.initiative === undefined
                ? undefined
                : formatModifier(d.initiative)
            }
          />
        </dl>

        <ul className={styles.abilities} aria-label="Ability scores">
          {abilityRows(c).map(({ ability, total, modifier }) => (
            <li key={ability}>
              <span className={styles.abilityName}>{ability}</span>
              <span className={styles.score}>{total ?? "\u2014"}</span>
              <span className={styles.modifier}>
                {modifier === undefined ? "" : formatModifier(modifier)}
              </span>
            </li>
          ))}
        </ul>

        <dl className={styles.picks}>
          <div>
            <dt>Skills</dt>
            <dd>{skills.join(", ") || "None yet"}</dd>
          </div>
          {spells.length > 0 && (
            <div>
              <dt>Spells</dt>
              <dd>{spells.join(", ")}</dd>
            </div>
          )}
          <div>
            <dt>Purse</dt>
            <dd>{formatCoins(c.walletCp)}</dd>
          </div>
        </dl>

        <RoleCheck character={c} complete={next === null} />

        <div className={styles.actions}>
          {!confirming && (
            <>
              <button type="button" className={ui.button} onClick={onEdit}>
                <LuPencil aria-hidden />
                Edit
              </button>
              <button type="button" className={ui.button} onClick={onDuplicate}>
                <LuCopy aria-hidden />
                Duplicate
              </button>
            </>
          )}
          <button
            type="button"
            className={ui.button}
            onClick={() => setConfirming(!confirming)}
          >
            {confirming ? (
              "Cancel"
            ) : (
              <>
                <LuTrash2 aria-hidden />
                Delete
              </>
            )}
          </button>
          {confirming && (
            <button type="button" className={ui.primary} onClick={onDelete}>
              Delete for good
            </button>
          )}
        </div>
      </div>

      <div className={styles.json}>
        <p className={styles.jsonLabel}>Stored JSON</p>
        <pre
          className={styles.code}
          tabIndex={0}
          role="region"
          aria-label={`${name} as stored JSON`}
        >
          {JSON.stringify(c, null, 2)}
        </pre>
      </div>
    </article>
  );
}

function Stat({
  label,
  value,
}: {
  label: string;
  value: number | string | undefined;
}) {
  return (
    <div>
      <dt>{label}</dt>
      <dd>{value ?? "\u2014"}</dd>
    </div>
  );
}

function RoleCheck({
  character,
  complete,
}: {
  character: Character;
  complete: boolean;
}) {
  const preset = character.characterTypePresetChoice;
  if (preset === null || !complete) return null;

  const issues = playableIssues(character, preset);
  if (issues.length === 0) {
    return (
      <p className={styles.plays}>
        <LuCheck aria-hidden />
        Plays the {preset} role
      </p>
    );
  }
  return (
    <div className={styles.issues}>
      <p>Built for the {preset} role, but:</p>
      <ul>
        {issues.map((issue) => (
          <li key={issue}>{issue}</li>
        ))}
      </ul>
    </div>
  );
}
