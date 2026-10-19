  import 'react-native-url-polyfill/auto';
  import AsyncStorage from '@react-native-async-storage/async-storage';
  import { createClient } from '@supabase/supabase-js';
  import Config from 'react-native-config';

  // Leemos process.env de forma segura para TypeScript
  const envProcess = typeof process !== 'undefined' ? process.env : {};

  const supabaseUrl =
    Config.SUPABASE_URL ||
    envProcess.SUPABASE_URL ||
    'https://vfxpuoveqfvpdiobeudn.supabase.co';

  const supabaseAnonKey =
    Config.SUPABASE_ANON_KEY ||
    envProcess.SUPABASE_ANON_KEY ||
    'sb_publishable_lyFVrUjf1led6gsvzN7KRA_G6Jgh5x3';

  if (!supabaseUrl || !supabaseAnonKey) {
    console.warn(
      'Faltan SUPABASE_URL / SUPABASE_ANON_KEY. Revisa tu archivo .env y reconstruye la app.'
    );
  }

  export const supabase = createClient(supabaseUrl, supabaseAnonKey, {
    auth: {
      storage: AsyncStorage,
      autoRefreshToken: true,
      persistSession: true,
      detectSessionInUrl: false,
    },
  });