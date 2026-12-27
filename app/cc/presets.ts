import type { SpellTag } from "./catalog";
import type { CharacterTypePreset } from "./character";

/** What each preset is for, and the skills and spells strict random reaches for first.
 * The ability weights live with the optimizer. */
export const PRESETS: Record<
  CharacterTypePreset,
  { blurb: string; skills: string[]; spellTags: SpellTag[] }
> = {
  Tank: {
    blurb: "Soaks up hits and keeps enemies off the rest of the party.",
    skills: ["athletics", "intimidation"],
    spellTags: ["defense"],
  },
  Striker: {
    blurb: "Puts one enemy down as fast as possible.",
    skills: ["perception", "acrobatics"],
    spellTags: ["damage"],
  },
  Skirmisher: {
    blurb: "Hits, moves, and is never where the enemy wants.",
    skills: ["acrobatics", "stealth", "perception"],
    spellTags: ["damage", "utility"],
  },
  Caster: {
    blurb: "Leads with spells and keeps weapons as a backup.",
    skills: ["arcana", "religion", "insight"],
    spellTags: ["damage", "utility"],
  },
  Face: {
    blurb: "Talks the party into places and out of trouble.",
    skills: ["persuasion", "deception", "insight", "performance"],
    spellTags: ["utility"],
  },
  Scout: {
    blurb: "Ranges ahead, spots danger, and finds the way.",
    skills: ["stealth", "perception", "survival", "nature"],
    spellTags: ["utility"],
  },
  "Skill-Focused": {
    blurb: "Has a trained skill for almost every problem.",
    skills: [
      "investigation",
      "perception",
      "insight",
      "stealth",
      "sleight-of-hand",
      "persuasion",
      "arcana",
      "history",
    ],
    spellTags: ["utility"],
  },
};
