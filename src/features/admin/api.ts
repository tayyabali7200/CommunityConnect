import {
  type AdminQueueItem,
  type CommunityStats,
  type CommunityUpdateItem,
  type DeletePostResult,
  type MemberItem,
  type PostUpdateItem,
  type QueueFilter,
} from '@/features/admin/schemas';
import { POST_PHOTOS_BUCKET, uploadResolutionPhoto } from '@/features/posts/photo';
import { type UrgencyLevel } from '@/features/posts/schemas';
import { AppError, toAppError } from '@/lib/errors';
import { supabase } from '@/lib/supabase';
import { type PostStatus } from '@/theme';

export const ADMIN_QUEUE_PAGE_SIZE = 20;
export const COMMUNITY_UPDATES_PAGE_SIZE = 20;

export interface GetAdminQueueParams {
  communityId: string;
  filter: QueueFilter;
  limit?: number;
  offset?: number;
}

export interface AdminUpdatePostParams {
  communityId: string;
  postId: string;
  newStatus: PostStatus;
  note?: string;
  resolutionPhotoUri?: string | null;
  urgency?: UrgencyLevel | null;
  clearUrgency?: boolean;
}

export async function getAdminQueue(params: GetAdminQueueParams): Promise<AdminQueueItem[]> {
  try {
    const { data, error } = await supabase.rpc('get_admin_queue', {
      p_community_id: params.communityId,
      p_filter: params.filter,
      p_limit: params.limit ?? ADMIN_QUEUE_PAGE_SIZE,
      p_offset: params.offset ?? 0,
    });

    if (error) {
      throw toAppError(error);
    }

    return (data ?? []) as AdminQueueItem[];
  } catch (error) {
    if (error instanceof AppError) throw error;
    throw toAppError(error);
  }
}

export async function getAdminPost(postId: string): Promise<AdminQueueItem | null> {
  try {
    const { data, error } = await supabase.rpc('get_admin_post', {
      p_post_id: postId,
    });

    if (error) {
      throw toAppError(error);
    }

    const rows = (data ?? []) as AdminQueueItem[];
    return rows[0] ?? null;
  } catch (error) {
    if (error instanceof AppError) throw error;
    throw toAppError(error);
  }
}

/**
 * Uploads an optional resolution photo (when resolving) and calls admin_update_post.
 * No delete policy exists on storage.objects, so if the RPC fails after upload we surface the error.
 */
export async function updatePost(params: AdminUpdatePostParams): Promise<string | null> {
  let resolutionPhotoPath: string | null = null;

  if (params.resolutionPhotoUri && params.newStatus === 'resolved') {
    resolutionPhotoPath = await uploadResolutionPhoto(
      params.communityId,
      params.resolutionPhotoUri,
    );
  }

  try {
    const trimmedNote = params.note?.trim();
    const { data, error } = await supabase.rpc('admin_update_post', {
      p_post_id: params.postId,
      p_new_status: params.newStatus,
      p_note: trimmedNote && trimmedNote.length > 0 ? trimmedNote : undefined,
      p_resolution_photo_path: resolutionPhotoPath ?? undefined,
      p_urgency: params.clearUrgency ? undefined : (params.urgency ?? undefined),
      p_clear_urgency: params.clearUrgency ?? false,
    });

    if (error) {
      throw toAppError(error);
    }

    return data ?? null;
  } catch (error) {
    if (error instanceof AppError) throw error;
    throw toAppError(error);
  }
}

export async function getPostUpdates(postId: string): Promise<PostUpdateItem[]> {
  try {
    const { data, error } = await supabase.rpc('get_post_updates', {
      p_post_id: postId,
    });

    if (error) {
      throw toAppError(error);
    }

    return (data ?? []) as PostUpdateItem[];
  } catch (error) {
    if (error instanceof AppError) throw error;
    throw toAppError(error);
  }
}

export async function getCommunityUpdates(
  communityId: string,
  limit: number = COMMUNITY_UPDATES_PAGE_SIZE,
  offset: number = 0,
): Promise<CommunityUpdateItem[]> {
  try {
    const { data, error } = await supabase.rpc('get_community_updates', {
      p_community_id: communityId,
      p_limit: limit,
      p_offset: offset,
    });

    if (error) {
      throw toAppError(error);
    }

    return (data ?? []) as CommunityUpdateItem[];
  } catch (error) {
    if (error instanceof AppError) throw error;
    throw toAppError(error);
  }
}

export async function getMembers(communityId: string): Promise<MemberItem[]> {
  try {
    const { data, error } = await supabase.rpc('get_members', {
      p_community_id: communityId,
    });

    if (error) {
      throw toAppError(error);
    }

    return (data ?? []) as MemberItem[];
  } catch (error) {
    if (error instanceof AppError) throw error;
    throw toAppError(error);
  }
}

export async function approveMember(communityId: string, userId: string): Promise<void> {
  try {
    const { error } = await supabase.rpc('approve_member', {
      p_community_id: communityId,
      p_user_id: userId,
    });

    if (error) {
      throw toAppError(error);
    }
  } catch (error) {
    if (error instanceof AppError) throw error;
    throw toAppError(error);
  }
}

export async function removeMember(communityId: string, userId: string): Promise<void> {
  try {
    const { error } = await supabase.rpc('remove_member', {
      p_community_id: communityId,
      p_user_id: userId,
    });

    if (error) {
      throw toAppError(error);
    }
  } catch (error) {
    if (error instanceof AppError) throw error;
    throw toAppError(error);
  }
}

export async function regenerateInviteCode(communityId: string): Promise<string> {
  try {
    const { data, error } = await supabase.rpc('admin_regenerate_invite_code', {
      p_community_id: communityId,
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

export async function getCommunityStats(communityId: string): Promise<CommunityStats> {
  try {
    const { data, error } = await supabase.rpc('get_community_stats', {
      p_community_id: communityId,
    });

    if (error) {
      throw toAppError(error);
    }

    const row = Array.isArray(data) ? data[0] : data;
    if (!row) {
      return {
        total_issues: 0,
        resolved_count: 0,
        resolved_percent: 0,
        avg_resolution_hours: null,
      };
    }

    return {
      total_issues: row.total_issues,
      resolved_count: row.resolved_count,
      resolved_percent: row.resolved_percent,
      avg_resolution_hours:
        row.avg_resolution_hours === null || row.avg_resolution_hours === undefined
          ? null
          : Number(row.avg_resolution_hours),
    };
  } catch (error) {
    if (error instanceof AppError) throw error;
    throw toAppError(error);
  }
}

/**
 * Deletes a post (cascading DB rows) and best-effort removes its storage photos.
 * Storage removal failures never roll back or log paths; a warning flag is returned instead.
 */
export async function deletePost(postId: string): Promise<DeletePostResult> {
  try {
    const { data, error } = await supabase.rpc('admin_delete_post', {
      p_post_id: postId,
    });

    if (error) {
      throw toAppError(error);
    }

    const paths = (data ?? []).filter((p): p is string => typeof p === 'string' && p.length > 0);
    if (paths.length === 0) {
      return { storageWarning: false };
    }

    try {
      const { error: storageError } = await supabase.storage.from(POST_PHOTOS_BUCKET).remove(paths);
      return { storageWarning: Boolean(storageError) };
    } catch {
      return { storageWarning: true };
    }
  } catch (error) {
    if (error instanceof AppError) throw error;
    throw toAppError(error);
  }
}
