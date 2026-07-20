import { useEffect, useState } from "react";
import "@/App.css";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import Login from "@/pages/Login";
import DictationPage from "@/pages/DictationPage";
import { Toaster } from "sonner";

const AUTH_KEY = "lda_auth";

function useAuth() {
  const [auth, setAuth] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem(AUTH_KEY) || "null");
    } catch {
      return null;
    }
  });

  const login = (data) => {
    localStorage.setItem(AUTH_KEY, JSON.stringify(data));
    setAuth(data);
  };
  const logout = () => {
    localStorage.removeItem(AUTH_KEY);
    setAuth(null);
  };

  return { auth, login, logout };
}

function App() {
  const { auth, login, logout } = useAuth();

  useEffect(() => {
    document.title = "Legal Dictation Assistant";
  }, []);

  return (
    <div className="App min-h-screen bg-[#F8F9FA] text-[#18181B]">
      <Toaster
        position="bottom-right"
        toastOptions={{
          style: { fontFamily: "IBM Plex Sans, sans-serif" },
        }}
      />
      <BrowserRouter>
        <Routes>
          <Route
            path="/login"
            element={
              auth ? <Navigate to="/dictation" replace /> : <Login onLogin={login} />
            }
          />
          <Route
            path="/dictation"
            element={
              auth ? (
                <DictationPage user={auth} onLogout={logout} />
              ) : (
                <Navigate to="/login" replace />
              )
            }
          />
          <Route path="*" element={<Navigate to={auth ? "/dictation" : "/login"} replace />} />
        </Routes>
      </BrowserRouter>
    </div>
  );
}

export default App;
