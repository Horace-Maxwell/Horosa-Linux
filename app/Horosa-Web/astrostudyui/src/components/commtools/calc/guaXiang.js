// 六十四卦的八种变法。爻序自下而上,1 阳 0 阴;up / down 各三爻。
export const TRIGRAMS = [
	{ name: '乾', code: '111', nature: '天' }, { name: '兑', code: '110', nature: '泽' }, { name: '离', code: '101', nature: '火' }, { name: '震', code: '100', nature: '雷' },
	{ name: '巽', code: '011', nature: '风' }, { name: '坎', code: '010', nature: '水' }, { name: '艮', code: '001', nature: '山' }, { name: '坤', code: '000', nature: '地' },
];
export const triOf = (name)=>TRIGRAMS.find((x)=>x.name === name) || null;
export const triOfCode = (code)=>TRIGRAMS.find((x)=>x.code === code) || null;

// key 与界面、与保存的那份数据同名(guaType 0-7 的次序)
export const VARIANT_KEYS = ['gua64', 'huGua', 'up1Gua', 'up2Gua', 'down1Gua', 'down2Gua', 'tongGua', 'fuGua'];
const flip = (s)=>s.split('').map((c)=>(c === '1' ? '0' : '1')).join('');
const back = (s)=>s.split('').reverse().join('');
export function variantsOf(up, down){
	const y = `${down}${up}`;
	const huDown = y.slice(1, 4), huUp = y.slice(2, 5);
	return {
		gua64: y,
		huGua: huDown + huUp,
		up1Gua: huUp + up,
		up2Gua: huDown + up,
		down1Gua: down + huUp,
		down2Gua: down + huDown,
		tongGua: flip(y),
		fuGua: back(y),
	};
}
// 上下两卦对调
export const swapHalves = (code)=>`${code.slice(3)}${code.slice(0, 3)}`;
