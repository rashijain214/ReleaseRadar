import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { api } from "./api";

export type User = { id: string; name: string; email: string; githubLogin: string | null };
type AuthContextValue = {
  user: User | null;
  loading: boolean;
  acceptSession: (token: string, user: User) => void;
  signOut: () => void;
};

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(Boolean(localStorage.getItem("releaseradar_token")));

  useEffect(() => {
    if (!localStorage.getItem("releaseradar_token")) return;
    api.get<{ user: User }>("/auth/me")
      .then(({ data }) => setUser(data.user))
      .catch(() => localStorage.removeItem("releaseradar_token"))
      .finally(() => setLoading(false));
  }, []);

  const value = useMemo<AuthContextValue>(() => ({
    user,
    loading,
    acceptSession(token, nextUser) {
      localStorage.setItem("releaseradar_token", token);
      setUser(nextUser);
    },
    signOut() {
      localStorage.removeItem("releaseradar_token");
      setUser(null);
    }
  }), [user, loading]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const value = useContext(AuthContext);
  if (!value) throw new Error("useAuth must be used within AuthProvider");
  return value;
}
