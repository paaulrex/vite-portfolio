import type { Ability, AbilityScores, Character } from "./character";
import {
  ABILITIES,
  abilityModifier,
  finalScores,
  formatModifier,
  proficiencyBonus,
} from "./abilities";
import {
  catalog,
  getBg,
  getClass,
  getEquipment,
  getRace,
  getSkill,
  getSpell,
  weaponProficient,
  type Equipment,
} from "./catalog";

export function firstName(name?: string | null): string {
  return name?.trim().split(/\s+/)[0] ?? "";
}

export type AbilityRow = {
  ability: Ability;
  assigned?: number;
  origin: number;
  total?: number;
  modifier?: number;
};

export type SkillRow = {
  id: string;
  name: string;
  ability: Ability;
  source: SkillSource;
  abilityMod?: number;
  bonus?: number;
  math: string;
  stealthDisadvantage: boolean;
};

export function abilityRows(c: Character): AbilityRow[] {
  const totals = finalScores(c.abilities.base, c.abilities.originBonuses);
  return ABILITIES.map((ability) => {
    const total = totals[ability];
    return {
      ability,
      assigned: c.abilities.base[ability],
      origin: c.abilities.originBonuses[ability] ?? 0,
      total,
      modifier: total === undefined ? undefined : abilityModifier(total),
    };
  });
}

/** Skills Section */

export type SkillSource = {
  kind: "pick" | "background";
  label: string;
  expert: boolean;
} | null;

export function skillSource(c: Character, skillId: string): SkillSource {
  const expert = c.expertiseIds.includes(skillId);

  if (c.proficientSkillIds.includes(skillId)) {
    return {
      kind: "pick",
      label: `${getClass(c.classId)?.name ?? "Class"} pick`,
      expert,
    };
  }
  const background = getBg(c.backgroundId);
  if (background?.skillIds.includes(skillId)) {
    return { kind: "background", label: background.name, expert };
  }
  return null;
}

export const isSkillProficient = (c: Character, skillId: string) =>
  skillSource(c, skillId) !== null;

export function skillModifier(
  c: Character,
  skillId: string,
): number | undefined {
  const skill = getSkill(skillId);
  if (!skill) return undefined;

  const score = finalScores(c.abilities.base, c.abilities.originBonuses)[
    skill.ability
  ];
  if (score === undefined) return undefined;

  const source = skillSource(c, skillId);
  const multiplier = source ? (source.expert ? 2 : 1) : 0;
  return abilityModifier(score) + proficiencyBonus(c.level) * multiplier;
}

export function skillRows(c: Character): SkillRow[] {
  const totals = finalScores(c.abilities.base, c.abilities.originBonuses);
  const pb = proficiencyBonus(c.level);
  const stealthPenalty = armorStealthDisadvantage(c);

  return catalog.skills.map((skill) => {
    const score = totals[skill.ability];
    const source = skillSource(c, skill.id);
    const multiplier = source ? (source.expert ? 2 : 1) : 0;
    const abilityMod = score === undefined ? undefined : abilityModifier(score);
    const bonus =
      abilityMod === undefined ? undefined : abilityMod + pb * multiplier;

    const math =
      abilityMod === undefined
        ? "\u2014"
        : multiplier === 0
          ? formatModifier(abilityMod)
          : `${formatModifier(abilityMod)} ${formatModifier(pb * multiplier)}`;

    return {
      id: skill.id,
      name: skill.name,
      ability: skill.ability,
      source,
      abilityMod,
      bonus,
      math,
      stealthDisadvantage: skill.id === "stealth" && stealthPenalty !== null,
    };
  });
}

export const startingCp = (c: Character) =>
  (c.equipmentChoice.class?.goldCp ?? 0) +
  (c.equipmentChoice.background?.goldCp ?? 0);

export function spentCp(c: Character): number {
  return c.purchasedItemIds.reduce(
    (sum, id) => sum + (getEquipment(id)?.costCp ?? 0),
    0,
  );
}

