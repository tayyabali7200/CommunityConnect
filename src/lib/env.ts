import { z } from 'zod';

const envSchema = z.object({
  EXPO_PUBLIC_SUPABASE_URL: z
    .string()
    .trim()
    .min(1, 'Missing environment variable: EXPO_PUBLIC_SUPABASE_URL')
    .url('Invalid URL in environment variable: EXPO_PUBLIC_SUPABASE_URL'),
  EXPO_PUBLIC_SUPABASE_ANON_KEY: z
    .string()
    .trim()
    .min(1, 'Missing environment variable: EXPO_PUBLIC_SUPABASE_ANON_KEY'),
});

export type Env = z.infer<typeof envSchema>;

/**
 * Reads and validates required public Expo environment variables lazily at call time.
 * Uses static property accesses so Metro inlines EXPO_PUBLIC_* values in bundles.
 */
export function getEnv(): Env {
  const raw = {
    EXPO_PUBLIC_SUPABASE_URL: process.env.EXPO_PUBLIC_SUPABASE_URL,
    EXPO_PUBLIC_SUPABASE_ANON_KEY: process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY,
  };

  const result = envSchema.safeParse(raw);
  if (!result.success) {
    const messages = result.error.issues.map((issue) => {
      const key = String(issue.path[0] ?? 'UNKNOWN');
      const value = raw[key as keyof typeof raw];
      if (value === undefined || value.trim() === '') {
        return `Missing required environment variable: ${key}`;
      }
      return `${key}: ${issue.message}`;
    });
    throw new Error(messages.join('; '));
  }

  return result.data;
}
