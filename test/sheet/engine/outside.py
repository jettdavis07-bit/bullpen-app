"""
Checks the .xlsx files of xlsx.test.ts with two programs we did not write. Run by that test when OUTSIDE=1 is set, because it takes a few seconds.

openpyxl reads every cell back: its formula, its saved value and its number format. Then the saved values are taken out of a copy, so that LibreOffice has to
work every formula out by itself, and its answers are compared with ours. Two things are left out of that second part, and both are LibreOffice's: it settles
loops its own way from a cold start, and it gives the base case for every answer of a sensitivity table that hangs on a long chain of formulas.
"""
import json, math, os, re, subprocess, sys, tempfile, zipfile
import openpyxl
from openpyxl.utils.datetime import to_excel
from openpyxl.worksheet.formula import ArrayFormula

folder = sys.argv[1]
names = [f[:-5] for f in sorted(os.listdir(folder)) if f.endswith('.xlsx')]
scratch = tempfile.TemporaryDirectory()  # goes away by itself at the end
bare, out, profile = (os.path.join(scratch.name, d) for d in ('bare', 'out', 'profile'))
os.mkdir(bare)
for n in names:
    with zipfile.ZipFile(f'{folder}/{n}.xlsx') as z, zipfile.ZipFile(f'{bare}/{n}.xlsx', 'w', zipfile.ZIP_DEFLATED) as copy:
        assert z.testzip() is None, f'{n}: the zip is broken'
        for i in z.namelist():
            data = z.read(i)
            if i.startswith('xl/worksheets/sheet'):
                data = re.sub(r'(<c [^>]*?)( t="(?:str|b|e)")?>(<f(?![^>]*dataTable)[^>]*>[^<]*</f>)<v>[^<]*</v></c>', r'\1>\3</c>', data.decode()).encode()
            copy.writestr(i, data)
subprocess.run(['soffice', f'-env:UserInstallation=file://{profile}', '--headless', '--convert-to', 'xlsx', '--outdir', out] + [f'{bare}/{n}.xlsx' for n in names], check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)

def number(x): return to_excel(x) if hasattr(x, 'timetuple') else x
def same(a, b):
    if a in (None, '') and b in (None, ''): return True
    if isinstance(a, bool) or isinstance(b, bool): return type(a) in (bool, int) and int(a) == b
    if isinstance(a, (int, float)) and isinstance(b, (int, float)): return math.isclose(a, b, rel_tol=1e-9, abs_tol=2e-6)
    return a == b

cells = worked = 0
wrong = []
for n in names:
    want = json.load(open(f'{folder}/{n}.json'))
    formulas, saved, lo = (openpyxl.load_workbook(p, data_only=d) for p, d in ((f'{folder}/{n}.xlsx', False), (f'{folder}/{n}.xlsx', True), (f'{out}/{n}.xlsx', True)))
    for sheet, all_cells in want['sheets'].items():
        for at, c in all_cells.items():
            cells += 1
            v = c['value']['err'] if isinstance(c['value'], dict) else c['value']
            raw = formulas[sheet][at].value
            text = raw.text if isinstance(raw, ArrayFormula) else raw
            if c['formula'] and str(text).replace('_xlfn.', '') != c['formula']: wrong.append(f'{n} {sheet}!{at}: the file has {text} for {c["formula"]}')
            if not same(v, number(saved[sheet][at].value)): wrong.append(f'{n} {sheet}!{at}: the file has {saved[sheet][at].value} for {v}')
            if c['num'] and formulas[sheet][at].number_format.lower() != c['num'].lower(): wrong.append(f'{n} {sheet}!{at}: the format is {formulas[sheet][at].number_format}')
            if want['loop'] or c['skip'] or '_xlfn.X' in str(text): continue  # this LibreOffice has no XLOOKUP
            worked += 1
            if not same(v, number(lo[sheet][at].value)): wrong.append(f'{n} {sheet}!{at}: LibreOffice gets {lo[sheet][at].value} for {c["formula"]}, and we have {v}')
print(json.dumps({'cells': cells, 'worked': worked, 'wrong': wrong[:20]}))
