"""Extract Brå's numerical register, preserving the wording and source pages.
Run: python build-data.py (requires pypdf).
"""
from pathlib import Path
from pypdf import PdfReader
import hashlib
import json
import re

ROOT = Path(__file__).resolve().parent
SOURCE = ROOT / 'bra-2026-18-v14.1.pdf'
pages = [p.extract_text(extraction_mode='layout') for p in PdfReader(SOURCE).pages]
assert len(pages) == 154
assert 'Brottskoder i nummerordning' in pages[104]
assert 'Bilageförteckning' in pages[130]

# PDF page ranges, verified against the report's section headings.
sections = [
    (11,16,'Liv och hälsa'), (17,30,'Frihet och frid'), (31,32,'Ärekränkning'),
    (33,41,'Sexualbrott'), (42,43,'Familj'), (44,55,'Stöld och rån'),
    (56,61,'Bedrägeri och oredlighet'), (62,63,'Förskingring och trolöshet'),
    (64,65,'Borgenärsbrott'), (66,67,'Skadegörelse'), (68,69,'Allmänfarliga brott'),
    (70,71,'Förfalskning'), (72,73,'Mened och osann utsaga'),
    (74,75,'Allmän ordning'), (76,77,'Allmän verksamhet'), (78,79,'Högmålsbrott'),
    (80,81,'Sveriges säkerhet'), (82,83,'Tjänstefel m.m.'),
    (84,85,'Landsförräderi m.m.'), (86,87,'Miljö och jakt'),
    (88,90,'Trafik och sjöfart'), (91,91,'Smuggling'), (92,93,'Narkotika och dopning'),
    (94,94,'Skattebrott'), (95,95,'Penningtvätt och folkbokföring'),
    (96,97,'Bidrag, vapen och knivar'), (98,98,'Kontaktförbud m.m.'),
    (99,100,'Immaterialrätt'), (101,101,'Terrorism och internationella brott'),
    (102,103,'Övrig specialstraffrätt'), (104,104,'Händelser utan brott'),
]
table_pages = {}
for number in range(11,105):
    for line in pages[number-1].splitlines():
        for code in re.findall(r'(?<!\S)(\d{4})(?=\s|$)', line):
            table_pages.setdefault(code, number)

records = []
for index in range(104,130):
    for line in pages[index].splitlines():
        match = re.match(r'^\s*(\d{4})\s{2,}(\S.*)$', line)
        if match:
            records.append(dict(code=match[1], description=match[2].strip(),
                                indexPdfPage=index+1, indexPage=index-1))
        elif records and line.strip() and not re.match(r'^\s*\d+\s*$', line) and not line.strip().startswith(('Brottskod','Lydelse')):
            records[-1]['description'] += ' ' + line.strip()

# Source conflict: the register prints 0994 on p.104; the table says 0494 on p.16.
# Keep 0994 for fraud, and disclose the table-based correction for exploitation.
corrections = 0
for row in records:
    if row['code'] == '0994' and row['description'].startswith('Människoexploatering'):
        row['code'] = '0494'
        row['sourceNote'] = ('Källavvikelse: nummerregistret på s. 104 anger 0994. '
            'Appen använder 0494 enligt brottstabellen på s. 16. '
            '0994 avser övrigt bedrägeri i tabellen på s. 55 och registret på s. 108.')
        corrections += 1
    row['description'] = re.sub(r'\s+', ' ', row['description']).replace('\u00ad','').replace('¬','')
    assert '\ufffd' not in row['description']
    row['tablePdfPage'] = table_pages[row['code']]
    row['tablePage'] = row['tablePdfPage'] - 2
    row['category'] = next(name for start,end,name in sections if start <= row['tablePdfPage'] <= end)
    row['kind'] = 'event' if row['category'] == 'Händelser utan brott' else 'crime'

records.sort(key=lambda row: row['code'])
assert corrections == 1
assert len(records) == len({r['code'] for r in records}) == 953
assert set(table_pages) == {r['code'] for r in records}, 'Every table code must have exactly one record'
assert '0916' not in {r['code'] for r in records}
assert all(str(n) in table_pages for n in range(9552,9562))
data = dict(meta=dict(title='Klassificering av brott', version='14.1', report='2026:18',
    published='2026-07-01', checked='2026-11-13', count=len(records),
    sourceUrl='https://bra.se/rapporter/arkiv/2026-07-01-klassificering-av-brott',
    sourceFile='bra-2026-18-v14.1.pdf', sha256=hashlib.sha256(SOURCE.read_bytes()).hexdigest(),
    indexPrintedPages=[103,128], corrections=1), records=records)
(ROOT/'codes.json').write_text(json.dumps(data, ensure_ascii=False, indent=2)+'\n',encoding='utf-8')
print(f'Validated {len(records)} unique records against every code in the report tables.')
