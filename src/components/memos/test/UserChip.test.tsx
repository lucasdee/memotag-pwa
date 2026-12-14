import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import UserChip from '../UserChip';

const carol = { uuid: 'u-1', username: 'carol', displayName: null };

describe('UserChip', () => {
  it('says You for the signed-in user', () => {
    render(<UserChip {...carol} currentUserUuid='u-1' />);

    expect(screen.getByText('You')).toBeInTheDocument();
  });

  it('names anyone else', () => {
    render(<UserChip {...carol} displayName='Carol C' currentUserUuid='u-2' />);

    expect(screen.getByText('Carol C (@carol)')).toBeInTheDocument();
  });

  it('names the user while the signed-in user is unknown', () => {
    render(<UserChip {...carol} currentUserUuid={undefined} />);

    expect(screen.getByText('@carol')).toBeInTheDocument();
  });
});
