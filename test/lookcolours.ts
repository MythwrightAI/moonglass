import { readdirSync, readFileSync } from 'node:fs';

export const styles = new URL('../src/styles/', import.meta.url);
export const sheet = (name: string) => readFileSync(new URL(name, styles), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
export const rgb = (hex: string) => [1, 3, 5].map((at) => parseInt(hex.slice(at, at + 2), 16));
const light = (of: number[]) => of.map((one) => one / 255).map((one) => (one <= 0.03928 ? one / 12.92 : ((one + 0.055) / 1.055) ** 2.4)).reduce((sum, one, at) => sum + one * [0.2126, 0.7152, 0.0722][at]!, 0);
export const against = (a: number[], b: number[]) => (Math.max(light(a), light(b)) + 0.05) / (Math.min(light(a), light(b)) + 0.05);
interface Look { name: string; light: boolean; said: (name: string) => number[] | null }
export const looks: Look[] = ['moonglass.css', ...readdirSync(new URL('looks/', styles)).map(file => `looks/${file}`)].flatMap((file) =>
  [...sheet(file).matchAll(/([^{}]+)\{([^{}]*)\}/g)].flatMap(([, selector, body]) => {
    const said = (name: string) => {
      const hex = new RegExp(`--mg-${name}: (#[0-9a-f]{6});`).exec(body!)?.[1];
      return hex ? rgb(hex) : null;
    };
    return said('panel-solid') && said('text') && said('dim') ? [{ name: `${file} ${selector!.trim()}`, light: /data-light/.test(selector!), said }] : [];
  }),
);
