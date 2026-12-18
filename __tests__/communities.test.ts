import {
  resolveActiveCommunity,
  type CommunityMembership,
} from '@/features/communities/resolveActiveCommunity';
import {
  createCommunitySchema,
  isValidInviteCode,
  normalizeInviteCode,
} from '@/features/communities/schemas';

describe('invite code helpers', () => {
  it('normalizes valid full and 4-char invite codes', () => {
    expect(normalizeInviteCode('comm-abcd')).toBe('COMM-ABCD');
    expect(normalizeInviteCode('abcd')).toBe('COMM-ABCD');
    expect(normalizeInviteCode('  COMM-ab2c ')).toBe('COMM-AB2C');
  });

  it('rejects codes with lookalike characters or wrong format', () => {
    const zeroOil = normalizeInviteCode('COMM-0OIL');
    expect(zeroOil).toBe('COMM-0OIL');
    expect(isValidInviteCode(zeroOil)).toBe(false);

    const hello = normalizeInviteCode('hello');
    expect(hello).toBe('HELLO');
    expect(isValidInviteCode(hello)).toBe(false);

    expect(isValidInviteCode('COMM-ABCD')).toBe(true);
    expect(isValidInviteCode('COMM-29HZ')).toBe(true);
    expect(isValidInviteCode('ABCD')).toBe(false);
    expect(isValidInviteCode('COMM-ABC')).toBe(false);
  });
});

describe('createCommunitySchema', () => {
  it('validates community name length (3-60) and optional description (<= 280)', () => {
    expect(createCommunitySchema.safeParse({ name: 'Ab' }).success).toBe(false);
    expect(createCommunitySchema.safeParse({ name: 'A'.repeat(61) }).success).toBe(false);
    expect(
      createCommunitySchema.safeParse({ name: 'Oakwood', description: 'A'.repeat(281) }).success,
    ).toBe(false);

    const valid = createCommunitySchema.safeParse({
      name: '  Oakwood Heights  ',
      description: '  ',
    });
    expect(valid.success).toBe(true);
    if (valid.success) {
      expect(valid.data).toEqual({ name: 'Oakwood Heights', description: undefined });
    }
  });
});

describe('resolveActiveCommunity', () => {
  const activeA: CommunityMembership = {
    id: 'c-a',
    name: 'Alpha',
    description: null,
    role: 'admin',
    status: 'active',
  };
  const pendingB: CommunityMembership = {
    id: 'c-b',
    name: 'Beta',
    description: null,
    role: 'member',
    status: 'pending',
  };
  const activeC: CommunityMembership = {
    id: 'c-c',
    name: 'Gamma',
    description: null,
    role: 'member',
    status: 'active',
  };

  it('returns storedId when it belongs to an active membership', () => {
    expect(resolveActiveCommunity([activeA, pendingB, activeC], 'c-c')).toBe('c-c');
  });

  it('falls back to first active membership when storedId belongs to a pending membership', () => {
    expect(resolveActiveCommunity([pendingB, activeC], 'c-b')).toBe('c-c');
    expect(resolveActiveCommunity([pendingB], 'c-b')).toBeNull();
  });

  it('falls back to first active membership when storedId is missing', () => {
    expect(resolveActiveCommunity([pendingB, activeA, activeC], null)).toBe('c-a');
    expect(resolveActiveCommunity([activeA, activeC], 'non-existent')).toBe('c-a');
  });

  it('returns null when user has no memberships', () => {
    expect(resolveActiveCommunity([], 'c-a')).toBeNull();
    expect(resolveActiveCommunity([], null)).toBeNull();
  });
});
