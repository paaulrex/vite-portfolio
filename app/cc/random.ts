/** Two ways to roll a whole character. Both drive the wizard's own setters, so every
 * dependent field, the wallet included, moves the way it does when a person clicks. */
import {
  ABILITIES,
  abilityModifier,
  finalScores,
  POINT_BUY_BUDGET,
  POINT_BUY_MAX,
  POINT_BUY_MIN,
  pointBuySpent,
  rollAbilityPool,
  STD_ARR,
} from "./abilities";
import {
  armorProficient,
  catalog,
  classSkillOptions,
  equipmentInGroup,
  expertiseCounts,
  getBg,
  getClass,
  spellBudget,
  spellOptions,
  weaponProficient,
  type Background,
  type CharacterClass,
  type EquipmentOption,
  type SpellTag,
} from "./catalog";
import {
  createDraft,
  STEPS,
  type Ability,
  type AbilityMethod,
  type AbilityScores,
  type Character,
  type CharacterTypePreset,
} from "./character";
import {
  bonusPlacements,
  cheaperScore,
  presetOptions,
  presetWeight,
  recommend,
} from "./optimizer";
import { PRESETS } from "./presets";
import {
  completeStep,
  isStepApplicable,
  setAbilityMethod,
  setAbilityScore,
  setBackground,
  setCharacterTypePresetChoice,
  setClass,
  setEquipmentChoice,
  setFightingStyle,
  setName,
  setOriginBonuses,
  setRace,
  setRolledPool,
  setSizeChoice,
  setToolChoice,
  toggleExpertise,
  toggleSkill,
  toggleSpell,
} from "./progress";

/** Returns a number in [0, 1), like Math.random. Tests pass a seeded one. */
export type Rng = () => number;

const pick = <T>(rng: Rng, items: readonly T[]): T =>
  items[Math.floor(rng() * items.length)];

/** Up to `count` different items, in random order. */
function sample<T>(rng: Rng, items: readonly T[], count: number): T[] {
  const pool = [...items];
  const length = Math.min(count, pool.length);
  return Array.from({ length }, () => {
    return pool.splice(Math.floor(rng() * pool.length), 1)[0];
  });
}

/** `count` items, taking from the ones `liked` before the rest. */
function preferring<T>(
  rng: Rng,
  items: readonly T[],
  liked: (item: T) => boolean,
  count: number,
): T[] {
  const first = sample(rng, items.filter(liked), count);
  const rest = items.filter((item) => !liked(item));
  return [...first, ...sample(rng, rest, count - first.length)];
}

/** The primary ability a preset leans on most. Strict random raises it, and a
 * playable character has it at 16 or more. */
export function keyAbility(
  cls: CharacterClass,
  preset: CharacterTypePreset,
): Ability {
  const weights = presetWeight(cls, preset);
  return cls.primaryAbilities.reduce((best, ab) =>
    weights[ab] > weights[best] ? ab : best,
  );
}

/** Gear a class can use: a weapon, and no armor or weapon it isn't trained in. */
function gearFits(cls: CharacterClass, option: EquipmentOption): boolean {
  const ids = option.grants.map((grant) => grant.itemId);
  const items = catalog.equipment.filter((eq) => ids.includes(eq.id));
  const trained = items.every(
    (item) =>
      (!item.weapon || weaponProficient(cls, item.weapon)) &&
      (!item.armor || armorProficient(cls, item.armor)),
  );
  return trained && items.some((item) => item.weapon);
}

function start(
  rng: Rng,
  label: string,
  cls: CharacterClass,
  bg: Background,
  gear: EquipmentOption,
): Character {
  const race = pick(rng, catalog.races);
  let c = setName(createDraft(), `${label} ${race.name} ${cls.name}`);
  c = setSizeChoice(setRace(c, race.id), pick(rng, race.sizes));
  c = setClass(c, cls.id);
  if (cls.fightingStyleAt === 1) {
    c = setFightingStyle(c, pick(rng, cls.fightingStyles).id);
  }
  c = setBackground(c, bg.id);
  if (bg.tool.choosableFrom !== null) {
    const tools = equipmentInGroup(bg.tool.choosableFrom);
    c = setToolChoice(c, pick(rng, tools).id);
  }
  c = setEquipmentChoice(c, "class", gear.key);
  const bgGear = pick(rng, bg.startingEquipment);
  return setEquipmentChoice(c, "background", bgGear.key);
}

