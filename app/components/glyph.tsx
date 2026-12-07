import type { IconType } from "react-icons";
import {
  LuAlignLeft,
  LuLayoutGrid,
  LuTarget,
  LuTriangle,
} from "react-icons/lu";
import styles from "./glyph.module.css";

export type GlyphName = "squares" | "bars" | "rings" | "triangle";

const ICONS: Record<GlyphName, IconType> = {
  squares: LuLayoutGrid,
  bars: LuAlignLeft,
  rings: LuTarget,
  triangle: LuTriangle,
};

export function Glyph({ name, muted }: { name: GlyphName; muted?: boolean }) {
  const Icon = ICONS[name];
  return (
    <Icon
      aria-hidden
      size={40}
      strokeWidth={1}
      className={muted ? `${styles.glyph} ${styles.muted}` : styles.glyph}
    />
  );
}
