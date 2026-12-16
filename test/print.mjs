// Printing (moonglass-165), on the demo's Labels: the stock printed as it is seen and nothing round it, on A4 turned and on Letter,
// its copy gone once printed; the bins' labels on sheets of A4 several to a page, each at its size, printed one sheet a page in
// the light look; and a grid of cells printed with what its canvas shows. The browser's printing is stood in for, and what it
// would print is made into a PDF and read: its pages and their size.
//
//   node test/print.mjs [address] [--accept]   the address defaults to http://127.0.0.1:7791 (./serve first)

import { baselines } from '../src/check/baseline.mjs';
import { launch, reporter, viewOpened, waitForBadge } from '../src/check/browser.mjs';

const address = process.argv.slice(2).find((one) => !one.startsWith('--')) ?? 'http://127.0.0.1:7791';
const { said, end } = reporter();
const pictures = baselines('print', said);
const browser = await launch();
const VIEW = '[data-view="labels"]';
const MM = 96 / 25.4;

/** A PDF's pages, each its width and height in points (a point is 1/72 of an inch). */
function pagesOf(pdf) {
  const text = pdf.toString('latin1');
  const boxes = [...text.matchAll(/\/MediaBox\s*\[\s*([\d.]+)\s+([\d.]+)\s+([\d.]+)\s+([\d.]+)\s*\]/g)].map((one) => [Number(one[3]) - Number(one[1]), Number(one[4]) - Number(one[2])]);
  const count = [...text.matchAll(/\/Type\s*\/Page(?![s\w])/g)].length;
  return { count, boxes };
}
const points = (mm) => (mm * 72) / 25.4;

