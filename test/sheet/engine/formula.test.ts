import { describe, expect, it } from 'vitest';
import { isTrouble, readFormula, writeFormula, type Formula, type Node, type Trouble } from '~/sheet/engine/formula';
import { piecesOf } from '~/sheet/engine/pieces';
import { problems } from '../../helpers/text';

const good = (text: string): Formula => { const f = readFormula(text); if (isTrouble(f)) throw new Error(`${text}: ${f.say}`); return f; };
const bad = (text: string): Trouble => { const f = readFormula(text); if (!isTrouble(f)) throw new Error(`${text} should not be readable`); return f; };

/** The tree with every bracket written in, so that the order things happen in can be seen. */
function shape(n: Node): string {
  switch (n.t) {
    case 'value': return typeof n.value === 'object' && n.value ? n.value.err : JSON.stringify(n.value);
    case 'ref': return `${n.points.sheet ? n.points.sheet + '!' : ''}${n.points.top + 1},${n.points.left + 1}`;
    case 'name': return n.name;
    case 'call': return `${n.name}[${n.args.map(shape).join(' ')}]`;
    case 'sign': return `(${shape(n.a)}${n.sign}${shape(n.b)})`;
    case 'minus': return `(-${shape(n.a)})`;
    case 'plus': case 'bracket': return shape(n.a);
    case 'percent': return `(${shape(n.a)}%)`;
    case 'join': return `(${shape(n.a)}:${shape(n.b)})`;
    case 'union': return `{${n.parts.map(shape).join(' ')}}`;
    case 'array': return `${n.rows}x${n.cols}[${n.values.map(String).join(' ')}]`;
    case 'gap': return '_';
  }
}
const read = (text: string): string => shape(good(text).tree);

describe('the order things happen in', () => {
  // From Microsoft's table of operator precedence: colon, minus sign, percent, ^, * and /, + and -, &, comparisons.
  it.each([
    ['=1+2*3', '(1+(2*3))'],
    ['=(1+2)*3', '((1+2)*3)'],
    ['=-2^2', '((-2)^2)'],
    ['=1-2^2', '(1-(2^2))'],
    ['=2^3^2', '((2^3)^2)'],
    ['=2^-1', '(2^(-1))'],
    ['=-5%', '((-5)%)'],
    ['=2^50%', '(2^(50%))'],
    ['=10-2-3', '((10-2)-3)'],
    ['=8/4/2', '((8/4)/2)'],
    ['="a"&1+2', '("a"&(1+2))'],
    ['=1&2=12', '((1&2)=12)'],
    ['=1<2=TRUE', '((1<2)=true)'],
    ['=--"3"', '(-(-"3"))'],
    ['=+B4', '4,2'],
    ['=2*-3', '(2*(-3))'],
    ['=5%%', '((5%)%)'],
  ])('%s', (text, tree) => expect(read(text)).toBe(tree));
});

describe('what it can read', () => {
  it.each([
    ['=sum(b2:B9)', 'SUM[2,2]'],
    ['=$B$4+Inputs!C5', '(4,2+Inputs!5,3)'],
    ["='Debt schedule'!C4", 'Debt schedule!4,3'],
    ["='Bob''s case'!C4", "Bob's case!4,3"],
    ['=SUM(C:C,3:3)', 'SUM[1,3 3,1]'],
    ['=tax_rate*B4', '(tax_rate*4,2)'],
    ['="He said ""no"""', '"He said \\"no\\""'],
    ['={1,2;-3,4}', '2x2[1 2 -3 4]'],
    ['={"a",TRUE,#N/A}', '1x3[a true [object Object]]'],
    ['=IF(B4>0,,1)', 'IF[(4,2>0) _ 1]'],
    ['=IF( B4 > 0 ,\n  1 , 2 )', 'IF[(4,2>0) 1 2]'],
    ['=TODAY()', 'TODAY[]'],
    ['=SUM((B2,D2:H2))', 'SUM[{2,2 2,4}]'],
    ['=B2:INDEX(B2:F2,3)', '(2,2:INDEX[2,2 3])'],
    ['=1.5E3+.5', '(1500+0.5)'],
    ['=LOG10(100)', 'LOG10[100]'],
    ['=SUM(LOG10)', 'SUM[10,8509]'],
    ['=#REF!+1', '(#REF!+1)'],
    ['=Inputs!#REF!', '#REF!'],
    ['=TRUE', 'true'],
    ['=true()', 'TRUE[]'],
    ['=NOBODY(1)', 'NOBODY[1]'],
    // Looks like a cell but runs past the last column, so it is a name.
    ['=XFE1', 'XFE1'],
    ['=Q1_2027', 'Q1_2027'],
  ])('%s', (text, tree) => expect(read(text)).toBe(tree));

  it('turns a backward range round and keeps the dollar signs with their side', () => {
    expect(writeFormula(good('=SUM(B$9:$C2)'))).toBe('=SUM(B2:$C$9)');
    expect(writeFormula(good('=SUM($F4:B9)'))).toBe('=SUM(B4:$F9)');
  });
  it('knows which formulas have to be worked out after every change', () => {
    expect(good('=TODAY()+1').volatile).toBe(true);
    expect(good('=SUM(OFFSET(B2,0,0,3))').volatile).toBe(true);
    expect(good('=SUM(B2:B9)').volatile).toBe(false);
  });
});

