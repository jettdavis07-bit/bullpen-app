import { describe, expect, it } from 'vitest';
import { readBytes, readTable } from '~/firms/table';

const cells = (s: string) => readTable(s).rows;

describe('reading a table', () => {
  it('reads the plain cases', () => {
    expect(cells('a,b\n1,2')).toEqual([['a', 'b'], ['1', '2']]);
    expect(cells('a\tb\n1\t2\n')).toEqual([['a', 'b'], ['1', '2']]);
    expect(cells('a;b\n1;2')).toEqual([['a', 'b'], ['1', '2']]);
    expect(cells('one\ntwo\nthree')).toEqual([['one'], ['two'], ['three']]);
    expect(cells('')).toEqual([]);
    expect(cells('\n \n,,\n')).toEqual([]);
  });
  it('keeps commas, quotation marks and line breaks that are inside quotation marks', () => {
    expect(cells('a,b\n"x, y",2')).toEqual([['a', 'b'], ['x, y', '2']]);
    expect(cells('a,b\n"say ""hi""",2')).toEqual([['a', 'b'], ['say "hi"', '2']]);
    expect(cells('a,b\n"two\nlines",2\nz,3')).toEqual([['a', 'b'], ['two\nlines', '2'], ['z', '3']]);
    expect(cells('a,b\n"",2')).toEqual([['a', 'b'], ['', '2']]);
    expect(cells('a,b\n1, "x, y"')).toEqual([['a', 'b'], ['1', 'x, y']]);
  });
  it('does not care how the file ends its lines, or whether it starts with a byte order mark', () => {
    const want = [['a', 'b'], ['1', '2'], ['3', '4']];
    for (const end of ['\n', '\r\n', '\r']) for (const bom of ['', '\uFEFF']) expect(cells(bom + ['a,b', '1,2', '', '3,4', ''].join(end))).toEqual(want);
  });
  it('says which line each row came from', () => {
    expect(readTable('a,b\n\n"x\ny",2\n3,4').lines).toEqual([1, 3, 5]);
  });
  it('gets past a quotation mark that never closes', () => {
    const t = readTable('a,b\n"x,1\ny,2\nz,3');
    expect(t.rows).toEqual([['a', 'b'], ['x', '1'], ['y', '2'], ['z', '3']]);
    expect(t.problems).toEqual(['Line 2 has a quotation mark that never closes. It was read without it.']);
  });
  it('gets past one that seems to close in the middle of a later row', () => {
    const t = readTable('a,b\n"x,1\n"y, inc",2\nz,3');
    expect(t.rows).toEqual([['a', 'b'], ['x', '1'], ['y, inc', '2'], ['z', '3']]);
    expect(t.problems).toHaveLength(1);
  });
  it('leaves a quotation mark in the middle of a word alone', () => {
    expect(cells('a,b\n6" pipe,2')).toEqual([['a', 'b'], ['6" pipe', '2']]);
    expect(cells("a,b\nO'Hara,2")).toEqual([['a', 'b'], ["O'Hara", '2']]);
  });
  it('does not cut a plain list at its commas', () => {
    expect(readTable('Grackle & Pine\nThistle, Wren & Co.\nOxbow Lantern Partners\nQuillback').mark).toBe(null);
  });
  it('tells tabs from the commas inside the cells', () => {
    expect(cells('Grackle & Pine\tHouston, TX\nQuillback\tDallas, TX')).toEqual([['Grackle & Pine', 'Houston, TX'], ['Quillback', 'Dallas, TX']]);
  });
  it('reads files saved by older programs', () => {
    expect(readBytes(new Uint8Array([0x43, 0x61, 0x66, 0xe9]))).toBe('Café');
    expect(readBytes(new TextEncoder().encode('Café'))).toBe('Café');
    expect(readBytes(new Uint8Array([0xff, 0xfe, 0x41, 0, 0x2c, 0, 0x42, 0]))).toBe('A,B');
  });
  it('stops at a thousand rows and says so', () => {
    const t = readTable('a,b\n' + 'x,1\n'.repeat(1500));
    expect(t.rows).toHaveLength(1001);
    expect(t.problems[0]).toContain('1,501');
  });
});
