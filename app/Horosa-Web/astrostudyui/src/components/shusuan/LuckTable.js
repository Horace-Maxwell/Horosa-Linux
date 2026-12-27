// 推运总表(数算各门共用):一步运一段、一年一行,全部铺开;点一行,细目在这一行下面展开,可以同时开着几行。
// 哪一列落在哪一格由样式里的 grid-template-areas 定(按 kind),中栏宽窄只换排法不换 DOM。
// 每一行自己管开合,行数据由各门 useMemo 出来:开一行、父组件重画,别的行都不动。
import React from 'react';
import { pressable } from '../../utils/pressable';
import { XQTextAction } from '../xq-ui/XQRowAction';
import './luckTable.less';

const cx = (...a)=>a.filter(Boolean).join(' ');
let seq = 0;

// 滚到某一行 / 某一段:一段顶到表头下面,一行放在偏上三分之一处(上下文都看得到)
export function scrollToRow(box, el){
	if(!box || !el){ return; }
	const top = box.querySelector('.shus-lt-top');
	const head = top ? top.offsetHeight : 0;
	const lead = el.hasAttribute('data-step') ? 0 : Math.round((box.clientHeight - head) * 0.32);
	box.scrollTop = Math.max(0, el.offsetTop - head - lead);
}

// row:{ id, now, cells:{ 列: 内容 }, detail:()=>细目 }
export const LuckRow = React.memo(function LuckRow({ row, cols, step, tab }){
	const [open, setOpen] = React.useState(false);
	const uid = React.useRef('');
	if(!uid.current){ seq += 1; uid.current = `shus-lt-${seq}`; }
	const can = !!row.detail;
	const toggle = ()=>setOpen((v)=>!v);
	// 整行都能点(键盘走行首的按钮);正在选字就不动
	const onRow = ()=>{ const s = typeof window !== 'undefined' && window.getSelection ? `${window.getSelection()}` : ''; if(!s){ toggle(); } };
	return (
		<div className={cx('shus-lt-item', open && 'is-open', row.now && 'is-now', step && 'is-step')}>
			<div role="row" className={cx('shus-lt-row', step && 'is-step', can && 'is-able')} aria-current={row.now ? 'true' : undefined} {...pressable(can ? onRow : null, { role: false, tabIndex: false })}>
				{cols.map((c, i)=>(
					<div role="cell" key={c.k} className={cx(`shus-c-${c.k}`, c.num && 'shus-num')}>
						{i === 0 && can ? (
							<button type="button" className="shus-lt-btn" tabIndex={tab ? 0 : -1} aria-expanded={open} aria-controls={uid.current}
								onClick={(e)=>{ e.stopPropagation(); toggle(); }}>{row.cells[c.k]}</button>
						) : row.cells[c.k]}
					</div>
				))}
			</div>
			{row.detail ? <div className="shus-lt-more" id={uid.current} hidden={!open}>{open ? row.detail() : null}</div> : null}
		</div>
	);
});

const Head = ({ cols })=>(
	<div role="row" className="shus-lt-row is-head">
		{cols.map((c)=><div role="columnheader" key={c.k} className={cx(`shus-c-${c.k}`, c.num && 'shus-num')}>{c.head === undefined ? c.label : c.head}</div>)}
	</div>
);

// 展开里的下一层(流月、流日):同一副格子,自己带一行表头
export function LuckRows({ title, cols, rows, kind }){
	return (
		<div className={cx('shus-lt-sub', kind && `is-${kind}`)}>
			{title ? <h4>{title}</h4> : null}
			<Head cols={cols} />
			{rows.map((r, i)=><LuckRow key={r.id} row={r} cols={cols} tab={i === 0} />)}
		</div>
	);
}

// 方向键上下走行,左右收开(焦点在行首时)
function onKeys(e){
	const btn = e.target;
	if(!btn.classList || !btn.classList.contains('shus-lt-btn')){ return; }
	const open = btn.getAttribute('aria-expanded');
	if((e.key === 'ArrowRight' && open === 'false') || (e.key === 'ArrowLeft' && open === 'true')){ e.preventDefault(); btn.click(); return; }
	const dir = { ArrowDown: 1, ArrowUp: -1 }[e.key];
	if(!dir){ return; }
	const list = Array.from(e.currentTarget.querySelectorAll('.shus-lt-btn'));
	const next = list[list.indexOf(btn) + dir];
	if(!next){ return; }
	e.preventDefault();
	btn.tabIndex = -1;
	next.tabIndex = 0;
	next.focus();
}