function assign(c: Character, scores: Partial<AbilityScores>): Character {
  return ABILITIES.reduce(
    (next, ab) => setAbilityScore(next, ab, scores[ab]),
    c,
  );
}

/** Skill picks, then expertise, taking `liked` skills first. */
function skills(
  rng: Rng,
  c: Character,
  cls: CharacterClass,
  bg: Background,
  liked: readonly string[],
): Character {
  const isLiked = (id: string) => liked.includes(id);
  const { count } = cls.skillChoices;
  const picks = preferring(rng, classSkillOptions(cls, bg), isLiked, count);
  c = picks.reduce((next, id) => toggleSkill(next, id, count), c);

  const want = expertiseCounts(cls, c.level);
  const known = [...c.proficientSkillIds, ...bg.skillIds];
  const experts = preferring(rng, known, isLiked, want);
  return experts.reduce((next, id) => toggleExpertise(next, id, want), c);
}

/** Cantrips and level 1 spells, filling the budget with `tags` spells first. */
function spells(
  rng: Rng,
  c: Character,
  cls: CharacterClass,
  bg: Background,
  tags: readonly SpellTag[],
): Character {
  const options = spellOptions(cls, bg);
  const budget = spellBudget(cls, bg);
  const tagged = (spell: (typeof options)[number]) =>
    spell.tags.some((tag) => tags.includes(tag));

  const chosen = [0, 1].flatMap((level) => {
    const atLevel = options.filter((spell) => spell.level === level);
    const room = level === 0 ? budget.cantrips : budget.prepared;
    return preferring(rng, atLevel, tagged, room);
  });
  return chosen.reduce((next, spell) => toggleSpell(next, spell.id), c);
}

/** Marks every step done, as if the person clicked through the whole wizard. */
const finish = (c: Character) =>
  STEPS.reduce(
    (next, { id }) =>
      isStepApplicable(id, next) ? completeStep(next, id) : next,
    c,
  );

/** A uniformly random legal point-buy spread: six draws from 8-15, drawn
 * again until they fit the budget, so every legal spread is equally likely. */
export function randomPointBuy(rng: Rng): AbilityScores {
  const span = POINT_BUY_MAX - POINT_BUY_MIN + 1;
  for (;;) {
    const base = Object.fromEntries(
      ABILITIES.map((ab) => [ab, POINT_BUY_MIN + Math.floor(rng() * span)]),
    ) as AbilityScores;
    if (pointBuySpent(base) <= POINT_BUY_BUDGET) return base;
  }
}

const METHODS: readonly AbilityMethod[] = ["standard", "pointbuy", "roll"];

/** Legal, but not necessarily any good: every choice is drawn from what the rules
 * allow, the ability method included. */
export function pureRandom(rng: Rng = Math.random): Character {
  const cls = pick(rng, catalog.classes);
  const bg = pick(rng, catalog.backgrounds);
  const gear = pick(rng, cls.startingEquipment);
  const method = pick(rng, METHODS);

  let c = setAbilityMethod(start(rng, "Random", cls, bg, gear), method);
  if (method === "pointbuy") {
    c = assign(c, randomPointBuy(rng));
    const presets = [null, ...presetOptions(cls)];
    c = setCharacterTypePresetChoice(c, pick(rng, presets));
  } else {
    if (method === "roll") c = setRolledPool(c, rollAbilityPool(rng));
    const pool = method === "standard" ? STD_ARR : c.abilities.rolled;
    const dealt = sample(rng, pool, ABILITIES.length);
    c = assign(c, Object.fromEntries(ABILITIES.map((ab, i) => [ab, dealt[i]])));
  }
  c = setOriginBonuses(c, pick(rng, bonusPlacements(bg.abilityOptions)));

  return finish(spells(rng, skills(rng, c, cls, bg, []), cls, bg, []));
}

/** Legal and playable as `preset`: a class with the role, a background that
 * raises its key ability, the optimizer's spread, and fitting skills, spells and gear. */
