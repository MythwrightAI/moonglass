// A design token's value drawn by its kind (gap 130, decision 0123), as Mythwright's tokens table draws one: a colour's
// swatch, a length's bar, a radius's corner, a family or a weight written in itself, a type style's sample over what it
// comes to, a shadow on a small square, a curve, each beside its words; and a value that points at another token as a
// chip naming that token. Every value comes from the app as CSS it has resolved or a `var()` it has set; the kit reads no
// token file. A value the app lets be written in place is a button (`onPress`), which opens the app's editor.
//
//   <TokenValue kind="colour" css="var(--dt-accent)" said="#46e3ff" />
//   <TokenValue kind="radius" css="6px" said="6px" reference="radius.small" />
//   <TokenValue kind="type" type={{ size: '20px', weight: '650' }} sample="Heading" said="Inter 20/28 650" />

import type { ComponentChildren } from 'preact';
import type { TokenShownKind } from '../core/tokenshown.ts';
import { barWidth, curveOf, curvePath } from '../core/tokenshown.ts';
import { tooltip } from '../core/tooltip.ts';

export interface TokenValueProps {
  kind: TokenShownKind;
  /** What is drawn: a colour, a length, a radius, a family, a weight or a shadow as CSS (a `var()` the app has set too). */
  css?: string;
  /** Its words: the value as written. */
  said: ComponentChildren;
  /** The token it points at, by the name to show: drawn as a chip in place of its words (a type style and a shadow keep
   *  their words). */
  reference?: string;
  /** The reference written whole, said as the chip is pointed at (`{color.accent}`). */
  referenceWhole?: string;
  /** A type style's parts as CSS, for its sample. */
  type?: { family?: string; size?: string; weight?: string; line?: string; spacing?: string };
  /** A type style's sample words (its name). */
  sample?: string;
  /** A curve's four numbers. */
  curve?: unknown;
  /** A length drawn with no bar (a breakpoint or a page's width, longer than a cell). */
  noBar?: boolean;
  /** Pressed to write it in place; the value is then a button with its name. */
  onPress?: (from: HTMLElement) => void;
  /** Its name for whoever cannot see it, as the button's label ("accent in Dark"). */
  label?: string;
  expanded?: boolean;
}

function Curve({ value }: { value: unknown }) {
  const four = curveOf(value);
  if (!four) return null;
  return (
    <svg class="mg-token-curve" viewBox="-0.1 -0.1 1.2 1.2" width="18" height="18" aria-hidden="true">
      <path d={curvePath(four)} fill="none" stroke="currentColor" stroke-width="0.09" />
    </svg>
  );
}

function Shown({ kind, css, said, reference, referenceWhole, type, sample, curve, noBar }: TokenValueProps) {
  const words =
    reference !== undefined ? (
      <span class="mg-token-ref" {...tooltip(referenceWhole ?? reference)}>
        {reference}
      </span>
    ) : (
      <span class="mg-token-text">{said}</span>
    );
  switch (kind) {
    case 'colour':
      return (
        <>
          <span class="mg-token-swatch" style={{ background: css }} />
          {words}
        </>
      );
    case 'length':
      return (
        <>
          {!noBar && css && <span class="mg-token-bar" style={{ width: barWidth(css) }} />}
          {words}
        </>
      );
    case 'radius':
      return (
        <>
          <span class="mg-token-corner" style={{ borderTopLeftRadius: css }} />
          {words}
        </>
      );
    case 'font':
      return reference !== undefined ? words : <span class="mg-token-text" style={{ fontFamily: css }}>{said}</span>;
    case 'weight':
      return reference !== undefined ? words : <span class="mg-token-text" style={{ fontWeight: css }}>{said}</span>;
    case 'type':
      return (
        <span class="mg-token-type">
          <span class="mg-token-sample" style={{ fontFamily: type?.family, fontSize: type?.size, fontWeight: type?.weight, lineHeight: type?.line, letterSpacing: type?.spacing }}>
            {sample}
          </span>
          <span class="mg-token-says">{said}</span>
        </span>
      );
    case 'shadow':
      return (
        <>
          <span class="mg-token-shadow" style={{ boxShadow: css }} />
          <span class="mg-token-text">{said}</span>
        </>
      );
    case 'curve':
      return (
        <>
          <Curve value={curve} />
          {words}
        </>
      );
    default:
      return words;
  }
}

/**
 * A design token's value drawn as what it is: a colour, a length, a corner, a font, a shadow.
 * @also design system, style guide
 */
export function TokenValue(props: TokenValueProps) {
  const { onPress, label, expanded, kind } = props;
  return onPress ? (
    <button type="button" class="mg-token-value" data-kind={kind} aria-label={label} aria-haspopup="dialog" aria-expanded={expanded} onClick={(event) => onPress(event.currentTarget)}>
      <Shown {...props} />
    </button>
  ) : (
    <span class="mg-token-value" data-kind={kind} aria-label={label}>
      <Shown {...props} />
    </span>
  );
}
