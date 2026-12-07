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
      "Tabular Q-Learning agaisnt deep Q-network on 12 Sokoban levels, with results from 21 training runs. Pick a level and train a fresh agent while you watch.",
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
    blurb: "Classifiy a scan from the evaluation set.",
    summary:
      "A convolutional neural network that flags brain tumor in MRI scans, trained in 18 configurations of activation functions. The most accurate one will classify scans in your browser.",
    tags: ["CNN", "TensorFlow"],
    glyph: "rings",
    repo: "https://github.com/paaulrex/image-rec",
  },
  {
    name: "Adventurer's Forge",
    course: "Master's program capstone",
    team: true,
    blurb: "A full-stack Dungeons & Dragons character creator.",
    summary:
      "A full-stack Dungeons & Dragons character creator, with a React frontend and a FastAPI and Redis backend.",
    tags: ["React", "FastAPI", "Redis"],
    glyph: "triangle",
  },
];
