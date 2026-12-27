// 日文对照(真实生成物):关系行拆成几个小节点,连起来要是一句日文(「♃ 被 ☉ 接纳」→「♃ は ☉ にレセプションされる」)
import SCOPED from '../ja/scoped.json';
import { toJa, setKanjiBase } from '../jaConverter';
import { toHant, toHantClassic } from '../hantConverter';

beforeAll(()=>{ setKanjiBase(toHant, toHantClassic); });

describe('日文对照:星体关系行与同形异义词', ()=>{
	it('连接字与句尾动词带对助词', ()=>{
		['aspat', 'asprec', 'aspbes'].forEach((sc)=>expect(toJa('\u00a0被\u00a0', sc)).toBe('\u00a0は\u00a0'));
		['aspat', 'aspinfo', 'aspmut'].forEach((sc)=>expect(toJa(' 与 ', sc)).toBe(' と '));
		expect(toJa(' 接纳', 'aspattail')).toBe(' にレセプションされる');
		expect(toJa('围攻', 'aspattail')).toBe('が包囲');
		expect(toJa('夹', 'aspattail')).toBe('が挟む');
	});
	it('九星的本命星照汉字,占星页是出生盘的星', ()=>{
		expect(SCOPED.ninestar).toHaveProperty('本命星', null);
		expect(toJa('本命星', 'ninestar')).toBe('本命星');
		expect(toJa('本命星', 'direction')).toBe('ネイタル天体');
	});
	it('不会(否定)与「会」(会照)不混:句中的否定词能接在「〜することは」后面', ()=>{
		expect(toJa('不会')).toBe('ありません');
	});
});
