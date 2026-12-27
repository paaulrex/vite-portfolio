import { useEffect, useId, useRef, useState, type ReactElement } from "react";
import { LuArrowLeft, LuArrowRight, LuCheck, LuPlus } from "react-icons/lu";

import { createDraft, STEPS, type Character, type StepId } from "./character";
import styles from "./creator.module.css";
import {
  completeStep,
  firstIncompleteStep,
  isStepApplicable,
  isStepReachable,
  isStepValid,
  nextStep,
  prevStep,
} from "./progress";
import { lineage } from "./saved-characters";
import {
  BackgroundStep,
  ClassStep,
  EquipmentStep,
  NameStep,
  RaceStep,
  SkillsStep,
  SpellsStep,
  type StepProps,
} from "./steps";
import { useCharacters } from "./store";
import ui from "./ui.module.css";
import { AttributeStep } from "./attributes";

const PANELS: Record<StepId, (props: StepProps) => ReactElement> = {
  name: NameStep,
  race: RaceStep,
  class: ClassStep,
  background: BackgroundStep,
  equipment: EquipmentStep,
  attributes: AttributeStep,
  skills: SkillsStep,
  spells: SpellsStep,
};

export function Creator({ start }: { start?: Character }) {
  const { characters, save } = useCharacters();
  const [draft, setDraft] = useState(() => start ?? createDraft());
  const [step, setStep] = useState<StepId>(
    () => (start && firstIncompleteStep(start)) ?? "name",
  );
  const [notice, setNotice] = useState("");
  const headingId = useId();
  const heading = useRef<HTMLHeadingElement>(null);
  const moved = useRef(start !== undefined);

  useEffect(() => {
    if (moved.current) heading.current?.focus();
  }, [step, draft.id]);

  const next = nextStep(draft, step);
  const prev = prevStep(draft, step);
  const Panel = PANELS[step];
  const saved = characters.some((c) => c.id === draft.id);

  function go(to: StepId) {
    moved.current = true;
    setStep(to);
  }

  function startOver(message = "") {
    moved.current = true;
    setDraft(createDraft());
    setStep("name");
    setNotice(message);
  }

  function keep(c: Character): Character | null {
    try {
      const kept = save(c);
      setNotice("");
      return kept;
    } catch {
      setNotice(
        "This browser won’t let the page save. Check that it allows site data.",
      );
      return null;
    }
  }

  function onContinue() {
    const done = completeStep(draft, step);
    const kept = keep(done);
    if (next !== null) {
      setDraft(kept ?? done);
      go(next);
    } else if (kept !== null) {
      startOver(`Saved ${kept.name}. Find it under Saved characters.`);
    }
  }

  return (
    <div className={styles.creator}>
      <div className={styles.head}>
        <div>
          <p className={styles.name}>{draft.name.trim() || "New character"}</p>
          <p className={styles.meta}>{lineage(draft)}</p>
        </div>
        {saved && (
          <button
            type="button"
            className={ui.button}
            onClick={() => startOver()}
          >
            <LuPlus aria-hidden />
            New character
          </button>
        )}
      </div>

      <ol className={styles.steps} aria-label="Steps">
        {STEPS.filter(({ id }) => isStepApplicable(id, draft)).map(
          ({ id, label }, i) => {
            const done =
              draft.completedSteps.includes(id) && isStepValid(id, draft);
            return (
              <li key={id}>
                <button
                  type="button"
                  className={styles.step}
                  aria-current={id === step ? "step" : undefined}
                  disabled={id !== step && !isStepReachable(id, draft)}
                  onClick={() => go(id)}
                >
                  <span className={done ? styles.done : styles.number}>
                    {done ? <LuCheck aria-hidden /> : i + 1}
                  </span>
                  {label}
                  {done && <span className={styles.hidden}> (done)</span>}
                </button>
              </li>
            );
          },
        )}
      </ol>

      <section className={styles.body} aria-labelledby={headingId}>
        <h3 id={headingId} ref={heading} tabIndex={-1} className={styles.title}>
          {STEPS.find((s) => s.id === step)?.label}
        </h3>
        <Panel character={draft} onChange={setDraft} />
      </section>

      <div className={styles.foot}>
        <button
          type="button"
          className={ui.button}
          disabled={prev === null}
          onClick={() => prev && go(prev)}
        >
          <LuArrowLeft aria-hidden />
          Back
        </button>
        <button
          type="button"
          className={ui.primary}
          disabled={!isStepValid(step, draft)}
          onClick={onContinue}
        >
          {next === null ? "Finish" : "Continue"}
          <LuArrowRight aria-hidden />
        </button>
      </div>
      <p className={styles.notice} role="status">
        {notice}
      </p>
    </div>
  );
}
