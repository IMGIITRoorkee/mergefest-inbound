import { lazy, Suspense } from "react";
import { Outlet, useLocation, useMatch } from "react-router-dom";
import PageErrorBoundary from "./PageErrorBoundary";
import PageLoader from "./PageLoader";

// The sidebar is downloaded with the first signed-in page, so the sign-in page doesn't pay for it.
const Template = lazy(() => import("./Template"));

export default function AppLayout() {
  const { pathname } = useLocation();
  // Chat is exactly as tall as the screen and scrolls inside itself.
  const fill = Boolean(useMatch("/chat"));

  return (
    <Template fill={fill}>
      <PageErrorBoundary resetKey={pathname}>
        <Suspense fallback={<PageLoader />}>
          <Outlet />
        </Suspense>
      </PageErrorBoundary>
    </Template>
  );
}
