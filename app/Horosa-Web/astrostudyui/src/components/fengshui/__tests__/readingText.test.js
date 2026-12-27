// 盘上文字怎么说:中文界面换成平常话;英文 / 日文整句查不到时,照固定拼法拆开查,查不全就原样留着,不出半句中半句外的句子。
import { toEn } from '../../../utils/scriptConvert/enConverter';
import { toJa } from '../../../utils/scriptConvert/jaConverter';
import { plainText } from '../desk/reading';
import { YANGZHAI_30_NOTE } from '../fengshuiDuanyuData';

const SM = require('../../../utils/scriptMode');
const HAN = /[\u4e00-\u9fff]/;

async function use(mode){
	SM.__resetScriptModeForTest();
	SM.__setEnConverterForTest(toEn);
	if(SM.__setJaConverterForTest){ SM.__setJaConverterForTest(toJa); }
	await SM.applyScriptMode(mode);
}
afterEach(()=>{ SM.__resetScriptModeForTest(); });

describe('中文界面', ()=>{
	test('写给开发看的话不上屏', ()=>{
		expect(plainText(YANGZHAI_30_NOTE)).toBe('三十则全录，按篇内先后编号。');
		expect(plainText('🔴 本模块未登记')).toBe('本页还没填');
	});
	test('卦、方、星三层括号只留方与星', ()=>{
		expect(plainText('灶宜坐凶（坤(西南)(绝命)）向吉、火口朝坎(北)(伏位)')).toBe('灶宜坐凶方西南（绝命），灶口朝吉方北（伏位）');
		expect(plainText('宜开坎(北)(伏位)')).toBe('宜开北（伏位）');
		expect(plainText('丙午年太岁在午，岁破在子（坎(北)）')).toBe('丙午年太岁在午，岁破在子（坎，北）');
	});
	test('认不出的句子一字不改', ()=>{
		expect(plainText('双星到坐')).toBe('双星到坐');
	});
});

describe('英文界面', ()=>{
	test('「名目——断语（分数）」拆开各译', async ()=>{
		await use(SM.UI_EN);
		const r = plainText('漏道——吉（+2）');
		expect(HAN.test(r)).toBe(false);
		expect(r).toMatch(/: .+ \(\+2\)$/);
	});
	test('有一截没有译文就不拼:原句整条留着', async ()=>{
		await use(SM.UI_EN);
		expect(plainText('漏道——某某未收之语')).toBe('漏道——某某未收之语');
	});
	test('括号不套括号,也不留全角的右半边', async ()=>{
		await use(SM.UI_EN);
		for(const t of ['丙午年太岁在午，岁破在子（坎(北)）', '丙午年太岁在午，岁破在子（坎（北））；所登记坐山子正犯岁破']){
			const r = plainText(t);
			if(!HAN.test(r)){ expect(r).not.toMatch(/\([^()]*\(|）/); }
		}
	});
});

describe('日文界面', ()=>{
	test('只由方位与衰旺凑成的一截不算没译全', async ()=>{
		await use(SM.UI_JA);
		const r = plainText('向首离南两旁：巽东南（死气）、坤西南（死气）；收城门一卦之旺气，宜此放水通气。');
		expect(r).toMatch(/[\u3040-\u30ff]/);
		expect(r).not.toMatch(/宜此放水/);
	});
	test('卦、方、星连着的括号收成一层,一律全角', async ()=>{
		await use(SM.UI_JA);
		const r = plainText('灶宜坐凶（坤(西南)(绝命)）向吉、火口朝坎(北)(伏位)');
		expect(r).not.toMatch(/[()]|）（|））/);
		expect(plainText('离(南)')).toBe('離（南）');
	});
});