describe('writing it back', () => {
  it.each([
    ['=sum(b2:b9)*1.50', '=SUM(B2:B9)*1.5'],
    ['=if(true,"Yes",inputs!b4)', '=IF(TRUE,"Yes",inputs!B4)'],
    ['= B4 +  C4 ', '= B4 +  C4'],
    ['=SUM (B4)', '=SUM(B4)'],
    ['=IF(B4>0,\n  1,\n  2)', '=IF(B4>0,\n  1,\n  2)'],
    ['=1e3', '=1000'],
    ['=0.10', '=0.1'],
    ['=1E+21', '=1E+21'],
    ["='Inputs'!b4", '=Inputs!B4'],
    ["=LBO!b4+'LBO1'!c5", "=LBO!B4+'LBO1'!C5"],
    ['=#n/a', '=#N/A'],
    ['=123456789012345678', '=123456789012345000'],
  ])('%s becomes %s', (typed, tidy) => expect(writeFormula(good(typed))).toBe(tidy));

  it('moves references, and marks the ones that are gone', () => {
    const f = good('=B4+$B$4+SUM(C2:C9)+Inputs!D1');
    const down = writeFormula(f, { point: (p) => (p.sheet ? null : { ...p, top: p.$top ? p.top : p.top + 1, bottom: p.$bottom ? p.bottom : p.bottom + 1 }) });
    expect(down).toBe('=B5+$B$4+SUM(C3:C10)+#REF!');
  });
  it('gives the same text again when what it wrote is read once more', () => {
    for (const text of ['=SUM(B2:B9)/COUNT(B2:B9)-1', "='Debt schedule'!C4*(1+$D$2)^-3", '=IF(AND(B4>0,C4<>""),"ok","no ""go""")', '={1,2;3,4}', '=-B4%']) expect(writeFormula(good(writeFormula(good(text))))).toBe(writeFormula(good(text)));
  });
});

describe('pieces for coloring', () => {
  it('joins up to exactly what was typed', () => {
    for (const text of ['=SUM(B2:B9 , $C$4) * 2%', "=IF('Debt schedule'!C4 >= 0,\"a \"\"b\"\"\",{1;2})", '=B4 +* (', '=“OK”×2', '=1,,2)']) expect('=' + piecesOf(text).map((p) => p.text).join('')).toBe(text);
  });
  it('says where each reference sits', () => {
    const text = "=SUM(B2:B9)+'Debt schedule'!$C$4", refs = piecesOf(text).filter((p) => p.kind === 'ref');
    expect(refs.map((p) => text.slice(p.from, p.to))).toEqual(['B2:B9', "'Debt schedule'!$C$4"]);
    expect(refs[1].points).toMatchObject({ sheet: 'Debt schedule', top: 3, left: 2, $top: true, $left: true, kind: 'cell' });
  });
  it('works on a formula that is still being typed', () => {
    expect(piecesOf('=SUM(B2:').map((p) => p.kind)).toEqual(['function', 'open', 'ref', 'sign']);
    expect(piecesOf('=IF(B4>10,"yes').at(-1)).toMatchObject({ kind: 'bad', instead: '"yes"' });
  });
});

