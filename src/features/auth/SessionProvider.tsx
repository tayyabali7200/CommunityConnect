import { type Session, type User } from '@supabase/supabase-js';
import { useQueryClient } from '@tanstack/react-query';
import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';

import { logger } from '@/lib/logger';
import { setAuthExpiredHandler } from '@/lib/queryClient';
import { supabase } from '@/lib/supabase';

export interface SessionContextValue {
  session: Session | null;
  user: User | null;
  isLoading: boolean;
  isRecovering: boolean;
  clearRecovering: () => void;
}

const SessionContext = createContext<SessionContextValue | undefined>(undefined);

export function SessionProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();
  const [session, setSession] = useState<Session | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isRecovering, setIsRecovering] = useState(false);

  useEffect(() => {
    let isMounted = true;

    async function loadSession() {
      try {
        const { data, error } = await supabase.auth.getSession();
        if (!isMounted) return;
        if (error) {
          logger.warn('Failed to restore initial session');
        }
        setSession(data.session ?? null);
      } catch {
        if (!isMounted) return;
        logger.warn('Unexpected error restoring initial session');
        setSession(null);
      } finally {
        if (isMounted) {
          setIsLoading(false);
        }
      }
    }

    void loadSession();

    const { data: authListener } = supabase.auth.onAuthStateChange((event, nextSession) => {
      if (!isMounted) return;

      setSession(nextSession ?? null);

      if (event === 'PASSWORD_RECOVERY') {
        setIsRecovering(true);
      } else if (event === 'SIGNED_OUT') {
        setIsRecovering(false);
        queryClient.clear();
      }
    });

    setAuthExpiredHandler(() => {
      void supabase.auth.signOut();
    });

    return () => {
      isMounted = false;
      setAuthExpiredHandler(null);
      authListener.subscription.unsubscribe();
    };
  }, [queryClient]);

  const clearRecovering = () => {
    setIsRecovering(false);
  };

  return (
    <SessionContext.Provider
      value={{
        session,
        user: session?.user ?? null,
        isLoading,
        isRecovering,
        clearRecovering,
      }}
    >
      {children}
    </SessionContext.Provider>
  );
}

export function useSession(): SessionContextValue {
  const context = useContext(SessionContext);
  if (!context) {
    throw new Error('useSession must be used inside a SessionProvider.');
  }
  return context;
}
