import { useEffect, useState } from "react";
import { catalog, seedCatalog, type Catalog } from "./catalog";
import { normalize, type RawContent } from "./normalize";

export const CONTENT_FILES: Record<keyof RawContent, string> = {
  races: "races.json",
  classes: "classes.json",
  backgrounds: "backgrounds.json",
  skills: "skills.json",
  spells: "spells.json",
  equipment: "equipment.json",
  feats: "feats.json",
  monsters: "monsters.json",
  magicItems: "magic-items.json",
  conditions: "conditions.json",
};

type Fetch = (url: string) => Promise<Response>;

export async function loadCatalog(
  get: Fetch = (url) => fetch(url),
): Promise<Catalog> {
  const entries = await Promise.all(
    Object.entries(CONTENT_FILES).map(async ([key, file]) => {
      const response = await get(`${import.meta.env.BASE_URL}cc/${file}`);
      if (!response.ok) {
        throw new Error(`Could not load ${file} (${response.status}).`);
      }
      return [key, await response.json()] as const;
    }),
  );
  return normalize(Object.fromEntries(entries) as RawContent);
}

export type CatalogState =
  | { status: "loading" }
  | { status: "ready" }
  | { status: "failed"; message: string };

let pending: Promise<void> | null = null;

export function useCatalog(): CatalogState {
  const [state, setState] = useState<CatalogState>(() =>
    catalog.classes.length > 0 ? { status: "ready" } : { status: "loading" },
  );

  useEffect(() => {
    if (state.status !== "loading") return;
    let cancelled = false;

    pending ??= loadCatalog().then(seedCatalog);
    pending.then(
      () => {
        if (!cancelled) setState({ status: "ready" });
      },
      (error: unknown) => {
        pending = null;
        if (!cancelled) {
          setState({
            status: "failed",
            message:
              error instanceof Error
                ? error.message
                : "Could not load the content.",
          });
        }
      },
    );

    return () => {
      cancelled = true;
    };
  }, [state.status]);

  return state;
}
