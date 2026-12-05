import { describe, it, expect } from 'vitest';
import { safeUrl, uniqueList, slugify, withSlugs, whatsappUrl, safeMedia } from './utils.js';

describe('safeUrl', () => {
  it('allows http, https and mailto', () => {
    expect(safeUrl('https://github.com/x')).toBe('https://github.com/x');
    expect(safeUrl('http://a.b')).toBe('http://a.b');
    expect(safeUrl('mailto:a@b.c')).toBe('mailto:a@b.c');
  });
  it('blocks script and unknown schemes', () => {
    expect(safeUrl('javascript:alert(1)')).toBeUndefined();
    expect(safeUrl(' javascript:alert(1)')).toBeUndefined();
    expect(safeUrl('data:text/html,x')).toBeUndefined();
    expect(safeUrl('')).toBeUndefined();
    expect(safeUrl(undefined)).toBeUndefined();
  });
});

describe('uniqueList', () => {
  it('trims, drops empties and case-insensitive duplicates', () => {
    expect(uniqueList('React, react , Flask,, FLASK, OpenCV')).toEqual(['React', 'Flask', 'OpenCV']);
  });
  it('handles empty input', () => {
    expect(uniqueList('')).toEqual([]);
    expect(uniqueList(' , ,')).toEqual([]);
  });
});

describe('slugs', () => {
  it('makes readable URL slugs', () => {
    expect(slugify('Computer Vision Pipeline')).toBe('computer-vision-pipeline');
    expect(slugify('  C/C++ & Arduino!  ')).toBe('c-c-arduino');
    expect(slugify('Café')).toBe('cafe');
  });
  it('keeps slugs unique and falls back to the id', () => {
    const out = withSlugs([{ id: 'a', name: 'Bot' }, { id: 'b', name: 'bot' }, { id: 'c', name: '!!' }]);
    expect(out.map((p) => p.slug)).toEqual(['bot', 'bot-2', 'c']);
  });
});

describe('whatsappUrl', () => {
  it('builds wa.me links from local or international numbers', () => {
    expect(whatsappUrl('01032864266')).toBe('https://wa.me/201032864266');
    expect(whatsappUrl('+20 103 286 4266')).toBe('https://wa.me/201032864266');
    expect(whatsappUrl('0020 103 286 4266')).toBe('https://wa.me/201032864266');
    expect(whatsappUrl('')).toBeUndefined();
  });
});

describe('safeMedia', () => {
  it('allows https links and /media files only', () => {
    expect(safeMedia('https://i.imgur.com/a.png')).toBe('https://i.imgur.com/a.png');
    expect(safeMedia('/media/demo.gif')).toBe('/media/demo.gif');
    expect(safeMedia('http://x.com/a.png')).toBeUndefined();
    expect(safeMedia('javascript:alert(1)')).toBeUndefined();
    expect(safeMedia('/media/../secret')).toBeUndefined();
  });
});
