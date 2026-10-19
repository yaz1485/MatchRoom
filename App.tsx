import React, { useEffect, useState } from 'react';
import { AppState, StatusBar } from 'react-native';
import LoginScreen from './src/screens/LoginScreen';
import HomeScreen from './src/screens/HomeScreen';
import { User } from './src/types';
import { supabase } from './src/lib/supabase';

const userFromSession = (sessionUser: {
  id: string;
  email?: string | null;
  user_metadata?: Record<string, unknown>;
}): User => ({
  id: sessionUser.id,
  name:
    (sessionUser.user_metadata?.nombre as string) ??
    sessionUser.email?.split('@')[0] ??
    'Usuario',
  email: sessionUser.email ?? '',
});

const App = () => {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    supabase.auth
      .getSession()
      .then(({ data }) => {
        if (data.session?.user) setUser(userFromSession(data.session.user));
      })
      .finally(() => setLoading(false));

    const sub = AppState.addEventListener('change', state => {
      if (state === 'active') supabase.auth.startAutoRefresh();
      else supabase.auth.stopAutoRefresh();
    });

    return () => sub.remove();
  }, []);

  const handleLogout = async () => {
    await supabase.auth.signOut();
    setUser(null);
  };

  if (loading) return null;

  return (
    <>
      <StatusBar barStyle="dark-content" />
      {user ? (
        <HomeScreen user={user} onLogout={handleLogout} />
      ) : (
        <LoginScreen onLogin={setUser} />
      )}
    </>
  );
};

export default App;
