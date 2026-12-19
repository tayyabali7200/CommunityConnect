import { render } from '@testing-library/react-native';
import { createElement } from 'react';

import { ADMIN_NOTE_MAX, adminUpdateSchema } from '@/features/admin/schemas';
import { allowedNextStatuses, isFinal } from '@/features/admin/statusRules';
import { BeforeAfterCard } from '@/features/posts/components/BeforeAfterCard';

jest.mock('@/features/posts/hooks', () => ({
  usePhotoUrl: (path: string | null) => ({
    data: path ? `https://example.test/${path}` : null,
    isLoading: false,
    isError: false,
  }),
}));

describe('statusRules', () => {
  it('enforces allowedNextStatuses for all 5 statuses', () => {
    expect(allowedNextStatuses('pending')).toEqual([
      'under_review',
      'in_progress',
      'resolved',
      'rejected',
    ]);
    expect(allowedNextStatuses('under_review')).toEqual(['in_progress', 'resolved', 'rejected']);
    expect(allowedNextStatuses('in_progress')).toEqual(['resolved', 'rejected']);
    expect(allowedNextStatuses('resolved')).toEqual([]);
    expect(allowedNextStatuses('rejected')).toEqual([]);
  });

  it('marks only resolved and rejected as final', () => {
    expect(isFinal('pending')).toBe(false);
    expect(isFinal('under_review')).toBe(false);
    expect(isFinal('in_progress')).toBe(false);
    expect(isFinal('resolved')).toBe(true);
    expect(isFinal('rejected')).toBe(true);
  });
});

describe('adminUpdateSchema', () => {
  it('requires a non-empty trimmed note when rejecting', () => {
    expect(adminUpdateSchema.safeParse({ status: 'rejected', note: '' }).success).toBe(false);
    expect(adminUpdateSchema.safeParse({ status: 'rejected', note: '   ' }).success).toBe(false);
    expect(
      adminUpdateSchema.safeParse({ status: 'rejected', note: 'Duplicate of existing report.' })
        .success,
    ).toBe(true);
  });

  it('allows optional notes for non-rejection statuses up to 500 characters', () => {
    expect(adminUpdateSchema.safeParse({ status: 'in_progress', note: '' }).success).toBe(true);
    expect(
      adminUpdateSchema.safeParse({ status: 'resolved', note: 'a'.repeat(ADMIN_NOTE_MAX) }).success,
    ).toBe(true);
    expect(
      adminUpdateSchema.safeParse({ status: 'resolved', note: 'a'.repeat(ADMIN_NOTE_MAX + 1) })
        .success,
    ).toBe(false);
  });
});

describe('BeforeAfterCard', () => {
  it('renders both Before and After labels when beforePhotoPath is provided', async () => {
    const { getByText, queryByText } = await render(
      createElement(BeforeAfterCard, {
        beforePhotoPath: 'cid/posts/before.jpg',
        afterPhotoPath: 'cid/resolutions/after.jpg',
      }),
    );

    expect(getByText('Before')).toBeTruthy();
    expect(getByText('After')).toBeTruthy();
    expect(queryByText('Resolution photo (no Before photo was attached)')).toBeNull();
  });

  it('falls back to After only with caption when beforePhotoPath is missing', async () => {
    const { getByText, queryByText } = await render(
      createElement(BeforeAfterCard, {
        beforePhotoPath: null,
        afterPhotoPath: 'cid/resolutions/after.jpg',
      }),
    );

    expect(queryByText('Before')).toBeNull();
    expect(getByText('After')).toBeTruthy();
    expect(getByText('Resolution photo (no Before photo was attached)')).toBeTruthy();
  });
});
