import { useEffect, useState } from "react";
import type { QueryClient } from "@tanstack/react-query";
import {
  Outlet,
  createHashHistory,
  createRootRouteWithContext,
  createRoute,
  createRouter,
  redirect,
} from "@tanstack/react-router";
import type { TabMode } from "./api";
import { CampaignMap } from "./components/CampaignMap";
import { LockedDossier } from "./components/LockedDossier";
import { Sidebar } from "./components/Sidebar";
import { LevelPage } from "./pages/LevelPage";
import { levelQueryOptions, levelsQueryOptions, queryClient } from "./queries";

const THEME_KEY = "blueroom-theme";

function getInitialDark() {
  try {
    const saved = localStorage.getItem(THEME_KEY);
    if (saved) return saved === "dark";
  } catch {
    // Ignore storage errors.
  }
  return window.matchMedia("(prefers-color-scheme: dark)").matches;
}

function RootLayout() {
  const [isDark, setIsDark] = useState<boolean>(getInitialDark);

  useEffect(() => {
    try {
      const saved = localStorage.getItem(THEME_KEY);
      if (saved) document.documentElement.dataset.theme = saved;
    } catch {
      // Ignore storage errors.
    }
  }, []);

  const toggleTheme = () => {
    const nextDark = !isDark;
    const next = nextDark ? "dark" : "light";
    document.documentElement.dataset.theme = next;
    setIsDark(nextDark);
    try {
      localStorage.setItem(THEME_KEY, next);
    } catch {
      // Ignore storage errors.
    }
  };

  return (
    <div className="grid min-h-screen grid-cols-1 md:grid-cols-[15.25rem_minmax(0,1fr)]">
      <Sidebar isDark={isDark} onToggleTheme={toggleTheme} />
      <main className="min-w-0 px-4 py-3.5 pb-10 md:px-5" id="main" tabIndex={-1}>
        <Outlet />
      </main>
    </div>
  );
}

interface RouterContext {
  queryClient: QueryClient;
}

const rootRoute = createRootRouteWithContext<RouterContext>()({
  loader: ({ context }) => context.queryClient.ensureQueryData(levelsQueryOptions()),
  component: RootLayout,
});

const indexRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/",
  beforeLoad: async ({ context }) => {
    const data = await context.queryClient.ensureQueryData(levelsQueryOptions());
    const first = data.levels?.[0];
    if (first) {
      throw redirect({ to: "/$levelId", params: { levelId: first.id } });
    }
    throw redirect({ to: "/map" });
  },
});

const mapRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/map",
  component: CampaignMap,
});

const lockedRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/locked/$levelId",
  component: function LockedRoutePage() {
    const { levelId } = lockedRoute.useParams();
    return <LockedDossier levelId={levelId} />;
  },
});

interface LevelSearch {
  tab?: TabMode;
  lesson?: number;
}

const VALID_TABS = new Set<string>(["learn", "defender", "attacker"]);

const levelRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/$levelId",
  validateSearch: (search: Record<string, unknown>): LevelSearch => {
    const rawTab = typeof search.tab === "string" && VALID_TABS.has(search.tab)
      ? (search.tab as TabMode)
      : undefined;
    const rawLesson = search.lesson !== undefined ? Number(search.lesson) : undefined;
    const lesson =
      rawLesson !== undefined && Number.isInteger(rawLesson) && rawLesson >= 0
        ? rawLesson
        : undefined;
    return { tab: rawTab, lesson };
  },
  loader: ({ context, params }) =>
    context.queryClient.ensureQueryData(levelQueryOptions(params.levelId)),
  component: function LevelRoutePage() {
    const { levelId } = levelRoute.useParams();
    const search = levelRoute.useSearch();
    const navigate = levelRoute.useNavigate();

    return (
      <LevelPage
        levelId={levelId}
        searchTab={search.tab}
        searchLesson={search.lesson}
        onUpdateSearch={(next) => {
          void navigate({
            search: (prev) => ({ ...prev, ...next }),
            replace: false,
          });
        }}
      />
    );
  },
});

const routeTree = rootRoute.addChildren([indexRoute, mapRoute, lockedRoute, levelRoute]);

export const router = createRouter({
  routeTree,
  history: createHashHistory(),
  context: { queryClient },
  defaultPreload: "intent",
});

declare module "@tanstack/react-router" {
  interface Register {
    router: typeof router;
  }
}
