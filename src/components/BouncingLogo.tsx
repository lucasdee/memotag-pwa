import { useEffect, useRef, type FC } from 'react';
import { Box } from '@mui/material';
import { useTranslation } from 'react-i18next';

/** The logo's size, as a share of the screen's shorter side, and at most its file's 512 px. */
const SIZE = 0.25;
/** How far the logo moves in a second, as a share of the screen's shorter side. */
const SPEED = 0.15;
/** logo512.png's transparent border, as a share of its size: the drawing itself meets the edges. */
const BORDER = 16 / 512;
/** How near the top or bottom is a corner hit, unless only exact ones count: share of its size. */
const NEAR = 0.04;

type Props = {
  /** Counts only a hit on both edges in the same frame, rather than within a few pixels. */
  exact: boolean;
  /** Called on every corner hit. Keep it the same function, or the logo starts over. */
  onCorner: () => void;
};

/** Where the logo may be: the most it moves right and down, past the border at the top left. */
const room = () => {
  const short = Math.min(window.innerWidth, window.innerHeight);
  const size = Math.min(short * SIZE, 512);
  const border = size * BORDER;
  return {
    short,
    size,
    border,
    max: [window.innerWidth - size + border, window.innerHeight - size + border],
  };
};

/**
 * The logo bouncing from edge to edge across the screen saver, as on an old DVD player: at a
 * random angle between 30° and 60° from a random spot, scaled to the screen. Moved in every
 * animation frame, outside React's rendering.
 */
const BouncingLogo: FC<Props> = ({ exact, onCorner }) => {
  const { t } = useTranslation();
  const logo = useRef<HTMLImageElement>(null);

  useEffect(() => {
    const angle = ((30 + Math.random() * 30) * Math.PI) / 180;
    const speed = [Math.cos(angle), Math.sin(angle)];
    const direction = [Math.random() < 0.5 ? -1 : 1, Math.random() < 0.5 ? -1 : 1];
    const start = room();
    const position = start.max.map((max) => -start.border + Math.random() * (max + start.border));
    let last: number | undefined;
    let frame = 0;

    const move = (travel: number) => {
      const { size, border, max } = room();
      // Whether it hit the edge it was heading for, along each axis, and bounced off it. Kept in
      // the room when the window gets smaller, without a bounce if it was heading away.
      const hit = [0, 1].map((axis) => {
        const moved = position[axis] + direction[axis] * speed[axis] * travel;
        position[axis] = Math.min(Math.max(moved, -border), max[axis]);
        if (position[axis] !== (direction[axis] < 0 ? -border : max[axis])) return false;
        direction[axis] = -direction[axis];
        return true;
      });
      // Checked when it hits a side, so a corner counts once: the top or bottom is hit in the
      // same frame, or is that near.
      const fromTopOrBottom = Math.min(position[1] + border, max[1] - position[1]);
      if (hit[0] && fromTopOrBottom <= (exact ? 0 : size * NEAR)) onCorner();

      const { style } = logo.current!;
      style.width = `${size}px`;
      style.transform = `translate(${position[0]}px, ${position[1]}px)`;
    };

    const step = (time: number) => {
      // At most 0.1 s at once, so it doesn't leap after the page was hidden.
      const seconds = last === undefined ? 0 : Math.min(Math.max(time - last, 0), 100) / 1000;
      last = time;
      move(room().short * SPEED * seconds);
      frame = requestAnimationFrame(step);
    };

    // In place before the first frame is drawn.
    move(0);
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [exact, onCorner]);

  return (
    <Box
      ref={logo}
      component='img'
      src='/logo512.png'
      alt={t('common.appName')}
      sx={{ position: 'absolute', top: 0, left: 0, aspectRatio: '1', opacity: 0.6 }}
    />
  );
};

export default BouncingLogo;
