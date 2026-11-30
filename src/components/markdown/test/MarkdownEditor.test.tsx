import { describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import MarkdownEditor, { type MarkdownEditorProps } from '../MarkdownEditor';
import MarkdownToolbar from '../MarkdownToolbar';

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
