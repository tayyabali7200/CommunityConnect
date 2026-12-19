import { fireEvent, render } from '@testing-library/react-native';
import { createElement } from 'react';

import { applyVote, normalizeMyVote, voteValueToSend } from '@/features/votes/applyVote';
import { VoteButtons } from '@/features/votes/components/VoteButtons';

describe('applyVote', () => {
  it('handles null -> up (+1)', () => {
    expect(applyVote({ score: 5, myVote: null }, 1)).toEqual({ score: 6, myVote: 1 });
  });

  it('handles null -> down (-1)', () => {
    expect(applyVote({ score: 5, myVote: null }, -1)).toEqual({ score: 4, myVote: -1 });
  });

  it('handles up -> up (removes vote, -1)', () => {
    expect(applyVote({ score: 6, myVote: 1 }, 1)).toEqual({ score: 5, myVote: null });
  });

  it('handles up -> down (switches direction, -2)', () => {
    expect(applyVote({ score: 6, myVote: 1 }, -1)).toEqual({ score: 4, myVote: -1 });
  });

  it('handles down -> up (switches direction, +2)', () => {
    expect(applyVote({ score: 4, myVote: -1 }, 1)).toEqual({ score: 6, myVote: 1 });
  });

  it('handles down -> down (removes vote, +1)', () => {
    expect(applyVote({ score: 4, myVote: -1 }, -1)).toEqual({ score: 5, myVote: null });
  });
});

describe('voteValueToSend & normalizeMyVote', () => {
  it('maps null to 0 and preserves -1 / 1', () => {
    expect(voteValueToSend(null)).toBe(0);
    expect(voteValueToSend(1)).toBe(1);
    expect(voteValueToSend(-1)).toBe(-1);
  });

  it('normalizes RPC numeric values into MyVote union', () => {
    expect(normalizeMyVote(1)).toBe(1);
    expect(normalizeMyVote(-1)).toBe(-1);
    expect(normalizeMyVote(0)).toBeNull();
    expect(normalizeMyVote(null)).toBeNull();
    expect(normalizeMyVote(undefined)).toBeNull();
  });
});

describe('VoteButtons', () => {
  it('calls onVote once per tap with the tapped direction', async () => {
    const onVote = jest.fn();
    const { getByLabelText } = await render(
      createElement(VoteButtons, { score: 10, myVote: null, onVote }),
    );

    expect(getByLabelText('Score: 10')).toBeTruthy();

    await fireEvent.press(getByLabelText('Upvote'));
    expect(onVote).toHaveBeenCalledTimes(1);
    expect(onVote).toHaveBeenLastCalledWith(1);

    await fireEvent.press(getByLabelText('Downvote'));
    expect(onVote).toHaveBeenCalledTimes(2);
    expect(onVote).toHaveBeenLastCalledWith(-1);
  });

  it('exposes active state on the selected vote button and ignores taps when disabled', async () => {
    const onVote = jest.fn();
    const { getByLabelText, rerender } = await render(
      createElement(VoteButtons, { score: 3, myVote: 1, onVote }),
    );

    expect(getByLabelText('Upvote').props.accessibilityState).toMatchObject({ selected: true });
    expect(getByLabelText('Downvote').props.accessibilityState).toMatchObject({ selected: false });

    await rerender(createElement(VoteButtons, { score: 1, myVote: -1, disabled: true, onVote }));

    expect(getByLabelText('Upvote').props.accessibilityState).toMatchObject({
      selected: false,
      disabled: true,
    });
    expect(getByLabelText('Downvote').props.accessibilityState).toMatchObject({
      selected: true,
      disabled: true,
    });

    await fireEvent.press(getByLabelText('Upvote'));
    await fireEvent.press(getByLabelText('Downvote'));
    expect(onVote).not.toHaveBeenCalled();
  });
});
