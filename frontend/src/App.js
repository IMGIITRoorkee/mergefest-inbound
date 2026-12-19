import "./App.css";
import { BrowserRouter, Route, Routes } from "react-router-dom";
import Login from "./pages/Login";
import Dashboard from "./pages/dashboard";
import { CssBaseline, ThemeProvider } from "@mui/material";
import { buildTheme } from "./theme";
import SeasonPage from "./pages/SeasonPage";
import Information from "./pages/information";
import Panels from "./pages/panels";
import Users from "./pages/users";
import Chat from "./pages/chat";
import { useSelector } from "react-redux";
import Assessment from "./pages/assessment";
import Student from "./pages/Student";
import PanelPage from "./pages/PanelPage";
import Kit from "./pages/Kit";
import { useMemo } from "react";

function App() {
  const themeName = useSelector((state) => state.theme.theme);
  const theme = useMemo(() => buildTheme(themeName), [themeName]);

  return (
    <ThemeProvider theme={theme}>
      <CssBaseline />
      <BrowserRouter>
        <Routes>
          <Route path="" element={<Dashboard />} />
          <Route path="/login" element={<Login />} />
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
        </Routes>
      </BrowserRouter>
    </ThemeProvider>
  );
}

export default App;
