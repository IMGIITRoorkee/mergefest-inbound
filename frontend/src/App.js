import "./App.css";
import { BrowserRouter, Route, Routes } from "react-router-dom";
import { CssBaseline, ThemeProvider } from "@mui/material";
import { buildTheme } from "./theme";
import { useSelector } from "react-redux";
import { lazy, Suspense, useMemo } from "react";
import AppLayout from "./components/AppLayout";
import PageErrorBoundary from "./components/PageErrorBoundary";
import PageLoader from "./components/PageLoader";

// Each page is downloaded the first time someone opens it.
const Login = lazy(() => import("./pages/Login"));
const Dashboard = lazy(() => import("./pages/dashboard"));
const SeasonPage = lazy(() => import("./pages/SeasonPage"));
const Information = lazy(() => import("./pages/information"));
const Panels = lazy(() => import("./pages/panels"));
const Users = lazy(() => import("./pages/users"));
const Chat = lazy(() => import("./pages/chat"));
const Assessment = lazy(() => import("./pages/assessment"));
const Student = lazy(() => import("./pages/Student"));
const PanelPage = lazy(() => import("./pages/PanelPage"));
const Kit = lazy(() => import("./pages/Kit"));

function App() {
  const themeName = useSelector((state) => state.theme.theme);
  const theme = useMemo(() => buildTheme(themeName), [themeName]);

  return (
    <ThemeProvider theme={theme}>
      <CssBaseline />
      <BrowserRouter>
        <PageErrorBoundary>
          <Suspense fallback={<PageLoader fullScreen />}>
            <Routes>
              <Route path="/login" element={<Login />} />
              {/* Signed-in pages share one sidebar, which stays while a page loads. */}
              <Route element={<AppLayout />}>
                <Route path="" element={<Dashboard />} />
                <Route path="/dashboard" element={<Dashboard />} />
                <Route path="/season" element={<SeasonPage />} />
                <Route path="/information" element={<Information />} />
                <Route path="/panels" element={<Panels />} />
                <Route path="/users" element={<Users />} />
                <Route path="/chat" element={<Chat />} />
                <Route path="/assessment" element={<Assessment />} />
                <Route path="/student/:id" element={<Student />} />
                <Route path="/panel/:id" element={<PanelPage />} />
                <Route path="/kit" element={<Kit />} />
              </Route>
            </Routes>
          </Suspense>
        </PageErrorBoundary>
      </BrowserRouter>
    </ThemeProvider>
  );
}

export default App;
