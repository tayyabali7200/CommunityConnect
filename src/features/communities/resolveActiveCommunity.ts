import { type Database } from '@/types/database';

export type MemberRole = Database['public']['Enums']['member_role'];
export type MemberStatus = Database['public']['Enums']['member_status'];

export interface CommunityMembership {
  id: string;
  name: string;
  description: string | null;
  role: MemberRole;
  status: MemberStatus;
}

/**
 * Purely resolves which community id should be active for a user:
 * prefers storedId if it belongs to an active membership, else the first active
 * membership, else null.
 */
export function resolveActiveCommunity(
  memberships: readonly CommunityMembership[],
  storedId: string | null,
): string | null {
  const activeMemberships = memberships.filter((membership) => membership.status === 'active');

  if (storedId && activeMemberships.some((membership) => membership.id === storedId)) {
    return storedId;
  }

  return activeMemberships[0]?.id ?? null;
}
