// 立体盘上画在画布里的字(恒星、二十八宿、方位、圈名、行星名):页面扫描读不到画布,逐个取值核对英文与日文。
import fs from 'fs';
import path from 'path';
import { toEn } from '../../../utils/scriptConvert/enConverter';
import { toJa, setKanjiBase } from '../../../utils/scriptConvert/jaConverter';
import { toHant, toHantClassic } from '../../../utils/scriptConvert/hantConverter';

const HAN = /[\u3400-\u9fff]/;
const KANA = /[\u3041-\u30fa]/;
// 引擎送来的恒星(逗号后的星座名不画)
const STARS = '壁宿一 壁宿二 天苑一 大陵五 昴宿六 毕宿五 参宿七 五车二 参宿四 天狼星 老人星 北河二 北河三 南河三 鬼宿三 鬼宿四 星宿一 狮心轩辕十四 五帝座一 轸宿三 角宿一 大角 贯索四 氐宿四 蜀 马腹一 南门二 蝎心心宿二 尾宿九 织女星 牛郎星 垒壁阵四 北落师门 天津四 水委一 天钩五 仙女星云 外屏七 奎宿九 天大将军一 五车五 参宿二 五车三 军市一 井宿三 天樽二 弧矢七 弧矢一 帝星 柳宿增三 天社 海石一 东次将 南船五 十字架一 十字架二 侯 尾宿八 尾宿五 太阳奔赴点 箕宿三 孔雀十一 鹤一 壁垒阵三 羽林军二六 天枢 天璇 天玑 天权 玉衡 开阳 摇光 左枢 右枢 天龙座κ 少卫增八 勾陈四 勾陈一'.split(' ');
const XIU = '壁 奎 娄 胃 昴 毕 觜 参 井 鬼 柳 星 张 翼 轸 角 亢 氐 房 心 尾 箕 斗 牛 女 虚 危 室'.split(' ');
const RINGS = ['卯酉圈', '天顶方向', '子午圈', '正东', '正北', '正南', '正西', '赤道', '北极'];
const BODIES = ['太阳', '月亮', '水星', '金星', '地球', '火星', '木星', '土星', '天王星', '海王星', '冥王星'];

beforeAll(()=>setKanjiBase(toHant, toHantClassic));

test('恒星、方位、圈名:英文没有汉字,日文恒星用通行的星名', ()=>{
	expect([...STARS, ...RINGS].filter((x)=>HAN.test(toEn(x, 'astrochart3D')))).toEqual([]);
	expect(STARS.filter((x)=>!KANA.test(toJa(x, 'astrochart3D')) && x !== '太阳奔赴点')).toEqual([]);
	expect(toEn('帝星', 'astrochart3D')).toBe('Kochab');
	expect(toEn('北极', 'astrochart3D')).toBe('North Pole');
});
test('二十八宿用宿名那一份(牛、女、星不当成动物、性别、行星)', ()=>{
	expect(XIU.filter((x)=>HAN.test(toEn(x, 'xiu')))).toEqual([]);
	expect(['牛', '女', '星'].map((x)=>toEn(x, 'xiu'))).toEqual(['Niu', 'Nü', 'Xing']);
	expect(XIU.filter((x)=>Array.from(toJa(x, 'xiu')).length !== 1)).toEqual([]);
});
test('以行星为中心的名牌', ()=>{
	expect(BODIES.filter((x)=>HAN.test(toEn(x, 'planetarium')))).toEqual([]);
	expect(toJa('月亮', 'planetarium')).toBe('月');
});
test('每一处画汉字名牌都给了译表分区', ()=>{
	const root = path.join(__dirname, '..');
	const files = [];
	const walk = (d)=>fs.readdirSync(d).forEach((n)=>{ const p = path.join(d, n); if(n === '__tests__'){ return; } if(fs.statSync(p).isDirectory()){ walk(p); }else if(/\.js$/.test(n)){ files.push(p); } });
	walk(root);
	const bad = [];
	files.forEach((f)=>{
		const src = fs.readFileSync(f, 'utf8').replace(/^\s*\/\/.*$/gm, '');
		src.split('makeTextSprite(').slice(1).forEach((x)=>{ const call = x.slice(0, 420).split(/\}\)/)[0]; if(!/scope|PD_LABEL_INK|\.\.\.opt|raw, opt/.test(call)){ bad.push(`${path.relative(root, f)}: ${call.slice(0, 80)}`); } });
	});
	expect(files.length).toBeGreaterThan(20);
	expect(bad).toEqual([]);
});
