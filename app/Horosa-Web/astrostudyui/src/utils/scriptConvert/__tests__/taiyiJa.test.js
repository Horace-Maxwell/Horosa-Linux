// 太乙「处境」与「五将发不发」:主客诸将任意相配,每一种都要成日文句子,不能停在「文昌与太乙提客大将」这样的汉文。
import { taiyiJa } from '../taiyiJa';
import { toJa, toJaKanji, setKanjiBase } from '../jaConverter';
import { toHant, toHantClassic } from '../hantConverter';
import { toEn } from '../enConverter';

beforeAll(()=>setKanjiBase(toHant, toHantClassic));
const ja = (s)=>taiyiJa(s, (x)=>toJaKanji(x));
const WHO = ['文昌', '始击', '主大将', '主参将', '客大将', '客参将'];

test('两两相配都成句', ()=>{
	WHO.forEach((a)=>WHO.filter((b)=>b !== a).forEach((b)=>{
		['提', '挟'].forEach((d)=>expect(ja(`${a}与太乙${d}${b}`)).toMatch(/と太乙が.+を(提す|挟む)$/));
		expect(ja(`${a}关${b}`)).toMatch(/と.+が同宮（関）$/);
		expect(toEn(`${a}与太乙提${b}`, 'taiyi')).not.toMatch(/[一-鿿]/);
	}));
});
test('整句:发、不发、不出中门;一项里自带顿号的不切断', ()=>{
	expect(toJa('主将不发（主大将外宫迫、客参将与太乙提主大将）；客将不发（始击掩、客大将掩）。', 'taiyi')).toBe('主将発せず（主大将外宮迫、客参将と太乙が主大将を提す）；客将発せず（始撃掩、客大将掩）。');
	expect(ja('客将不发（文昌与太乙提客大将、客大将与始击、客参将挟太乙）。')).toBe('客将発せず（文昌と太乙が客大将を提す、客大将と始撃、客参将が太乙を挟む）。');
	expect(ja('主將發；客將客參不出中門，杜塞無門。')).toBe('主将発す；客将・客参が中門を出ず、杜塞して門なし。');
	expect(ja('文昌落在哪里')).toBeUndefined();
	expect(ja('主将威明')).toBeUndefined();
});
test('英文一种说法', ()=>{
	expect(toEn('主将发；客将不发（客大将格）。', 'taiyi')).toBe('Host generals can deploy; Guest generals cannot deploy (Guest Great General blocks Tai Yi from the opposite side).');
	expect(toEn('主将不发（主大将囚、主参将关客大将）', 'taiyi')).toMatch(/^Host generals cannot deploy/);
	expect(toEn('文昌挟太乙', 'taiyi')).toBe('Wen Chang flanks Tai Yi (Xie)');
});
