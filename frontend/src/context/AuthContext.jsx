import { createContext, useContext, useEffect, useState } from 'react';
import { api } from '../api/client';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [token, setToken] = useState(() => localStorage.getItem('jobportal_token'));
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  // true right after a fresh sign-in: shows the welcome transition once
  const [welcome, setWelcome] = useState(false);
  // set while the goodbye transition is playing (holds a snapshot of who is signing out)
  const [farewell, setFarewell] = useState(null);

  useEffect(() => {
    if (!token) {
      setLoading(false);
      return;
    }
    api
      .me(token)
      .then(({ user }) => setUser(user))
      .catch(() => {
        localStorage.removeItem('jobportal_token');
        setToken(null);
      })
      .finally(() => setLoading(false));
  }, [token]);

  function login(newToken, newUser) {
    localStorage.setItem('jobportal_token', newToken);
    setToken(newToken);
    setUser(newUser);
    setWelcome(true);
  }

  function endWelcome() {
    setWelcome(false);
  }

  // Real sign-out: clears the session.
  function finishLogout() {
    localStorage.removeItem('jobportal_token');
    setToken(null);
    setUser(null);
    setWelcome(false);
  }

  function endFarewell() {
    setFarewell(null);
  }

  // Called by the Sign out buttons: plays the goodbye transition first,
  // the session is cleared in the middle of it (see finishLogout).
  function logout() {
    if (farewell) return;
    if (!user) {
      finishLogout();
      return;
    }
    setFarewell({ full_name: user.full_name, avatar_path: user.avatar_path, role: user.role });
  }

  function updateUser(patch) {
    setUser((prev) => (prev ? { ...prev, ...patch } : prev));
  }

  return (
    <AuthContext.Provider value={{ token, user, loading, login, logout, updateUser, welcome, endWelcome, farewell, finishLogout, endFarewell }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}