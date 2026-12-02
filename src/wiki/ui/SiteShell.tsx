import type { ReactNode } from "react";
import { NavLink } from "react-router-dom";
import { LinkPreviewProvider } from "./LinkPreview";
import { SearchBar } from "./SearchBar";

interface SiteShellProps {
  children: ReactNode;
  universeSeed: number;
  searchQuery?: string;
}

export function SiteShell({ children, universeSeed, searchQuery }: SiteShellProps) {
  return (
    <LinkPreviewProvider universeSeed={universeSeed}>
      <div className="wiki-shell">
        <a className="skip-link" href="#main-content">Skip to content</a>
        <header className="site-header">
          <NavLink className="brand" to="/" aria-label="Aetheria main page">
            <span className="brand-mark" aria-hidden="true">A</span>
            <span className="brand-name">Aetheria</span>
            <span className="brand-description">Universe encyclopedia</span>
          </NavLink>
          <SearchBar initialQuery={searchQuery} />
          <nav className="primary-nav" aria-label="Main navigation">
            <NavLink to="/" end>Main page</NavLink>
            <NavLink to="/random">Random article</NavLink>
            <NavLink to="/special/all-pages">All pages</NavLink>
            <NavLink to="/special/recent">Recent</NavLink>
            <NavLink to="/about">About</NavLink>
            <NavLink to="/settings">Settings</NavLink>
          </nav>
        </header>
        <div className="seed-line">
          <span>Universe seed</span>
          <span className="seed-value">{universeSeed}</span>
        </div>
        <main id="main-content" className="page-content">
          {children}
        </main>
        <footer className="site-footer">
          <span>Aetheria</span>
          <span>Generated from a reproducible universe seed.</span>
          <NavLink to="/settings">Change seed</NavLink>
        </footer>
      </div>
    </LinkPreviewProvider>
  );
}
