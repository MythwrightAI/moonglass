// Language help belongs to the textarea. The rows and the floating list never take focus.
import { useLayoutEffect, useRef, useState } from 'preact/hooks';
import { columnOf, placeOf } from '../core/code.ts';
import { offerRange, type CodeLanguage, type CodeOffer, type CodeExplanation } from '../core/language.ts';

interface Popup {
  at: number;
  choices: readonly CodeOffer[];
  selected: number;
  explanation?: CodeExplanation;
}

export function useCodeHelp(language: CodeLanguage | undefined, area: { current: HTMLTextAreaElement | null },
  starts: number[], row: number, reveal: (at: number) => void, id: string) {
  const [popup, show] = useState<Popup | null>(null);
  const [message, tell] = useState('');
  const floating = useRef<HTMLDivElement>(null);
  const measure = useRef<HTMLSpanElement>(null);
  const timer = useRef<number | undefined>(undefined);
  const trail = useRef<number[]>([]);
  const cancel = () => window.clearTimeout(timer.current);
  const close = () => {
    cancel();
    show(null);
    tell('');
  };
  useLayoutEffect(() => {
    const box = area.current?.parentElement?.parentElement;
    if (!language || !box) return;
    box.addEventListener('scroll', close);
    return () => {
      cancel();
      box.removeEventListener('scroll', close);
    };
  }, [!!language]);
  useLayoutEffect(() => {
    const el = area.current;
    const panel = floating.current;
    if (!popup || !el || !panel) return;
    const { line, column } = placeOf(starts, popup.at);
    const rect = el.getBoundingClientRect();
    const x = rect.left + parseFloat(getComputedStyle(el).paddingLeft) +
      measure.current!.getBoundingClientRect().width * columnOf(el.value.slice(starts[line], popup.at), column);
    const y = rect.top + row * line;
    const origin = panel.offsetParent!.getBoundingClientRect();
    panel.style.left = Math.max(0, Math.min(x, innerWidth - panel.offsetWidth) - origin.left) + 'px';
    panel.style.top = (y + row + panel.offsetHeight > innerHeight ? y - panel.offsetHeight : y + row) - origin.top + 'px';
    const chosen = panel.children[popup.selected] as HTMLElement | undefined;
    if (chosen && chosen.offsetTop < panel.scrollTop) panel.scrollTop = chosen.offsetTop;
    if (chosen && chosen.offsetTop + chosen.offsetHeight > panel.scrollTop + panel.clientHeight)
      panel.scrollTop = chosen.offsetTop + chosen.offsetHeight - panel.clientHeight;
  }, [popup, row]);

  const suggest = () => {
    close();
    const el = area.current!;
    const at = el.selectionEnd;
    const choices = language?.offers?.(el.value, at);
    if (choices?.length) show({ at, choices, selected: 0 });
  };
  const explain = (at: number) => {
    close();
    const explanation = language?.says?.(area.current!.value, at);
    if (explanation) show({ at, explanation, choices: [], selected: 0 });
  };
  const take = (choice: CodeOffer) => {
    const el = area.current!;
    el.setSelectionRange(...offerRange(el.value, popup!.at, choice));
    document.execCommand('insertText', false, choice.insert);
    close();
  };
  const go = (at: number, back = false) => {
    const el = area.current!;
    const to = back ? trail.current.pop() : language?.goes?.(el.value, at);
    if (to == null || !Number.isInteger(to) || to < 0 || to > el.value.length) return false;
    close();
    if (!back) trail.current.push(at);
    el.focus();
    el.setSelectionRange(to, to);
    reveal(to);
    tell(`Line ${placeOf(starts, to).line + 1}.`);
    return true;
  };
  const choice = popup?.choices[popup.selected];
  const key = (e: KeyboardEvent) => {
    if (!language || e.isComposing) return false;
    const at = area.current!.selectionEnd;
    if (e.ctrlKey && e.key === ' ' && language.offers) suggest();
    else if (e.key === 'F1' && language.says) explain(at);
    else if (e.key === 'F12' && language.goes) go(at);
    else if (e.altKey && e.key === 'ArrowLeft' && trail.current.length) go(at, true);
    else if (popup && e.key === 'Escape') close();
    else if (popup && choice && !e.shiftKey && !e.altKey && !e.ctrlKey && !e.metaKey &&
      (e.key === 'ArrowDown' || e.key === 'ArrowUp')) {
      const count = popup.choices.length;
      show({ ...popup, selected: (popup.selected + (e.key === 'ArrowDown' ? 1 : -1) + count) % count });
    } else if (choice && !e.shiftKey && !e.ctrlKey && !e.altKey && !e.metaKey && (e.key === 'Enter' || e.key === 'Tab')) take(choice);
    else {
      if (!['Control', 'Shift', 'Alt', 'Meta'].includes(e.key)) close();
      return false;
    }
    e.preventDefault();
    e.stopPropagation();
    return true;
  };

  // Read the same monospace advance and two-column tabs as the visible rows.
  const pointed = (e: MouseEvent) => {
    const el = area.current!;
    const rect = el.getBoundingClientRect();
    const line = Math.floor((e.clientY - rect.top) / row);
    const col = Math.floor((e.clientX - rect.left - parseFloat(getComputedStyle(el).paddingLeft)) / measure.current!.getBoundingClientRect().width);
    if (col < 0 || starts[line] === undefined) return;
    let x = 0;
    const text = el.value;
    for (let i = starts[line]!; i < text.length && text[i] !== '\n'; i++) {
      x += text[i] === '\t' ? 2 - x % 2 : 1;
      if (x > col) return i;
    }
  };
  const events = !language ? {} : {
    onBlur: close,
    onMouseDown(e: MouseEvent) {
      close();
      if (!e.ctrlKey || !language.goes) return;
      const at = pointed(e);
      if (at !== undefined && go(at)) e.preventDefault();
    },
    onMouseMove(e: MouseEvent) {
      if (choice || e.buttons || !language.says) return;
      close();
      timer.current = window.setTimeout(() => {
        const at = pointed(e);
        if (at !== undefined) explain(at);
      }, 350);
    },
    onMouseLeave() {
      cancel();
      if (popup?.explanation) close();
    },
    'aria-autocomplete': language.offers ? 'list' as const : undefined,
    'aria-controls': choice ? id : undefined,
    'aria-activedescendant': choice ? id + popup!.selected : undefined,
  };
  const info = popup?.explanation;
  return {
    events, key, suggest, close,
    ruler: language && <span ref={measure} class="mg-code-ruler" aria-hidden="true" />,
    help: language && <>
      <span role="status" class="mg-code-status">{choice ? `${choice.name}. ${choice.detail ?? ''} ${popup!.selected + 1} of ${popup!.choices.length}.` :
        info ? `${info.title}. ${info.detail}` : message}</span>
      {popup && <div ref={floating} class="mg-code-help" id={id} role={info ? 'tooltip' : 'listbox'} aria-label={info ? undefined : 'Suggestions'}>
        {info ? <><strong>{info.title}</strong> {info.detail}</> : popup.choices.map((one, i) =>
          <div key={i} id={id + i} role="option" aria-selected={i === popup.selected}
            onMouseDown={e => e.preventDefault()} onClick={() => take(one)}>
            <strong>{one.name}</strong> {one.detail}
          </div>)}
      </div>}
    </>,
  };
}
