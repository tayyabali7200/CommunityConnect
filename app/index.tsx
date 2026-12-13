import { useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { logger } from '@/lib/logger';
import { supabase } from '@/lib/supabase';

export default function IndexScreen() {
  // TEMPORARY dev check, remove in Phase 1
  const [supabaseStatus, setSupabaseStatus] = useState<string>('Checking Supabase...');

  useEffect(() => {
    let isMounted = true;

    async function checkSupabase() {
      try {
        const { error } = await supabase.auth.getSession();
        if (!isMounted) return;
        if (error) {
          logger.warn('Supabase session check returned an error', error.message);
          setSupabaseStatus(error.message);
        } else {
          setSupabaseStatus('Supabase: connected');
        }
      } catch (err) {
        if (!isMounted) return;
        const message = err instanceof Error ? err.message : 'Unable to connect to Supabase';
        logger.warn('Supabase connection check failed', message);
        setSupabaseStatus(message);
      }
    }

    void checkSupabase();

    return () => {
      isMounted = false;
    };
  }, []);

  return (
    <View style={styles.container}>
      <Text style={styles.title}>CommunityConnect</Text>
      {/* TEMPORARY dev check, remove in Phase 1 */}
      <Text style={styles.status}>{supabaseStatus}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
    gap: 12,
  },
  title: {
    fontSize: 24,
    fontWeight: '700',
  },
  status: {
    fontSize: 14,
    textAlign: 'center',
  },
});
