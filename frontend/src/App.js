import { useEffect } from "react";
import "@/App.css";
import { BrowserRouter, Routes, Route, Navigate, Outlet } from "react-router-dom";
import { Toaster } from "sonner";
import { ThemeProvider } from "next-themes";
import { useAuthStore } from "@/lib/auth";
import AppShell from "@/components/AppShell";
import Login from "@/pages/Login";
import Register from "@/pages/Register";
import Dashboard from "@/pages/Dashboard";
import Workspaces from "@/pages/Workspaces";
import Workspace from "@/pages/Workspace";
import Subscription from "@/pages/Subscription";
import AuditLogs from "@/pages/AuditLogs";
import Admin from "@/pages/Admin";
import IndiaCode from "@/pages/IndiaCode";

function RequireAuth() {
  const isAuthed = useAuthStore((s) => !!s.accessToken);
  return isAuthed ? <AppShell /> : <Navigate to="/login" replace />;
}

function RequireAdmin() {
  const role = useAuthStore((s) => s.user?.role);
  return role === "admin" ? <Outlet /> : <Navigate to="/dashboard" replace />;
}

// Preserve /cases/:id bookmarks: forward to /workspaces/:id
function LegacyCaseRedirect() {
  const path = window.location.pathname.replace(/^\/cases/, "/workspaces");
  return <Navigate to={path} replace />;
}

function App() {
  useEffect(() => { document.title = "Dictly Legal · AI Legal OS"; }, []);
  return (
    <ThemeProvider attribute="class" defaultTheme="light" enableSystem={false} storageKey="dictly_theme">
      <div className="App min-h-screen bg-[#F8F9FA] dark:bg-[#0B0F14] text-[#18181B] dark:text-[#E2E8F0]">
        <Toaster
          position="bottom-right"
          theme="system"
          toastOptions={{ style: { fontFamily: "IBM Plex Sans, sans-serif" } }}
        />
        <BrowserRouter>
          <Routes>
            <Route path="/login" element={<Login />} />
            <Route path="/register" element={<Register />} />
            <Route element={<RequireAuth />}>
              <Route index element={<Navigate to="/dashboard" replace />} />
              <Route path="/dashboard" element={<Dashboard />} />
              <Route path="/workspaces" element={<Workspaces />} />
              <Route path="/workspaces/:id" element={<Workspace />} />
              {/* Legacy paths — redirect to new URLs so existing bookmarks keep working */}
              <Route path="/cases" element={<Navigate to="/workspaces" replace />} />
              <Route path="/cases/:id" element={<LegacyCaseRedirect />} />
              <Route path="/dictation" element={<Navigate to="/workspaces" replace />} />
              <Route path="/clients" element={<Navigate to="/workspaces" replace />} />
              <Route path="/subscription" element={<Subscription />} />
              <Route path="/audit" element={<AuditLogs />} />
              <Route path="/india-code" element={<IndiaCode />} />
              <Route element={<RequireAdmin />}>
                <Route path="/admin" element={<Admin />} />
              </Route>
            </Route>
            <Route path="*" element={<Navigate to="/dashboard" replace />} />
          </Routes>
        </BrowserRouter>
      </div>
    </ThemeProvider>
  );
}

export default App;
