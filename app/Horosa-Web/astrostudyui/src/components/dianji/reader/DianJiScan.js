import React from 'react';
import { XQButton, XQState, XQSelect, XQInputNumber, XQSegmented } from '../../xq-ui';
import { fetchDianjiScanPage, peekDianjiScanPage, warmDianjiScanPages, dianjiErrorText } from '../../../services/dianji';
import { createDeferredResizeObserver } from '../../../utils/deferredResizeObserver';

// 影印本翻页:原书扫描页(公有领域,维基共享资源)。第一次看某一页要联网,本机计算服务取来后留在本机缓存,之后不联网。
// 顶上:哪一册(多册时)· 第几页 / 共几页(可直接输入)· 上一页 / 下一页 · 适屏 / 原大(分段按钮,文字不随状态变);前后几页趁读的时候备好,翻到就换。
// 适屏 = 整页落进阅读区可见的高度(按滚动区实测,不靠视口单位 —— 应用外壳缩放下视口单位不准)。
// 键盘:← → 翻页(由阅读器转来)。只是原书影像,不提供文字 —— 文字以阅读层为准(有的话)。

const SCAN_W = 1280;
const SLOW_MS = 160;

export function clampPage(p, pages){ const n = Math.max(1, Number(pages) || 1); const v = Math.round(Number(p) || 1); return Math.max(1, Math.min(n, v)); }

