import React from 'react';
import { charCountText } from '../../../utils/dianjiText';
import { AuthorName } from '../BookByline';
import Ic from './icons';
import { Hl, CompState, onShelfKeys } from './DianJiShelf';
import { coverTitle, dynastyShort, hiddenTableCols } from './shelfModel';

// 书目:像书后的目录 —— 门类挂在左边、一门只写一次,书名宋体,作者 / 时代 / 卷数 / 字数 / 完整度各自对齐,只用细线分行。
// 表头点了排序(再点换方向),按书库次序时分门类,按别的列排是一张平表(门类写在每一行)。
// 列按这一栏的宽度收(规则在 shelfModel.hiddenTableCols):直接不画那几列;分门类又收了门类列时,门类名单独占一行。
const COLS = [['cat', '门类'], ['title', '书名'], ['author', '作者'], ['era', '时代'], ['vol', '卷数', 'is-num'], ['chars', '字数', 'is-num'], ['comp', '完整度']];
const NO_SORT = ['era'];

export default function DianJiCatalog({ books, groups, grouped, sortKey, sortDir, pickedId, stopId, tight, q, onSort, acts, goTo }){
	const hide = hiddenTableCols(tight, sortKey);
	const cols = COLS.filter(([k])=>hide.indexOf(k) < 0);
	const show = (k)=>hide.indexOf(k) < 0;
	const hang = grouped && show('cat');   // 门类挂左边
	const flat = React.useMemo(()=>(grouped ? groups.reduce((a, g)=>a.concat(g.books), []) : books).map((b, i)=>({ id: b.id, line: i, col: 0 })), [grouped, groups, books]);
	const stop = flat.some((c)=>c.id === stopId) ? stopId : (flat[0] || {}).id;
	const row = (b, first, g)=>{
		const t = coverTitle(b.title); const on = pickedId === b.id; const dn = dynastyShort(b.dynasty);
		const scan = b.layout === 'scan';
		return (
			<tr key={b.id} data-book={b.id} className={on ? 'is-on' : undefined}>
				{hang ? (first ? <th className="is-c-cat" scope="rowgroup" rowSpan={g.books.length}><span className="dianji-catalog-g"><span>{g.name}</span><i>{g.books.length} 种</i></span></th> : null) : (show('cat') ? <td className="is-c-cat">{b.category}</td> : null)}
				<td className="is-c-title horosa-script-keep"><button type="button" data-dianji-book={b.id} className="dianji-table-pick" tabIndex={b.id === stop ? 0 : -1} aria-current={on ? 'true' : undefined}><span className="dianji-table-t"><Hl text={t.main} q={q} /></span>{t.note ? <small>{t.note}</small> : null}</button></td>
				<td className="is-c-author">{b.author ? <AuthorName name={b.author}>{q ? <Hl text={b.author} q={q} /> : null}</AuthorName> : '佚名'}</td>
				{show('era') ? <td className="is-c-era">{dn || '—'}</td> : null}
				{show('vol') ? <td className="is-c-vol is-num">{b.chapterCount} {scan ? '册' : '卷'}</td> : null}
				{show('chars') ? <td className="is-c-chars is-num">{scan ? `${b.scanPages || 0} 页` : charCountText(b.charCount)}</td> : null}
				{show('comp') ? <td className="is-c-comp"><CompState book={b} /></td> : null}
			</tr>
		);
	};
	return (
		<table className={`dianji-catalog${tight ? ` is-${tight}` : ''}${hang ? ' is-hang' : ''}`} onKeyDown={(e)=>onShelfKeys(e, flat, acts, goTo)}>
			<thead><tr>{cols.map(([k, label, cls])=>{
				const on = sortKey === k;
				if(NO_SORT.indexOf(k) >= 0){ return <th key={k} className={`is-c-${k}`} scope="col">{label}</th>; }
				return (
					<th key={k} className={`is-c-${k}${cls ? ` ${cls}` : ''}${on ? ' is-sorted' : ''}`} scope="col" aria-sort={on ? (sortDir === 'desc' ? 'descending' : 'ascending') : 'none'}>
						<button type="button" className="dianji-sort" onClick={()=>onSort(k)} title={on ? `按${label}${sortDir === 'desc' ? '倒序' : '顺序'}排着；再点一下换方向` : `按${label}排`}>{label}<Ic n={on ? (sortDir === 'desc' ? 'sortDesc' : 'sortAsc') : 'sort'} size={13} /></button>
					</th>
				);
			})}</tr></thead>
			{/* 鼠标点整行任一格 = 开这本书的详情(双击开读由书架统一接);键盘与读屏走书名格里的按钮:回车开详情,开着时再按回车(或 Ctrl+↓ / Ctrl+O)开读 —— 行仍是表格行,读屏照样按表头念各列 */}
			{(grouped ? groups : [{ name: '', books }]).map((g)=>(
				<tbody key={g.name || 'all'} onClick={(e)=>{ const tr = e.target.closest && e.target.closest('tr[data-book]'); if(tr && !e.target.closest('th')){ acts.pick(tr.getAttribute('data-book'), e.detail); } }}>
				{grouped && !hang ? <tr className="dianji-table-group"><th colSpan={cols.length} scope="rowgroup"><span>{g.name}</span><i>{g.books.length} 种</i></th></tr> : null}
					{g.books.map((b, i)=>row(b, i === 0, g))}
				</tbody>
			))}
		</table>
	);
}
