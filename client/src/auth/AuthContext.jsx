import React, { createContext, useCallback, useContext, useEffect, useState } from "react";
import { api } from "../api";
import { tokenStore, onUnauthorized } from "../api/client";

const AuthCtx = createContext(null);

/* Holds the signed-in account. The token lives in localStorage; on load we
   ask the server who it belongs to, so a stale or revoked token signs out. */
export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(!!tokenStore.get());

  const signOut = useCallback(() => { tokenStore.set(null); setUser(null); }, []);
  useEffect(() => onUnauthorized(signOut), [signOut]);

  useEffect(() => {
    if (!tokenStore.get()) return;
    api.auth.me().then((r) => setUser(r.user)).catch(() => tokenStore.set(null)).finally(() => setLoading(false));
  }, []);

  const accept = ({ token, user }) => { tokenStore.set(token); setUser(user); return user; };
  const value = {
    user, loading, signOut,
    signIn: async (email, password) => accept(await api.auth.login(email, password)),
    activate: async (data) => accept(await api.auth.activate(data)),
    changePassword: async (current, next) => { const r = await api.auth.changePassword(current, next); setUser(r.user); },
  };
  return <AuthCtx.Provider value={value}>{children}</AuthCtx.Provider>;
}

export const useAuth = () => useContext(AuthCtx);
