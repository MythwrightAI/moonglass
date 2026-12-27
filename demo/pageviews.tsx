import { TableViews as Views, type TableViewsProps } from '../src/preact/index.ts';

// When a sample supplies no store, tell the reader as soon as a change would be saved: once a table, not at every change.
const told = new Set<string>();
export function TableViews(props: TableViewsProps) {
  const pageOnly = () => {
    if (told.has(props.label)) return;
    told.add(props.label);
    props.app.toasts.add('Changes to these views last only until the page closes.');
  };
  return <Views {...props} onViews={props.onViews ?? pageOnly} />;
}
