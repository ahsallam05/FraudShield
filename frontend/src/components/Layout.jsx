import { Suspense, useEffect } from "react";
import { Outlet, Link, useLocation } from "react-router-dom";
import Nav from "./Nav.jsx";
import Loading from "./Loading.jsx";

const FOOTER_LINKS = [
  { to: "/market", label: "Market" },
  { to: "/limitations", label: "Limitations" },
  { to: "/about", label: "About" },
  { to: "/api-docs", label: "API docs" },
];

const PAGE_TITLES = {
  "/": "Home",
  "/batch": "Batch upload",
  "/results": "Results",
  "/performance": "Model performance",
  "/how-it-works": "How it works",
  "/market": "Market",
  "/limitations": "Limitations",
  "/api-docs": "API docs",
  "/about": "About",
};

function pageTitle(pathname) {
  const normalized = pathname === "/" ? "/" : pathname.replace(/\/+$/, "");
  if (/^\/transaction\/[^/]+$/.test(normalized)) return "Transaction";
  return PAGE_TITLES[normalized] || "Page not found";
}

export default function Layout() {
  const { pathname } = useLocation();

  useEffect(() => {
    document.title = `${pageTitle(pathname)} · FraudShield`;
    // Client-side navigation should start at the top of the new page, but
    // without the smooth-scroll animation used for in-page anchors.
    window.scrollTo({ top: 0, left: 0, behavior: "instant" });
  }, [pathname]);

  return (
    <div className="flex min-h-screen flex-col">
      <a href="#main-content" className="skip-link">
        Skip to content
      </a>
      <div className="flex flex-1 flex-col lg:flex-row">
        <Nav />
        <main
          id="main-content"
          tabIndex={-1}
          className="mx-auto w-full min-w-0 max-w-7xl flex-1 px-4 py-8 sm:px-6 lg:px-8"
        >
          <Suspense fallback={<Loading message="Loading page…" />}>
            <Outlet />
          </Suspense>
        </main>
      </div>
      <footer className="border-t border-slate-200 bg-white dark:border-slate-700 dark:bg-slate-900">
        <div className="mx-auto flex max-w-7xl flex-col gap-2 px-4 py-6 text-sm text-slate-500 dark:text-slate-400 sm:flex-row sm:items-center sm:justify-between sm:px-6 lg:px-8">
          <nav aria-label="Footer navigation">
            <ul className="flex flex-wrap gap-4">
              {FOOTER_LINKS.map((l) => (
                <li key={l.to}>
                  <Link to={l.to} className="hover:text-brand-700 dark:hover:text-brand-300">{l.label}</Link>
                </li>
              ))}
            </ul>
          </nav>
          <p>Risk scores are indicators, not verdicts.</p>
        </div>
      </footer>
    </div>
  );
}
