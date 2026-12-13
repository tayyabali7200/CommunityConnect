import { fireEvent, render } from '@testing-library/react-native';

import { Button, StatusBadge } from '@/components/ui';
import { type PostStatus } from '@/theme';

describe('StatusBadge', () => {
  const cases: { status: PostStatus; expectedLabel: string }[] = [
    { status: 'pending', expectedLabel: 'Pending' },
    { status: 'under_review', expectedLabel: 'Under Review' },
    { status: 'in_progress', expectedLabel: 'In Progress' },
    { status: 'resolved', expectedLabel: 'Resolved' },
    { status: 'rejected', expectedLabel: 'Rejected' },
  ];

  it.each(cases)(
    'renders "$expectedLabel" for status "$status"',
    async ({ status, expectedLabel }) => {
      const { getByText } = await render(<StatusBadge status={status} />);

      expect(getByText(expectedLabel)).toBeTruthy();
    },
  );
});

describe('Button', () => {
  it('shows a spinner and ignores presses when loading', async () => {
    const onPress = jest.fn();
    const { getByRole, getByTestId, queryByText } = await render(
      <Button testID="submit-btn" title="Submit" loading onPress={onPress} />,
    );

    expect(getByTestId('submit-btn-spinner')).toBeTruthy();
    expect(queryByText('Submit')).toBeNull();

    await fireEvent.press(getByRole('button'));
    expect(onPress).not.toHaveBeenCalled();
  });

  it('calls onPress when enabled and not loading', async () => {
    const onPress = jest.fn();
    const { getByRole } = await render(<Button title="Submit" onPress={onPress} />);

    await fireEvent.press(getByRole('button'));
    expect(onPress).toHaveBeenCalledTimes(1);
  });
});
