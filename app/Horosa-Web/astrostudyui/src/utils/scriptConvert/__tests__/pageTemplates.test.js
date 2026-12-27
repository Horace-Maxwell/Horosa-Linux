// 只在某几页生效的句式:本页版先于全站版;别的页不受影响;两种语言同一套规则。
import EN from '../en/templates.json';
import JA from '../ja/templates.json';

describe('本页句式', ()=>{
	const load = (extra)=>{
		let conv;
		jest.isolateModules(()=>{
			jest.doMock('../en/templates.json', ()=>[...extra.en, ...EN]);
			jest.doMock('../ja/templates.json', ()=>[...extra.ja, ...JA]);
			conv = { toEn: require('../enConverter').toEn, toJa: require('../jaConverter').toJa };
		});
		return conv;
	};
	const { toEn, toJa } = load({
		en: [['第{0}甬', 'Everywhere {0}'], ['第{0}甬', 'Here {0}', ['dunjia']]],
		ja: [['第{0}甬', '全頁{0}'], ['第{0}甬', '本頁{0}', ['dunjia']]],
	});
	it('英文:本页用本页的,别页用全站的', ()=>{
		expect(toEn('第3甬', 'dunjia')).toBe('Here 3');
		expect(toEn('第3甬', 'bazi')).toBe('Everywhere 3');
	});
	it('日文:同', ()=>{
		expect(toJa('第3甬', 'dunjia')).toBe('本頁3');
		expect(toJa('第3甬', 'bazi')).toBe('全頁3');
	});
});
