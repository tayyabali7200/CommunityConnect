import { render } from '@testing-library/react-native';
import { createElement } from 'react';

import { parseScannedInviteCode } from '@/features/communities/inviteScan';
import { StatsBannerView } from '@/features/posts/components/StatsBanner';
import { formatDuration } from '@/utils/formatDuration';

jest.mock('@/features/admin/hooks', () => ({
  useCommunityStats: () => ({
    data: undefined,
    isLoading: false,
    isError: false,
  }),
}));

describe('formatDuration', () => {
  it('formats null, sub-hour, hours, and multi-day durations', () => {
    expect(formatDuration(null)).toBe('-');
    expect(formatDuration(0.5)).toBe('<1h');
    expect(formatDuration(5)).toBe('5h');
    expect(formatDuration(47)).toBe('47h');
    expect(formatDuration(48)).toBe('2d 0h');
    expect(formatDuration(53)).toBe('2d 5h');
  });
});

describe('parseScannedInviteCode', () => {
  it('accepts valid full code', () => {
    expect(parseScannedInviteCode('COMM-AB2C')).toEqual({
      valid: true,
      code: 'COMM-AB2C',
    });
  });

  it('normalizes lowercase code without prefix', () => {
    expect(parseScannedInviteCode('ab2c')).toEqual({
      valid: true,
      code: 'COMM-AB2C',
    });
  });

  it('rejects garbage or invalid lookalike codes', () => {
    expect(parseScannedInviteCode('https://example.com')).toEqual({
      valid: false,
      error: "That isn't a CommunityConnect code.",
    });
    expect(parseScannedInviteCode('COMM-0OIL')).toEqual({
      valid: false,
      error: "That isn't a CommunityConnect code.",
    });
  });
});

describe('StatsBannerView', () => {
  it('renders 0 issues, 0%, and "-" when there are no posts', async () => {
    const { getByText } = await render(
      createElement(StatsBannerView, {
        stats: {
          total_issues: 0,
          resolved_count: 0,
          resolved_percent: 0,
          avg_resolution_hours: null,
        },
      }),
    );

    expect(getByText('Issues reported')).toBeTruthy();
    expect(getByText('Resolved')).toBeTruthy();
    expect(getByText('Avg. resolution time')).toBeTruthy();
    expect(getByText('0')).toBeTruthy();
    expect(getByText('0%')).toBeTruthy();
    expect(getByText('-')).toBeTruthy();
  });
});
