export type VoteValue = -1 | 1;
export type MyVote = VoteValue | null;

export interface VoteState {
  score: number;
  myVote: MyVote;
}

/**
 * Pure transition helper for voting:
 * tapping the same direction removes the vote; tapping the opposite switches it (delta +/-2).
 */
export function applyVote(current: VoteState, tapped: VoteValue): VoteState {
  const nextVote: MyVote = current.myVote === tapped ? null : tapped;
  const delta = (nextVote ?? 0) - (current.myVote ?? 0);

  return {
    score: current.score + delta,
    myVote: nextVote,
  };
}

/**
 * Maps nullable client vote state to the integer value expected by the cast_vote RPC (null -> 0).
 */
export function voteValueToSend(nextVote: MyVote): -1 | 0 | 1 {
  return nextVote ?? 0;
}

/**
 * Narrows an unknown/numeric RPC vote column into the strict MyVote union.
 */
export function normalizeMyVote(value: number | null | undefined): MyVote {
  if (value === 1 || value === -1) {
    return value;
  }
  return null;
}
