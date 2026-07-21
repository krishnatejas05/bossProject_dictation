// Zustand auth store — persists JWT in localStorage.
import { create } from "zustand";
import { persist } from "zustand/middleware";

export const useAuthStore = create(
  persist(
    (set, get) => ({
      user: null,
      accessToken: null,
      refreshToken: null,
      setAuth: (data) => {
        // data: { access_token, refresh_token, user }
        if (!data) return;
        set({
          user: data.user,
          accessToken: data.access_token,
          refreshToken: data.refresh_token,
        });
      },
      setUser: (user) => set({ user }),
      logout: () => set({ user: null, accessToken: null, refreshToken: null }),
      isAuthenticated: () => !!get().accessToken,
      hasRole: (...roles) => roles.includes(get().user?.role),
    }),
    { name: "dictly_auth_v2" },
  ),
);