// 一生的时间条:一步运一段,宽窄按年数;段下的横条是这一步的吉凶,今年在条上有一个点。点一段跳过去,滚动时看到哪一段哪一段亮着
function LifeBar({ segs, onGo, box, root }){
	const [at, setAt] = React.useState('');
	React.useEffect(()=>{
		const el = box();
		if(!el){ return undefined; }
		let raf = 0;
		const read = ()=>{
			raf = 0;
			const top = root.current && root.current.querySelector('.shus-lt-top');
			if(!top){ return; }
			const line = el.scrollTop + top.offsetHeight + 24;
			let hit = '';
			root.current.querySelectorAll('[data-step]').forEach((n)=>{ if(n.offsetTop <= line){ hit = n.getAttribute('data-step'); } });
			setAt(hit);
		};
		const on = ()=>{ if(!raf){ raf = window.requestAnimationFrame(read); } };
		el.addEventListener('scroll', on, { passive: true });
		on();
		return ()=>{ el.removeEventListener('scroll', on); if(raf){ window.cancelAnimationFrame(raf); } };
	}, [segs]);   // eslint-disable-line react-hooks/exhaustive-deps
	const parts = [];
	segs.forEach((g)=>{
		const last = parts[parts.length - 1];
		const n = (g.rows || []).length || 1;
		if(last && last.name === (g.part || '')){ last.list.push(g); last.n += n; }else{ parts.push({ name: g.part || '', n, list: [g] }); }
	});
	return (
		<div className="shus-life" role="group" aria-label="跳到哪一步">
			{parts.map((p)=>(
				<div className="shus-life-part" key={p.list[0].id} style={{ flexGrow: p.n }}>
					{p.name ? <span className="shus-life-name">{p.name}</span> : null}
					<div className="shus-life-segs">
						{p.list.map((g)=>{
							const rows = g.rows || [];
							const i = rows.findIndex((r)=>r.now);
							return (
								<button type="button" key={g.id} style={{ flexGrow: rows.length || 1 }} className={cx('shus-num', g.now && 'is-now', g.id === at && 'is-at')} aria-current={g.id === at ? 'true' : undefined} onClick={()=>onGo(g.id)}>
									<span>{g.jump}</span>
									<i className={g.tone ? `is-${g.tone}` : undefined}>{i >= 0 ? <b style={{ left: `${((i + 0.5) / rows.length) * 100}%` }} /> : null}</i>
									{g.since ? <small>{g.since}</small> : null}
								</button>
							);
						})}
					</div>
				</div>
			))}
		</div>
	);
}

// groups:[{ id, jump:'1–9', now, part, tone, since, cells, detail, rows:[…] }]。step 不给 = 不分段,只有行;
// part = 时间条上归在哪一截(先天 / 后天),tone = 这一步的吉凶(ji / xiong),since = 从哪一年起
export default function LuckTable({ kind, label, cols, stepCols, groups, note }){
	const ref = React.useRef(null);
	const box = ()=>(ref.current ? ref.current.closest('.shus-scroll') : null);
	const go = (id)=>scrollToRow(box(), ref.current.querySelector(`[data-step="${id}"]`));
	// 今年:这一步的开头还在同一屏里就从这一步的开头看起,不然只顾今年那一行
	const goNow = ()=>{
		const b = box();
		const row = ref.current.querySelector('.shus-lt-item.is-now:not(.is-step)');
		const part = row && row.closest('[data-step]');
		scrollToRow(b, b && part && row.offsetTop - part.offsetTop < b.clientHeight * 0.5 ? part : row);
	};
	const nowRow = groups.reduce((a, g)=>a || (g.rows || []).find((r)=>r.now) || null, null);
	const first = nowRow ? nowRow.id : (groups[0] && groups[0].rows && groups[0].rows[0] ? groups[0].rows[0].id : '');
	const segs = React.useMemo(()=>groups.filter((g)=>g.jump), [groups]);
	return (
		<div className={cx('shus-lt', `is-${kind}`)} role="table" aria-label={label} ref={ref} onKeyDown={onKeys}>
			{note ? <div className="shus-lt-note">{note}</div> : null}
			<div className="shus-lt-top">
				{segs.length > 1 ? (
					<div className={cx('shus-lt-jumps', segs.some((g)=>g.part) && 'has-parts')}>
						<LifeBar segs={segs} onGo={go} box={box} root={ref} />
						{nowRow ? <XQTextAction onClick={goNow}>回到今年</XQTextAction> : null}
					</div>
				) : null}
				<Head cols={cols} />
			</div>
			{groups.map((g)=>(
				<div role="rowgroup" className="shus-lt-group" key={g.id} data-step={g.id}>
					{g.cells ? <LuckRow row={g} cols={stepCols} step tab={!first && !!g.now} /> : null}
					{(g.rows || []).map((r)=><LuckRow key={r.id} row={r} cols={cols} tab={r.id === first} />)}
				</div>
			))}
		</div>
	);
}
