// 数算九门的条文、经文、底本里的名目:简体界面写简体,繁体 / 英文 / 日文界面照底本;
// 交给「复制 / 收进笔记 / 在条文库里看」的那一份永远是原文。
import React from 'react';
import ReactDOM from 'react-dom';
import { act } from 'react-dom/test-utils';
import { renderToStaticMarkup } from 'react-dom/server';
import moment from 'moment';
import { ensureScriptConverter, setScriptMode } from '../../../utils/scriptMode';
import { enT2s } from '../../../utils/scriptConvert/enT2s';
import { Facts, Hero, PillarGrid, ShuSuanActs, Verse, VerseCell } from '../StageParts';
import HeLuoMain from '../HeLuoMain';
import CanPingMain from '../CanPingMain';
import ZhengChuanMain from '../ZhengChuanMain';

global.React = React;
beforeAll(()=>ensureScriptConverter());
const plainText = (node)=>renderToStaticMarkup(node).replace(/<[^>]*>/g, '');
const mode = (m)=>act(()=>{ setScriptMode(m); });
afterEach(()=>mode('hans'));

const ORIG = '縱不虛求也是難，結發之妻分別去。';
describe('共用骨架', ()=>{
	const parts = [
		['Verse', <Verse text={ORIG} />],
		['Facts 的值与名目', <Facts rows={[['卦辭', ORIG, { orig: true }]]} />],
		['Hero 与它的注', <Hero item={{ no: '午部 執井', text: ORIG, note: '評：此乃喪妻之命。', noteOrig: true }} />],
		['VerseCell', <VerseCell item={{ head: '柳陰13未', headOrig: true, text: ORIG, note: '評：斷壽元。', noteOrig: true }} />],
		['四柱下的纳音', <PillarGrid list={[{ label: '日柱', ganzhi: '癸酉', note: '劍鋒金' }]} />],
	];
	test.each(parts)('%s:简体界面没有繁体字,别的界面照底本', (name, node)=>{
		mode('hant'); const raw = plainText(node);
		expect(raw).not.toBe(enT2s(raw));
		mode('en'); expect(plainText(node)).toBe(raw);
		mode('ja'); expect(plainText(node)).toBe(raw);
		mode('hans'); expect(plainText(node)).toBe(enT2s(raw));
	});
	test('🔴 复制与收进笔记拿到的是原文', ()=>{
		const box = document.createElement('div'); document.body.appendChild(box);
		const got = [];
		const acts = { onCopy: (x)=>got.push(x.text), onNote: (x)=>got.push(x.text), onLocate: ()=>{} };
		act(()=>{ ReactDOM.render(<ShuSuanActs.Provider value={acts}><VerseCell item={{ head: '条文', text: ORIG, acts: true }} /></ShuSuanActs.Provider>, box); });
		expect(box.textContent).toContain('纵不虚求也是难');
		act(()=>{ [...box.querySelectorAll('.shus-acts button')].slice(0, 2).forEach((b)=>b.dispatchEvent(new MouseEvent('click', { bubbles: true }))); });
		expect(got).toEqual([ORIG, ORIG]);
		// 开着这一页换界面语言:字跟着换
		mode('hant'); expect(box.textContent).toContain('縱不虛求也是難');
		mode('hans'); expect(box.textContent).toContain('纵不虚求也是难');
		act(()=>{ ReactDOM.unmountComponentAtNode(box); }); box.remove();
	});
});

const fields = {
	date: { value: moment('1953-06-24') }, time: { value: moment('1953-06-24 10:00:00') },
	gender: { value: 1 }, timeAlg: { value: 1 }, lon: { value: '' }, zone: { value: '+08:00' },
};
const PAGES = [
	['河洛 中栏', <HeLuoMain slot="center" fields={fields} opts={{}} />], ['河洛 右栏', <HeLuoMain slot="aux" fields={fields} opts={{}} />],
	['参评 中栏', <CanPingMain slot="center" fields={fields} opts={{}} />],
	...['tieban', 'shaozi', 'dading', 'liuqin', 'xinyi'].map((school)=>[`正传 ${school}`, <ZhengChuanMain slot="center" fields={fields} opts={{ school }} />]),
];
test.each(PAGES)('%s 整页:简体界面一个繁体字也没有', (name, page)=>{
	mode('hans');
	const text = plainText(page);
	expect(text.length).toBeGreaterThan(20);
	expect(text).toBe(enT2s(text));
});
test('河洛的卦义、爻辞在别的界面照底本(上面那条不是因为内容没出来)', ()=>{
	mode('hant');
	const text = plainText(PAGES[0][1]);
	expect(text).toMatch(/[萬進為無貞]/);
});
