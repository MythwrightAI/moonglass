/** Presses a key for real, or drags what a selector finds by its middle with a real pointer; what is missing, or null. */
export async function played(page, key) {
  if (typeof key === 'string') return (await page.keyboard.press(key), null);
  const box = await page.evaluate((found) => document.querySelector(found)?.getBoundingClientRect().toJSON(), key.drag);
  if (!box) return `there is no ${key.drag} to drag`;
  const [x, y] = [box.x + box.width / 2, box.y + box.height / 2];
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x + key.by[0], y + key.by[1], { steps: 5 });
  await page.mouse.up();
  return null;
}
