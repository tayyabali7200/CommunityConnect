import { normalizeMyVote, type MyVote } from '@/features/votes/applyVote';
import { AppError, toAppError } from '@/lib/errors';
import { supabase } from '@/lib/supabase';

export interface CastVoteResult {
  score: number;
  myVote: MyVote;
}

/**
 * Sends a vote mutation (-1, 0 to remove, or 1) through the cast_vote RPC.
 */
export async function castVote(postId: string, value: -1 | 0 | 1): Promise<CastVoteResult> {
  try {
    const { data, error } = await supabase.rpc('cast_vote', {
      p_post_id: postId,
      p_value: value,
    });

    if (error) {
      throw toAppError(error);
    }

    const row = Array.isArray(data) ? data[0] : data;
    if (!row || typeof row.score !== 'number') {
      throw new AppError('UNKNOWN_ERROR', 'Something went wrong. Please try again.');
    }

    return {
      score: row.score,
      myVote: normalizeMyVote(row.my_vote),
    };
  } catch (error) {
    if (error instanceof AppError) throw error;
    throw toAppError(error);
  }
}
