import type { GlyphName } from "./components/glyph";
import { REPO as STEAM_REPO } from "./steam/results";

export type Project = {
  name: string;
  course: string;
  team: boolean;
  blurb: string;
  summary: string;
  tags: string[];
  glyph: GlyphName;
  to?: string;
  repo?: string;
};

export const PROJECTS: Project[] = [
  {
    name: "Sokoban RL",
    course: "Reinforcement Learning",
    team: true,
    blurb: "A Q-Learning agent that trains live in your browser.",
    summary:
      "Tabular Q-Learning against deep Q-network on 12 Sokoban levels, with results from 21 training runs. Pick a level and train a fresh agent while you watch.",
    tags: ["Q-learning", "Deep Q-network", "QL", "DQN"],
    glyph: "squares",
    to: "/projects/sokoban",
  },
  {
    name: "Steam review sentiment",
    course: "Natural Language Processing",
    team: false,
    blurb: "Type a review and three models vote on it",
    summary:
      "Four models, from Naive Bayes to a fine-tuned BERT, judge whether a Steam review recommends the game. Write your own review and the three models vote on it.",
    tags: ["Naive Bayes", "TextCNN", "BiLSTM", "BERT"],
    glyph: "bars",
    to: "/projects/steam-sentiment",
    repo: STEAM_REPO,
  },
  {
    name: "Brain MRI tumor CNN",
    course: "Deep Learning",
    team: true,
    blurb: "Classify a scan from the evaluation set.",
    summary:
      "One CNN trained with 18 combinations of activation functions to flag brain tumors in MRI scans. See how each one learned and where it failed, then run the top model in your browser.",
    tags: ["CNN", "TensorFlow"],
    glyph: "rings",
    to: "/projects/brain-mri",
    repo: "https://github.com/paaulrex/image-rec",
  },
  {
    name: "Character creator",
    course: "Software Engineering Capstone",
    team: true,
    blurb: "Build a character, print its sheet, and put it through a fight.",
    summary:
      "A lightweight build of Adventurer’s Forge, a full-stack character creator for tabletop role-playing games. Build a character or roll a random one, print its sheet, and put it through a fight.",
    tags: ["React", "FastAPI", "Redis"],
    glyph: "triangle",
    to: "/projects/character-creator",
    repo: "https://github.com/Adventurer-s-Forge",
  },
];
