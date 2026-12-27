// 天星、七政、印度三家的条件由本机计算服务判。这里核对:服务判出来的「合 / 不合」,跟直接看主功能同一时刻、同一口径的盘一致。
// 主功能那一侧 = 三个页面真起出来的正文;服务那一侧 = 界面编译出来的条件原样送去逐条判的回答。两边都存在夹具里:
//   ./horosa batch 时刻.csv -t guolao,indiachart,astrochart --options @口径.json --no-settings -o sky_a.jsonl(另一套口径 sky_b.jsonl)
//   天星那一家的行星时制式设成「不等时」(条件判的就是不等时;页面缺省是等长时)
//   ZERI_SKY_DIR=上面几个文件所在目录(本机计算服务要开着),再跑本测试,就把两边重录一遍。
// 平时跑:界面编译出来的条件必须还是录的时候送出去的那一份,且两边逐条一致;每家每套口径合与不合都不少于二十个。
import { SCHOOLS_FOR_TEST } from './helpers/zeriSchools';
import { IN_NAK27 } from '../../../divination/zeri/indiaZeriConditionTypes';

const fs = require('fs');
const path = require('path');
const http = require('http');
const FIXTURE = path.join(__dirname, 'fixtures/skyChartFacts.json');
const compileOf = (key)=>SCHOOLS_FOR_TEST.find((s)=>s.key === key).compile;

const section = (text, name)=>{ const i = text.indexOf(`[${name}`); if(i < 0){ return ''; } const j = text.indexOf('\n[', i + 1); return text.slice(i, j < 0 ? undefined : j); };
const grab = (text, re)=>{ const m = re.exec(text || ''); return m ? m[1].trim() : ''; };
const all = (text, re)=>{ const out = []; let m; const r = new RegExp(re.source, 'g'); while((m = r.exec(text || ''))){ out.push(m); } return out; };