describe('what is wrong, in words', () => {
  const cases: [text: string, say: string, fix?: string][] = [
    ['=SUM(A1:A5', 'There is a bracket missing at the end.', '=SUM(A1:A5)'],
    ['=IF(SUM(A1:A5>2', 'There are 2 brackets missing at the end.', undefined],
    ['=ROUND(SUM(A1:A5),2', 'There is a bracket missing at the end.', '=ROUND(SUM(A1:A5),2)'],
    ['=SUM(A1:A5))', 'There is a closing bracket too many.', '=SUM(A1:A5)'],
    ['=A1+', 'The formula stops after the +. Something has to come after it.'],
    ['=A1+*B1', 'There is nothing between the + and the *.'],
    ['=2(A1+B1)', 'There is no sign between 2 and the bracket. To multiply, put a * there.', '=2*(A1+B1)'],
    ['=(A1)(B1)', 'There is no sign between the closing bracket and the bracket. To multiply, put a * there.', '=(A1)*(B1)'],
    ['=A1 B1', 'There is no sign between A1 and B1, such as + or *.'],
    ['=1,000*5', 'Leave the comma out of numbers in a formula: 1000.', '=1000*5'],
    ['=$5*A1', 'Leave the dollar sign off numbers in a formula.', '=5*A1'],
    ['=SUM(A1;A2)', 'Separate the arguments with commas. A semicolon only works inside { }.', '=SUM(A1,A2)'],
    ['=“OK”', 'These are curly quote marks. Excel needs straight ones.', '="OK"'],
    ['=A1×2', 'Excel writes multiply as *.', '=A1*2'],
    ['=A1–B1', 'This dash is not a minus sign. Use the one on the keyboard.', '=A1-B1'],
    ['=IF(A1≥0,1,0)', 'Excel writes "greater than or equal to" as >=.', '=IF(A1>=0,1,0)'],
    ['=', 'There is nothing after the equals sign.'],
    ['==A1', 'There are two equals signs at the start.', '=A1'],
    ['=()', 'There is nothing inside these brackets.'],
    ['=*5', 'A formula cannot start with *.'],
    ['="yes', 'This text is missing its closing quote mark.', '="yes"'],
    ['=Jan:Dec!B5', 'A range that runs through several sheets does not work here. Add the sheets one at a time.'],
    ["='[Other.xlsx]Sheet1'!A1", 'This points at another file. Everything has to be in this workbook.'],
    ['=PMT(5%,10)', 'PMT needs at least 3 arguments, and this has 2. Write it as PMT(rate, nper, pv, [fv], [type]).'],
    ['=ROUND(1,2,3)', 'ROUND takes 2 arguments, and this has 3. Write it as ROUND(number, num_digits).'],
    ['=TODAY(1)', 'TODAY takes nothing inside its brackets. Write it as TODAY().'],
    ['=SUMIFS(A1:A5,B1:B5)', 'SUMIFS needs at least 3 arguments, and this has 2. Write it as SUMIFS(sum_range, criteria_range1, criteria1, [criteria_range2, criteria2], ...).'],
    ['=SUMIFS(A1:A5,B1:B5,1,C1:C5)', 'SUMIFS takes a criteria_range and a criteria together, and the last one here is alone. Write it as SUMIFS(sum_range, criteria_range1, criteria1, [criteria_range2, criteria2], ...).'],
    ['=ABS()', 'ABS needs 1 argument, and this has 0. Write it as ABS(number).'],
    ['={1,2;3}', 'Every row inside { } needs the same number of values.'],
    ['={A1}', 'Only plain numbers and words can go inside { }.'],
    ['={1,2', 'This { has no } to close it.', '={1,2}'],
    ['=5:A1', 'A colon needs a cell on each side, as in B2:B9.'],
    ['=Inputs!', 'Inputs! needs a cell after it, as in Inputs!B4.'],
    ['=SUM(A1:A5)]', 'Excel does not use ] in formulas.'],
    ['=A1 = = 3', 'There is nothing between the = and the =.'],
  ];
  it.each(cases)('%s', (text, say, fix) => {
    const t = bad(text);
    expect(t.say).toBe(say);
    if (fix !== undefined) expect(t.fix).toBe(fix);
  });
  it('only ever suggests something that works', () => {
    for (const [text] of cases) { const { fix } = bad(text); if (fix !== undefined) expect(isTrouble(readFormula(fix)), `${text} to ${fix}`).toBe(false); }
  });
  it('points inside the formula, or at its end', () => {
    for (const [text] of cases) { const t = bad(text); expect(t.from).toBeLessThanOrEqual(t.to); expect(t.to).toBeLessThanOrEqual(text.length); }
    expect(bad('=A1+*B1')).toMatchObject({ from: 3, to: 5 });
    expect(bad('=SUM(A1:A5')).toMatchObject({ from: 10, to: 10 });
  });
  it('reads like a person wrote it', () => {
    for (const [text] of cases) expect(problems(bad(text).say, text)).toEqual([]);
  });
  it('never throws, whatever is typed', () => {
    const signs = ['A1', '2', '+', '-', '(', ')', ',', ';', ':', '"', 'SUM', '{', '}', '%', '!', "'", ' ', '=', '#', '$', '<', '@', '×', 'x', '.', '[', '\\', '😀'];
    let seed = 7;
    const next = (n: number) => { seed = (seed * 48271) % 2147483647; return seed % n; };
    for (let i = 0; i < 20_000; i++) {
      const text = '=' + Array.from({ length: 1 + next(9) }, () => signs[next(signs.length)]).join(''), f = readFormula(text);
      if (isTrouble(f)) { expect(f.say.length).toBeGreaterThan(5); expect(f.to).toBeLessThanOrEqual(text.length); } else expect(isTrouble(readFormula(writeFormula(f))), text).toBe(false);
    }
  });
});
