import type { ReactNode } from "react";

import { formatModifier } from "./abilities";
import {
  getClass,
  getFeat,
  getSkill,
  type ArmorKind,
  type Background,
  type CasterType,
  type CharacterClass,
  type Condition,
  type Equipment,
  type EquipmentOption,
  type Feat,
  type MagicItem,
  type Monster,
  type Race,
  type Skill,
  type Spell,
  type Trait,
  type WeaponTraining,
} from "./catalog";
import styles from "./content-detail.module.css";
import { formatCoins } from "./currency";
import { Markdown, TableView } from "./markdown";
import type { Entry } from "./search";

export function ContentDetail({ entry }: { entry: Entry }) {
  switch (entry.kind) {
    case "races":
      return <RaceDetail race={entry.value} />;
    case "classes":
      return <ClassDetail cls={entry.value} />;
    case "backgrounds":
      return <BackgroundDetail bg={entry.value} />;
    case "skills":
      return <SkillDetail skill={entry.value} />;
    case "spells":
      return <SpellDetail spell={entry.value} />;
    case "equipment":
      return <EquipmentDetail item={entry.value} />;
    case "feats":
      return <FeatDetail feat={entry.value} />;
    case "monsters":
      return <MonsterDetail monster={entry.value} />;
    case "magicItems":
      return <MagicItemDetail item={entry.value} />;
    case "conditions":
      return <ConditionDetail condition={entry.value} />;
  }
}

// WORDING

const capitalize = (text: string) =>
  text.charAt(0).toUpperCase() + text.slice(1);

const plural = (count: number, word: string) =>
  `${count} ${word}${count === 1 ? "" : "s"}`;

function sentence(items: string[]): string {
  if (items.length < 3) return items.join(" and ");
  return `${items.slice(0, -1).join(", ")}, and ${items.at(-1)}`;
}

const names = (
  ids: string[],
  get: (id: string) => { name: string } | undefined,
) => ids.map((id) => get(id)?.name ?? id).join(", ");

export function armorTraining(kinds: ArmorKind[]): string {
  const armor = kinds.filter((kind) => kind !== "shield");
  const parts = armor.length > 0 ? [`${sentence(armor)} armor`] : [];
  if (kinds.includes("shield")) parts.push("shields");
  return parts.length > 0 ? capitalize(parts.join(" and ")) : "None";
}

export function weaponTraining({ simple, martial }: WeaponTraining): string {
  const parts: string[] = [];
  if (simple) parts.push("simple weapons");
  if (martial === true) parts.push("martial weapons");
  if (Array.isArray(martial)) {
    parts.push(`martial weapons with the ${martial.join(" or ")} property`);
  }
  return parts.length > 0 ? capitalize(parts.join(" and ")) : "None";
}

const CASTER_NAMES: Record<Exclude<CasterType, "NONE">, string> = {
  FULL: "Full caster",
  HALF: "Half caster",
  PACT: "Pact caster",
};

function spellcasting(cls: CharacterClass): string {
  if (cls.casterType === "NONE") return "None";
  const { cantrips, prepared } = cls.spellCounts;
  const counts = [
    cantrips > 0 ? plural(cantrips, "cantrip") : null,
    `${prepared} prepared`,
    plural(cls.spellSlots, "slot"),
  ].filter((part) => part !== null);
  return `${CASTER_NAMES[cls.casterType]} (${cls.spellcastingAbility}): ${counts.join(", ")} at level 1`;
}

const GROUP_NAMES: Record<string, string> = {
  ammo: "Ammunition",
  focus: "Spellcasting focus",
  pack: "Equipment pack",
  artisan: "Artisan’s tools",
  instrument: "Musical instrument",
  gaming: "Gaming set",
};

function equipmentType({ group, armor, weapon }: Equipment): string {
  if (weapon) return `${weapon.martial ? "Martial" : "Simple"} weapon`;
  if (armor?.kind === "shield") return "Shield";
  if (armor) return `${capitalize(armor.kind)} armor`;
  return GROUP_NAMES[group ?? ""] ?? "Gear";
}

