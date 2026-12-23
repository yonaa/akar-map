"""Makes sample.xlsx and src/sample.js. Fictional water bottler; same rows every run. Needs openpyxl."""
import base64, datetime, math, os, random
from openpyxl import Workbook
from openpyxl.styles import Font
os.chdir(os.path.dirname(os.path.abspath(__file__)))
r = random.Random(7)
REG = {'Jakarta': 1.5, 'West Java': 1.2, 'East Java': 1.3, 'Sumatra': .9, 'Bali': .6}
PRO = {'330 ml': .7, '600 ml': 1.4, '1.5 L': 1.1}
CHA = {'Modern trade': 1.2, 'General trade': .8}
wb = Workbook(); ws = wb.active; ws.title = 'Monthly data'
ws.append(['Tirta Karsa: monthly results (fictional sample)']); ws.append([])
ws.append(['Month', 'Region', 'Product', 'Channel', 'Revenue', 'Revenue target', 'Late deliveries', 'Late deliveries target', 'Downtime hours', 'Downtime hours target', 'Complaints', 'Complaints target', 'Marketing spend'])
for c in ws[3]: c.font = Font(bold=True)
late = {}; total = 0
for t in range(24):
    y, m = divmod(2024 * 12 + 11 + t, 12); d = datetime.date(y, m + 1, 1); shock = r.gauss(0, .16) + (.12 if t >= 19 else 0); ln = r.gauss(0, .05); rn = r.gauss(0, .012)
    for a, wa in REG.items():
        for b, wb_ in PRO.items():
            for c, wc in CHA.items():
                w = wa * wb_ * wc; k = (a, b, c)
                dt = 10 * w; dx = shock + r.gauss(0, .06) + (1.3 if a == 'East Java' and b == '1.5 L' and t >= 18 else 0)   # the planted root cause
                lx = .8 * dx + ln + r.gauss(0, .05); prev = late.get(k, 0); late[k] = lx
                rt = 900 * w * (1 + .006 * t) * (1 + .08 * math.sin(m / 12 * 2 * math.pi)); rv = rt * (1.005 - .3 * prev + rn + r.gauss(0, .015))   # late deliveries cost sales a month later
                total += rv
                ws.append([d, a, b, c, round(rv, 1), round(rt, 1), round(max(.002, .04 * (1 + lx)), 4), .04, round(max(0, dt * (1 + dx)), 1), round(dt, 1), max(0, round(12 * w * (1 + r.gauss(-.02, .15)))), round(12 * w), round(30 * w * (1 + r.gauss(0, .1)), 1)])
                n = ws.max_row; ws.cell(n, 1).number_format = 'mmm yyyy'; ws.cell(n, 7).number_format = ws.cell(n, 8).number_format = '0.0%'
ws.append(['Total', None, None, None, round(total, 1)])
ws.freeze_panes = 'A4'
for i, x in enumerate([11, 12, 10, 15] + [16] * 9): ws.column_dimensions['ABCDEFGHIJKLM'[i]].width = x
l = wb.create_sheet('Links'); l.append(['Cause', 'Effect']); l.append(['Downtime hours', 'Late deliveries'])
a = wb.create_sheet('Actions'); a.append(['Metric', 'Action', 'Owner', 'Progress', 'Due'])
for x in [['Downtime hours', 'Replace the 1.5 L filler seals in East Java', 'Plant manager', .4, datetime.date(2027, 1, 31)], ['Late deliveries', 'Add a second evening truck slot', 'Logistics lead', .7, datetime.date(2026, 12, 31)], ['Revenue', 'Weekly stock call with modern trade buyers', 'Sales director', .2, datetime.date(2027, 2, 28)]]:
    a.append(x); a.cell(a.max_row, 4).number_format = '0%'
wb.properties.creator = 'Akar'; wb.save('sample.xlsx')
open('src/sample.js', 'w').write("const SAMPLE = '" + base64.b64encode(open('sample.xlsx', 'rb').read()).decode() + "';\n")
print(os.path.getsize('sample.xlsx'), 'bytes', ws.max_row, 'rows')
