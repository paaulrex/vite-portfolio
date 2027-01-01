import type { Ability, AbilityScores, CharacterTypePreset } from "./character";

export type CasterType = "NONE" | "FULL" | "HALF" | "PACT";

export const SIZES = ["Small", "Medium"] as const;
export type Size = (typeof SIZES)[number];

export type Table = { columns: string[]; rows: (string | number)[][] };

export type Trait = { name: string; desc: string };

export type Race = {
  id: string;
  name: string;
  summary: string;
  sizes: Size[];
  heightHints: Partial<Record<Size, string>>;
  speed: number;
  darkvisionFt: number | null;
  traits: Trait[];
};

export type FightingStyle = { id: string; name: string; note: string };
export type ClassFeature = Trait & { level: number };

export type ArmorKind = "light" | "medium" | "heavy" | "shield";

export type WeaponTraining = { simple: boolean; martial: boolean | string[] };

export type CharacterClass = {
  id: string;
  name: string;
  summary: string;
  hitDie: number;
  primaryAbilities: Ability[];
  savingThrows: Ability[];
  roles: CharacterTypePreset[];
  fightingStyleAt: number | null;
  fightingStyles: FightingStyle[];
  features: ClassFeature[];
  progression: Table;
  proficiencies: { armor: ArmorKind[]; weapons: WeaponTraining };
  skillChoices: { count: number; from: string[] | "any" };
  expertiseAt: number | null;
  casterType: CasterType;
  spellcastingAbility: Ability | null;
  spellCounts: { cantrips: number; prepared: number };
  spellSlots: number;
  startingEquipment: EquipmentOption[];
};

export type Background = {
  id: string;
  name: string;
  summary: string;
  skillIds: string[];
  abilityOptions: Ability[];
  featId: string;
  initiateClassIds: string[];
  tool: EquipmentGrant;
  startingEquipment: EquipmentOption[];
};

export type Equipment = {
  id: string;
  name: string;
  category: "weapon" | "armor" | "gear";
  group?: string;
  desc: string;
  costCp: number;
  armor?: {
    kind: ArmorKind;
    base: number;
    addDex: boolean;
    capDex: number | null;
    stealthDisadvantage: boolean;
  };
  weapon?: {
    damage: string;
    damageType: string;
    martial: boolean;
    properties: string[];
  };
};

export type SpellTag = "damage" | "defense" | "healing" | "utility";

export type Spell = {
  id: string;
  name: string;
  level: number;
  school: string;
  classIds: string[];
  tags: SpellTag[];
  desc: string;
  concentration: boolean;
  ritual: boolean;
  castingTime: string;
  range: string;
  duration: string;
  components: string;
  attack?: { save: Ability | null; damage: string; damageType: string };
};

export type Skill = {
  id: string;
  name: string;
  ability: Ability;
  desc: string;
};

export type Feat = {
  id: string;
  name: string;
  category: "origin" | "general";
  prerequisite: string | null;
  spellList: string | null;
  desc: string;
};

export type Monster = {
  id: string;
  name: string;
  summary: string;
  size: "Tiny" | "Small" | "Medium" | "Large" | "Huge";
  kind: string;
  challenge: string;
  xp: number;
  proficiencyBonus: number;
  ac: number;
  acNote: string | null;
  hp: number;
  hitDice: string;
  speed: string;
  abilities: AbilityScores;
  abilityTable: Table;
  skills: string | null;
  senses: string;
  languages: string;
  traits: Trait[];
  actions: Trait[];
};

export type MagicItem = {
  id: string;
  name: string;
  kind: string;
  rarity: "Common" | "Uncommon" | "Rare" | "Very Rare";
  attunement: boolean;
  desc: string;
};

export type Condition = {
  id: string;
  name: string;
  summary: string;
  effects: string[];
};

export type EquipmentGrant = {
  text: string;
  quantity: number;
  itemId: string | null;
  choosableFrom: string | null;
};

export type EquipmentOption = {
  key: string;
  label: string;
  grants: EquipmentGrant[];
  goldCp: number;
};

