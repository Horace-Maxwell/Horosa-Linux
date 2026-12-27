// 英文档的二十八宿圈:每一宿的名字看得清、分得开、不压在宿界线上;中文档照旧写原名。
import { UI_EN, SCRIPT_HANS, applyScriptMode, __resetScriptModeForTest, __setEnConverterForTest } from '../../../utils/scriptMode';
import { moiraLatinMansionLayout, moiraMansionDisplayName, moiraMansionDisplayText } from '../GuoLaoMoiraWheel';
import { latinTextEm } from '../moiraWheel/text';

const NAMES = '角亢氐房心尾箕斗牛女虚危室壁奎娄胃昴毕觜参井鬼柳星张翼轸'.split('');
const SPANS = [11.8, 9.7, 16.3, 5.9, 7.8, 15.6, 8.9, 23.8, 7.8, 11, 9.9, 19.4, 15.9, 13.3, 11.6, 13, 13, 10.5, 15.3, 1.4, 10.1, 31, 4.9, 17.3, 7.2, 18, 18.1, 13.3];
const PINYIN = { 角: 'Jiao', 亢: 'Kang', 氐: 'Di', 房: 'Fang', 心: 'Xin', 尾: 'Wei', 箕: 'Ji', 斗: 'Dou', 牛: 'Niu', 女: 'Nü', 虚: 'Xu', 危: 'Wei', 室: 'Shi', 壁: 'Bi', 奎: 'Kui', 娄: 'Lou', 胃: 'Wei', 昴: 'Mao', 毕: 'Bi', 觜: 'Zi', 参: 'Shen', 井: 'Jing', 鬼: 'Gui', 柳: 'Liu', 星: 'Xing', 张: 'Zhang', 翼: 'Yi', 轸: 'Zhen', 尾火: 'Wei-Fire', 危月: 'Wei-Moon', 胃土: 'Wei-Earth', 毕月: 'Bi-Moon', 壁水: 'Bi-Water' };
const sectors = ()=>{ let at = 300; return NAMES.map((name, i)=>{ const s = { name, start: at, span: SPANS[i] }; at -= SPANS[i]; return s; }); };
const R = 620;

beforeEach(()=>{ __resetScriptModeForTest(); __setEnConverterForTest((s)=>PINYIN[s] || s); applyScriptMode(UI_EN); });
afterEach(()=>{ applyScriptMode(SCRIPT_HANS); __resetScriptModeForTest(); });

test('拼音相同的几宿带上所属的曜:二十八个名字个个不同', ()=>{
	const shown = moiraLatinMansionLayout(sectors(), R).labels.map((l)=>l.text);
	expect(new Set(shown).size).toBe(28);
	expect(['尾', '危', '胃', '毕', '壁', '角'].map(moiraMansionDisplayName)).toEqual(['尾火', '危月', '胃土', '毕月', '壁水', '角']);
	expect(moiraMansionDisplayText('危 0°12′')).toBe('危月 0°12′');
});

test('相邻两个名字不碰;字号在 14 到 20 之间', ()=>{
	const { labels } = moiraLatinMansionLayout(sectors(), R);
	const unit = R * Math.PI / 180;
	labels.forEach((a, i)=>{
		const b = labels[(i + 1) % labels.length];
		const apart = Math.abs(((a.theta - b.theta + 540) % 360 + 360) % 360 - 180) * unit;
		expect([a.text, b.text, apart >= (latinTextEm(a.text) * a.size + latinTextEm(b.text) * b.size) / 2]).toEqual([a.text, b.text, true]);
		expect(a.size).toBeGreaterThanOrEqual(14);
		expect(a.size).toBeLessThanOrEqual(20);
	});
});

test('名字压到的宿界线在字处断开,没压到的整条画', ()=>{
	const list = sectors();
	const { labels, cut } = moiraLatinMansionLayout(list, R);
	const unit = R * Math.PI / 180;
	list.forEach((s)=>{
		const touched = labels.some((l)=>Math.abs(((s.start - l.theta + 540) % 360 + 360) % 360 - 180) * unit < latinTextEm(l.text) * l.size / 2);
		if(touched){ expect(cut(s.start)).toBe(true); }
	});
	expect(list.some((s)=>!cut(s.start))).toBe(true);
});

test('中文档名字原样', ()=>{
	applyScriptMode(SCRIPT_HANS);
	expect(moiraMansionDisplayName('危')).toBe('危');
	expect(moiraMansionDisplayText('危 0°12′')).toBe('危 0°12′');
});
