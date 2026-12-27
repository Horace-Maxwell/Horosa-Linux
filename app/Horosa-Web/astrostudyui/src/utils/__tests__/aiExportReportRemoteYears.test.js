// 公元前与五位数的年份:每一种报告都照样排得出 —— 日期多一个负号、多一位数字,不丢节、不丢行、不截断。
// 做法:同一份快照把日期整体挪到公元 1000 年上下(四位数)与公元前、五位数年份各排一遍,除了日期本身应当一样多。
import { buildReportDoc, localizeDoc, renderMarkdown } from '../aiExport/report';
import { minutePart, dayPart, monthPart, yearPart, clockPart, momentKey } from '../aiExport/report/nowInfo';
import { profectionNow } from '../aiExport/report/westernNow';

const fs = require('fs');
const path = require('path');
const DIR = path.join(__dirname, 'fixtures', 'report');
const NOW = new Date(2026, 11, 24, 17, 0);
const DATE = /(^|[^\d-])(\d{4})-(\d\d-\d\d)/g;
const year = (y)=>`${y < 0 ? '-' : ''}${`${Math.abs(y)}`.padStart(4, '0')}`;
// 纬度拿掉:由时刻地点现算的本命上升中天,换了年代自然对不上(那两个数另有专测)
const moved = (src, d)=>src.replace(/\b\d{1,2}[ns]\d{2}\b/g, '').replace(DATE, (m, a, y, rest)=>`${a}${year(Number(y) + d)}-${rest}`);
const FILES = fs.readdirSync(DIR).filter((f)=>/\.txt$/.test(f) && !/\.private\./.test(f)).map((f)=>f.replace(/\.txt$/, '')).filter((f)=>DATE.test(fs.readFileSync(path.join(DIR, `${f}.txt`), 'utf8')));
const lay = (f, d)=>{
	const doc = buildReportDoc(f.split('-')[0], moved(fs.readFileSync(path.join(DIR, `${f}.txt`), 'utf8'), d), { level: 'full', now: NOW, title: f });
	const text = renderMarkdown(localizeDoc(doc, { lang: 'hans', tr: (s)=>s, classic: (s)=>s }));
	return {
		sections: doc.sections.map((s)=>`${s.title && s.title.v ? s.title.v : s.title}`.replace(/-?\d{1,5}(?=-| ?年)/g, '')), rows: text.split('\n').filter((l)=>/^\|/.test(l)).length,
		cut: (text.match(/-?\d{1,5}-\d\d-\d(?!\d)|\d\d:\d(?!\d)/g) || []).length,
	};
};
let spy;
beforeEach(()=>{ spy = jest.spyOn(console, 'error').mockImplementation(()=>{}); });
afterEach(()=>{ spy.mockRestore(); });

test('取到的样本够多', ()=>expect(FILES.length).toBeGreaterThan(40));
test.each(FILES)('%s', (f)=>{
	const base = lay(f, -1000);
	[-2900, -2400].forEach((d)=>expect([d, lay(f, d)]).toEqual([d, base]));
	expect(lay(f, 12000)).toEqual(lay(f, 4000));
});

test('从日期时刻里取一段:年带负号、五位、不补零都取得对;不是日期的照旧按字数', ()=>{
	['1990-05-10 03:30:46', '-0810-05-10 03:30:46', '-43-05-10 03:30:46', '12990-05-10 03:30:46'].forEach((v)=>{
		const y = v.match(/^-?\d+/)[0];
		expect([minutePart(v), dayPart(v), monthPart(v), yearPart(v), clockPart(v)]).toEqual([`${y}-05-10 03:30`, `${y}-05-10`, `${y}-05`, y, '03:30']);
	});
	expect([minutePart('己巳年四月廿四日'), dayPart(''), clockPart('1990-05-10')]).toEqual(['己巳年四月廿四日', '', '']);
	const order = ['-0810-05-10', '-0810-11-02 08:00', '-0043-03-15', '0618-01-01', '1990-05-10 03:30:46', '1990-05-10 03:30:47', '12990-01-01'];
	expect(order.map(momentKey).every((x, i, a)=>!i || a[i - 1] < x)).toBe(true);
	expect(momentKey('此刻')).toBeNull();
});

test('2 月 29 日生的年小限:平年从 3 月 1 日起,闰年从 2 月 29 日起', ()=>{
	const birth = { y: 1992, m: 2, d: 29 };
	expect(profectionNow(birth, 0, new Date(2026, 11, 24))).toMatchObject({ from: '2026-03-01', to: '2027-03-01' });
	expect(profectionNow(birth, 0, new Date(2027, 11, 24))).toMatchObject({ from: '2027-03-01', to: '2028-02-29' });
	expect(profectionNow({ y: 1990, m: 5, d: 18 }, 0, new Date(2026, 11, 24))).toMatchObject({ from: '2026-05-18', to: '2027-05-18' });
});