function armorClass(armor: NonNullable<Equipment["armor"]>): string {
  if (armor.kind === "shield") return `+${armor.base}`;
  if (!armor.addDex) return String(armor.base);
  if (armor.capDex === null) return `${armor.base} + DEX`;
  return `${armor.base} + DEX (max ${armor.capDex})`;
}

// BUILDING BLOCKS

function Facts({ facts }: { facts: [string, string | null][] }) {
  return (
    <dl className={styles.facts}>
      {facts
        .filter(([, value]) => value !== null)
        .map(([term, value]) => (
          <div key={term} className={styles.fact}>
            <dt>{term}</dt>
            <dd>{value}</dd>
          </div>
        ))}
    </dl>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section>
      <h4 className={styles.heading}>{title}</h4>
      {children}
    </section>
  );
}

function Traits({
  title,
  traits,
}: {
  title: string;
  traits: (Trait & { level?: number })[];
}) {
  if (traits.length === 0) return null;
  return (
    <Section title={title}>
      {traits.map((trait, i) => (
        <div key={i} className={styles.trait}>
          <p className={styles.traitName}>
            {trait.name}
            {trait.level !== undefined && (
              <span className={styles.level}>
                {" "}
                &middot; Level {trait.level}
              </span>
            )}
          </p>
          <Markdown source={trait.desc} />
        </div>
      ))}
    </Section>
  );
}

function Loadouts({ options }: { options: EquipmentOption[] }) {
  return (
    <Section title="Starting equipment">
      <ul className={styles.options}>
        {options.map((option) => (
          <li key={option.key}>
            <span className={styles.optionKey}>{option.key}</span>
            {option.label}
          </li>
        ))}
      </ul>
    </Section>
  );
}

// ONE VIEW PER KIND
function RaceDetail({ race }: { race: Race }) {
  const size = race.sizes
    .map((size) => {
      const hint = race.heightHints[size];
      return hint ? `${size} (${hint})` : size;
    })
    .join(" or ");

  return (
    <div className={styles.detail}>
      <p className={styles.summary}>{race.summary}</p>
      <Facts
        facts={[
          ["Size", size],
          ["Speed", `${race.speed} feet`],
          [
            "Darkvision",
            race.darkvisionFt === null ? "None" : `${race.darkvisionFt} feet`,
          ],
        ]}
      />
      <Traits title="Traits" traits={race.traits} />
    </div>
  );
}

function ClassDetail({ cls }: { cls: CharacterClass }) {
  const { count, from } = cls.skillChoices;
  const skills =
    from === "any"
      ? `Choose any ${count}`
      : `Choose ${count}: ${names(from, getSkill)}`;
  const styleTraits = cls.fightingStyles.map(({ name, note }) => ({
    name,
    desc: note,
  }));

  return (
    <div className={styles.detail}>
      <p className={styles.summary}>{cls.summary}</p>
      <Facts
        facts={[
          ["Hit die", `d${cls.hitDie}`],
          ["Primary ability", sentence(cls.primaryAbilities)],
          ["Saving throws", sentence(cls.savingThrows)],
          ["Roles", cls.roles.join(", ")],
          ["Armor", armorTraining(cls.proficiencies.armor)],
          ["Weapons", weaponTraining(cls.proficiencies.weapons)],
          ["Skills", skills],
          ["Spellcasting", spellcasting(cls)],
        ]}
      />
      <TableView table={cls.progression} label={`${cls.name} progression`} />
      <Traits title="Features" traits={cls.features} />
      {cls.fightingStyleAt !== null && (
        <Traits
          title={`Fighting styles, from level ${cls.fightingStyleAt}`}
          traits={styleTraits}
        />
      )}
      <Loadouts options={cls.startingEquipment} />
    </div>
  );
}

function BackgroundDetail({ bg }: { bg: Background }) {
  return (
    <div className={styles.detail}>
      <p className={styles.summary}>{bg.summary}</p>
      <Facts
        facts={[
          ["Ability scores", sentence(bg.abilityOptions)],
          ["Skills", names(bg.skillIds, getSkill)],
          ["Feat", getFeat(bg.featId)?.name ?? bg.featId],
          ["Tool", bg.tool.text],
        ]}
      />
      <Loadouts options={bg.startingEquipment} />
    </div>
  );
}

