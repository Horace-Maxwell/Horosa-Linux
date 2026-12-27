// 照眼前内容取:标题分节、表、定义列表、键值行、条目都在;按钮、页签、看不见的不进
import { domSections } from '../aiExport/report/domBlocks';
import { pageDoc, pageText } from '../aiExport/report/pageKit';

const of = (html)=>{ document.body.innerHTML = `<div id="r">${html}</div>`; return pageText(pageDoc('page_x', { title: '页', sections: domSections(document.getElementById('r'), { visible: (el)=>!el.classList.contains('gone'), firstTitle: '总览' }) })); };

test('一页内容照原次序分节,表与键值保持结构', ()=>{
	const t = of(`
		<div role="tablist"><button role="tab">人物</button></div>
		<p>开头一句。</p>
		<h2>生平</h2>
		<dl><dt>生年</dt><dd>前 145</dd><dt>籍贯</dt><dd>龙门</dd><dd>夏阳</dd></dl>
		<div style="display:flex"><div style="display:block">官职</div><div style="display:block">太史令</div></div>
		<h3>著述</h3>
		<ul><li>史记</li><li>报任安书</li></ul>
		<h2>年表</h2>
		<table><thead><tr><th>年</th><th>事</th><th></th></tr></thead><tbody><tr><td>前 104</td><td>改历</td><td></td></tr></tbody></table>
		<button>收藏</button><div class="gone">藏着的</div>`);
	expect(t).toContain('[总览]\n\n开头一句。');
	expect(t).toContain('[生平]\n\n- 生年：前 145\n- 籍贯：龙门；夏阳\n- 官职：太史令\n\n◆ 著述\n\n- 史记\n- 报任安书');
	expect(t).toContain('[年表]\n\n| 年 | 事 |\n| --- | --- |\n| 前 104 | 改历 |');
	expect(t).not.toMatch(/收藏|藏着的|人物/);
});
test('整张卡片做成的按钮算内容,单个操作按钮不算', ()=>{
	const t = of('<div><button><b style="display:block">司马迁</b><span style="display:block">西汉史官</span></button><button>更多</button></div>');
	expect(t).toContain('司马迁');
	expect(t).toContain('西汉史官');
	expect(t).not.toContain('更多');
});
test('每行几格的清单成键值;折起来的一节也写全', ()=>{
	const B = (t)=>`<span style="display:block">${t}</span>`;
	const t = of(`<ul>${[['太阳', '双子', '22°', '10宫'], ['月亮', '射手', '21°', '4宫'], ['水星', '巨蟹', '8°', '11宫']].map((r)=>`<li>${r.map(B).join('')}</li>`).join('')}</ul><details><summary><b>怎么算的</b><span>裁决：成立</span></summary><div><p>第一步。</p></div></details>`);
	expect(t).toContain('- 太阳：双子 22° 10宫');
	expect(t).toContain('怎么算的');
	expect(t).toContain('第一步。');
});
test('卡片上的名字当小标题;面包屑不进;原文里的 ** 记号去掉', ()=>{
	document.body.innerHTML = '<div id="r"><div class="crumb">首页 / 事件</div><div class="row"><div class="ttl">钟繇过桥</div><p>**坠水**几死。</p></div></div>';
	const t = pageText(pageDoc('page_x', { title: '页', sections: domSections(document.getElementById('r'), { visible: ()=>true, firstTitle: '总览', head: '.ttl', skip: '.crumb' }) }));
	expect(t).toContain('◆ 钟繇过桥\n\n坠水几死。');
	expect(t).not.toContain('首页');
});