try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 1000 }, colorScheme: 'dark' });
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto(`${address}/?still&tier=full`);
  await waitForBadge(page, '.line-badge');
  // The browser's printing stood in for: held until the check has read what would be printed.
  await page.evaluate(() => {
    window.printed = 0;
    window.print = () => new Promise((done) => {
      window.printed += 1;
      window.printDone = done;
    });
  });
  await page.evaluate(() => window.moonglassDemo.app.openView('labels'));
  await page.waitForSelector(`${VIEW} .mg-labelsheet-label`);
  await viewOpened(page, { letGo: true });
  /** Prints by `press`, and hands back what stood while it printed and the PDF of it; then lets the printing end. */
  const printing = async (press) => {
    const before = await page.evaluate(() => window.printed);
    await press();
    await page.waitForFunction((before) => window.printed > before && document.querySelector('.mg-printing'), before);
    const stood = await page.evaluate(() => ({
      rule: [...document.head.querySelectorAll('style')].map((one) => one.textContent).find((one) => one.startsWith('@page')),
      root: document.documentElement.hasAttribute('data-printing'),
      light: document.documentElement.hasAttribute('data-light'),
      copy: document.querySelector('.mg-printing > *')?.className,
      zoom: document.querySelector('.mg-printing > *')?.style.zoom,
    }));
    await page.emulateMedia({ media: 'print' });
    const shown = await page.evaluate(() => [...document.body.children].filter((one) => getComputedStyle(one).display !== 'none').map((one) => one.className));
    // Let go of, so that the PDF is made as the browser prints (page.pdf after `screen` would make it of the screen).
    await page.emulateMedia({ media: null });
    const pdf = pagesOf(await page.pdf({ preferCSSPageSize: true, printBackground: true }));
    await page.evaluate(() => window.printDone());
    await page.waitForFunction(() => !document.querySelector('.mg-printing') && !document.documentElement.hasAttribute('data-printing'));
    const after = await page.evaluate(() => ({ rules: [...document.head.querySelectorAll('style')].filter((one) => one.textContent.startsWith('@page')).length, light: document.documentElement.hasAttribute('data-light') }));
    return { stood, shown, pdf, after };
  };
  const near = (a, b, by = 1.5) => Math.abs(a - b) <= by;

  // Labels laid on sheets, each at its size.
  const sheet = page.locator(`${VIEW} .mg-labelsheet`);
  const saidOf = await sheet.locator('.mg-labelsheet-said').innerText();
  const laid = await sheet.evaluate((one) => {
    const page = one.querySelector('.mg-labelsheet-page').getBoundingClientRect();
    const labels = [...one.querySelector('.mg-labelsheet-page').querySelectorAll('.mg-labelsheet-label')].map((each) => each.getBoundingClientRect());
    return { pages: one.querySelectorAll('.mg-labelsheet-page').length, count: labels.length, page: { width: page.width, height: page.height }, fifth: { left: labels[4].left - page.left, top: labels[4].top - page.top, width: labels[4].width } };
  });
  const scale = laid.page.width / (210 * MM);
  said(saidOf === '30 labels on 2 pages of A4, 21 to a page' && laid.pages === 2 && laid.count === 21 && near(laid.page.height / laid.page.width, 297 / 210, 0.01), `labels are laid on sheets of A4, as many to a page as fit (${saidOf})`);
  said(near(laid.fifth.width, 63.5 * MM * scale) && near(laid.fifth.left, (7.25 + 66) * MM * scale) && near(laid.fifth.top, (15.15 + 38.1) * MM * scale), `each label at its size and place in millimetres, the sheet seen at ${scale.toFixed(2)} of its size`);
  await page.mouse.move(1400, 980);
  await pictures.look(page, 'print-labels', { clip: await page.locator(`${VIEW} .demo-labels`).boundingBox().then((box) => ({ ...box, height: Math.min(box.height, 640) })) });

  // The stock, as it is seen, and nothing round it.
  const stock = await printing(() => page.locator(`${VIEW} button:has-text("Print the stock")`).click());
  said(stock.stood.rule === '@page { size: 297mm 210mm; margin: 10mm; }' && stock.stood.root && stock.stood.copy === 'demo-labels-stock' && stock.stood.zoom === '1', `while it prints the page is told A4 turned, and holds a copy of the stock as it is seen (${stock.stood.rule})`);
  said(stock.shown.length === 1 && stock.shown[0] === 'mg-printing', `printed, the page is the copy alone (${stock.shown.join(', ')})`);
  said(stock.pdf.count === 1 && stock.pdf.boxes.length >= 1 && near(stock.pdf.boxes[0][0], points(297), 1) && near(stock.pdf.boxes[0][1], points(210), 1), `what prints is one page of A4 turned (${stock.pdf.count} pages, ${stock.pdf.boxes.map((one) => one.map((each) => each.toFixed(1)).join(' by ')).join('; ')} points)`);
  said(stock.after.rules === 0, 'once printed, the copy and its rule are gone');
  await page.locator(`${VIEW} .mg-segmented button:has-text("Letter")`).click();
  const letter = await printing(() => page.locator(`${VIEW} button:has-text("Print the stock")`).click());
  said(letter.stood.rule === '@page { size: 279.4mm 215.9mm; margin: 10mm; }' && near(letter.pdf.boxes[0][0], points(279.4), 1), `on Letter, the page is told Letter turned (${letter.stood.rule})`);

  // The labels, one sheet a page, in the light look.
  const labels = await printing(() => sheet.locator('button:has-text("Print")').click());
  said(labels.stood.rule === '@page { size: 210mm 297mm; margin: 0mm; }' && labels.stood.zoom === '1' && labels.stood.light && !labels.after.light, `the labels print at their size with no margin, in the light look while they print and back after (${labels.stood.rule})`);
  said(labels.pdf.count === 2 && labels.pdf.boxes.every((one) => near(one[0], points(210), 1) && near(one[1], points(297), 1)), `two sheets of A4 for two pages of labels (${labels.pdf.count} pages)`);

  // A grid of cells printed with what its canvas shows.
  await page.evaluate(() => window.moonglassDemo.app.openView('busy'));
  await page.waitForSelector('[data-view="busy"] .mg-cellgrid canvas');
  await viewOpened(page, { letGo: true });
  const grid = await page.evaluate(async () => {
    const one = document.querySelector('[data-view="busy"] .mg-cellgrid');
    const inked = (canvas) => {
      const data = canvas.getContext('2d').getImageData(0, 0, canvas.width, canvas.height).data;
      let count = 0;
      for (let at = 3; at < data.length; at += 4) if (data[at] > 0) count += 1;
      return count;
    };
    let copied = -1;
    await window.moonglassParts.kit.printElement(one, { print: () => void (copied = inked(document.querySelector('.mg-printing canvas'))) });
    return { seen: inked(one.querySelector('canvas')), copied };
  });
  said(grid.seen > 1000 && grid.copied === grid.seen, `a canvas prints what it shows (${grid.copied} of ${grid.seen} pixels inked)`);
  said(errors.length === 0, `no page errors (${errors.join('; ') || 'none'})`);
} catch (error) {
  said(false, error.message.split('\n')[0]);
} finally {
  await browser.close();
}
process.exit(end('print'));
