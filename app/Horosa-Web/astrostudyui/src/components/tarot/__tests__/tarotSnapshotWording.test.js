// 塔罗快照的叫法:同一张牌各处同名、不适用的统计不写、写出起牌时刻
import { buildReading } from '../engine/reading';
import { buildReadingText } from '../engine/reportText';
import { synthesizeText } from '../engine/verdict';
import { getDeckCards, getDeck } from '../engine/deckRegistry';
import { displayNameCn } from '../engine/cardSchema';
import { resolveCardRef } from '../engine/manualDraw';
import { buildTarotSnapshotForFields } from '../main/snapshot';
import DateTime from '../../comp/DateTime';

describe('塔罗快照的叫法', ()=>{
	it('七十八张各牌组:牌自带的中文名就是本派的显示名(钱币不写星币,托特与金色黎明的宫廷是公主、王子)', ()=>{
		['rws', 'tdm', 'thoth', 'golden_dawn', 'bota'].forEach((id)=>{
			const deck = getDeck(id);
			getDeckCards(id).forEach((c)=>expect([id, c.sid, c.name_cn]).toEqual([id, c.sid, displayNameCn(c, deck)]));
		});
		const thoth = getDeckCards('thoth');
		expect(['page', 'knight', 'queen', 'king'].map((k)=>thoth.find((c)=>c.sid === `cups_${k}`).name_cn)).toEqual(['圣杯公主', '圣杯王子', '圣杯王后', '圣杯骑士']);
		expect(getDeckCards('rws').find((c)=>c.sid === 'pentacles_09').name_cn).toBe('钱币九');
	});
	it('手动报牌:托特里说「公主」「侍从」都认得', ()=>{
		expect(resolveCardRef('thoth', '圣杯公主').card.sid).toBe('cups_page');
		expect(resolveCardRef('thoth', '圣杯侍从').card.sid).toBe('cups_page');
	});
	it('雷诺曼、扑克不写花色与大牌占比;塔罗照写', ()=>{
		['lenormand', 'kipper', 'cartomancy', 'sibilla'].forEach((id)=>{
			const t = synthesizeText(buildReading(id, 'three', '7', {}).summary);
			expect(t).not.toMatch(/权杖|大牌|全为小牌|元素：/);
			expect(t).toMatch(/^(宫廷\d+；)?正逆：/);
		});
		expect(synthesizeText(buildReading('rws', 'three', '7', {}).summary)).toMatch(/^花色：权杖\d+ 圣杯\d+ 宝剑\d+ 钱币\d+ \| 大牌\d+ 宫廷\d+；元素：/);
	});
	it('写出起牌时刻;没有时间就不写', async ()=>{
		const d = new DateTime().parse('1990-05-18 10:00:00', 'YYYY-MM-DD HH:mm:ss');
		const fields = { date: { value: d }, time: { value: d }, zone: { value: '+08:00' }, lon: { value: '118e27' }, lat: { value: '31n38' } };
		const t = await buildTarotSnapshotForFields(fields, { deckId: 'rws', spreadType: 'three', seed: '7', question: '去不去' });
		expect(t.split('[逐牌详解]')[0]).toMatch(/所问：去不去\n起卦时间：1990-05-18 10:00:00\(\+08:00\)\n农历：一九九〇年四月廿四\n四柱：庚午年 辛巳月 癸未日 丁巳时\n/);
		expect(buildReadingText(buildReading('rws', 'three', '7', {}), '')).not.toContain('起卦时间');
	});
});