export const purseCp = (c: Character) => c.walletCp;

/** Granted by the chosen option, expanded by qty, plus anything bought */
export function ownedItemIds(c: Character): string[] {
  const granted = (["class", "background"] as const).flatMap((source) =>
    (c.equipmentChoice[source]?.grants ?? []).flatMap((grant) =>
      grant.itemId === null
        ? []
        : (Array(grant.quantity).fill(grant.itemId) as string[]),
    ),
  );
  return [...granted, ...c.purchasedItemIds];
}

export function armorStealthDisadvantage(c: Character): string | null {
  for (const id of ownedItemIds(c)) {
    const item = catalog.equipment.find((eq) => eq.id === id);
    if (item?.armor?.stealthDisadvantage) return item.name;
  }
  return null;
}

/** Classes that defend well in no armor: 10 + DEX + this ability, and whether a
 * shield still adds to it. */
const UNARMORED: Partial<
  Record<string, { ability: Ability; shield: boolean }>
> = {
  vanguard: { ability: "CON", shield: true },
  adept: { ability: "WIS", shield: false },
};

/** The best Armor Class (AC) the character's gear allows. It tries no armor,
 * each armor it owns, and its class's unarmored defense, then adds a shield
 * where one is allowed, and 1 in armor for the Bulwark style. */
function armorClass(
  c: Character,
  totals: Partial<AbilityScores>,
  dexMod: number,
): number {
  const owned = ownedItemIds(c).flatMap((id) => getEquipment(id)?.armor ?? []);
  const shield = Math.max(
    0,
    ...owned.filter((a) => a.kind === "shield").map((a) => a.base),
  );
  const bulwark = c.fightingStyleId === "bulwark" ? 1 : 0;

  const options = [{ ac: 10 + dexMod, shield: true }];
  for (const armor of owned) {
    if (armor.kind === "shield") continue;
    const dex = !armor.addDex
      ? 0
      : armor.capDex === null
        ? dexMod
        : Math.min(dexMod, armor.capDex);
    options.push({ ac: armor.base + dex + bulwark, shield: true });
  }

  const unarmored = c.classId ? UNARMORED[c.classId] : undefined;
  const score = unarmored && totals[unarmored.ability];
  if (unarmored && score !== undefined) {
    options.push({
      ac: 10 + dexMod + abilityModifier(score),
      shield: unarmored.shield,
    });
  }
  return Math.max(...options.map((o) => o.ac + (o.shield ? shield : 0)));
}

export type SavingThrow = {
  ability: Ability;
  modifier: number;
  proficient: boolean;
};

export type Derived = {
  proficiencyBonus: number;
  initiative?: number;
  speed?: number;
  size?: string;
  hitPoints?: number;
  armorClass?: number;
  passivePerception?: number;
  savingThrows: SavingThrow[];
};

export function derived(c: Character): Derived {
  const pb = proficiencyBonus(c.level);
  const totals = finalScores(c.abilities.base, c.abilities.originBonuses);
  const race = getRace(c.raceId);
  const cls = getClass(c.classId);

  const dexMod =
    totals.DEX === undefined ? undefined : abilityModifier(totals.DEX);
  const conMod =
    totals.CON === undefined ? undefined : abilityModifier(totals.CON);
  const perception = skillModifier(c, "perception");
  const proficientSaves = cls?.savingThrows ?? [];

  return {
    proficiencyBonus: pb,
    initiative: dexMod,
    speed: race?.speed,
    size: race ? (c.sizeChoice ?? race.sizes[0]) : undefined,
    hitPoints: cls && conMod !== undefined ? cls.hitDie + conMod : undefined,
    armorClass:
      dexMod === undefined ? undefined : armorClass(c, totals, dexMod),
    passivePerception: perception === undefined ? undefined : 10 + perception,
    savingThrows: ABILITIES.flatMap((ability) => {
      const score = totals[ability];
      if (score === undefined) return [];
      const proficient = proficientSaves.includes(ability);
      return [
        {
          ability,
          proficient,
          modifier: abilityModifier(score) + (proficient ? pb : 0),
        },
      ];
    }),
  };
}

