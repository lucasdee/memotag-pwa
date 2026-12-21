import { useEffect, useState } from 'react';

/** The current time while `enabled`, updated at every full minute. */
export const useNow = (enabled = true) => {
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    if (!enabled) return;
    let timer: ReturnType<typeof setTimeout>;
    const tick = () => {
      const current = new Date();
      setNow(current);
      timer = setTimeout(tick, 60_000 - (current.getTime() % 60_000));
    };
    tick();
    return () => clearTimeout(timer);
  }, [enabled]);

  return now;
};
