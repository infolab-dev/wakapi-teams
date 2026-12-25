import { lazy, Suspense } from "react";
import { Navigate, Route, Routes } from "react-router";
import { AppLayout } from "./components/AppLayout";
import { ErrorBoundary } from "./components/ErrorBoundary";
import { Loading, RequireAuth } from "./components/RequireAuth";
import { RequireAdmin } from "./components/RequireAdmin";
import { LoginPage } from "./pages/LoginPage";

const HomePage = lazy(() =>
  import("./pages/HomePage").then((module) => ({ default: module.HomePage })),
);
const TeamPage = lazy(() =>
  import("./pages/TeamPage").then((module) => ({ default: module.TeamPage })),
);
const DevelopersPage = lazy(() =>
  import("./pages/DevelopersPage").then((module) => ({
    default: module.DevelopersPage,
  })),
);
const DeveloperPage = lazy(() =>
  import("./pages/DeveloperPage").then((module) => ({
    default: module.DeveloperPage,
  })),
);
const AIPage = lazy(() =>
  import("./pages/AIPage").then((module) => ({ default: module.AIPage })),
);
const SettingsPage = lazy(() =>
  import("./pages/SettingsPage").then((module) => ({
    default: module.SettingsPage,
  })),
);

export function App() {
  return (
    <ErrorBoundary>
      <Suspense fallback={<Loading />}>
        <Routes>
          <Route path="/login" element={<LoginPage />} />
          <Route element={<RequireAuth />}>
            <Route element={<AppLayout />}>
              <Route path="/" element={<HomePage />} />
              <Route path="/teams/:teamId" element={<TeamPage />} />
              <Route path="/settings" element={<SettingsPage />} />
              <Route element={<RequireAdmin />}>
                <Route path="/developers" element={<DevelopersPage />} />
                <Route path="/developers/:username" element={<DeveloperPage />} />
                <Route path="/ai" element={<AIPage />} />
              </Route>
            </Route>
          </Route>
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </Suspense>
    </ErrorBoundary>
  );
}
