import type { ReactNode } from "react";

import styles from "./external-link.module.css";
import { LuArrowUpRight } from "react-icons/lu";

export function ExternalLink({
  href,
  className,
  children,
}: {
  href: string;
  className?: string;
  children: ReactNode;
}) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noreferrer"
      className={className ? `${styles.link} ${className}` : styles.link}
    >
      {children}
      <LuArrowUpRight aria-hidden size="0.875em" />
      <span className={styles.srOnly}>(opens in a new tab)</span>
    </a>
  );
}
