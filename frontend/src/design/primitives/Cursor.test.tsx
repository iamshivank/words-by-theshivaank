import { fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { Cursor } from './Cursor';

describe('ink cursor', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('leaves the native pointer alone on touch screens', () => {
    const { container } = render(<Cursor />);
    expect(container).toBeEmptyDOMElement();
    expect(document.documentElement).not.toHaveClass('has-custom-cursor');
  });

  it('keeps the native caret in the editor and changes shape with the reading context', () => {
    const media = window.matchMedia('(pointer: fine)');
    Object.defineProperty(media, 'matches', { value: true });
    vi.spyOn(window, 'matchMedia').mockReturnValue(media);
    const { container, unmount } = render(
      <>
        <Cursor />
        <h1>Words</h1>
        <p>
          Sentence <a href="/writing">Essay</a>
        </p>
        <button data-cursor="search">
          <span>Find</span>
        </button>
        <div contentEditable suppressContentEditableWarning>
          <h2>Draft</h2>
        </div>
        <button disabled>Unavailable</button>
      </>,
    );
    const cursor = container.querySelector('.ink-cursor');
    fireEvent.pointerMove(screen.getByText('Words'), { pointerType: 'mouse' });
    expect(document.documentElement).toHaveClass('has-custom-cursor');
    for (const [label, state] of [
      ['Words', 'link'],
      ['Sentence', 'read'],
      ['Essay', 'link'],
      ['Find', 'search'],
      ['Draft', 'text'],
      ['Unavailable', 'text'],
    ] as const) {
      fireEvent.pointerOver(screen.getByText(label), { pointerType: 'mouse' });
      expect(cursor).toHaveAttribute('data-state', state);
    }
    fireEvent.pointerMove(screen.getByText('Draft'), { pointerType: 'touch' });
    expect(document.documentElement).not.toHaveClass('has-custom-cursor');
    fireEvent.pointerMove(screen.getByText('Essay'), { pointerType: 'mouse' });
    unmount();
    expect(document.documentElement).not.toHaveClass('has-custom-cursor');
  });
});
