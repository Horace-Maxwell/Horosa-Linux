import React from 'react';
import { wrapperPropsEqual } from '../../utils/chartUpdateGuard';
import { findCelebrityChart, buildCelebrityChartValues, CELEBRITY_REFRESH_KEYS } from '../../utils/astrodata/celebrityDedupe';
import CelebrityRoll from './CelebrityRoll';
import { TECHNIQUES } from './rollText';

// 名人库同编号重复导入时只刷新这些出生数据键(与命盘列表导入名人库 JSON 同一份)
export { CELEBRITY_REFRESH_KEYS };

// 加入 / 刷新 effect 的回值 → 页面上的回执:已落盘 = ok 状态;只在本次运行有效 = 'session';没写进 = 'failed'
export function importStatusOf(ret, okStatus){
	if(ret === false){ return 'failed'; }
	if(ret === 'session'){ return 'session'; }
	return okStatus;
}

/**
 * 「工具 · 数据库」页:名人录(离线库 public/astrodata/astrodata-aa.sqlite.gz,五万九千多人)。
 * 界面在 CelebrityRoll 及同目录各件;本组件只管两件与软件其他部分相接的事:
 *   存进我的命盘 —— 去重后静默入库(user/addLocalChartQuiet),不弹抽屉、不跳页;
 *   用某技法打开 —— 把这个人设为当前盘再跳到那一页;已经在命盘列表里的就打开你存的那一张。
 */
class AstrodataPage extends React.Component {
	// 渲染守卫:与本页无关的 dispatch 不再全树重渲(语义详 chartUpdateGuard.wrapperPropsEqual)
	shouldComponentUpdate(nextProps, nextState){
		if(nextState !== this.state){
			return true;
		}
		return !wrapperPropsEqual(this.props, nextProps);
	}

	// d = { chart, meta }(personCharts.celebrityChartOf)→ { status, name }
	importCelebrity = (d) => {
		if(!d || !d.chart){ return Promise.resolve({ status: 'failed', name: '' }); }
		const reply = (status, name) => ({ status, name: name || '' });
		// 去重键与 AI 建档同源(名人库编号 / 同名同生辰):AI 已按同名同生辰建过 → 不再建第二条;
		// 同编号已存在 → 原地刷新出生数据,但名字与分组保持你改过的;在归档里的不动。
		const existing = findCelebrityChart({ id: d.chart.cid, name: d.chart.name, birth: d.chart.birth });
		if(existing && existing.archived === true){ return Promise.resolve(reply('archived', existing.name)); }
		if(existing && existing.cid !== d.chart.cid){ return Promise.resolve(reply('exists', existing.name)); }
		if(existing){
			// 同编号刷新:只刷新出生数据(时刻 / 时区 / 经纬度 / 地名)与名人库编号;名字、分组、性别、备注、
			// 随盘设置等一律保持现档(不经「新建」路径,也不给旧档补代次标记)。
			const patch = { cid: existing.cid, celebrityId: d.chart.celebrityId || d.chart.cid };
			CELEBRITY_REFRESH_KEYS.forEach((k)=>{ if(d.chart[k] !== undefined){ patch[k] = d.chart[k]; } });
			const ret = this.props.dispatch({ type: 'user/refreshLocalChartQuiet', payload: patch });
			return Promise.resolve(ret).then((st)=>reply(importStatusOf(st, 'refreshed'), existing.name), ()=>reply('failed', existing.name));
		}
		// 没带来源时评级取分组里的那一项
		const meta = d.meta && typeof d.meta === 'object' ? d.meta : { rodden: Array.isArray(d.chart.group) ? d.chart.group[1] : '' };
		const ret = this.props.dispatch({ type: 'user/addLocalChartQuiet', payload: buildCelebrityChartValues(d.chart, meta) });
		return Promise.resolve(ret).then((st)=>reply(importStatusOf(st, 'imported'), d.chart.name), ()=>reply('failed', d.chart.name));
	};

	openIn = (tech, d) => {
		const target = TECHNIQUES.find((t)=>t.key === tech);
		if(!target || !d || !d.chart){ return; }
		// 没存过的人以「未保存的盘」打开(cid 为空),不替你往命盘列表里加
		const existing = findCelebrityChart({ id: d.chart.cid, name: d.chart.name, birth: d.chart.birth });
		const payload = existing && existing.archived !== true ? existing : { ...buildCelebrityChartValues(d.chart, d.meta), cid: null };
		this.props.dispatch({ type: 'user/setCurrentChart', payload, opened: true });
		if(typeof window !== 'undefined'){ window.dispatchEvent(new CustomEvent('horosa:navigate', { detail: { key: target.nav } })); }
	};

	render(){
		return <CelebrityRoll onSave={this.importCelebrity} onOpenIn={this.openIn} />;
	}
}

export default AstrodataPage;
