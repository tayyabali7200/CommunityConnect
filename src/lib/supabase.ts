import 'react-native-url-polyfill/auto';

import AsyncStorage from '@react-native-async-storage/async-storage';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { AppState } from 'react-native';

import { getEnv } from '@/lib/env';
import { type Database } from '@/types/database';

let client: SupabaseClient<Database> | null = null;
let appStateListenerRegistered = false;

/**
 * Lazily initializes and returns the singleton Supabase client so missing env
 * variables are surfaced cleanly by callers rather than crashing at import time.
 */
export function getSupabase(): SupabaseClient<Database> {
  if (!client) {
    const env = getEnv();
    client = createClient<Database>(
      env.EXPO_PUBLIC_SUPABASE_URL,
      env.EXPO_PUBLIC_SUPABASE_ANON_KEY,
      {
        auth: {
          storage: AsyncStorage,
          autoRefreshToken: true,
          persistSession: true,
          detectSessionInUrl: false,
        },
      },
    );

    if (!appStateListenerRegistered) {
      appStateListenerRegistered = true;
      AppState.addEventListener('change', (state) => {
        if (state === 'active') {
          client?.auth.startAutoRefresh();
        } else {
          client?.auth.stopAutoRefresh();
        }
      });
    }
  }

  return client;
}

export const supabase: SupabaseClient<Database> = new Proxy({} as SupabaseClient<Database>, {
  get(_target, prop) {
    const instance = getSupabase();
    const value = Reflect.get(instance, prop, instance);
    return typeof value === 'function' ? value.bind(instance) : value;
  },
});