// ── 主功能正文 → 盘 ──
const QZ_NAME = { 暗月: '月孛', 紫气: '紫炁' };
function qizhengFacts(text){
	const at = {};
	all(section(text, '七政四余宫位'), /\| (.)—[^|]+\| (.) \| ([^|]+) \|/).forEach(([, gong, , cell])=>cell.split('；').forEach((c)=>{
		const m = /^(\S+) \d+˚(.)\d+分$/.exec(c.trim());
		if(m){ at[QZ_NAME[m[1]] || m[1]] = `${gong}${m[2]}`; }
	}));
	const state = {};
	all(section(text, '星曜庙旺'), /\| (.) \| (.) \| (\S+) \| (\S+) \|/).forEach(([, b, , st, sp])=>{ state[b] = `${st} ${sp}`; });
	return { at, state, day: /日生/.test(text) };
}
const SIGN12 = ['牡羊', '金牛', '双子', '巨蟹', '狮子', '室女', '天秤', '天蝎', '射手', '摩羯', '宝瓶', '双鱼'];
const HOUSE12 = ['一', '二', '三', '四', '五', '六', '七', '八', '九', '十', '十一', '十二'];
function bodies(text){
	const out = {};
	all(section(text, '行星]'), /\n\| ([^\s|]+) \([^)]*\) \| (\d+)˚(\S\S)(\d+)分[^|]*\| 第(\S+?)宫 \| [^|]*\| [^|]*\| (-?[\d.]+)度/).forEach(([, b, d, s, mi, h, v])=>{
		if(!out[b]){ out[b] = { sign: SIGN12.indexOf(s) + 1, lon: +(SIGN12.indexOf(s) * 30 + +d + +mi / 60).toFixed(3), house: HOUSE12.indexOf(h) + 1, v: +v }; }
	});
	return out;
}
const PLANET = { 日: 'Sun', 月: 'Moon', 水: 'Mercury', 金: 'Venus', 火: 'Mars', 木: 'Jupiter', 土: 'Saturn', 北交: 'Rahu', 南交: 'Ketu' };
const YOGA27 = ['Vishkambha', 'Priti', 'Ayushman', 'Saubhagya', 'Shobhana', 'Atiganda', 'Sukarman', 'Dhriti', 'Shula', 'Ganda', 'Vriddhi', 'Dhruva', 'Vyaghata', 'Harshana', 'Vajra', 'Siddhi', 'Vyatipata', 'Variyan', 'Parigha', 'Shiva', 'Siddha', 'Sadhya', 'Shubha', 'Shukla', 'Brahma', 'Indra', 'Vaidhriti'];
const minutes = (hm)=>+hm.slice(0, 2) * 60 + +hm.slice(3, 5);
// 「起」只有钟点没有日期:按先后顺序展开,落在此刻之前的最后一段就是此刻(日出以前那几个钟头按前一夜算)
function segmentAt(rows, hm){
	let day = 0; let prev = -1; const start = rows.map(([, , t])=>{ const m = minutes(t); if(m < prev){ day += 1; } prev = m; return day * 1440 + m; });
	let now = minutes(hm); if(now < start[0]){ now += 1440; }
	let hit = -1; start.forEach((s, i)=>{ if(s <= now){ hit = i; } });
	const near = start.some((s)=>Math.abs(s - now) <= 1);	// 表里的「起」取到分,贴着边界一分钟内不比
	return hit < 0 || near ? '' : rows[hit][1];
}
function indiaFacts(text, hm){
	const b = bodies(text.slice(text.indexOf('\n[行星]')));
	const pos = {}; Object.keys(PLANET).forEach((cn)=>{ if(b[cn]){ pos[PLANET[cn]] = b[cn]; } });
	return {
		pos,
		lagna: SIGN12.indexOf(grab(text, /\| 第一宫 \| \d+˚(\S\S)/)) + 1,
		vara: '日一二三四五六'.indexOf(grab(text, /星期\(Vara\)：星期(.)/)),
		tithi: +grab(text, /月相\(Tithi\)：[^\n]*第 (\d+) 日/),
		nak: IN_NAK27.indexOf(grab(text, /月宿\(Nakshatra\)：([^（]+)（/)) + 1,
		yoga: YOGA27.indexOf(grab(text, /瑜伽\(Yoga\)：(\S+)/)) + 1,
		karana: grab(text, /半日\(Karana\)：(\S+)/),
		panchaka: grab(text, /Panchaka：(\S+?)[（(]/),
		hora: segmentAt(all(section(text, 'Hora 行星时'), /\| \d+\.(\S)\S+ \| (\d\d:\d\d) \|/).map((m)=>[0, m[1] === '太' ? '日' : m[1] === '月' ? '月' : m[1], m[2]]), hm),
		chog: segmentAt(all(section(text, 'Choghadia'), /\| [昼夜]\d\.(\S+) \| (吉|凶) \| (\d\d:\d\d) \|/).map((m)=>[0, `${m[1]}${m[2]}`, m[3]]), hm),
		day: /日生盘/.test(text),
	};
}
function tianxingFacts(text){
	const b = bodies(text.slice(text.indexOf('\n[行星]')));
	const pos = {}; Object.keys(PLANET).forEach((cn)=>{ if(b[cn]){ pos[cn === '北交' ? 'North Node' : cn === '南交' ? 'South Node' : PLANET[cn]] = b[cn]; } });
	return {
		pos, day: /日生盘/.test(text), dayRuler: grab(text, /日主星：(\S)/), hourRuler: grab(text, /时主星：(\S)/),
		asc: SIGN12.indexOf(grab(text, /\| 第一宫 \| \d+˚(\S\S)/)),
	};
}

// ── 条件:界面上的条件 + 拿主功能那张盘怎么看出来(看不出来的时刻返回 null,不比)──
// 将停未停那几天页面只写「留」,看不出顺逆,不比
const way = (st, w)=>(/留/.test(st) ? null : new RegExp(w).test(st.split(' ')[1]));
const QZ = [
	['body_in_gong', { body: '月', values: ['寅', '卯', '辰', '巳', '午'] }, (f)=>'寅卯辰巳午'.includes(f.at.月.charAt(0))],
	['body_in_gong', { body: '日', values: ['卯', '辰', '巳'] }, (f)=>'卯辰巳'.includes(f.at.日.charAt(0))],
	['body_in_gong', { body: '罗睺', values: ['子', '亥', '巳'] }, (f)=>'子亥巳'.includes(f.at.罗睺.charAt(0))],
	['body_in_gong', { body: '计都', values: ['子', '亥', '巳'] }, (f)=>'子亥巳'.includes(f.at.计都.charAt(0))],
	['body_in_gong', { body: '紫炁', values: ['卯', '辰'] }, (f)=>'卯辰'.includes(f.at.紫炁.charAt(0))],
	['body_in_gong', { body: '月孛', values: ['亥', '戌', '酉'] }, (f)=>'亥戌酉'.includes(f.at.月孛.charAt(0))],
	['body_in_xiu', { body: '月', values: ['角', '房', '斗', '牛', '室', '井', '张', '翼'] }, (f)=>'角房斗牛室井张翼'.includes(f.at.月.charAt(1))],
	['body_in_xiu', { body: '日', values: ['角', '亢', '氐', '轸'] }, (f)=>'角亢氐轸'.includes(f.at.日.charAt(1))],
	['body_in_xiu', { body: '木', values: ['井', '鬼', '柳', '星', '张'] }, (f)=>'井鬼柳星张'.includes(f.at.木.charAt(1))],
	['asc_gong', { values: ['子', '丑', '寅', '卯', '辰', '巳'] }, (f)=>'子丑寅卯辰巳'.includes(f.at.上升.charAt(0))],
	['speed_state', { body: '水', state: 'retro' }, (f)=>way(f.state.水, '逆')],
	['speed_state', { body: '土', state: 'direct' }, (f)=>way(f.state.土, '顺')],
	['speed_state', { body: '木', state: 'retro' }, (f)=>way(f.state.木, '逆')],
	['speed_state', { body: '木', state: 'stationary' }, (f)=>/留/.test(f.state.木)],
	['speed_state', { body: '土', state: 'stationary' }, (f)=>/留/.test(f.state.土)],
	['dignity_seven', { body: '月', values: ['垣', '庙', '旺', '乐', '喜'] }, (f)=>/[垣庙旺乐喜]/.test(f.state.月.split(' ')[0])],
	['dignity_seven', { body: '金', values: ['垣', '庙', '旺'] }, (f)=>/[垣庙旺]/.test(f.state.金.split(' ')[0])],
	['body_rel', { bodyA: '日', bodyB: '水', rel: 'same' }, (f)=>f.at.日.charAt(0) === f.at.水.charAt(0)],
];
const CHOG = { 甘露: 'Amrit', 吉: 'Shubh', 利: 'Labh', 动: 'Char', 病: 'Rog', 时: 'Kaal', 扰: 'Udveg' };
const IN = [
	['tithi', { values: [2, 3, 5, 7, 10, 11, 13] }, (f)=>[2, 3, 5, 7, 10, 11, 13].includes(f.tithi)],
	['vara', { values: [1, 3, 4, 6] }, (f)=>[1, 3, 4, 6].includes(f.vara)],
	['nakshatra', { body: 'Moon', values: [4, 8, 13, 17, 22, 27] }, (f)=>[4, 8, 13, 17, 22, 27].includes(f.nak)],
	['yoga', { values: [6, 7, 21, 22, 23, 24] }, (f)=>[6, 7, 21, 22, 23, 24].includes(f.yoga)],
	['karana', { values: ['Bava', 'Balava', 'Kaulava', 'Taitila'] }, (f)=>['Bava', 'Balava', 'Kaulava', 'Taitila'].includes(f.karana)],
	['karana', { values: ['Garaja'] }, (f)=>f.karana === 'Gara'],
	['lagna', { values: [1, 2, 3, 4, 5, 6] }, (f)=>f.lagna <= 6],
	['planet_sign', { body: 'Moon', values: [2, 4, 7, 9, 12] }, (f)=>[2, 4, 7, 9, 12].includes(f.pos.Moon.sign)],
	['planet_sign', { body: 'Jupiter', values: [3, 4] }, (f)=>[3, 4].includes(f.pos.Jupiter.sign)],
	['planet_sign', { body: 'Rahu', values: [11] }, (f)=>f.pos.Rahu.sign === 11],
	['retro', { body: 'Saturn', state: 'direct' }, (f)=>f.pos.Saturn.v > 0],
	['retro', { body: 'Mercury', state: 'retro' }, (f)=>f.pos.Mercury.v < 0],
	['bhava_from_lagna', { body: 'Jupiter', group: 'kendra', values: [] }, (f)=>[1, 4, 7, 10].includes(f.pos.Jupiter.house)],
	['bhava_from_lagna', { body: 'Moon', group: 'dusthana', values: [] }, (f)=>[6, 8, 12].includes(f.pos.Moon.house)],
	['panchaka', { mode: 'avoid', values: [] }, (f)=>f.panchaka === '无忌'],
	['hora_vedic', { values: ['木', '金', '月'] }, (f)=>(f.hora ? '木金月'.includes(f.hora) : null)],
	['choghadia', { natures: ['good'], values: [] }, (f)=>(f.chog ? /吉$/.test(f.chog) : null)],
	['choghadia', { natures: [], values: ['Amrit', 'Labh'] }, (f)=>(f.chog ? ['Amrit', 'Labh'].includes(CHOG[f.chog.slice(0, -1)]) : null)],
	['day_night_in', { value: 'day' }, (f)=>f.day],
];
const EL = ['Mars', 'Venus', 'Mercury', 'Moon', 'Sun', 'Mercury', 'Venus', 'Mars', 'Jupiter', 'Saturn', 'Saturn', 'Jupiter'];
const sep = (a, b)=>{ const d = Math.abs(a - b) % 360; return d > 180 ? 360 - d : d; };
const near = (v, edge)=>Math.abs(v - edge) < 0.02;	// 正文只写到分,贴着容许度边界的不比
const asp = (f, a, b, angle, orb)=>{ const x = Math.abs(sep(f.pos[a].lon, f.pos[b].lon) - angle); return near(x, orb) ? null : x <= orb; };
const TX = [
	['in_sign', { planet: 'Moon', signs: [0, 1, 3, 6, 8, 11] }, (f)=>[0, 1, 3, 6, 8, 11].includes(f.pos.Moon.sign - 1)],
	['in_sign', { planet: 'Venus', signs: [6, 7, 8, 9] }, (f)=>[6, 7, 8, 9].includes(f.pos.Venus.sign - 1)],
	['in_house', { planet: 'Moon', houses: [1, 4, 7, 10] }, (f)=>[1, 4, 7, 10].includes(f.pos.Moon.house)],
	['in_house', { planet: 'Sun', houses: [7, 8, 9, 10, 11, 12] }, (f)=>f.pos.Sun.house >= 7],
	['in_house', { planet: 'Jupiter', houses: [1, 2, 3, 4, 5, 6] }, (f)=>f.pos.Jupiter.house <= 6],
	['aspect', { planetA: 'Moon', planetB: 'Venus', angle: 60, orb: 8, motion: 'any', side: 'any', partile: 'off' }, (f)=>asp(f, 'Moon', 'Venus', 60, 8)],
	['aspect', { planetA: 'Moon', planetB: 'Jupiter', angle: 120, orb: 10, motion: 'any', side: 'any', partile: 'off' }, (f)=>asp(f, 'Moon', 'Jupiter', 120, 10)],
	['aspect', { planetA: 'Moon', planetB: 'Saturn', angle: 90, orb: 10, motion: 'any', side: 'any', partile: 'off' }, (f)=>asp(f, 'Moon', 'Saturn', 90, 10)],
	['dignity_state', { planet: 'Mercury', states: ['ruler'], require: 'all' }, (f)=>EL[f.pos.Mercury.sign - 1] === 'Mercury'],
	['dignity_state', { planet: 'Venus', states: ['ruler'], require: 'all' }, (f)=>EL[f.pos.Venus.sign - 1] === 'Venus'],
	['numeric', { planet: 'Moon', field: 'Long', op: 'between', value: 90, value2: 270, altitudeKind: 'true' }, (f)=>f.pos.Moon.lon >= 90 && f.pos.Moon.lon <= 270],
	['numeric', { planet: 'Mercury', field: 'LongSpeed', op: 'between', value: -3, value2: 0, altitudeKind: 'true' }, (f)=>f.pos.Mercury.v <= 0],
	['considerations', { item: 'moon_waxing', vocMode: 'classic', speedMode: 'ramesey', variant: 'standard', earlyDeg: 3, lateDeg: 27 }, (f)=>(f.pos.Moon.lon - f.pos.Sun.lon + 360) % 360 < 180],
	['planetary_hour', { kind: 'hour_ruler', planet: 'Jupiter' }, (f)=>f.hourRuler === '木'],
	['planetary_hour', { kind: 'hour_ruler', planet: 'Mars' }, (f)=>f.hourRuler === '火'],
	// 页面的日主星按民用日,条件按日出换日:天亮以前两边本来就差一天,只比白天的
	['planetary_hour', { kind: 'day_ruler', planet: 'Saturn' }, (f)=>(f.day ? f.dayRuler === '土' : null)],
	['cusp_state', { house: 1, mode: 'in_sign', signs: [0, 1, 2, 3, 4, 5], orb: 3 }, (f)=>f.asc < 6],
	['sect_joy', { item: 'diurnal', planet: 'Sun', hayyizLevels: ['Hayyiz'] }, (f)=>f.day],
	['rulership', { planetA: 'Moon', planetB: 'Venus', mode: 'dispositor_is' }, (f)=>EL[f.pos.Moon.sign - 1] === 'Venus'],
];
const SUNRISE = SCHOOLS_FOR_TEST.find((x)=>x.key === 'india').school.sunriseTypes;
const LIST = { qizheng: QZ, india: IN, tianxing: TX };
const treeOf = (key)=>compileOf(key)({ kind: 'group', negate: false, joiner: 'all', children: LIST[key].map(([type, params])=>({ kind: 'leaf', type, params, negate: false, joiner: 'any' })) });
const READ = { qizheng: ['guolao', qizhengFacts], india: ['indiachart', indiaFacts], tianxing: ['astrochart', tianxingFacts] };
const URL_OF = { qizheng: '/qizhengelectionscan/explain', india: '/indiaelectionscan/explain', tianxing: '/electionscan/explain' };
const CALIBRE = {
	a: { qizheng: { su28Mode: 2, nodeType: 'mean', nodeMode: 'northKetuSouthRahu', lilithType: 'mean' }, india: { ayanamsa: 'lahiri', nodeType: 'mean' }, tianxing: { hsys: 1, zodiacal: 0 } },
	b: { qizheng: { su28Mode: 3, nodeType: 'true', nodeMode: 'northRahuSouthKetu', lilithType: 'mean' }, india: { ayanamsa: 'raman', nodeType: 'true' }, tianxing: { hsys: 3, zodiacal: 0 } },
};

function post(url, body){
	return new Promise((resolve, reject)=>{
		const data = JSON.stringify(body);
		const req = http.request({ host: '127.0.0.1', port: 8899, path: url, method: 'POST', headers: { 'Content-Type': 'application/json; charset=UTF-8', 'Content-Length': Buffer.byteLength(data) } }, (res)=>{
			let s = ''; res.setEncoding('utf8'); res.on('data', (c)=>{ s += c; }); res.on('end', ()=>{ try{ resolve(JSON.parse(s)); }catch(e){ reject(e); } });
		});
		req.on('error', reject); req.end(data);
	});
}
async function record(dir){
	const cases = fs.readFileSync(path.join(dir, 'cases.csv'), 'utf8').trim().split('\n').slice(1).map((l)=>l.split(','))
		.map(([id, , at, zone, lat, lon])=>({ id, at, zone, lat: +lat, lon: +lon }));
	const out = { cases, trees: {}, facts: { a: {}, b: {} }, verdicts: { a: {}, b: {} } };
	Object.keys(LIST).forEach((k)=>{ out.trees[k] = treeOf(k); });
	for(const cal of ['a', 'b']){
		const rows = fs.readFileSync(path.join(dir, `sky_${cal}.jsonl`), 'utf8').trim().split('\n').map((l)=>JSON.parse(l).results);
		for(const key of Object.keys(LIST)){
			const [tech, read] = READ[key];
			out.facts[cal][key] = rows.map((r, i)=>(r[tech].ok ? read(r[tech].data.content, cases[i].at.slice(-8, -3)) : null));
			out.verdicts[cal][key] = [];
			for(const c of cases){
				const date = c.at.slice(0, c.at.length - 9);
				const d = key === 'tianxing' ? date.replace(/^(-?\d+)-(\d+)-(\d+)$/, '$1/$2/$3') : date;
				const body = { startDate: d, startTime: '00:00:00', endDate: d, endTime: '23:59:59', zone: c.zone, gpsLat: c.lat, gpsLon: c.lon, ...CALIBRE[cal][key], conditions: out.trees[key], t: `${d} ${c.at.slice(-8, key === 'tianxing' ? undefined : -3)}` };
				const rsp = await post(URL_OF[key], body);   // eslint-disable-line no-await-in-loop
				const tree = rsp && rsp.ResultCode === 0 && rsp.Result && rsp.Result.tree;
				out.verdicts[cal][key].push(tree ? tree.children.map((x)=>(x.pass ? '1' : '0')).join('') : `错误:${JSON.stringify(rsp && rsp.Result).slice(0, 160)}`);
			}
		}
	}
	fs.writeFileSync(FIXTURE, `${JSON.stringify(out).replace(/\},\{"/g, '},\n{"')}\n`);
}

describe('天星 / 七政 / 印度:服务判的合与不合,跟主功能那张盘一致', ()=>{
	let DATA = null;
	beforeAll(async ()=>{
		if(process.env.ZERI_SKY_DIR){ await record(process.env.ZERI_SKY_DIR); }
		DATA = JSON.parse(fs.readFileSync(FIXTURE, 'utf8'));
	}, 600000);

	test('界面编译出来的条件还是录的时候送出去的那一份', ()=>{
		Object.keys(LIST).forEach((k)=>expect(JSON.parse(JSON.stringify(treeOf(k)))).toEqual(DATA.trees[k]));
	});
	['a', 'b'].forEach((cal)=>Object.keys(LIST).forEach((key)=>{
		test(`${key} · ${cal === 'a' ? '默认口径' : '另一套口径'}`, ()=>{
			const bad = []; const tally = LIST[key].map(()=>[0, 0]);
			DATA.cases.forEach((c, i)=>{
				const f = DATA.facts[cal][key][i]; const v = DATA.verdicts[cal][key][i];
				if(/^错误/.test(v)){ bad.push(`${c.id} ${c.at} ${v}`); return; }
				LIST[key].forEach(([type, params, see], n)=>{
					// 公元前算不出当地日出:印度那几条界面上直接拦下(eraProblem),不送去扫
					const want = key === 'india' && c.at.charAt(0) === '-' && SUNRISE.includes(type) ? null : see(f);
					if(want === null){ return; }
					tally[n][want ? 0 : 1] += 1;
					if((v.charAt(n) === '1') !== !!want){ bad.push(`${c.id} ${c.at} ${type}${JSON.stringify(params)}: 服务判 ${v.charAt(n)} / 看盘 ${!!want} · ${JSON.stringify(type.indexOf('body') === 0 ? f.at : f.pos || f.at).slice(0, 200)}`); }
				});
			});
			expect(bad).toEqual([]);
			expect(tally.reduce((n, t)=>n + t[0], 0)).toBeGreaterThanOrEqual(20);
			expect(tally.reduce((n, t)=>n + t[1], 0)).toBeGreaterThanOrEqual(20);
			expect(LIST[key].filter((_, n)=>!tally[n][0] || !tally[n][1]).map(([t, p])=>`${t}${JSON.stringify(p)}`)).toEqual([]);
		});
	}));
});