export default function DianJiScan({ scans, vol, onVol, page, onPage, title }){
	const list = Array.isArray(scans) ? scans : [];
	const v = Math.max(0, Math.min(list.length - 1, vol || 0));
	const scan = list[v] || null;
	const pages = scan ? Math.max(1, Number(scan.pages) || 1) : 1;
	const p = clampPage(page, pages);
	const [url, setUrl] = React.useState(()=>(scan ? peekDianjiScanPage(scan.file, p, SCAN_W) : ''));
	const [err, setErr] = React.useState('');
	const [busy, setBusy] = React.useState(false);
	const [fit, setFit] = React.useState(true);
	const seq = React.useRef(0);
	const stageRef = React.useRef(null);
	const [fitH, setFitH] = React.useState(0);
	// 适屏高度 = 滚动区可见高度 − 影像区在滚动区里的起点(留一点底边)。版面定下来之前量不准:
	// 挂上后隔一帧再量,图取到后再量,滚动区或翻页条尺寸变了也再量
	const calcFit = React.useCallback(()=>{
		const stage = stageRef.current;
		const box = stage && stage.closest ? stage.closest('.dianji-reader-text, .dianji-compare-scroll') : null;
		if(!stage || !box || !box.clientHeight){ return; }
		let y = 0; let n = stage;
		while(n && n !== box){ y += n.offsetTop || 0; n = n.offsetParent; }
		const h = Math.max(240, box.clientHeight - (n === box ? y : 0) - 24);
		setFitH((v)=>(Math.abs(v - h) < 2 ? v : h));
	}, []);
	React.useEffect(()=>{
		const stage = stageRef.current;
		const box = stage && stage.closest ? stage.closest('.dianji-reader-text, .dianji-compare-scroll') : null;
		calcFit();
		const raf = typeof requestAnimationFrame === 'function' ? requestAnimationFrame(calcFit) : 0;
		const ro = box ? createDeferredResizeObserver(()=>calcFit()) : null;   // 统一入口:回调推到下一帧,不在同一帧改祖先尺寸
		if(!ro){ return ()=>{ if(raf){ cancelAnimationFrame(raf); } }; }
		ro.observe(box);
		const bar = stage.previousElementSibling;
		if(bar){ ro.observe(bar); }
		// 影像区上面的卷名、说明等字体载入后会变高:看着影像区所在的那一栏
		let host = stage.parentElement;
		while(host && host !== box){ ro.observe(host); host = host.parentElement; }
		return ()=>{ ro.disconnect(); if(raf){ cancelAnimationFrame(raf); } };
	}, [scan, calcFit]);
	const load = React.useCallback(()=>{
		if(!scan){ return undefined; }
		const mySeq = (seq.current += 1);
		setErr('');
		const ready = peekDianjiScanPage(scan.file, p, SCAN_W);
		if(ready){ setUrl(ready); setBusy(false); return undefined; }   // 备好了:这一下就换,不淡出
		// 还没到手:原来那页先留着,等过 SLOW_MS 才淡下去(快的来回不闪一下)
		const slow = setTimeout(()=>{ if(mySeq === seq.current){ setBusy(true); } }, SLOW_MS);
		fetchDianjiScanPage(scan.file, p, SCAN_W).then((u)=>{ clearTimeout(slow); if(mySeq !== seq.current){ return; } setUrl(u); setBusy(false); })
			.catch((e)=>{ clearTimeout(slow); if(mySeq !== seq.current){ return; } setErr(dianjiErrorText(e)); setBusy(false); });
		return slow;
	}, [scan, p]);
	// 页码一变就换图(画出来之前):备好的页与页码同一下出现
	React.useLayoutEffect(()=>{ const slow = load(); return ()=>{ seq.current += 1; clearTimeout(slow); }; }, [load]);   // 离开后才取到的那一页不再写回
	// 这一页到手后,把后面几页、前面两页备好;翻到别处按新位置重排
	// 看这一页在不在手里,不看有没有图:翻页那一下画着的还是上一页的图,那时就去取后面几页,一路快翻会攒下一串请求
	React.useEffect(()=>(scan && url && !busy && !err && peekDianjiScanPage(scan.file, p, SCAN_W) ? warmDianjiScanPages(scan.file, p, pages, SCAN_W) : undefined), [scan, p, pages, url, busy, err]);
	React.useEffect(()=>{ if(url){ calcFit(); } }, [url, calcFit]);
	if(!scan){ return <XQState status="empty" title="这本书没有影印本" />; }
	return (
		<div className="dianji-scan">
			<div className="dianji-scan-bar" role="group" aria-label="影印本翻页">
				{list.length > 1 ? (
					<XQSelect size="small" value={v} onChange={(x)=>{ onVol(x); onPage(1); }} options={list.map((s, i)=>({ value: i, label: s.label ? <React.Fragment><span className="horosa-script-keep">{s.label}</span>{`（${s.pages} 页）`}</React.Fragment> : `第 ${i + 1} 册（${s.pages} 页）` }))} style={{ width: 200 }} dropdownMatchSelectWidth={false} aria-label="选哪一册" />
				) : <span className="dianji-scan-vol">{scan.label || '全书'}</span>}
				<span className="dianji-scan-nav">
					<XQButton size="small" disabled={p <= 1} onClick={()=>onPage(p - 1)} aria-label="上一页">‹ 上一页</XQButton>
					<span className="dianji-scan-n">页码 <XQInputNumber size="small" min={1} max={pages} value={p} onChange={(x)=>{ if(x){ onPage(clampPage(x, pages)); } }} aria-label="跳到第几页" style={{ width: 72 }} /> / {pages}</span>
					<XQButton size="small" disabled={p >= pages} onClick={()=>onPage(p + 1)} aria-label="下一页">下一页 ›</XQButton>
				</span>
				<XQSegmented name="dianji-scan-fit" aria-label="影印页大小" className="dianji-scan-fit" style={{ flex: '0 0 auto', width: 'auto' }} value={fit ? 'fit' : 'full'} options={[{ value: 'fit', label: '适屏' }, { value: 'full', label: '原大' }]} onChange={(e)=>setFit(e.target.value === 'fit')} />
				{scan.institution ? <span className="dianji-scan-src">{scan.institution}藏 · 公有领域影像</span> : null}
			</div>
			<div ref={stageRef} className={`dianji-scan-stage${fit ? ' is-fit' : ''}`}>
				{err ? <XQState status="error" title="这一页没取到" error={err} onRetry={load} /> : null}
				{!err && !url ? <XQState status="loading" title="正在取原书这一页…" /> : null}
				{!err && url ? <img src={url} alt={`${title || ''} ${scan.label || ''} 第 ${p} 页（原书影像）`} className={busy ? 'is-busy' : ''} style={fit && fitH ? { maxHeight: fitH } : undefined} onLoad={calcFit} draggable={false} /> : null}
			</div>
		</div>
	);
}
