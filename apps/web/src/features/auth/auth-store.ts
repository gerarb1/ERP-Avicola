import { create } from "zustand";
import { persist, createJSONStorage } from "zustand/middleware";
import { DEMO_USERS, type DemoRole } from "@/lib/demo-engine";

type Role = DemoRole;

interface AuthState {
  token: string | null;
  userId: string | null;
  userName: string | null;
  userRole: Role | null;
  isAuthenticated: boolean;
  cambiarPassword: boolean;
  demoMode: boolean;
  login: (data: {
    token: string;
    userId: string;
    userName: string;
    userRole: Role | string;
    cambiarPassword?: boolean;
  }) => void;
  enterDemo: (role?: Role) => void;
  switchDemoRole: (role: Role) => void;
  logout: () => void;
}

export const useAuthStore = create<AuthState>()(
  persist(
    (set) => ({
      token: null,
      userId: null,
      userName: null,
      userRole: null,
      isAuthenticated: false,
      cambiarPassword: false,
      demoMode: false,
      login: (data) =>
        set({
          ...data,
          cambiarPassword: data.cambiarPassword ?? false,
          userRole: data.userRole as Role,
          isAuthenticated: true,
          demoMode: false,
        }),
      enterDemo: (role = "administrador") => {
        const u = DEMO_USERS[role];
        set({
          token: "demo-session-token",
          userId: u.id,
          userName: u.nombre,
          userRole: u.rol,
          isAuthenticated: true,
          cambiarPassword: false,
          demoMode: true,
        });
      },
      switchDemoRole: (role) => {
        const u = DEMO_USERS[role];
        set({
          token: "demo-session-token",
          userId: u.id,
          userName: u.nombre,
          userRole: u.rol,
          isAuthenticated: true,
          cambiarPassword: false,
          demoMode: true,
        });
      },
      logout: () =>
        set({
          token: null,
          userId: null,
          userName: null,
          userRole: null,
          isAuthenticated: false,
          cambiarPassword: false,
          demoMode: false,
        }),
    }),
    {
      name: "auth-storage-v2",
      storage: createJSONStorage(() => sessionStorage),
    },
  ),
);
