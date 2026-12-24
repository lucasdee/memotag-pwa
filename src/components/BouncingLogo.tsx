import { useEffect, useRef, type FC } from 'react';
import { Box } from '@mui/material';
import { useTranslation } from 'react-i18next';

/** The logo's size, as a share of the screen's shorter side, and at most its file's 512 px. */
const SIZE = 0.25;
/** How far the logo moves in a second, as a share of the screen's shorter side. */
const SPEED = 0.15;
/** How near the top or bottom is a corner hit, unless only exact ones count: share of its size. */
const NEAR = 0.04;

type Props = {
  /** Counts only a hit on both edges in the same frame, rather than within a few pixels. */
  exact: boolean;
  /** How bright it is, from 0.1 to 1: the screen saver's brightness. */
  opacity: number;
  /** Called on every corner hit. Keep it the same function, or the logo starts over. */
  onCorner: () => void;
  /** Called on every edge hit that isn't part of a corner hit. Keep it the same function too. */
  onBounce: () => void;
};

/** Where the logo may be: the most it moves right and down. logo512.png is drawn edge to edge. */
const room = () => {
  const short = Math.min(window.innerWidth, window.innerHeight);
  const size = Math.min(short * SIZE, 512);
  return { short, size, max: [window.innerWidth - size, window.innerHeight - size] };
};

/**
 * The logo bouncing from edge to edge across the screen saver, as on an old DVD player: at a
 * random angle between 30° and 60° from a random spot, scaled to the screen. Moved in every
 * animation frame, outside React's rendering.
 */
const BouncingLogo: FC<Props> = ({ exact, opacity, onCorner, onBounce }) => {
  const { t } = useTranslation();
  const logo = useRef<HTMLImageElement>(null);

  useEffect(() => {
    const angle = ((30 + Math.random() * 30) * Math.PI) / 180;
    const speed = [Math.cos(angle), Math.sin(angle)];
    const direction = [Math.random() < 0.5 ? -1 : 1, Math.random() < 0.5 ? -1 : 1];
    const start = room();
    const position = start.max.map((max) => Math.random() * max);
    let last: number | undefined;
    let frame = 0;
    // A near corner hit is two hits a few frames apart, and the top or bottom one isn't a bounce.
    // One just before the side's is held until the side's tells whether it was a corner; one due
    // just after a corner is skipped.
    let held = false;
    let skip = false;

    const move = (travel: number) => {
      const { size, max } = room();
      // Whether it hit the edge it was heading for, along each axis, and bounced off it. Kept in
      // the room when the window gets smaller, without a bounce if it was heading away.
      const hit = [0, 1].map((axis) => {
        const moved = position[axis] + direction[axis] * speed[axis] * travel;
        position[axis] = Math.min(Math.max(moved, 0), max[axis]);
        if (position[axis] !== (direction[axis] < 0 ? 0 : max[axis])) return false;
        direction[axis] = -direction[axis];
        return true;
      });
      const reach = exact ? 0 : size * NEAR;
      /** How far the edge it is heading for is, along `axis`. */
      const ahead = (axis: number) =>
        direction[axis] < 0 ? position[axis] : max[axis] - position[axis];
      if (hit[0]) {
        // Checked when it hits a side, so a corner counts once: the top or bottom is hit in the
        // same frame, or is that near.
        if (Math.min(position[1], max[1] - position[1]) <= reach) {
          onCorner();
          skip = ahead(1) <= reach;
        } else {
          if (held) onBounce();
          onBounce();
          skip = false;
        }
        held = false;
      } else if (hit[1]) {
        if (skip) skip = false;
        // How near the top or bottom will be when the side is hit: at least this, as a bounce
        // stops the logo at the edge for the rest of its frame.
        else if ((ahead(0) * speed[1]) / speed[0] <= reach) held = true;
        else onBounce();
      }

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
  }, [exact, onCorner, onBounce]);

  return (
    <Box
      ref={logo}
      component='img'
      src='/logo512.png'
      alt={t('common.appName')}
      sx={{ position: 'absolute', top: 0, left: 0, aspectRatio: '1', opacity }}
    />
  );
};

export default BouncingLogo;
