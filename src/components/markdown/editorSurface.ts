import type { RefObject } from 'react';

/**
 * What MarkdownField gives the editor it shows (Milkdown or the raw CodeMirror one).
 * The field draws the label, border, toolbar row (with the mode switch) and helper
 * text; the editor draws its content, and its own tools into the toolbar row.
 */
export type EditorSurfaceProps = {
  /** The markdown to start with. Later changes are ignored. */
  initialValue: string;
  /** Called with the markdown after every edit; never for untouched content. */
  onChange: (markdown: string) => void;
  /** The field label's id, which names the textbox. */
  labelId: string;
  /** The helper text's id while there is helper text. */
  describedBy: string | undefined;
  error: boolean;
  /** The editor sets this to a function that focuses it, once it is ready. */
  focusRef: RefObject<(() => void) | undefined>;
  /** Where in the toolbar row the editor puts its tools (with a portal), once rendered. */
  toolbarSlot: HTMLElement | null;
};
