import {
  POST_PHOTOS_BUCKET,
  removePostPhotoBestEffort,
  uploadPostPhoto,
} from '@/features/posts/photo';
import { type PostItem } from '@/features/posts/schemas';
import { AppError, toAppError } from '@/lib/errors';
import { supabase } from '@/lib/supabase';
import { type CategoryKey } from '@/theme';

export const FEED_PAGE_SIZE = 20;
const SIGNED_URL_EXPIRY_SECONDS = 60 * 60;

export interface CreatePostParams {
  communityId: string;
  body: string;
  category: CategoryKey;
  customCategory?: string | null;
  isAnonymous: boolean;
  photoUri?: string | null;
}

export interface GetFeedParams {
  communityId: string;
  sort?: 'new' | 'top';
  category?: CategoryKey | null;
  limit?: number;
  offset?: number;
}

export async function createPost(params: CreatePostParams): Promise<string> {
  let uploadedPath: string | null = null;

  if (params.photoUri) {
    uploadedPath = await uploadPostPhoto(params.communityId, params.photoUri);
  }

  try {
    const { data, error } = await supabase.rpc('create_post', {
      p_community_id: params.communityId,
      p_body: params.body,
      p_category: params.category,
      p_photo_path: uploadedPath ?? undefined,
      p_is_anonymous: params.isAnonymous,
      p_custom_category: params.customCategory ?? undefined,
    });

    if (error) {
      throw toAppError(error);
    }

    if (!data) {
      throw new AppError('UNKNOWN_ERROR', 'Something went wrong. Please try again.');
    }

    return data;
  } catch (error) {
    if (uploadedPath) {
      await removePostPhotoBestEffort(uploadedPath);
    }
    if (error instanceof AppError) throw error;
    throw toAppError(error);
  }
}

export async function getFeed(params: GetFeedParams): Promise<PostItem[]> {
  try {
    const { data, error } = await supabase.rpc('get_feed', {
      p_community_id: params.communityId,
      p_sort: params.sort ?? 'new',
      p_category: params.category ?? undefined,
      p_limit: params.limit ?? FEED_PAGE_SIZE,
      p_offset: params.offset ?? 0,
    });

    if (error) {
      throw toAppError(error);
    }

    return (data ?? []) as PostItem[];
  } catch (error) {
    if (error instanceof AppError) throw error;
    throw toAppError(error);
  }
}

export async function getPost(postId: string): Promise<PostItem | null> {
  try {
    const { data, error } = await supabase.rpc('get_post', {
      p_post_id: postId,
    });

    if (error) {
      throw toAppError(error);
    }

    const rows = (data ?? []) as PostItem[];
    return rows[0] ?? null;
  } catch (error) {
    if (error instanceof AppError) throw error;
    throw toAppError(error);
  }
}

export async function getPhotoUrls(paths: string[]): Promise<Record<string, string>> {
  const uniquePaths = Array.from(new Set(paths.filter(Boolean)));
  if (uniquePaths.length === 0) {
    return {};
  }

  try {
    const { data, error } = await supabase.storage
      .from(POST_PHOTOS_BUCKET)
      .createSignedUrls(uniquePaths, SIGNED_URL_EXPIRY_SECONDS);

    if (error) {
      throw toAppError(error);
    }

    const urlMap: Record<string, string> = {};
    for (const entry of data ?? []) {
      if (entry.path && entry.signedUrl) {
        urlMap[entry.path] = entry.signedUrl;
      }
    }

    return urlMap;
  } catch (error) {
    if (error instanceof AppError) throw error;
    throw toAppError(error);
  }
}
