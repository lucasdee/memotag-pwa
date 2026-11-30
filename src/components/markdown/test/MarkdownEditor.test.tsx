import { describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { EditorView } from '@codemirror/view';
import { ThemeProvider } from '@mui/material';
import { createAppTheme } from '../../../theme/createAppTheme';
import MarkdownEditor, { type MarkdownEditorProps } from '../MarkdownEditor';
import MarkdownToolbar from '../MarkdownToolbar';
import { EDITOR_MODE_KEY } from '../useEditorMode';

const renderEditor = async (props: Partial<MarkdownEditorProps> = {}) => {
  const onChange = vi.fn();
  const onSubmit = vi.fn((event: SubmitEvent) => event.preventDefault());
  const user = userEvent.setup();
  const ui = (extra: Partial<MarkdownEditorProps> = {}) => (
    <form onSubmit={(event) => onSubmit(event.nativeEvent as SubmitEvent)}>
      <MarkdownEditor
        label='Content'
        initialValue='Milk'
        onChange={onChange}
        {...props}
        {...extra}
      />
    </form>
  );
  const result = render(ui());
  const textbox = await screen.findByRole('textbox', { name: 'Content' });
  // aria-invalid is set once the editor is ready.
  await waitFor(() => expect(textbox).toHaveAttribute('aria-invalid'));
  return {
    ...result,
    rerender: (extra: Partial<MarkdownEditorProps>) => result.rerender(ui(extra)),
    user,
    onChange,
    onSubmit,
    textbox,
  };
};

const lastMarkdown = (onChange: ReturnType<typeof vi.fn>) => onChange.mock.lastCall?.[0];

/** Waits for the markdown source editor (CodeMirror) to be ready, and returns its textbox. */
const findSourceTextbox = () =>
  waitFor(() => {
    const textbox = screen.getByRole('textbox', { name: 'Content' });
    expect(textbox).toHaveClass('cm-content');
    expect(textbox).toHaveAttribute('aria-invalid');
    return textbox;
  });

/** The CodeMirror view behind the source editor's textbox. */
const sourceView = (textbox: HTMLElement) => EditorView.findFromDOM(textbox)!;

/** The numbers in the source editor's line number gutter. */
const lineNumbers = (textbox: HTMLElement) =>
  [...textbox.closest('.cm-editor')!.querySelectorAll('.cm-lineNumbers .cm-gutterElement')]
    .filter((element) => (element as HTMLElement).style.visibility !== 'hidden')
    .map((element) => element.textContent);

const switchTo = async (user: ReturnType<typeof userEvent.setup>, mode: string) =>
  user.click(screen.getByRole('button', { name: mode }));

describe('MarkdownEditor', () => {
  it('shows a placeholder while Milkdown loads', () => {
    render(<MarkdownEditor label='Content' initialValue='' onChange={() => {}} />);

    expect(screen.getByLabelText('Loading Content')).toBeInTheDocument();
  });

  it('is a multiline textbox named by its label, showing the markdown formatted', async () => {
    const { textbox } = await renderEditor({ initialValue: '**Milk** and eggs' });

    expect(textbox).toHaveAttribute('aria-multiline', 'true');
    expect(textbox).toHaveAttribute('contenteditable', 'true');
    expect(textbox).toHaveAttribute('aria-invalid', 'false');
    expect(textbox.querySelector('strong')).toHaveTextContent('Milk');
  });

  it('does not report untouched content, so it is saved as it was', async () => {
    const { onChange } = await renderEditor({ initialValue: 'Milk\n* not a list' });

    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(onChange).not.toHaveBeenCalled();
  });

  it('reports the markdown when the toolbar formats the selection', async () => {
    const { user, onChange, textbox } = await renderEditor();

    await user.click(textbox);
    await user.keyboard('{Control>}a{/Control}');
    await user.click(screen.getByRole('button', { name: 'Bold' }));

    expect(lastMarkdown(onChange)).toBe('**Milk**\n');
    expect(textbox).toHaveFocus();

    await user.click(screen.getByRole('button', { name: 'Undo' }));
    expect(lastMarkdown(onChange)).toBe('Milk\n');
    await user.click(screen.getByRole('button', { name: 'Redo' }));
    expect(lastMarkdown(onChange)).toBe('**Milk**\n');
  });

  it.each([
    ['Italic', '*Milk*\n'],
    ['Strikethrough', '~~Milk~~\n'],
    ['Inline code', '`Milk`\n'],
    ['Heading', '## Milk\n'],
    ['Bulleted list', '* Milk\n'],
    ['Numbered list', '1. Milk\n'],
    ['Quote', '> Milk\n'],
  ])('formats the selection with %s', async (button, markdown) => {
    const { user, onChange, textbox } = await renderEditor();

    await user.click(textbox);
    await user.keyboard('{Control>}a{/Control}');
    await user.click(screen.getByRole('button', { name: button }));

    expect(lastMarkdown(onChange)).toBe(markdown);
  });

  it('adds a code block', async () => {
    const { user, onChange, textbox } = await renderEditor();

    await user.click(textbox);
    await user.click(screen.getByRole('button', { name: 'Code block' }));

    expect(lastMarkdown(onChange)).toMatch(/```/);
  });

  it('never submits the form from the toolbar', async () => {
    const { user, onSubmit } = await renderEditor();

    const toolbar = screen.getByRole('toolbar', { name: 'Formatting' });
    for (const button of within(toolbar).getAllByRole('button')) await user.click(button);

    expect(onSubmit).not.toHaveBeenCalled();
  });

  it('calls the latest onChange', async () => {
    const { user, onChange, textbox, rerender } = await renderEditor();
    const latest = vi.fn();

    rerender({ onChange: latest });
    await user.click(textbox);
    await user.keyboard('{Control>}a{/Control}');
    await user.click(screen.getByRole('button', { name: 'Bold' }));

    expect(latest).toHaveBeenCalledWith('**Milk**\n');
    expect(onChange).not.toHaveBeenCalled();
  });

  it('shows an error, and describes the textbox with it', async () => {
    const { textbox, rerender } = await renderEditor({ error: true, helperText: 'Too long' });

    expect(textbox).toHaveAttribute('aria-invalid', 'true');
    expect(textbox).toHaveAccessibleDescription('Too long');

    rerender({ error: false, helperText: undefined });

    await waitFor(() => expect(textbox).toHaveAttribute('aria-invalid', 'false'));
    expect(textbox).not.toHaveAttribute('aria-describedby');
    expect(screen.queryByText('Too long')).not.toBeInTheDocument();
  });

  it('focuses the editor from its label, and highlights the label while focused', async () => {
    const { user, textbox } = await renderEditor();
    const label = screen.getByText('Content');

    await user.click(label);

    expect(textbox).toHaveFocus();
    expect(label).toHaveClass('Mui-focused');

    await user.click(document.body);
    expect(label).not.toHaveClass('Mui-focused');
  });
});

describe('MarkdownEditor in markdown mode', () => {
  it('shows the markdown source with line numbers, without reporting a change', async () => {
    const { user, onChange } = await renderEditor({ initialValue: '**Milk**\n* eggs' });

    await switchTo(user, 'Markdown');
    const textbox = await findSourceTextbox();

    expect(screen.getByRole('button', { name: 'Markdown' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    expect(textbox).toHaveAttribute('aria-multiline', 'true');
    expect(sourceView(textbox).state.doc.toString()).toBe('**Milk**\n* eggs');
    expect(textbox).toHaveTextContent('**Milk**');
    expect(lineNumbers(textbox)).toEqual(['1', '2']);

    await switchTo(user, 'Formatted');
    const formatted = await screen.findByRole('textbox', { name: 'Content' });
    await waitFor(() => expect(formatted.querySelector('strong')).toHaveTextContent('Milk'));
    expect(onChange).not.toHaveBeenCalled();
  });

  it('reports source edits exactly, and shows them formatted after switching back', async () => {
    const { user, onChange } = await renderEditor();
    await switchTo(user, 'Markdown');
    const view = sourceView(await findSourceTextbox());

    view.dispatch({ changes: { from: 4, insert: '\n\n# Eggs' } });

    expect(lastMarkdown(onChange)).toBe('Milk\n\n# Eggs');

    await switchTo(user, 'Formatted');
    expect(await screen.findByRole('heading', { name: 'Eggs' })).toBeInTheDocument();
    expect(onChange).toHaveBeenCalledTimes(1);
  });

  it('shows formatted edits as markdown', async () => {
    const { user, textbox } = await renderEditor();
    await user.click(textbox);
    await user.keyboard('{Control>}a{/Control}');
    await user.click(screen.getByRole('button', { name: 'Bold' }));

    await switchTo(user, 'Markdown');

    expect(sourceView(await findSourceTextbox()).state.doc.toString()).toBe('**Milk**\n');
  });

  it('undoes and redoes source edits from the toolbar', async () => {
    const { user, onChange } = await renderEditor();
    await switchTo(user, 'Markdown');
    const textbox = await findSourceTextbox();
    sourceView(textbox).dispatch({ changes: { from: 4, insert: ' and eggs' } });

    const toolbar = screen.getByRole('toolbar', { name: 'Editing' });
    await user.click(within(toolbar).getByRole('button', { name: 'Undo' }));
    expect(lastMarkdown(onChange)).toBe('Milk');
    expect(textbox).toHaveFocus();

    await user.click(within(toolbar).getByRole('button', { name: 'Redo' }));
    expect(lastMarkdown(onChange)).toBe('Milk and eggs');
  });

  it('keeps focus on the switch, and never submits the form', async () => {
    const { user, onSubmit } = await renderEditor();

    await switchTo(user, 'Markdown');
    await findSourceTextbox();
    expect(screen.getByRole('button', { name: 'Markdown' })).toHaveFocus();

    await switchTo(user, 'Markdown');
    const toolbar = screen.getByRole('toolbar', { name: 'Editing' });
    for (const button of within(toolbar).getAllByRole('button')) await user.click(button);

    expect(screen.getByRole('button', { name: 'Markdown' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it('shows an error, and describes the textbox with it', async () => {
    const { user, rerender } = await renderEditor({ error: true, helperText: 'Too long' });
    await switchTo(user, 'Markdown');
    const textbox = await findSourceTextbox();

    expect(textbox).toHaveAttribute('aria-invalid', 'true');
    expect(textbox).toHaveAccessibleDescription('Too long');

    rerender({ error: false, helperText: undefined });

    await waitFor(() => expect(textbox).toHaveAttribute('aria-invalid', 'false'));
    expect(textbox).not.toHaveAttribute('aria-describedby');
  });

  it('focuses the source editor from its label', async () => {
    const { user } = await renderEditor();
    await switchTo(user, 'Markdown');
    const textbox = await findSourceTextbox();

    await user.click(screen.getByText('Content'));

    expect(textbox).toHaveFocus();
  });

  it('opens the next editor in the mode chosen last', async () => {
    const { user, unmount } = await renderEditor();
    await switchTo(user, 'Markdown');
    await findSourceTextbox();
    unmount();

    expect(localStorage.getItem(EDITOR_MODE_KEY)).toBe('markdown');
    render(<MarkdownEditor label='Content' initialValue='Eggs' onChange={() => {}} />);

    expect(sourceView(await findSourceTextbox()).state.doc.toString()).toBe('Eggs');
  });

  it('recolours the source when the theme changes, keeping the edits', async () => {
    localStorage.setItem(EDITOR_MODE_KEY, 'markdown');
    const ui = (mode: 'light' | 'dark') => (
      <ThemeProvider theme={createAppTheme(mode)}>
        <MarkdownEditor label='Content' initialValue='# Plan' onChange={() => {}} />
      </ThemeProvider>
    );
    const { rerender } = render(ui('light'));
    const textbox = await findSourceTextbox();
    const view = sourceView(textbox);
    view.dispatch({ changes: { from: 6, insert: ' B' } });
    const headingClass = () => textbox.querySelector('.cm-line span')!.className;
    const light = await waitFor(headingClass);

    rerender(ui('dark'));

    expect(headingClass()).not.toBe(light);
    expect(sourceView(textbox)).toBe(view);
    expect(view.state.doc.toString()).toBe('# Plan B');
  });
});

describe('MarkdownToolbar', () => {
  it('does nothing before the editor is ready', async () => {
    const user = userEvent.setup();
    render(<MarkdownToolbar editor={undefined} />);

    await user.click(screen.getByRole('button', { name: 'Bold' }));

    expect(screen.getByRole('toolbar')).toBeInTheDocument();
  });

  it('names each shortcut in its tooltip', async () => {
    const user = userEvent.setup();
    render(<MarkdownToolbar editor={undefined} />);

    await user.hover(screen.getByRole('button', { name: 'Bold' }));

    expect(await screen.findByRole('tooltip')).toHaveTextContent('Bold (Ctrl+B)');
  });
});
