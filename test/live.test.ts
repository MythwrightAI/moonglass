import { test } from 'node:test';
import assert from 'node:assert/strict';
import { asksFor } from '../src/core/live.ts';

test('code that asks for its state in the same order may take over what was held, whatever else of it changed', () => {
  const [useState, useMemo] = [(first: unknown) => [first], (make: () => unknown) => make()];
  const was = () => { const [a] = useState('all'); const [b] = useState(null); return [a, b, 'old words']; };
  const now = () => { const [a] = useState('all'); const [b] = useState(null); return [b, a, 'new words', 'and more']; };
  const turned = () => { const [b] = useState(null); const [a] = useState('all'); return [a, b]; };
  const more = () => { const [a] = useState('all'); const c = useMemo(() => 1); const [b] = useState(null); return [a, b, c]; };
  assert.equal(asksFor(was), asksFor(now));
  assert.notEqual(asksFor(was), asksFor(turned));
  assert.notEqual(asksFor(was), asksFor(more));
});
