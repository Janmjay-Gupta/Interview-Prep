import { useEffect, useState } from "react";
import { Outlet, useLocation } from "react-router";
import { PanelLeft, Search } from "lucide-react";
import { useScrollToParam } from "../lib/hooks";
import { actions, useAppState } from "../lib/store";
import { useApplyTheme } from "../lib/theme";
import { cn } from "../lib/utils";
import { ErrorBoundary } from "./ErrorBoundary";
import { SearchPalette } from "./SearchPalette";
import { Sidebar } from "./Sidebar";
import { ThemeToggle } from "./ThemeToggle";

export function Shell() {
  useApplyTheme();
  const { sidebarCollapsed } = useAppState();
  const location = useLocation();
  useScrollToParam(location.pathname);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [prevPath, setPrevPath] = useState(location.pathname);
  if (prevPath !== location.pathname) {
    setPrevPath(location.pathname);
    setMobileOpen(false);
  }

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const typing =
        e.target instanceof HTMLElement &&
        (e.target.isContentEditable ||
          ["INPUT", "TEXTAREA", "SELECT"].includes(e.target.tagName));
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setSearchOpen((o) => !o);
      } else if (e.key === "/" && !typing && !e.metaKey && !e.ctrlKey) {
        e.preventDefault();
        setSearchOpen(true);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  return (
    <div className="min-h-dvh">
      <a
        href="#main"
        onClick={(e) => {
          e.preventDefault();
          document.getElementById("main")?.focus();
        }}
        className="sr-only z-[60] rounded-lg bg-accent px-3 py-2 text-white focus:not-sr-only focus:fixed focus:left-3 focus:top-3"
      >
        Skip to content
      </a>
      <Sidebar
        mobileOpen={mobileOpen}
        collapsed={sidebarCollapsed}
        onClose={() => setMobileOpen(false)}
        onSearch={() => setSearchOpen(true)}
      />
      <div
        className={cn(
          "transition-[padding] duration-200",
          sidebarCollapsed ? "lg:pl-0" : "lg:pl-72",
        )}
      >
        <header className="sticky top-0 z-20 flex h-14 items-center gap-2 border-b border-border bg-bg/95 px-4 sm:px-6">
          <button
            type="button"
            onClick={() => setMobileOpen(true)}
            aria-label="Open navigation"
            aria-controls="sidebar"
            className="grid size-9 place-items-center rounded-lg text-fg-2 hover:bg-surface-2 lg:hidden"
          >
            <PanelLeft className="size-[1.1rem]" aria-hidden />
          </button>
          <button
            type="button"
            onClick={() => actions.setSidebarCollapsed(!sidebarCollapsed)}
            aria-label={sidebarCollapsed ? "Show sidebar" : "Hide sidebar"}
            aria-expanded={!sidebarCollapsed}
            aria-controls="sidebar"
            className="hidden size-9 place-items-center rounded-lg text-fg-2 hover:bg-surface-2 lg:grid"
          >
            <PanelLeft className="size-[1.1rem]" aria-hidden />
          </button>
          <div className="ml-auto flex items-center gap-2">
            <button
              type="button"
              onClick={() => setSearchOpen(true)}
              className="flex items-center gap-2 rounded-lg border border-border bg-surface px-3 py-1.5 text-sm text-fg-3 transition-colors hover:border-border-strong"
            >
              <Search className="size-3.5" aria-hidden />
              <span className="hidden sm:inline">Search</span>
              <kbd className="hidden font-mono text-[0.65rem] sm:inline">
                ⌘K
              </kbd>
            </button>
            <ThemeToggle />
          </div>
        </header>
        <main
          id="main"
          tabIndex={-1}
          className="mx-auto max-w-[90rem] px-5 py-8 outline-none sm:px-8 sm:py-10 2xl:px-12"
        >
          <ErrorBoundary resetKey={location.pathname}>
            <Outlet />
          </ErrorBoundary>
        </main>
      </div>
      {searchOpen && <SearchPalette onClose={() => setSearchOpen(false)} />}
    </div>
  );
}
