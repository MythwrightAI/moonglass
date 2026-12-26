import { focusLater } from 'moonglass/core/keyboard.ts';

focusLater(() => document.querySelector('input')); // asks focus-order: person
focusLater(() => document.querySelector('button')); // asks focus-order: person