/** Spells */

function spellcastingAbility(c: Character): Ability | undefined {
  const own = getClass(c.classId)?.spellcastingAbility;
  if (own) return own;

  const initiate = getBg(c.backgroundId)?.initiateClassIds[0] ?? null;
  return getClass(initiate)?.spellcastingAbility ?? undefined;
}

export type SpellDerived = {
  ability?: Ability;
  abilityModifier?: number;
  saveDC?: number;
  attackBonus?: number;
  slots: number;
};

export function spellDerived(c: Character): SpellDerived {
  const cls = getClass(c.classId);
  const slots = cls?.casterType === "NONE" ? 0 : (cls?.spellSlots ?? 0);
  const ability = spellcastingAbility(c);
  if (!ability) return { slots };

  const score = finalScores(c.abilities.base, c.abilities.originBonuses)[
    ability
  ];
  if (score === undefined) return { ability, slots };

  const pb = proficiencyBonus(c.level);
  const modifier = abilityModifier(score);
  return {
    ability,
    abilityModifier: modifier,
    saveDC: 8 + pb + modifier,
    attackBonus: pb + modifier,
    slots,
  };
}

/** Attacks and spellcasting */

export type AttackRow = {
  id: string;
  name: string;
  bonus: string;
  damage: string;
};

function wpnProf(
  c: Character,
  weapon: NonNullable<Equipment["weapon"]>,
): boolean {
  const cls = getClass(c.classId);
  return cls ? weaponProficient(cls, weapon) : false;
}

const withModifier = (dice: string, modifier: number) =>
  modifier === 0
    ? dice
    : `${dice}${modifier < 0 ? "\u2212" : "+"}${Math.abs(modifier)}`;

/** One row per wpn owned, then each damaging cantrip. Finesse takes the better STR and DEX,
 * Ammo takes DEX, everything else (thrown wpns too) STR. */
export function attackRows(c: Character): AttackRow[] {
  const totals = finalScores(c.abilities.base, c.abilities.originBonuses);
  const str =
    totals.STR === undefined ? undefined : abilityModifier(totals.STR);
  const dex =
    totals.DEX === undefined ? undefined : abilityModifier(totals.DEX);
  const pb = proficiencyBonus(c.level);
  const rows: AttackRow[] = [];

  for (const id of new Set(ownedItemIds(c))) {
    const item = getEquipment(id);
    const weapon = item?.weapon;
    if (!item || !weapon) continue;

    const ranged = weapon.properties.includes("Ammunition");
    const finesse = weapon.properties.includes("Finesse");
    const ability =
      finesse && str !== undefined && dex !== undefined
        ? Math.max(str, dex)
        : ranged
          ? dex
          : str;
    const archery = ranged && c.fightingStyleId === "archery" ? 2 : 0;
    const bonus =
      ability === undefined
        ? undefined
        : ability + (wpnProf(c, weapon) ? pb : 0) + archery;

    rows.push({
      id,
      name: item.name,
      bonus: bonus === undefined ? "" : formatModifier(bonus),
      damage: `${ability === undefined ? weapon.damage : withModifier(weapon.damage, ability)} ${weapon.damageType}`,
    });
  }

  const magic = spellDerived(c);
  for (const spell of c.spellIds.flatMap((i) => getSpell(i) ?? [])) {
    if (spell.level !== 0 || !spell.attack) continue;
    const { save, damage, damageType } = spell.attack;
    const bonus = save
      ? magic.saveDC === undefined
        ? ""
        : `DC ${magic.saveDC} ${save.charAt(0)}${save.slice(1).toLowerCase()}`
      : magic.attackBonus === undefined
        ? ""
        : formatModifier(magic.attackBonus);
    rows.push({
      id: spell.id,
      name: spell.name,
      bonus,
      damage: `${damage} ${damageType}`.trim(),
    });
  }

  return rows;
}
