// A list with one tab stop keeps a press apart from its choice. Read the keyed
// element's current place at the next key. A replacement cannot inherit it.
import { useRef } from 'preact/hooks';

export function usePressedLine() {
  const line = useRef<HTMLElement | null>(null);
  const clear = () => { line.current = null; };
  const down = (event: PointerEvent) => {
    if (event.button !== 0) return;
    line.current = (event.target as Element).closest('button, input, textarea, select, a, .mg-check, [role=checkbox], [role=switch], [contenteditable]')
      ? null : event.currentTarget as HTMLElement;
  };
  return { line, down, clear };
}

// Results whose keys are heard by the search field. Keep the field focused
// and ignore other lines crossed on the way out with the button held.
export function useResultPress(field: { current: HTMLInputElement | null }, setAt: (index: number) => void) {
  const press = usePressedLine();
  const option = (index: number) => ({
    'data-result': index,
    onPointerDown: press.down,
    onMouseDown(event: MouseEvent) {
      if (event.button !== 0) return;
      event.preventDefault();
      field.current?.focus();
    },
    onPointerMove(event: PointerEvent) {
      if (event.buttons) return;
      press.clear();
      setAt(index);
    },
  });
  const position = (fallback: number) => {
    const line = press.line.current;
    return !line ? fallback : line.isConnected ? Number(line.dataset.result) : -1;
  };
  return { option, position, clear: press.clear };
}
