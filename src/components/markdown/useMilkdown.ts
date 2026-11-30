import { useEffect, useEffectEvent, useRef, useState } from 'react';
import type { Editor } from '@milkdown/kit/core';

/**
 * Creates a Milkdown editor in `rootRef`'s element on mount and destroys it on
 * unmount. Creating is async, so a quick unmount (or StrictMode's double mount)
 * destroys the editor once it is ready. `editor` is undefined until then.
 */
export const useMilkdown = (create: (root: HTMLElement) => Promise<Editor>) => {
  const rootRef = useRef<HTMLDivElement>(null);
  const [editor, setEditor] = useState<Editor>();
  // The editor is created once; later `create` functions are ignored.
  const createOnce = useEffectEvent(create);

  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    let mounted = true;
    const ready = createOnce(root);
    void ready.then((created) => {
      if (mounted) setEditor(created);
    });
    return () => {
      mounted = false;
      setEditor(undefined);
      void ready.then(
        (created) => created.destroy(),
        () => undefined,
      );
    };
  }, []);

  return { rootRef, editor };
};