export type EquipmentPick = EquipmentOption;

export type Catalog = {
  skills: Skill[];
  races: Race[];
  classes: CharacterClass[];
  backgrounds: Background[];
  spells: Spell[];
  equipment: Equipment[];
  feats: Feat[];
  monsters: Monster[];
  magicItems: MagicItem[];
  conditions: Condition[];
};

export const catalog: Catalog = {
  skills: [],
  races: [],
  classes: [],
  backgrounds: [],
  spells: [],
  equipment: [],
  feats: [],
  monsters: [],
  magicItems: [],
  conditions: [],
};

export function seedCatalog(next: Catalog): void {
  Object.assign(catalog, next);
}

export const getRace = (id: string | null) =>
  catalog.races.find((race) => race.id === id);
export const getClass = (id: string | null) =>
  catalog.classes.find((cls) => cls.id === id);
export const getBg = (id: string | null) =>
  catalog.backgrounds.find((bg) => bg.id === id);
export const getSkill = (id: string) =>
  catalog.skills.find((skill) => skill.id === id);
export const getSpell = (id: string) =>
  catalog.spells.find((spell) => spell.id === id);
export const getFeat = (id: string) =>
  catalog.feats.find((feat) => feat.id === id);
export const getEquipment = (id: string) =>
  catalog.equipment.find((eq) => eq.id === id);
export const purchaseableEquipment = () =>
  catalog.equipment.filter((eq) => eq.costCp > 0);
export const equipmentInGroup = (group: string) =>
  catalog.equipment.filter((eq) => eq.group === group);

export function weaponProficient(
  cls: CharacterClass,
  weapon: NonNullable<Equipment["weapon"]>,
): boolean {
  const { simple, martial } = cls.proficiencies.weapons;
  if (!weapon.martial) return simple;
  return Array.isArray(martial)
    ? martial.some((prop) => weapon.properties.includes(prop))
    : martial;
}

export const armorProficient = (
  cls: CharacterClass,
  armor: NonNullable<Equipment["armor"]>,
) => cls.proficiencies.armor.includes(armor.kind);

export function classSkillOptions(
  cls: CharacterClass,
  background: Background | undefined,
): string[] {
  const pool =
    cls.skillChoices.from === "any"
      ? catalog.skills.map((skill) => skill.id)
      : cls.skillChoices.from;
  const granted = background?.skillIds ?? [];
  return pool.filter((id) => !granted.includes(id));
}

const MAX_SPELL_LEVEL_AT_1 = 1;

export function spellLists(
  cls: CharacterClass | undefined,
  bg: Background | undefined,
): string[] {
  const lists = cls && cls.casterType !== "NONE" ? [cls.id] : [];
  for (const id of bg?.initiateClassIds ?? []) {
    if (!lists.includes(id)) lists.push(id);
  }
  return lists;
}

export function spellOptions(
  cls: CharacterClass | undefined,
  bg: Background | undefined,
): Spell[] {
  const lists = spellLists(cls, bg);
  if (lists.length === 0) return [];
  return catalog.spells.filter(
    (spell) =>
      spell.level <= MAX_SPELL_LEVEL_AT_1 &&
      spell.classIds.some((id) => lists.includes(id)),
  );
}

export function spellBudget(
  cls: CharacterClass | undefined,
  bg: Background | undefined,
): { cantrips: number; prepared: number } {
  const own =
    cls && cls.casterType !== "NONE"
      ? cls.spellCounts
      : { cantrips: 0, prepared: 0 };
  const initiates = bg?.initiateClassIds.length ?? 0;
  return {
    cantrips: own.cantrips + initiates * 2,
    prepared: own.prepared + initiates,
  };
}

export const EXPERTISE_PICKS = 2;

export function expertiseCounts(
  cls: CharacterClass | undefined,
  level: number,
): number {
  if (!cls || cls.expertiseAt === null || level < cls.expertiseAt) return 0;
  return EXPERTISE_PICKS;
}
