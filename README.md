# Paul De Silos · Portfolio

Projects from my Master’s in Software Engineering at Penn State. Each project page shows the results and a demo that runs entirely in your browser, models included. The site is fully static: there is no backend.

## Projects

| Project | Course | Status |
| --- | --- | --- |
| Sokoban RL | Reinforcement Learning (AI 801) | Live. Train a Q-learning agent in your browser, and compare the team’s 21 training runs. |
| Steam review sentiment | Natural Language Processing (AI 574) | Live. Write a review and three models vote on it. The fourth, a fine-tuned BERT, is too big for a browser, so the page links to it instead. |
| Brain MRI tumor CNN | Deep Learning (AI 570) | Live. Compare how 18 activation-function configurations learned and where they failed, and run the top one on evaluation scans in your browser. |
| Character creator | Software Engineering Capstone (SWENG 894) | Live. A lightweight build of the team’s full-stack app, Adventurer’s Forge. Build a character or roll a random one, print its sheet, and put it through a fight. |

## How the demos run in your browser

The models were trained in Python, each in its project’s own repository. For each one:

1. An export script in that repository writes the trained weights to `public/models/<project>/`: a `manifest.json` that lists every tensor, and one binary file. The largest weight matrices are stored as 8-bit integers with a scale for each row or column, which makes them about a quarter of the size.
2. A hand-written TypeScript forward pass in `app/<project>/` reads those weights. `app/lib/` holds the pieces the models share.
3. Tests compare the TypeScript outputs with reference outputs that the export script saved from Python, in `test/fixtures/`.

The weights download only when a visitor presses Load, and a progress bar shows the download. Nothing a visitor types leaves the page.

Sokoban works differently. Its environment and Q-learning agent are small enough to port whole, so the demo trains a fresh agent live.

The character creator has no model at all. The original app’s rules are ported to TypeScript, the content loads from JSON in `public/cc/`, and saved characters stay in the browser’s local storage, standing in for the original database.

## Stack

