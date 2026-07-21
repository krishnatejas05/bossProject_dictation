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
import Cases from "@/pages/Cases";
import CaseDetail from "@/pages/CaseDetail";
import Clients from "@/pages/Clients";
import DictationPage from "@/pages/DictationPage";
import Subscription from "@/pages/Subscription";
import AuditLogs from "@/pages/AuditLogs";
import Admin from "@/pages/Admin";

function RequireAuth() {
  const isAuthed = useAuthStore((s) => !!s.accessToken);
  return isAuthed ? <AppShell /> : <Navigate to="/login" replace />;
}

function RequireAdmin() {
  const role = useAuthStore((s) => s.user?.role);
  return role === "admin" ? <Outlet /> : <Navigate to="/dashboard" replace />;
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
              <Route path="/cases" element={<Cases />} />
              <Route path="/cases/:id" element={<CaseDetail />} />
              <Route path="/clients" element={<Clients />} />
              <Route path="/dictation" element={<DictationPage />} />
              <Route path="/subscription" element={<Subscription />} />
              <Route path="/audit" element={<AuditLogs />} />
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
