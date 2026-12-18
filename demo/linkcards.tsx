// The demo's Link cards (from the palette, moonglass-178): a link drawn as a card, with all it may say and with the least; one
// whose icon and picture fail, one with a long headline, one with an address no page may follow, one in a narrow box; a feed
// of three; a page whose links alone on their lines Prose draws as cards, the one the app knows nothing of left as it is
// written; and one in each of two columns. A plain press is said in a toast. Every picture is the demo's own.

import type { MoonGlass } from '../src/core/app.ts';
import type { LinkCardProps } from '../src/preact/index.ts';
import { LayoutColumns, LinkCard, LinkFeed, Prose } from '../src/preact/index.ts';

const drawn = (svg: string) => `data:image/svg+xml,${encodeURIComponent(svg)}`;
const ICON = drawn('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 14 14"><rect width="14" height="14" fill="#3c7d72"/><path d="M4 2v10M4 7l6-5M4 7l6 5" stroke="#fff" stroke-width="2" fill="none"/></svg>');
const PICTURE = drawn('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 200" preserveAspectRatio="xMidYMid slice"><rect width="320" height="200" fill="#20343a"/><circle cx="160" cy="104" r="64" fill="none" stroke="#7fb9ab" stroke-width="14"/><circle cx="160" cy="104" r="14" fill="#e0b25c"/><path d="M0 176h320" stroke="#7fb9ab" stroke-width="6"/></svg>');
/** A picture whose bytes are none: it fails with nothing asked of anywhere. */
const BROKEN = 'data:image/png;base64,AAAA';

const PRICES: LinkCardProps = {
  href: 'https://kestrel.example/prices',
  title: 'Kestrel Drives, prices for 2027',
  summary: 'Hub and mid motors by the crate, with what changes in January and which parts are kept in stock.',
  site: 'Kestrel Drives',
  icon: ICON,
  day: { iso: '2026-12-05', said: '5 Dec 2026' },
  picture: PICTURE,
};
const MASKING: LinkCardProps = { href: 'https://paintshop.example/masking', title: 'Masking a frame before the base coat', summary: 'Which edges to tape first.', site: 'paintshop.example' };
const TRUING: LinkCardProps = { href: 'https://wheels.example/truing', title: 'Truing a wheel in four steps', site: 'The Wheel Room', day: { iso: '2025-03-18', said: '18 Mar 2025' } };
const KNOWN = new Map([PRICES, MASKING, TRUING].map((one) => [one.href, one]));

const PAGE = `### Read before the line changes

[Prices](https://kestrel.example/prices)

[Masking](https://paintshop.example/masking)\\
[Truing](https://wheels.example/truing)

[A page nobody has read yet](https://unread.example/)

The [price list](https://kestrel.example/prices) among words stays a link.`;

function LinkCards({ app }: { app: MoonGlass }) {
  const opened = (title: string) => () => {
    app.toasts.add(`${title}: opened`);
    return true;
  };
  const known = (href: string): LinkCardProps | null => {
    const card = KNOWN.get(href);
    return card ? { ...card, onOpen: opened(card.title) } : null;
  };
  return (
    <div class="demo-linkcards">
      <div data-part="whole">
        <LinkCard {...PRICES} onOpen={opened(PRICES.title)} />
      </div>
      <div data-part="bare">
        <LinkCard href="https://unread.example:8080/a" title="unread.example/a" site="unread.example:8080" why="The page has not been read yet." />
      </div>
      <div data-part="lost">
        <LinkCard {...PRICES} icon={BROKEN} picture={BROKEN} />
      </div>
      <div data-part="long">
        <LinkCard {...PRICES} title={`Everything the line learned about ${'torque'.repeat(24)} in a year of building frames by hand, and what it would do again`} site="a-very-long-name-for-a-site-that-has-no-room.example" />
      </div>
      <div data-part="unsafe">
        <LinkCard {...MASKING} href="javascript:alert(1)" />
      </div>
      <div data-part="narrow">
        <LinkCard {...PRICES} onOpen={opened(PRICES.title)} />
      </div>
      <div data-part="feed">
        <LinkFeed>
          {[PRICES, MASKING, TRUING].map((one) => (
            <LinkCard key={one.href} {...one} onOpen={opened(one.title)} />
          ))}
        </LinkFeed>
      </div>
      <div data-part="page">
        <Prose source={PAGE} id="link-cards" linkCards={(link) => known(link.href)} />
      </div>
      <div data-part="column">
        <LayoutColumns label="Prices and masking">
          {[PRICES, MASKING].map((one) => (
            <Prose key={one.href} source={`[${one.title}](${one.href})`} id={`link-cards-${one.site}`} linkCards={(link) => known(link.href)} />
          ))}
        </LayoutColumns>
      </div>
    </div>
  );
}

export function addLinkCards(app: MoonGlass): void {
  app.commands.add({ id: 'view.open.link-cards', name: 'Open view: Link cards', paletteOnly: true, run: () => app.openView('link-cards') });
  app.views.add({ id: 'link-cards', title: 'Link cards', glyph: 'page', home: 'main', body: { kind: 'custom', component: () => <LinkCards app={app} /> } });
}