- [React Router 8](https://reactrouter.com/) in framework mode, prerendered to static HTML
- React 19, TypeScript, Vite 8
- CSS Modules, with design tokens in `app/app.css`
- [react-icons](https://react-icons.github.io/react-icons/) (Lucide and Font Awesome)
- Vitest and Prettier

## Getting started

Requires Node 22.22 or newer (deploys use Node 24).

```bash
npm install
npm run dev
```

The dev server runs at http://localhost:5173.

| Script | What it does |
| --- | --- |
| `npm run dev` | Dev server with hot reload |
| `npm run build` | Prerenders every route into `build/client` |
| `npm test` | Runs the unit tests |
| `npm run typecheck` | Generates route types, then runs `tsc` |
| `npm run format` | Formats `app`, `test`, and the root config files with Prettier |

## Project layout

```
app/
  root.tsx            Page shell: header, footer, fonts, error page
  routes.ts           Route table
  app.css             Design tokens, reset, and base styles
  projects.ts         The project list on the Projects page
  components/         Header and footer, external links, project icons, and shared project-page styles
  lib/                Code the in-browser models share: tensor views, layers, and download progress
  routes/             One file per page, each with its own .module.css
  sokoban/
    sokoban.ts        TypeScript port of the Sokoban environment and Q-learning agent
    trainer.ts        The training loop behind the in-browser demo
    results.json      Results from the team’s 21 training runs
    results.ts        Turns results.json into the numbers the page shows
    charts.tsx        Ranked-runs, per-level, and learning-curve charts
  steam/
    tokenize.ts       The Python tokenizers, ported
    classifiers.ts    Naive Bayes, TextCNN, and BiLSTM forward passes
    models.ts         Loads the exported weights and scores a review
    results.ts        Test-set scores for all four models
  mri/
    cnn.ts              The tumor CNN’s forward pass
    model.ts            Loads the exported model and evaluation images
    results.json        Results for all 18 models, written by image-rec’s export script
    results.ts          Ranks the models and picks the top and bottom three
    accuracy-chart.tsx  Training, validation, and evaluation accuracy for all 18 models
    model-card.tsx      A model’s scores, training curve, and most confident mistakes
  cc/
    load.ts             Fetches the content from public/cc/, once per visit
    catalog.ts          Holds the content and looks entries up by id
    sheets.ts           Works out every number on the sheet from a character’s JSON
    random.ts           Pure and strict random characters
    store.ts            Saved characters, kept in localStorage
    creator.tsx         The step-by-step creator
    sheet.tsx           The printable character sheet
    hp-simulator.tsx    The hit point simulator
    search-panel.tsx    Search across all the content
public/models/        Exported model weights, downloaded only when a visitor loads a demo
public/cc/            The character creator’s content as JSON: races, classes, spells, items, monsters, and more
test/                 Vitest tests, plus parity fixtures from the Python projects
amplify.yml           AWS Amplify build settings
```

## Design

Headings use Space Grotesk and body text uses Inter, both from Google Fonts. The palette is warm gray and ink with a peach accent. `--accent` colors shapes and bars, and `--accent-text` colors words so they keep enough contrast against the background.

Each component imports its own `.module.css`, so class names are scoped to that file. All colors are CSS variables in `app/app.css`, and dark mode follows the system setting with a single block that redefines them.

Icons come from react-icons and are hidden from screen readers when they’re only decoration. Links to other sites open in a new tab and say so.

## Tests

- `sokoban.test.ts` covers the environment and agent: level layouts, rewards, deadlock checks, the Q-learning update, and seeded training runs that must solve the easier levels.
- `trainer.test.ts` covers the training loop behind the Sokoban demo.
- `results.test.ts` pins the numbers and claims on the Sokoban page. If `results.json` changes, these tests fail until the page copy is checked against the new data.
- `steam.test.ts` checks that the tokenizers and all three models match the Python originals on the exported fixtures, down to each verdict.
- `steam-results.test.ts` and `steam-examples.test.ts` check the Steam page’s numbers and sample reviews, rescored with the models the site ships.
- `steam-load.test.ts` covers the model download and its progress reporting.
- `mri.test.ts` checks the CNN’s building blocks, runs the whole network against a separately written reference, and matches the Python export on real scans.
- `mri-load.test.ts` covers the model download and its progress reporting.
- `mri-results.test.ts` checks the exported results: consistency, the ranking, the top and bottom three, and every claim the page makes in words.
- `cc-data.test.ts` checks the character creator’s content: unique ids, references to entries that exist, well-formed tables, curly apostrophes, and no names coined by other tabletop games.
- `cc-rules.test.ts`, `cc-hit-points.test.ts`, `cc-optimizer.test.ts`, and `cc-random.test.ts` cover the rules: backgrounds, feats, armor class, hit points, the point-buy advice, and random characters that stay legal and, in strict mode, playable.
- The other `cc-*.test.ts` files render each part of the character creator page, from the creator’s steps to the sheet, the simulator, and the search.
- `css-modules.test.ts` fails if a component uses a class its `.module.css` doesn’t define.
- `site.test.ts`, `projects.test.ts`, `mri-page.test.ts`, and `cc-page.test.ts` render the pages and check their links, titles, credits, and content.

## Deployment

`react-router.config.ts` sets `ssr: false` and `prerender: true`, so `npm run build` produces plain static files in `build/client`. AWS Amplify Hosting builds the site with `amplify.yml` and serves that folder.

Amplify needs one rewrite rule (Hosting → Rewrites and redirects) so unknown URLs get the site’s 404 page:

| Source | Target | Type |
| --- | --- | --- |
| `/<*>` | `/__spa-fallback.html` | Not found (404) |

Every pull request runs `.github/workflows/ci.yml`: the formatting check, the typecheck, the tests, and the build. `main` only takes changes through a pull request that passes it.

## Credits

- Sokoban RL was a team project for AI 801 at Penn State with Jerum H. and Larry M. `results.json` comes from the team’s training runs, and `app/sokoban/sokoban.ts` is a TypeScript port of the team’s Python environment and Q-learning agent.
- The brain MRI tumor CNN was a team project with Justin L. and Padma P. `app/mri/` rebuilds the team’s Keras model for the browser.
- Steam review sentiment was a solo project.
- The character creator is a lightweight build of Adventurer’s Forge, a team capstone for SWENG 894 with Kaz I., Lucas V., and Jafreen R. I built most of its React frontend and some of its FastAPI backend. All the content in `public/cc/` was written for this build.