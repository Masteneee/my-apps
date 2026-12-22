import { describe, expect, it } from 'vitest';
import { sourceLabel } from './sources';

describe('sourceLabel', () => {
  it('drops https://, www. and the last slash, and keeps the rest of the address', () => {
    expect(sourceLabel('https://en.wikipedia.org/wiki/Rayleigh_scattering')).toBe('en.wikipedia.org/wiki/Rayleigh_scattering');
    expect(sourceLabel('https://spaceplace.nasa.gov/blue-sky/en/')).toBe('spaceplace.nasa.gov/blue-sky/en');
    expect(sourceLabel('http://www.example.com/a/b/')).toBe('example.com/a/b');
  });

  it('an address with no path is just the site', () => {
    expect(sourceLabel('https://www.nasa.gov')).toBe('nasa.gov');
    expect(sourceLabel('https://www.nasa.gov/')).toBe('nasa.gov');
  });

  it('keeps what changes where the link goes: ?query, #part and a port', () => {
    expect(sourceLabel('https://example.com/?id=42')).toBe('example.com?id=42');
    expect(sourceLabel('https://example.com/watch?v=abc&t=10')).toBe('example.com/watch?v=abc&t=10');
    expect(sourceLabel('https://en.wikipedia.org/wiki/Ice#Density')).toBe('en.wikipedia.org/wiki/Ice#Density');
    expect(sourceLabel('http://localhost:4321/questions/')).toBe('localhost:4321/questions');
  });

  it('reads coded letters (%C3%A9 is é), and keeps a broken code instead of crashing', () => {
    expect(sourceLabel('https://fr.wikipedia.org/wiki/M%C3%A9tro_de_Montr%C3%A9al')).toBe('fr.wikipedia.org/wiki/Métro_de_Montréal');
    // "%E0%A4%A" is cut short: decodeURI throws on it. The label stays coded.
    expect(sourceLabel('https://example.com/%E0%A4%A')).toBe('example.com/%E0%A4%A');
    // A coded slash stays coded: decoded, it would look like another folder.
    expect(sourceLabel('https://example.com/a%2Fb')).toBe('example.com/a%2Fb');
  });

  it('text that is not a web address comes back unchanged', () => {
    expect(sourceLabel('')).toBe('');
    expect(sourceLabel('not a link')).toBe('not a link');
    expect(sourceLabel('mailto:someone@example.com')).toBe('mailto:someone@example.com');
  });

  it('never throws, whatever it is given', () => {
    const odd = ['%', 'https://', 'https://%', 'https://a b', '//x', 'https://example.com/%', 'https://example.com/?q=%ZZ', 'https://[::1]/x'];
    for (const text of odd) expect(typeof sourceLabel(text)).toBe('string');
  });
});
