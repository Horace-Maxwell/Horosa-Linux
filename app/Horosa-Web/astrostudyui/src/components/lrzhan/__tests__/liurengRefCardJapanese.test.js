// 六壬大格 / 小局参考卡的日文档覆盖:与英文档同一机制 —— 连续说明行并成一段、取值不拆「“术语”」行内标记,
// 显示层按整段对照;逐行 / 被术语标记拆开的碎片在日文对照里查不到整段译文,会留中文。
// 判据:口诀(保持原文)以外,六字以上的说明节点换成日文后要带假名(纯汉字的干支、局名短行不算);
// 对照里明写 null 的是引的古籍原文,按汉字留原文,不算漏译。
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';

jest.mock('../../../utils/scriptMode', ()=>{
	const actual = jest.requireActual('../../../utils/scriptMode');
	return { ...actual, currentScriptMode: ()=>actual.UI_JA };
});

const { LiuRengRefDoc } = require('../LiuRengRefCard');
const { buildReferenceDocumentText } = require('../main/referenceOverview');
const { DA_GE_REFERENCE_TEXT } = require('../main/referenceDaGe');
const { XIAO_JU_REFERENCE_TEXT } = require('../main/referenceXiaoJu');
const { EN_KEEP_CLASS } = require('../../../utils/scriptMode');
const { toJa } = require('../../../utils/scriptConvert/jaConverter');
const JA_PHRASES = require('../../../utils/scriptConvert/ja/phrases.json');

const keptOriginal = (t)=>Object.prototype.hasOwnProperty.call(JA_PHRASES, t) && JA_PHRASES[t] === null;

const CJK6 = /[一-鿿]{6,}/;
const KANA = /[぀-ヿ]/;

describe('六壬参考卡日文档', ()=>{
	it('大格 / 小局每一条:口诀留原文,其余说明节点都换成日文', ()=>{
		const left = [];
		let docs = 0;
		[['dage', DA_GE_REFERENCE_TEXT], ['xiaoju', XIAO_JU_REFERENCE_TEXT]].forEach(([type, dict])=>{
			Object.keys(dict).forEach((key)=>{
				const html = renderToStaticMarkup(<LiuRengRefDoc text={buildReferenceDocumentText({ key }, type)} />);
				if(!html){ return; }
				docs += 1;
				const box = document.createElement('div');
				box.innerHTML = html;
				const w = document.createTreeWalker(box, NodeFilter.SHOW_TEXT);
				let n;
				while((n = w.nextNode())){
					if(!CJK6.test(n.nodeValue) || n.parentNode.closest(`.${EN_KEEP_CLASS}`) || keptOriginal(n.nodeValue.trim())){ continue; }
					if(!KANA.test(toJa(n.nodeValue, 'liureng'))){ left.push(`${type}.${key}: ${n.nodeValue.trim().slice(0, 40)}`); }
				}
			});
		});
		expect(docs).toBeGreaterThan(60);
		expect(left).toEqual([]);
	});
});
