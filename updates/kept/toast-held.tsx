import { AppToasts, type Toasts } from 'moonglass/preact/index.ts';
declare const stack: Toasts;
export const notices = <AppToasts toasts={stack} />; // asks toast-held: person
export const title = 'Orders';