export function strictRandom(
  preset: CharacterTypePreset,
  rng: Rng = Math.random,
): Character {
  const cls = pick(
    rng,
    catalog.classes.filter((k) => k.roles.includes(preset)),
  );
  const key = keyAbility(cls, preset);
  const bg = pick(
    rng,
    catalog.backgrounds.filter((b) => b.abilityOptions.includes(key)),
  );
  const gear = pick(
    rng,
    cls.startingEquipment.filter((o) => gearFits(cls, o)),
  );

  const best = recommend(presetWeight(cls, preset), bg.abilityOptions);
  if (best === null) throw new Error(`${bg.name} offers no ability bonuses`);

  let c = setAbilityMethod(start(rng, preset, cls, bg, gear), "pointbuy");
  c = setOriginBonuses(assign(c, best.base), best.bonuses);
  c = setCharacterTypePresetChoice(c, preset);

  const { skills: liked, spellTags } = PRESETS[preset];
  return finish(
    spells(rng, skills(rng, c, cls, bg, liked), cls, bg, spellTags),
  );
}

/** True when `chosen` holds as many of `wanted` as there was room for. */
const leansToward = (chosen: string[], wanted: string[], room: number) =>
  chosen.filter((id) => wanted.includes(id)).length ===
  Math.min(room, wanted.length);

/** Why `c` doesn't play as `preset`, one reason per broken rule. Empty means playable. */
export function playableIssues(
  c: Character,
  preset: CharacterTypePreset,
): string[] {
  const cls = getClass(c.classId);
  const bg = getBg(c.backgroundId);
  if (!cls || !bg) return ["Choose a class and a background."];

  const issues: string[] = [];
  const { method, base, originBonuses } = c.abilities;
  const totals = finalScores(base, originBonuses);
  const weights = presetWeight(cls, preset);
  const best = recommend(weights, bg.abilityOptions);
  const key = keyAbility(cls, preset);
  const value = ABILITIES.reduce((sum, ab) => {
    return sum + weights[ab] * abilityModifier(totals[ab] ?? POINT_BUY_MIN);
  }, 0);

  if (!cls.roles.includes(preset)) {
    issues.push(`A ${cls.name} doesn’t play the ${preset} role.`);
  }
  if (!bg.abilityOptions.includes(key)) {
    issues.push(`${bg.name} can’t raise ${key}.`);
  }
  if (method !== "pointbuy" || best === null || value !== best.value) {
    issues.push(`The scores aren’t the best point-buy spread for a ${preset}.`);
  }
  const wasted = ABILITIES.filter(
    (ab) => cheaperScore(base[ab] ?? 0, originBonuses[ab] ?? 0) !== null,
  );
  if (wasted.length > 0) {
    issues.push(`Points are wasted on ${wasted.join(", ")}.`);
  }
  if ((totals[key] ?? 0) < 16) {
    issues.push(`${key} is below 16.`);
  }
  if (abilityModifier(totals.CON ?? 0) < 1) {
    issues.push("The CON modifier isn’t positive.");
  }

  const { skills: liked, spellTags } = PRESETS[preset];
  const skillsWanted = classSkillOptions(cls, bg).filter((id) =>
    liked.includes(id),
  );
  if (
    !leansToward(c.proficientSkillIds, skillsWanted, cls.skillChoices.count)
  ) {
    issues.push(`The skills skip some a ${preset} wants.`);
  }

  const budget = spellBudget(cls, bg);
  for (const level of [0, 1]) {
    const wanted = spellOptions(cls, bg)
      .filter((s) => s.level === level)
      .filter((s) => s.tags.some((tag) => spellTags.includes(tag)))
      .map((s) => s.id);
    const room = level === 0 ? budget.cantrips : budget.prepared;
    if (!leansToward(c.spellIds, wanted, room)) {
      const kind = level === 0 ? "cantrips" : "spells";
      issues.push(`The ${kind} skip some a ${preset} wants.`);
    }
  }

  const gear = c.equipmentChoice.class;
  if (gear === null || !gearFits(cls, gear)) {
    issues.push(`The starting gear doesn’t suit a ${cls.name}’s training.`);
  }
  return issues;
}
