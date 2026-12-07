import { Link, NavLink } from "react-router";
import { ExternalLink } from "./external-link";
import styles from "./site-chrome.module.css";

const LINKS = [
  { label: "GitHub", href: "https://github.com/paaulrex" },
  { label: "LinkedIn", href: "https://www.linkedin.com/in/pauldesilos" },
];

export function SiteHeader() {
  return (
    <header>
      <div className={`${styles.inner} ${styles.bar}`}>
        <Link to="/" className={styles.name}>
          PDS
        </Link>
        <nav aria-label="Main" className={styles.nav}>
          <NavLink
            to="/projects"
            className={({ isActive }) => (isActive ? styles.active : undefined)}
          >
            Projects
          </NavLink>
          {LINKS.map((l) => (
            <ExternalLink key={l.href} href={l.href}>
              {l.label}
            </ExternalLink>
          ))}
        </nav>
      </div>
    </header>
  );
}

export function SiteFooter() {
  return (
    <footer className={styles.footer}>
      <div className={styles.inner}>
        © {new Date().getFullYear()} Paul De Silos
      </div>
    </footer>
  );
}
