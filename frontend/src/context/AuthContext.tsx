import React, { createContext, useContext, useEffect, useState, useCallback } from "react";
import { Platform } from "react-native";
import * as Linking from "expo-linking";
import * as WebBrowser from "expo-web-browser";
import { apiFetch, setToken, clearToken, getToken } from "../api/client";

interface Operator {
  user_id: string;
  email: string;
  name: string;
  picture?: string;
  codename?: string;
  rank: string;
  xp: number;
  discipline_score: number;
  readiness: number;
  streak: number;
  doctrine?: string;
  commander?: string;
  onboarded: boolean;
}

interface AuthCtx {
  user: Operator | null;
  loading: boolean;
  signInWithGoogle: () => Promise<void>;
  logout: () => Promise<void>;
  refreshUser: () => Promise<void>;
}

const AuthContext = createContext<AuthCtx | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<Operator | null>(null);
  const [loading, setLoading] = useState(true);

  const refreshUser = useCallback(async () => {
    try {
      const u = await apiFetch("/auth/me");
      setUser(u);
    } catch {
      setUser(null);
    }
  }, []);

  const processSessionId = useCallback(async (sessionId: string) => {
    try {
      const res = await apiFetch("/auth/google/session", {
        method: "POST",
        body: JSON.stringify({ session_id: sessionId }),
      });
      if (res?.session_token) {
        await setToken(res.session_token);
        setUser(res.user);
      }
    } catch (e) {
      console.warn("processSessionId failed", e);
    }
  }, []);

  // Mount: check existing token and handle web URL hash, mobile deep link
  useEffect(() => {
    (async () => {
      try {
        // Web: check URL hash/query for session_id
        if (Platform.OS === "web" && typeof window !== "undefined") {
          const hash = window.location.hash || "";
          const search = window.location.search || "";
          const hashMatch = hash.match(/session_id=([^&]+)/);
          const queryMatch = search.match(/session_id=([^&]+)/);
          const sid = hashMatch?.[1] || queryMatch?.[1];
          if (sid) {
            await processSessionId(sid);
            window.history.replaceState(null, "", window.location.pathname);
            setLoading(false);
            return;
          }
        }

        // Mobile: cold-start deep link
        if (Platform.OS !== "web") {
          const initial = await Linking.getInitialURL();
          if (initial) {
            const m = initial.match(/session_id=([^&]+)/);
            if (m?.[1]) {
              await processSessionId(m[1]);
              setLoading(false);
              return;
            }
          }
        }

        const tok = await getToken();
        if (tok) await refreshUser();
      } finally {
        setLoading(false);
      }
    })();

    // Mobile hot link listener
    if (Platform.OS !== "web") {
      const sub = Linking.addEventListener("url", (event) => {
        const m = event.url.match(/session_id=([^&]+)/);
        if (m?.[1]) processSessionId(m[1]);
      });
      return () => sub.remove();
    }
  }, [processSessionId, refreshUser]);

  const signInWithGoogle = useCallback(async () => {
    let redirectUrl: string;
    if (Platform.OS === "web") {
      if (typeof window === "undefined") return;
      redirectUrl = window.location.origin + "/";
    } else {
      redirectUrl = Linking.createURL("auth");
    }

    const authUrl = `https://auth.emergentagent.com/?redirect=${encodeURIComponent(redirectUrl)}`;

    if (Platform.OS === "web") {
      if (typeof window === "undefined") return;
      window.location.href = authUrl;
      return;
    }

    const result = await WebBrowser.openAuthSessionAsync(authUrl, redirectUrl);
    if (result.type === "success" && result.url) {
      const m = result.url.match(/session_id=([^&]+)/);
      if (m?.[1]) {
        await processSessionId(m[1]);
      }
    }
  }, [processSessionId]);

  const logout = useCallback(async () => {
    try {
      await apiFetch("/auth/logout", { method: "POST" });
    } catch {}
    await clearToken();
    setUser(null);
  }, []);

  return (
    <AuthContext.Provider value={{ user, loading, signInWithGoogle, logout, refreshUser }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthCtx {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be within AuthProvider");
  return ctx;
}
