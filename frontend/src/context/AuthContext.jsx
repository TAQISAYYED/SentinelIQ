import { createContext, useContext, useEffect, useMemo, useState } from "react";
import { authApi } from "../api/endpoints";
import { clearStoredToken, getStoredToken, setStoredToken } from "../api/axios";

const USER_KEY = "user";

const AuthContext = createContext(null);

function extractToken(payload) {
  return payload?.access || payload?.token || payload?.access_token || payload?.jwt || null;
}

function normalizeUser(payload, fallbackUsername = "") {
  if (!payload || typeof payload !== "object") {
    return null;
  }

  return {
    id: payload.id ?? payload.user_id ?? payload.pk ?? null,
    username: payload.username ?? payload.user_name ?? fallbackUsername ?? "operator",
    email: payload.email ?? "",
    firstName: payload.first_name ?? payload.firstName ?? "",
    lastName: payload.last_name ?? payload.lastName ?? "",
  };
}

function readStoredUser() {
  try {
    const raw = localStorage.getItem(USER_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

function saveUser(user) {
  localStorage.setItem(USER_KEY, JSON.stringify(user));
}

function removeUser() {
  localStorage.removeItem(USER_KEY);
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(readStoredUser);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function bootstrap() {
      const token = getStoredToken();
      if (!token) {
        setLoading(false);
        return;
      }

      try {
        const me = await authApi.me();
        const normalized = normalizeUser(me) || readStoredUser();

        if (normalized) {
          setUser(normalized);
          saveUser(normalized);
        }
      } catch {
        clearStoredToken();
        removeUser();
        setUser(null);
      } finally {
        setLoading(false);
      }
    }

    bootstrap();
  }, []);

  async function login(identifier, password) {
    const cleanIdentifier = String(identifier || "").trim();
    const data = await authApi.login({ username: cleanIdentifier, email: cleanIdentifier, password });
    const token = extractToken(data);

    if (!token) {
      throw new Error("Missing token in login response.");
    }

    setStoredToken(token);
    const userFromPayload = normalizeUser(data?.user ?? data?.profile, cleanIdentifier);

    if (userFromPayload) {
      setUser(userFromPayload);
      saveUser(userFromPayload);
      return userFromPayload;
    }

    const me = await authApi.me();
    const normalized = normalizeUser(me, cleanIdentifier);

    if (!normalized) {
      throw new Error("Unable to load user profile.");
    }

    setUser(normalized);
    saveUser(normalized);
    return normalized;
  }

  async function register(payload) {
    await authApi.register(payload);
    return login(payload.username || payload.email, payload.password);
  }

  function logout() {
    clearStoredToken();
    removeUser();
    setUser(null);
  }

  const value = useMemo(
    () => ({
      user,
      loading,
      login,
      register,
      logout,
    }),
    [user, loading],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth must be used within AuthProvider.");
  }

  return context;
}