function SkillDetail({ skill }: { skill: Skill }) {
  return (
    <div className={styles.detail}>
      <Facts facts={[["Ability", skill.ability]]} />
      <Markdown source={skill.desc} />
    </div>
  );
}

function SpellDetail({ spell }: { spell: Spell }) {
  const { attack } = spell;
  const roll = attack?.save
    ? `${attack.save} saving throw`
    : "Spell attack roll";
  return (
    <div className={styles.detail}>
      <Facts
        facts={[
          ["Level", spell.level === 0 ? "Cantrip" : String(spell.level)],
          ["School", spell.school],
          ["Casting time", spell.castingTime],
          ["Range", spell.range],
          ["Components", spell.components],
          ["Duration", spell.duration],
          ["Ritual", spell.ritual ? "Yes" : null],
          ["Classes", names(spell.classIds, getClass)],
          ["Attack", attack ? roll : null],
          ["Damage", attack ? `${attack.damage} ${attack.damageType}` : null],
        ]}
      />
      <Markdown source={spell.desc} />
    </div>
  );
}

function EquipmentDetail({ item }: { item: Equipment }) {
  const { armor, weapon } = item;
  return (
    <div className={styles.detail}>
      <Facts
        facts={[
          ["Type", equipmentType(item)],
          ["Cost", formatCoins(item.costCp)],
          ["Armor class", armor ? armorClass(armor) : null],
          ["Stealth", armor?.stealthDisadvantage ? "Disadvantage" : null],
          ["Damage", weapon ? `${weapon.damage} ${weapon.damageType}` : null],
          [
            "Properties",
            weapon ? weapon.properties.join(", ") || "None" : null,
          ],
        ]}
      />
      <Markdown source={item.desc} />
    </div>
  );
}

function FeatDetail({ feat }: { feat: Feat }) {
  return (
    <div className={styles.detail}>
      <Facts
        facts={[
          ["Category", capitalize(feat.category)],
          ["Prerequisite", feat.prerequisite ?? "None"],
        ]}
      />
      <Markdown source={feat.desc} />
    </div>
  );
}

function MonsterDetail({ monster }: { monster: Monster }) {
  const xp = monster.xp.toLocaleString("en-US");
  const bonus = formatModifier(monster.proficiencyBonus);
  return (
    <div className={styles.detail}>
      <p className={styles.summary}>{monster.summary}</p>
      <Facts
        facts={[
          ["Creature", `${monster.size} ${monster.kind}`],
          [
            "Armor class",
            monster.acNote
              ? `${monster.ac} (${monster.acNote})`
              : String(monster.ac),
          ],
          ["Hit points", `${monster.hp} (${monster.hitDice})`],
          ["Speed", monster.speed],
        ]}
      />
      <TableView table={monster.abilityTable} label="Ability scores" />
      <Facts
        facts={[
          ["Skills", monster.skills],
          ["Senses", monster.senses],
          ["Languages", monster.languages],
          [
            "Challenge",
            `${monster.challenge} (${xp} XP, proficiency ${bonus})`,
          ],
        ]}
      />
      <Traits title="Traits" traits={monster.traits} />
      <Traits title="Actions" traits={monster.actions} />
    </div>
  );
}

function MagicItemDetail({ item }: { item: MagicItem }) {
  return (
    <div className={styles.detail}>
      <Facts
        facts={[
          ["Type", item.kind],
          ["Rarity", item.rarity],
          ["Attunement", item.attunement ? "Required" : "Not required"],
        ]}
      />
      <Markdown source={item.desc} />
    </div>
  );
}

function ConditionDetail({ condition }: { condition: Condition }) {
  const effects = condition.effects.map((effect) => `- ${effect}`).join("\n");
  return (
    <div className={styles.detail}>
      <p className={styles.summary}>{condition.summary}</p>
      <Markdown source={effects} />
    </div>
  );
}
