import { type NotificationItem } from '@/features/notifications/routing';
import { AppError, toAppError } from '@/lib/errors';
import { supabase } from '@/lib/supabase';

export const NOTIFICATIONS_PAGE_SIZE = 20;

export async function getNotifications(
  offset: number = 0,
  limit: number = NOTIFICATIONS_PAGE_SIZE,
): Promise<NotificationItem[]> {
  try {
    const { data, error } = await supabase.rpc('get_notifications', {
      p_limit: limit,
      p_offset: offset,
    });

    if (error) {
      throw toAppError(error);
    }

    return (data ?? []) as NotificationItem[];
  } catch (error) {
    if (error instanceof AppError) throw error;
    throw toAppError(error);
  }
}

export async function getUnreadCount(): Promise<number> {
  try {
    const { data, error } = await supabase.rpc('get_unread_count');

    if (error) {
      throw toAppError(error);
    }

    return typeof data === 'number' ? data : 0;
  } catch (error) {
    if (error instanceof AppError) throw error;
    throw toAppError(error);
  }
}

export async function markRead(id: string): Promise<void> {
  try {
    const { error } = await supabase.rpc('mark_notification_read', {
      p_id: id,
    });

    if (error) {
      throw toAppError(error);
    }
  } catch (error) {
    if (error instanceof AppError) throw error;
    throw toAppError(error);
  }
}

export async function markAllRead(): Promise<void> {
  try {
    const { error } = await supabase.rpc('mark_all_notifications_read');

    if (error) {
      throw toAppError(error);
    }
  } catch (error) {
    if (error instanceof AppError) throw error;
    throw toAppError(error);
  }
}
