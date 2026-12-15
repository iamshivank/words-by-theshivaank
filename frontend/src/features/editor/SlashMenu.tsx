import type { Editor } from '@tiptap/react';
import { useLayoutEffect, useRef } from 'react';
import { motion } from 'motion/react';
import { cn } from '@/lib/cn';
import type { SlashItem } from './slashItems';

/** The "/" menu: appears under the caret, filtered by what you type after the slash. */
export function SlashMenu({
  items,
  active,
  editor,
  onPick,
}: {
  items: SlashItem[];
  active: number;
  editor: Editor;
  onPick: (item: SlashItem) => void;
}) {
  const ref = useRef<HTMLDivElement>(null);
  // The keyboard and typewriter scrolling can both move the caret after the menu opens.
  useLayoutEffect(() => {
    const menu = ref.current;
    if (!menu) return;
    const viewport = window.visualViewport;
    const place = () => {
      if (editor.isDestroyed) return;
      const caret = editor.view.coordsAtPos(editor.state.selection.head);
      const top = (viewport?.offsetTop ?? 0) + 8;
      const bottom = top + (viewport?.height ?? window.innerHeight) - 16;
      const below = bottom - caret.bottom - 8;
      const above = caret.top - top - 8;
      const flip = below < Math.min(menu.scrollHeight, 240) && above > below;
      menu.style.maxHeight = `${Math.max(44, flip ? above : below)}px`;
      menu.style.top = `${flip ? caret.top - menu.offsetHeight - 8 : caret.bottom + 8}px`;
      menu.style.left = `${Math.max(8, Math.min(caret.left, window.innerWidth - menu.offsetWidth - 8))}px`;
    };
    place();
    const selected = menu.querySelector<HTMLElement>('[aria-selected="true"]');
    if (selected) {
      if (selected.offsetTop < menu.scrollTop) menu.scrollTop = selected.offsetTop;
      else if (selected.offsetTop + selected.offsetHeight > menu.scrollTop + menu.clientHeight)
        menu.scrollTop = selected.offsetTop + selected.offsetHeight - menu.clientHeight;
    }
    window.addEventListener('scroll', place);
    window.addEventListener('resize', place);
    viewport?.addEventListener('resize', place);
    viewport?.addEventListener('scroll', place);
    return () => {
      window.removeEventListener('scroll', place);
      window.removeEventListener('resize', place);
      viewport?.removeEventListener('resize', place);
      viewport?.removeEventListener('scroll', place);
    };
  }, [active, editor, items]);

  return (
    <motion.div
      role="listbox"
      aria-label="Insert block"
      className="fixed z-[60] w-60 overflow-y-auto overscroll-contain border-hair border-hairline-strong bg-bg py-2"
      ref={ref}
      initial={{ opacity: 0, y: -4 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
    >
      {items.length === 0 && <p className="px-4 py-2 text-ui text-muted">No matches</p>}
      {items.map((item, i) => (
        <button
          key={item.id}
          type="button"
          role="option"
          aria-selected={i === active}
          onMouseDown={(e) => {
            e.preventDefault();
          }}
          onClick={() => {
            onPick(item);
          }}
          className={cn(
            'relative flex min-h-11 w-full items-center justify-between px-4 py-1.5 text-left text-ui transition-colors',
            i === active ? 'text-ink' : 'text-muted hover:text-ink',
          )}
        >
          {i === active && (
            <span
              aria-hidden
              className="absolute top-1/2 left-0 h-hair w-2 -translate-y-1/2 bg-accent"
            />
          )}
          {item.label}
          <span className="num text-[0.6875rem] opacity-60">{item.hint}</span>
        </button>
      ))}
    </motion.div>
  );
}
