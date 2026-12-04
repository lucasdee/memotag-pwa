import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import Offline from '../Offline';

describe('Offline', () => {
  it('tells the user they are offline and can keep working', () => {
    render(<Offline />);

    expect(screen.getByRole('alert')).toHaveTextContent(
      'You’re offline. You can keep working; changes can be saved once you’re back online.',
    );
  });

  it('offers no reload, which would discard unsaved changes', () => {
    render(<Offline />);

    expect(screen.queryByRole('button')).not.toBeInTheDocument();
  });
});
