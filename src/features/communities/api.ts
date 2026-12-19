import {
  type CommunityMembership,
  type MemberRole,
  type MemberStatus,
} from '@/features/communities/resolveActiveCommunity';
import { normalizeInviteCode } from '@/features/communities/schemas';
import { AppError, toAppError } from '@/lib/errors';
import { supabase } from '@/lib/supabase';

export interface CommunitySearchResult {
  id: string;
  name: string;
  description: string | null;
}

interface RawMembershipRow {
  role: MemberRole;
  status: MemberStatus;
  community:
    | { id: string; name: string; description: string | null }
    | { id: string; name: string; description: string | null }[]
    | null;
}

function extractCommunity(
  community: RawMembershipRow['community'],
): { id: string; name: string; description: string | null } | null {
  if (!community) return null;
  return Array.isArray(community) ? (community[0] ?? null) : community;
}

export async function listMyCommunities(userId: string): Promise<CommunityMembership[]> {
  try {
    const { data, error } = await supabase
      .from('memberships')
      .select('role, status, community:communities(id, name, description)')
      .eq('user_id', userId)
      .order('created_at', { ascending: true });

    if (error) {
      throw toAppError(error);
    }

    const rows = (data ?? []) as unknown as RawMembershipRow[];
    const result: CommunityMembership[] = [];

    for (const row of rows) {
      const community = extractCommunity(row.community);
      if (community) {
        result.push({
          id: community.id,
          name: community.name,
          description: community.description,
          role: row.role,
          status: row.status,
        });
      }
    }

    return result;
  } catch (error) {
    if (error instanceof AppError) throw error;
    throw toAppError(error);
  }
}

export async function createCommunity(name: string, description?: string): Promise<string> {
  try {
    const { data, error } = await supabase.rpc('create_community', {
      p_name: name,
      p_description: description,
    });

    if (error) {
      throw toAppError(error);
    }

    if (!data) {
      throw new AppError('UNKNOWN_ERROR', 'Something went wrong. Please try again.');
    }

    return data;
  } catch (error) {
    if (error instanceof AppError) throw error;
    throw toAppError(error);
  }
}

export async function getInviteCode(communityId: string): Promise<string | null> {
  try {
    const { data, error } = await supabase
      .from('community_invites')
      .select('code')
      .eq('community_id', communityId)
      .maybeSingle();

    if (error) {
      if (error.code === '42501') {
        return null;
      }
      throw toAppError(error);
    }

    return data?.code ?? null;
  } catch (error) {
    if (error instanceof AppError) throw error;
    throw toAppError(error);
  }
}

export async function searchCommunities(query: string): Promise<CommunitySearchResult[]> {
  const trimmed = query.trim();
  if (trimmed.length < 2) {
    return [];
  }

  try {
    const { data, error } = await supabase.rpc('search_communities', {
      p_query: trimmed,
    });

    if (error) {
      throw toAppError(error);
    }

    return data ?? [];
  } catch (error) {
    if (error instanceof AppError) throw error;
    throw toAppError(error);
  }
}

export async function joinByCode(code: string): Promise<string> {
  const normalized = normalizeInviteCode(code);

  try {
    const { data, error } = await supabase.rpc('join_by_code', {
      p_code: normalized,
    });

    if (error) {
      throw toAppError(error);
    }

    if (!data) {
      throw new AppError(
        'INVALID_INVITE_CODE',
        "That invite code doesn't exist. Check it and try again.",
      );
    }

    return data;
  } catch (error) {
    if (error instanceof AppError) throw error;
    throw toAppError(error);
  }
}

export async function requestToJoin(communityId: string): Promise<void> {
  try {
    const { error } = await supabase.rpc('request_to_join', {
      p_community_id: communityId,
    });

    if (error) {
      throw toAppError(error);
    }
  } catch (error) {
    if (error instanceof AppError) throw error;
    throw toAppError(error);
  }
}
