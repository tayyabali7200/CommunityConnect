import { getEnv } from '@/lib/env';

describe('getEnv', () => {
  const originalUrl = process.env.EXPO_PUBLIC_SUPABASE_URL;
  const originalAnonKey = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY;

  beforeEach(() => {
    delete process.env.EXPO_PUBLIC_SUPABASE_URL;
    delete process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY;
  });

  afterAll(() => {
    if (originalUrl !== undefined) {
      process.env.EXPO_PUBLIC_SUPABASE_URL = originalUrl;
    } else {
      delete process.env.EXPO_PUBLIC_SUPABASE_URL;
    }

    if (originalAnonKey !== undefined) {
      process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY = originalAnonKey;
    } else {
      delete process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY;
    }
  });

  it('throws an error naming EXPO_PUBLIC_SUPABASE_URL when it is missing', () => {
    process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY = 'test-anon-key';

    expect(() => getEnv()).toThrow(/EXPO_PUBLIC_SUPABASE_URL/);
  });

  it('throws an error naming EXPO_PUBLIC_SUPABASE_ANON_KEY when it is missing', () => {
    process.env.EXPO_PUBLIC_SUPABASE_URL = 'https://example.supabase.co';

    expect(() => getEnv()).toThrow(/EXPO_PUBLIC_SUPABASE_ANON_KEY/);
  });

  it('throws an error naming EXPO_PUBLIC_SUPABASE_URL when it is not a valid URL', () => {
    process.env.EXPO_PUBLIC_SUPABASE_URL = 'not-a-valid-url';
    process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY = 'test-anon-key';

    expect(() => getEnv()).toThrow(/EXPO_PUBLIC_SUPABASE_URL/);
  });

  it('returns validated values when both environment variables are present', () => {
    process.env.EXPO_PUBLIC_SUPABASE_URL = 'https://example.supabase.co';
    process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY = 'test-anon-key';

    expect(getEnv()).toEqual({
      EXPO_PUBLIC_SUPABASE_URL: 'https://example.supabase.co',
      EXPO_PUBLIC_SUPABASE_ANON_KEY: 'test-anon-key',
    });
  });
});
