/**
 * 日文短名目整词换行:显示层写完译文后给元素挂 data-horosa-ja-word,样式里 keep-all
 *   ① 哪些算名目:有片假名词、够短、没有句读、两个换行点之间不太长
 *   ② 正文、夹在长句里的一截、简繁英三档都不挂;切走后不留记号
 */
const fs = require('fs');
const path = require('path');
const { isWholeWordLabel, markWholeWords, nameBreaks, JA_WORD_ATTR } = require('../scriptModeWholeWords');

test('① 名目判据', ()=>{
	['ドラゴンヘッド', 'パート・オブ・フォーチュン', '恒星とのコンジャンクション', '金星/木星ミッドポイント', '第12ハウス・カスプ', '(ドミサイル)', 'エリダヌス座 *'].forEach((s)=>expect([s, isWholeWordLabel(s)]).toEqual([s, true]));
	['', '太陽', '乙女 3°10′', 'アスペクトを選ぶと、右に表が出ます。', 'この期間はトランジットの影響を受けやすいので慎重に進める', '人体の疾病'].forEach((s)=>expect([s, isWholeWordLabel(s)]).toEqual([s, false]));
	// 清空兄弟节点用的零宽字符不算字
	expect(isWholeWordLabel('\u2060ドラゴンヘッド\u2060')).toBe(true);
	expect(isWholeWordLabel('第2ハウス、第11ハウス')).toBe(true);   // 顿号隔开的几个名目:在顿号后换行
});

test('② 挂与摘:换成正文就摘;夹在长句里的一截不挂;SVG 里的字不管', ()=>{
	const el = document.createElement('span'); el.textContent = 'ドラゴンヘッド';
	markWholeWords(el, 'ドラゴンヘッド'); expect(el.hasAttribute(JA_WORD_ATTR)).toBe(true);
	el.textContent = '木星がネイタルの太陽に重なる時期です。'; markWholeWords(el, el.textContent); expect(el.hasAttribute(JA_WORD_ATTR)).toBe(false);
	const p = document.createElement('p'); p.innerHTML = 'プログレス<b>太陽</b>がネイタルのアセンダントに重なるときは、環境が大きく変わりやすくなります。';
	markWholeWords(p, 'プログレス'); expect(p.hasAttribute(JA_WORD_ATTR)).toBe(false);
	const t = document.createElementNS('http://www.w3.org/2000/svg', 'text'); t.textContent = 'ドラゴンヘッド';
	markWholeWords(t, 'ドラゴンヘッド'); expect(t.hasAttribute(JA_WORD_ATTR)).toBe(false);
	markWholeWords(null, 'ドラゴンヘッド');
});

test('表格里的短汉字名(支配星 / 海王星)也整词;表格外、长过四字的不管', ()=>{
	const tb = document.createElement('table'); tb.innerHTML = '<tbody><tr><th>支配星</th><td><span>海王星</span></td><td>太陽は第十宮にある</td></tr></tbody>';
	const [th, sp, long] = [tb.querySelector('th'), tb.querySelector('span'), tb.querySelectorAll('td')[1]];
	[th, sp, long].forEach((e)=>markWholeWords(e, e.textContent));
	expect([th, sp, long].map((e)=>e.hasAttribute(JA_WORD_ATTR))).toEqual([true, true, false]);
	const d = document.createElement('div'); d.textContent = '支配星'; markWholeWords(d, '支配星'); expect(d.hasAttribute(JA_WORD_ATTR)).toBe(false);
});

test('一条名目拆成几个文字节点:最后写到空的那一截,记号也不掉', ()=>{
	const el = document.createElement('span'); el.innerHTML = '<span>K</span>';
	const [sp, name] = [document.createTextNode(' '), document.createTextNode('ドラゴンヘッド')]; el.append(name, sp);
	markWholeWords(el, 'ドラゴンヘッド'); expect(el.hasAttribute(JA_WORD_ATTR)).toBe(true);
	sp.nodeValue = '\u2060'; markWholeWords(el, '\u2060'); expect(el.hasAttribute(JA_WORD_ATTR)).toBe(true);
	name.nodeValue = '木星がネイタルの太陽に重なる時期です。'; markWholeWords(el, name.nodeValue); expect(el.hasAttribute(JA_WORD_ATTR)).toBe(false);
});

test('样式只在日文档生效,整个词比格子宽时仍可断(不把版面撑出去)', ()=>{
	const css = fs.readFileSync(path.join(__dirname, '../../layouts/app/22d-long-labels.less'), 'utf8');
	const at = css.indexOf(`:root[data-horosa-script='ja'] [${JA_WORD_ATTR}] {`);
	expect(at).toBeGreaterThan(-1);
	const body = css.slice(at, css.indexOf('}', at));
	expect(body).toContain('word-break: keep-all'); expect(body).toContain('overflow-wrap: break-word');
});

test('名目里的中点 / 斜线 / 括号处补断行点(WebKit 的 keep-all 只认空格);正文、SVG 里的字不补', ()=>{
	const el = document.createElement('td'); const Z = '\u200b';
	[['パート・オブ・フォーチュン', `パート・${Z}オブ・${Z}フォーチュン`], ['ドミサイル／フォール', `ドミサイル／${Z}フォール`], ['金星/木星ミッドポイント', `金星/${Z}木星ミッドポイント`],
		['ネートラパーニ（目に手）', `ネートラパーニ${Z}（目に手）`], ['プログレスのアセンダント', `プログレスの${Z}アセンダント`], ['プログレスのMC', `プログレスの${Z}MC`], ['時勢との照合（任意）', `時勢との照合${Z}（任意）`], ['ドラゴンヘッド', 'ドラゴンヘッド'], ['太陽・月', '太陽・月'], ['パート・ オブ', 'パート・ オブ'],
		['アスペクトを選ぶと、右に表が出ます。', 'アスペクトを選ぶと、右に表が出ます。']].forEach(([a, b])=>expect(nameBreaks(a, el)).toBe(b));
	expect(nameBreaks(nameBreaks('パート・オブ・フォーチュン', el), el)).toBe(`パート・${Z}オブ・${Z}フォーチュン`);   // 再转一次不重复补
	expect(nameBreaks('パート・オブ・フォーチュン', document.createElementNS('http://www.w3.org/2000/svg', 'text'))).toBe('パート・オブ・フォーチュン');
	expect(nameBreaks('パート・オブ・フォーチュン', null)).toBe('パート・オブ・フォーチュン');
});
