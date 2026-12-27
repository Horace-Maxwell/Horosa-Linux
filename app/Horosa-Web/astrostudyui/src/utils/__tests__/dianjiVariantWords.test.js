// 古书术语的几种写法:搜一种,几种一起发;不含表里词的照旧;总数不超过后端一次认的上限
import { dianjiVariantWords } from '../dianjiVariantWords';

describe('典籍检索 · 同一个术语的几种写法', ()=>{
	it('搜哪一种都带上其余几种', ()=>{
		expect(dianjiVariantWords('羊刃')).toEqual(['陽刃', '阳刃']);
		expect(dianjiVariantWords('阳刃', ['陽刃'])).toEqual(['陽刃', '羊刃']);
		expect(dianjiVariantWords('罗睺', ['羅睺'])).toEqual(expect.arrayContaining(['羅睺', '羅㬋', '羅喉']));
	});
	it('夹在句子里的也换,其余字不动', ()=>{
		expect(dianjiVariantWords('论羊刃重重')).toEqual(['论陽刃重重', '论阳刃重重']);
	});
	it('表里没有的词不添;一词两指的不当成同一个词', ()=>{
		expect(dianjiVariantWords('空亡', ['空亡'])).toEqual(['空亡']);
		expect(dianjiVariantWords('太乙')).toEqual([]);
		expect(dianjiVariantWords('天一')).toEqual([]);
	});
	it('最多七种(连原词八种)', ()=>{
		expect(dianjiVariantWords('劫煞值符', ['刼煞值符']).length).toBeLessThanOrEqual(7);
	});
});
