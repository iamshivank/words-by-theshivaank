import { useEditorState, type Editor } from '@tiptap/react';
import { Bold, Italic, List, Quote, Undo2, Redo2, Check, Highlighter } from 'lucide-react';
import { useLayoutEffect, useRef } from 'react';
import { inlineSuggestionKey } from './inlineSuggestion';

const actions = [
  {
    label: 'Bold',
    icon: Bold,
    mark: 'bold',
    run: (e: Editor) => e.chain().focus().toggleBold().run(),
  },
  {
    label: 'Italic',
    icon: Italic,
    mark: 'italic',
    run: (e: Editor) => e.chain().focus().toggleItalic().run(),
  },
  {
    label: 'Highlight',
    icon: Highlighter,
    mark: 'highlight',
    run: (e: Editor) => e.chain().focus().toggleHighlight().run(),
  },
  {
    label: 'Quote',
    icon: Quote,
    mark: 'blockquote',
    run: (e: Editor) => e.chain().focus().toggleBlockquote().run(),
  },
  {
    label: 'List',
    icon: List,
    mark: 'bulletList',
    run: (e: Editor) => e.chain().focus().toggleBulletList().run(),
  },
  { label: 'Undo', icon: Undo2, run: (e: Editor) => e.chain().focus().undo().run() },
  { label: 'Redo', icon: Redo2, run: (e: Editor) => e.chain().focus().redo().run() },
];

/** iOS pans the visible viewport as the keyboard opens. Keep the tools just above it. */
export function TouchTools({ editor }: { editor: Editor }) {
  const ref = useRef<HTMLDivElement>(null);
  const { focused, active, suggestion } = useEditorState({
    editor,
    selector: ({ editor: e }) => ({
      focused: e.isFocused,
      active: actions.map(({ mark }) => (mark ? e.isActive(mark) : undefined)),
      suggestion: inlineSuggestionKey.getState(e.state),
    }),
  });
  useLayoutEffect(() => {
    const bar = ref.current;
    const viewport = window.visualViewport;
    if (!viewport || !bar) return;
    const sync = () => {
      const inset = Math.max(0, window.innerHeight - viewport.height - viewport.offsetTop);
      bar.style.bottom = `${inset}px`;
      bar.style.paddingBottom = inset > 0 ? '0' : 'env(safe-area-inset-bottom)';
    };
    sync();
    viewport.addEventListener('resize', sync);
    viewport.addEventListener('scroll', sync);
    return () => {
      viewport.removeEventListener('resize', sync);
      viewport.removeEventListener('scroll', sync);
    };
  }, [focused]);
  if (!focused) return null;
  return (
    <div
      role="group"
      aria-label="Formatting"
      ref={ref}
      className="fixed inset-x-0 bottom-0 z-40 border-t-hair border-hairline-strong bg-bg"
      onMouseDown={(e) => {
        e.preventDefault();
      }}
    >
      <div className="mx-auto flex max-w-md justify-evenly px-[env(safe-area-inset-left)]">
        {actions.map(({ icon: Icon, label, run }, i) => (
          <button
            key={label}
            type="button"
            aria-label={label}
            aria-pressed={active[i]}
            className="flex size-11 items-center justify-center text-ink aria-pressed:text-accent"
            onClick={() => {
              run(editor);
            }}
          >
            <Icon aria-hidden className="size-4" strokeWidth={1.5} />
          </button>
        ))}
        {suggestion && (
          <button
            type="button"
            aria-label="Accept suggestion"
            className="flex size-11 items-center justify-center text-accent"
            onClick={() => {
              const { view } = editor;
              const current = inlineSuggestionKey.getState(view.state);
              if (current)
                view.dispatch(
                  view.state.tr
                    .insertText(current.text, current.pos)
                    .setMeta(inlineSuggestionKey, 'accepted')
                    .scrollIntoView(),
                );
            }}
          >
            <Check aria-hidden className="size-5" />
          </button>
        )}
      </div>
    </div>
  );
}
