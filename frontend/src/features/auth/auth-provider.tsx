"use client";

import { createContext, type ReactNode, useCallback, useContext, useEffect, useMemo, useState } from "react";
import * as client from "@/lib/api/client";
import type { AuthUser } from "@/lib/api/client";

type AuthState =
  | { status: "loading" | "anonymous" | "unavailable"; user: null }
  | { status: "authenticated"; user: AuthUser };

interface AuthContextValue {
  status: AuthState["status"];
  user: AuthUser | null;
  login: typeof client.login;
  logout: () => Promise<void>;
  logoutEverywhere: () => Promise<void>;
  updateUser: (user: AuthUser) => void;
  retry: () => void;
}

const ANONYMOUS: AuthState = { status: "anonymous", user: null };
const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<AuthState>({ status: "loading", user: null });

  const restore = useCallback(() => {
    client.refreshSession().then(
      (user) => setState({ status: "authenticated", user }),
      (error: unknown) => {
        const isAnonymous = error instanceof client.ApiError && error.status === 401;
        setState(isAnonymous ? ANONYMOUS : { status: "unavailable", user: null });
      },
    );
  }, []);

  useEffect(() => {
    client.setSessionLostHandler(() => setState(ANONYMOUS));
    restore();
  }, [restore]);

  const value = useMemo<AuthContextValue>(
    () => ({
      ...state,
      async login(body) {
        const user = await client.login(body);
        setState({ status: "authenticated", user });
        return user;
      },
      async logout() {
        await client.logout();
        setState(ANONYMOUS);
      },
      async logoutEverywhere() {
        await client.logoutEverywhere();
        setState(ANONYMOUS);
      },
      updateUser: (user) => setState({ status: "authenticated", user }),
      retry() {
        setState({ status: "loading", user: null });
        restore();
      },
    }),
    [state, restore],
  );
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const value = useContext(AuthContext);
  if (!value) throw new Error("useAuth используется вне AuthProvider");
  return value;
}
