import {
  ABILITIES,
  abilityModifier,
  formatModifier,
  proficiencyBonus,
} from "./abilities";
import type { Ability } from "./character";
import type {
  ArmorKind,
  Background,
  CasterType,
  Catalog,
  CharacterClass,
  ClassFeature,
  Condition,
  Equipment,
  EquipmentGrant,
  EquipmentOption,
  Feat,
  MagicItem,
  Monster,
  Race,
  Skill,
  Spell,
  Table,
  WeaponTraining,
} from "./catalog";
import { formatCoins } from "./currency";

export type RawGrant = { itemId: string; quantity?: number };
export type RawOption = { key: string; goldCp: number; grants: RawGrant[] };

export type RawClass = Omit<
  CharacterClass,
  | "progression"
  | "proficiencies"
  | "casterType"
  | "spellcastingAbility"
  | "spellCounts"
  | "spellSlots"
  | "startingEquipment"
> & {
  armor: ArmorKind[];
  weapons: WeaponTraining;
  spellcasting: {
    ability: Ability;
    type: Exclude<CasterType, "NONE">;
    cantrips: number;
    prepared: number;
    slots: number;
  } | null;
  startingEquipment: RawOption[];
};

export type RawBackground = Omit<
  Background,
  "initiateClassIds" | "tool" | "startingEquipment"
> & {
  tool: RawGrant | { choose: string; text: string };
  startingEquipment: RawOption[];
};

export type RawMonster = Omit<
  Monster,
  "xp" | "proficiencyBonus" | "abilityTable"
>;

export type RawContent = {
  races: Race[];
  classes: RawClass[];
  backgrounds: RawBackground[];
  skills: Skill[];
  spells: Spell[];
  equipment: Equipment[];
  feats: Feat[];
  monsters: RawMonster[];
  magicItems: MagicItem[];
  conditions: Condition[];
};

export function normalize(raw: RawContent): Catalog {
  const grant = grants(raw.equipment);
  return {
    ...raw,
    classes: raw.classes.map((cls) => toClass(cls, grant)),
    backgrounds: raw.backgrounds.map((bg) =>
      toBackground(bg, grant, raw.feats),
    ),
    monsters: raw.monsters.map(toMonster),
  };
}

type ToGrant = (raw: RawGrant) => EquipmentGrant;

function grants(equipment: Equipment[]): ToGrant {
  const names = new Map(equipment.map((eq) => [eq.id, eq.name]));
  return ({ itemId, quantity = 1 }) => {
    const name = names.get(itemId);
    if (name === undefined) throw new Error(`Unknown item: ${itemId}`);
    return {
      text: quantity > 1 ? `${quantity} × ${name}` : name,
      quantity,
      itemId,
      choosableFrom: null,
    };
  };
}

function toOption(raw: RawOption, grant: ToGrant): EquipmentOption {
  const picked = raw.grants.map(grant);
  const parts = picked.map((g) => g.text);
  if (raw.goldCp > 0) parts.push(formatCoins(raw.goldCp));
  return {
    key: raw.key,
    label: parts.join(", "),
    grants: picked,
    goldCp: raw.goldCp,
  };
}

// CLASS
function toClass(raw: RawClass, grant: ToGrant): CharacterClass {
  const { armor, weapons, spellcasting, startingEquipment, ...rest } = raw;
  return {
    ...rest,
    progression: progression(raw.features),
    proficiencies: { armor, weapons },
    casterType: spellcasting?.type ?? "NONE",
    spellcastingAbility: spellcasting?.ability ?? null,
    spellCounts: {
      cantrips: spellcasting?.cantrips ?? 0,
      prepared: spellcasting?.prepared ?? 0,
    },
    spellSlots: spellcasting?.slots ?? 0,
    startingEquipment: startingEquipment.map((option) =>
      toOption(option, grant),
    ),
  };
}

function progression(features: ClassFeature[]): Table {
  const top = Math.max(0, ...features.map((feature) => feature.level));
  const rows = Array.from({ length: top }, (_, i) => {
    const level = i + 1;
    const gained = features
      .filter((feature) => feature.level === level)
      .map((feature) => feature.name);
    return [
      level,
      formatModifier(proficiencyBonus(level)),
      gained.join(", ") || "-",
    ];
  });
  return { columns: ["Level", "Proficiency Bonus", "Features"], rows };
}

// BACKGROUND
function toBackground(
  raw: RawBackground,
  grant: ToGrant,
  feats: Feat[],
): Background {
  const feat = feats.find((f) => f.id === raw.featId);
  if (feat === undefined) throw new Error(`Unknown feat: ${raw.featId}`);

  return {
    ...raw,
    initiateClassIds: feat.spellList === null ? [] : [feat.spellList],
    tool:
      "choose" in raw.tool
        ? {
            text: raw.tool.text,
            quantity: 1,
            itemId: null,
            choosableFrom: raw.tool.choose,
          }
        : grant(raw.tool),
    startingEquipment: raw.startingEquipment.map((option) =>
      toOption(option, grant),
    ),
  };
}

// MONSTER
const XP_BY_CHALLENGE: Record<string, number> = {
  "0": 10,
  "1/8": 25,
  "1/4": 50,
  "1/2": 100,
  "1": 200,
  "2": 450,
  "3": 700,
  "4": 1100,
  "5": 1800,
  "6": 2300,
  "7": 2900,
  "8": 3900,
};

const cell = (score: number) =>
  `${score} (${formatModifier(abilityModifier(score))})`;

function toMonster(raw: RawMonster): Monster {
  const xp = XP_BY_CHALLENGE[raw.challenge];
  if (xp === undefined) throw new Error(`Unknown challenge: ${raw.challenge}`);
  const [top, bottom = 1] = raw.challenge.split("/").map(Number);

  return {
    ...raw,
    xp,
    proficiencyBonus: proficiencyBonus(Math.max(1, Math.ceil(top / bottom))),
    abilityTable: {
      columns: [...ABILITIES],
      rows: [ABILITIES.map((ab) => cell(raw.abilities[ab]))],
    },
  };
}
