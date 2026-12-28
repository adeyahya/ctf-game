import { createContext, useContext, useEffect, useState } from "react";
import type { QueryClient } from "@tanstack/react-query";
import {
  Outlet,
  createHashHistory,
  createRootRouteWithContext,
  createRoute,
  createRouter,
  redirect,
} from "@tanstack/react-router";
import type { RoleName } from "./api";
import { LangProvider } from "./i18n";
import { BookCoverPage } from "./pages/BookCoverPage";
import { OSWorkspacePage, type LeftApp, type RightApp } from "./pages/OSWorkspacePage";
import { queryClient } from "./queries";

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

interface ThemeContextValue {
  isDark: boolean;
  toggleTheme: () => void;
}

const ThemeContext = createContext<ThemeContextValue>({
  isDark: true,
  toggleTheme: () => {},
});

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
    <LangProvider>
      <ThemeContext.Provider value={{ isDark, toggleTheme }}>
        <Outlet />
      </ThemeContext.Provider>
    </LangProvider>
  );
}

interface RouterContext {
  queryClient: QueryClient;
}

const rootRoute = createRootRouteWithContext<RouterContext>()({
  component: RootLayout,
});

const indexRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/",
  component: function CoverRoutePage() {
    const { isDark, toggleTheme } = useContext(ThemeContext);
    return <BookCoverPage isDark={isDark} onToggleTheme={toggleTheme} />;
  },
});

interface OSSearch {
  left?: LeftApp;
  right?: RightApp;
  lesson?: number;
}

const VALID_LEFT = new Set<string>(["story", "files", "learn"]);
const VALID_RIGHT = new Set<string>(["terminal", "notebook"]);

const osRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/os/$side/$levelId",
  beforeLoad: ({ params }) => {
    if (params.side !== "attacker" && params.side !== "defender") {
      throw redirect({ to: "/" });
    }
  },
  validateSearch: (search: Record<string, unknown>): OSSearch => {
    const left =
      typeof search.left === "string" && VALID_LEFT.has(search.left)
        ? (search.left as LeftApp)
        : undefined;
    const right =
      typeof search.right === "string" && VALID_RIGHT.has(search.right)
        ? (search.right as RightApp)
        : undefined;
    const rawLesson = search.lesson !== undefined ? Number(search.lesson) : undefined;
    const lesson =
      rawLesson !== undefined && Number.isInteger(rawLesson) && rawLesson >= 0
        ? rawLesson
        : undefined;
    return { left, right, lesson };
  },
  component: function OSRoutePage() {
    const { side, levelId } = osRoute.useParams();
    const search = osRoute.useSearch();
    const navigate = osRoute.useNavigate();
    const { isDark, toggleTheme } = useContext(ThemeContext);

    return (
      <OSWorkspacePage
        side={side as RoleName}
        levelId={levelId}
        leftApp={search.left ?? "story"}
        rightApp={search.right ?? "terminal"}
        lessonIdx={search.lesson ?? 0}
        isDark={isDark}
        onToggleTheme={toggleTheme}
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

const routeTree = rootRoute.addChildren([indexRoute, osRoute]);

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
