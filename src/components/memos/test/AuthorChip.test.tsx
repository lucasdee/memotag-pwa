import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import AuthorChip from '../AuthorChip';
import { makeMemo } from '../../../test/memos';

const memo = makeMemo({ authorUsername: 'carol' });

describe('AuthorChip', () => {
  it('tells the author it is their memo', () => {
    render(<AuthorChip memo={memo} currentUserUuid='u-1' />);

    expect(screen.getByText('You’re the author')).toBeInTheDocument();
  });

  it('names the author to anyone else', () => {
    render(<AuthorChip memo={memo} currentUserUuid='u-2' />);

    expect(screen.getByText('By @carol')).toBeInTheDocument();
  });

  it('names the author while the signed-in user is unknown', () => {
    render(<AuthorChip memo={memo} currentUserUuid={undefined} />);

    expect(screen.getByText('By @carol')).toBeInTheDocument();
  });
});
