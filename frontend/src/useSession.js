import { useCallback, useEffect, useState } from "react";
import { api } from "./api.js";

export function useSession() {
  const [user, setUser] = useState(null);
  const [publicDemo, setPublicDemo] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const refresh = useCallback(async () => {
    setLoading(true);
    try {
      const session = await api.session();
      setUser(session.user);
      setPublicDemo(Boolean(session.publicDemo));
      setError("");
      return session.user;
    } catch {
      setError("Couldn't connect to TaskTie. Check that the API is running and try again.");
      return null;
    } finally {
      setLoading(false);
    }
  }, []);
  useEffect(() => { void refresh(); }, [refresh]);

  async function authenticate(mode, email, password) {
    if (mode === "register") await api.register({ email, password });
    else {
      const result = await api.login({ email, password });
      if (result?.requiresTwoFactor) return { requiresTwoFactor: true };
    }
    await refresh();
    return { requiresTwoFactor: false };
  }

  async function verifyFactor(code) {
    await api.verifyFactor({ code });
    await refresh();
  }

  async function cancelFactor() {
    await api.cancelFactor();
  }

  async function signOut() {
    await api.logout();
    setUser(null);
    await refresh();
  }

  return { user, publicDemo, loading, error, refresh, authenticate, verifyFactor, cancelFactor, signOut };
}
