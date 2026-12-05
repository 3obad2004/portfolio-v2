import { describe, it, expect } from 'vitest';
import { safeUrl, uniqueList } from './utils.js';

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
