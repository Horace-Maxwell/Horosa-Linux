// 右栏:全盘 / 这一宫 / 依据。盘上点一格就转到「这一宫」。
import React from 'react';
import { XQTabs } from '../../xq-ui';
import { SHAN_CENTER_DEG, GONG_GUA } from '../fengshuiData';
import { shansOfGong, GONG_DIR } from './boardGeom';
import { LinkContext, splitReading } from './reading';

const norm = (d)=>((d % 360) + 360) % 360;
function PalaceHead({ gong, view }){
	if(gong === 5){ return <header className="fsd-palace-head"><h3>中宫</h3></header>; }
	const shans = shansOfGong(gong);
	const role = gong === view.gZuo ? '坐方' : (gong === view.gXiang ? '向方' : '');
	return (
		<header className="fsd-palace-head">
			<h3><span>{GONG_DIR[gong]}</span><i>{GONG_GUA[gong]}</i>{role ? <em>{role}</em> : null}</h3>
			<p>{`${shans.join('、')}三山，${norm(SHAN_CENTER_DEG[shans[0]] - 7.5)}°–${norm(SHAN_CENTER_DEG[shans[2]] + 7.5)}°`}</p>
		</header>
	);
}

export default function ReadingPanel({ tree, palace, gong, hover, onGong, onHover, view, tab, onTab }){
	const parts = splitReading(tree);
	const tabs = [
		{ key: 'all', label: '全盘', body: parts.all },
		palace ? { key: 'palace', label: '这一宫', body: <><PalaceHead gong={gong} view={view} />{palace(gong)}</> } : null,
		parts.basis.length ? { key: 'basis', label: '依据', body: parts.basis } : null,
	].filter(Boolean);
	const now = tabs.some((t)=>t.key === tab) ? tab : 'all';
	const scroller = React.useRef(null);
	React.useEffect(()=>{ if(scroller.current){ scroller.current.scrollTop = 0; } }, [now, gong]);
	return (
		<LinkContext.Provider value={{ gong: now === 'palace' ? gong : 0, hover, onGong, onHover }}>
			<XQTabs size="small" className="fsd-read-tabs" activeKey={now} onChange={onTab}>
				{tabs.map((t)=><XQTabs.TabPane key={t.key} tab={t.label} />)}
			</XQTabs>
			<div className="fsd-read-body" ref={scroller}>{(tabs.find((t)=>t.key === now) || tabs[0]).body}</div>
		</LinkContext.Provider>
	);
}
