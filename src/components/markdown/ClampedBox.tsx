import { useEffect, useRef, useState, type FC, type ReactNode } from 'react';
import { Box } from '@mui/material';
import { LINE_HEIGHT_EM } from './markdownSx';

type Props = {
  /** Lines of body text to show at most. Without it, the box shows everything. */
  maxLines?: number;
  /** Called when the content starts or stops being cut off. */
  onOverflowChange?: (overflowing: boolean) => void;
  children: ReactNode;
};

/** Cuts its content off after `maxLines` lines, and fades the last ones out if it did. */
const ClampedBox: FC<Props> = ({ maxLines, onOverflowChange, children }) => {
  const boxRef = useRef<HTMLDivElement>(null);
  const contentRef = useRef<HTMLDivElement>(null);
  const [overflowing, setOverflowing] = useState(false);

  useEffect(() => {
    const box = boxRef.current;
    const content = contentRef.current;
    if (!maxLines || !box || !content) return;
    // The content grows when Milkdown replaces the plain text, so keep measuring.
    const observer = new ResizeObserver(() =>
      setOverflowing(content.offsetHeight > box.clientHeight),
    );
    observer.observe(content);
    return () => observer.disconnect();
  }, [maxLines]);

  useEffect(() => {
    onOverflowChange?.(overflowing);
  }, [overflowing, onOverflowChange]);

  if (!maxLines) return children;

  const fade = 'linear-gradient(to bottom, black 60%, transparent)';
  return (
    <Box
      ref={boxRef}
      data-overflowing={overflowing}
      sx={{
        maxHeight: `${maxLines * LINE_HEIGHT_EM}em`,
        overflow: 'hidden',
        ...(overflowing && { maskImage: fade, WebkitMaskImage: fade }),
      }}
    >
      <div ref={contentRef}>{children}</div>
    </Box>
  );
};

export default ClampedBox;
