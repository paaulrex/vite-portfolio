import type { ModelKey } from "./results";

export type Example = {
  game: string;
  review: string;
  recommended: boolean;
  hours: number;
  posted: string;
  helpful: number;
  funny: number;
  scores: Record<ModelKey, number>;
};

export const ALL_RIGHT: Example[] = [
  {
    game: "Slay the Spire 2",
    review:
      "You know it is a good game when the Master audio settings defaults to 50% when you start it. 10/10",
    recommended: true,
    hours: 110.6,
    posted: "5 March 2026",
    helpful: 3676,
    funny: 438,
    scores: { nb: 0.4554, textcnn: 0.9957, bilstm: 0.9808, bert: 0.9225 },
  },
  {
    game: "Crimson Desert",
    review:
      "I found a crying cat in the bushes and the game let me pick her up and pet her. 10/10",
    recommended: true,
    hours: 5.5,
    posted: "19 March 2026",
    helpful: 1820,
    funny: 203,
    scores: { nb: 0.9959, textcnn: 0.9984, bilstm: 0.9925, bert: 0.9978 },
  },
  {
    game: "Borderlands 4",
    review:
      "Terrible optimization. Another Unreal Engine 5 casualty. Not worth buying in its current state unless you have a NASA PC.",
    recommended: false,
    hours: 0.4,
    posted: "11 September 2025",
    helpful: 8608,
    funny: 332,
    scores: { nb: 0.0053, textcnn: 0.0016, bilstm: 0.0034, bert: 0.001 },
  },
];

export const ALL_WRONG: Example[] = [
  {
    game: "Escape from Tarkov",
    review:
      "After 5000 hours I can strongly say if you value your relationships with others and your own mental health do not play this game. However if you don't care about that ♥♥♥♥ it's probably the best shooter ever made.",
    recommended: false,
    hours: 252.4,
    posted: "16 November 2025",
    helpful: 54,
    funny: 15,
    scores: { nb: 0.834, textcnn: 0.6617, bilstm: 0.8977, bert: 0.8959 },
  },
  {
    game: "Monster Hunter Wilds",
    review:
      "Maybe instead of collabing with fender and final fantasy you can collab with windows and nvidia to make a functional game",
    recommended: false,
    hours: 7.8,
    posted: "25 August 2025",
    helpful: 4063,
    funny: 1459,
    scores: { nb: 0.2917, textcnn: 0.552, bilstm: 0.6467, bert: 0.2198 },
  },
  {
    game: "Battlefield 6",
    review: "Feels like COD 7 cinematics, except you actually play them.",
    recommended: true,
    hours: 77.3,
    posted: "14 October 2025",
    helpful: 182,
    funny: 36,
    scores: { nb: 0.2221, textcnn: 0.2365, bilstm: 0.2488, bert: 0.0122 },
  },
];
