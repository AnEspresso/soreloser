import { createHashHistory, createRootRoute, createRoute, createRouter, lazyRouteComponent, Outlet } from "@tanstack/react-router";
import { AppShell } from "./components/shell";
import { ErrorView } from "./components/error-view";
import { Today } from "./components/today";

const root = createRootRoute({
  component: () => (
    <AppShell>
      <Outlet />
    </AppShell>
  ),
});

const page = <Path extends string>(path: Path) => ({ getParentRoute: () => root, path });

const routes = root.addChildren([
  createRoute({ ...page("/"), component: Today }),
  createRoute({ ...page("/session"), component: lazyRouteComponent(() => import("./components/session-view"), "SessionView") }),
  createRoute({ ...page("/library"), component: lazyRouteComponent(() => import("./components/library-view"), "LibraryView") }),
  createRoute({ ...page("/library/$exerciseId"), component: lazyRouteComponent(() => import("./components/exercise-view"), "ExerciseView") }),
  createRoute({ ...page("/progress"), component: lazyRouteComponent(() => import("./components/progress-view"), "ProgressView") }),
  createRoute({ ...page("/history"), component: lazyRouteComponent(() => import("./components/history-view"), "HistoryList") }),
  createRoute({ ...page("/history/$workoutId"), component: lazyRouteComponent(() => import("./components/history-view"), "HistoryDetail") }),
  createRoute({ ...page("/you"), component: lazyRouteComponent(() => import("./components/you-view"), "YouView") }),
]);

/**
 * Addresses look like .../#/progress. A static host only knows about index.html, so a refresh on a plain
 * /progress would be a 404 there, and the part after # never leaves the phone.
 */
export const router = createRouter({
  routeTree: routes,
  history: typeof window === "undefined" ? undefined : createHashHistory(),
  defaultPreload: "intent",
  defaultErrorComponent: ErrorView,
  scrollRestoration: true,
});

declare module "@tanstack/react-router" {
  interface Register {
    router: typeof router;
  }
}
