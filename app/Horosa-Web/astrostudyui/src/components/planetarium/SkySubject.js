// 天文馆左上角:这是谁的天空。点开换最近打开的命盘(全站当前盘跟着换),或看某一课起课那时的天空(只看,不动当前盘)。
import React from 'react';
import { message } from 'antd';
import { XQDropdown } from '../xq-ui';
import XQIcon from '../xq-icons';
import { getLocalChart, listLocalCharts } from '../../utils/localcharts';
import { getLocalCase, listLocalCases, getCaseTypeMeta } from '../../utils/localcases';
import { caseTypeValueHasCastTime } from '../../utils/caseCastTime';
import { isBirthTimeUnknown } from '../../utils/birthTimeKnown';
import { datePartOf } from '../../utils/dateStrSafe';
import { userNameClass } from '../../utils/uiEnglish';
import { useDvaSlice, fieldVal, shortTime, recentFirst, recentLabel, RECENT_MAX } from '../common/recentRecords';

const hasMoment = (r)=>!!r.divTime && caseTypeValueHasCastTime(getCaseTypeMeta(r.caseType).value);

export function SkySubject({ moment, dispatch, onCase }){
	const chart = useDvaSlice((st)=>(st.user ? st.user.currentChart : null));
	const [open, setOpen] = React.useState(false);
	const [items, setItems] = React.useState([]);
	const cid = `${fieldVal(chart, 'cid') || ''}`, own = moment ? moment.name : (cid ? fieldVal(chart, 'name') : ''), noTime = !moment && isBirthTimeUnknown(chart);
	const build = ()=>{
		const out = [];
		const charts = recentFirst(listLocalCharts({}), RECENT_MAX, moment ? '' : cid), cases = recentFirst(listLocalCases({}).filter(hasMoment), 4, moment ? moment.cid : '');
		if(charts.length){ out.push({ type: 'group', key: 'g1', label: '最近打开的命盘', children: charts.map((r)=>({ key: `c|${r.cid}`, label: recentLabel(r.name, isBirthTimeUnknown(r) ? <><span>{datePartOf(shortTime(r.birth))}</span> <span>时辰不详</span></> : shortTime(r.birth)) })) }); }
		if(cases.length){ out.push({ type: 'group', key: 'g2', label: '起课那时的天空', children: cases.map((r)=>({ key: `s|${r.cid}`, label: recentLabel(r.event, shortTime(r.divTime)) })) }); }
		if(out.length){ out.push({ type: 'divider', key: 'd' }); }
		out.push({ key: 'charts', label: '全部命盘…' }, { key: 'cases', label: '全部事盘…' });
		return out;
	};
	const pick = ({ key })=>{
		setOpen(false);
		if(key === 'charts' || key === 'cases'){ dispatch({ type: 'astro/openDrawer', payload: { key: key === 'charts' ? 'chartlist' : 'caselist' } }); return; }
		const id = key.slice(2), rec = key[0] === 'c' ? getLocalChart(id) : getLocalCase(id);
		if(!rec){ message.info(key[0] === 'c' ? '这张命盘已经不在了' : '这条事盘已经不在了'); return; }
		if(key[0] === 'c'){ onCase(null); dispatch({ type: 'user/setCurrentChart', payload: rec, opened: true }); } else { onCase(rec); }
	};
	return (
		<XQDropdown trigger={['click']} autoFocus overlayClassName="horosa-quick-menu horosa-quick-recent-menu" open={open} onOpenChange={(o)=>{ if(o){ setItems(build()); } setOpen(o); }} menu={{ items, onClick: pick }}>
			<button type="button" className="sky-link sky-whose" aria-haspopup="menu" aria-expanded={open} title="换一个人或一课，看那时的天空">
				{own ? <b className={userNameClass(own)}>{own}</b> : <b>{moment ? '未命名' : '从历史里选'}</b>}
				{noTime ? <i>时辰不详</i> : null}
				<XQIcon name="chevronDown" />
			</button>
		</XQDropdown>
	);
}
