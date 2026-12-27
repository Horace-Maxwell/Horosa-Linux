// 天文馆 → 导出文档:哪一刻、在哪里、天体在盘上与天上的位置;选中了什么、开着「今夜」,也写进去。c = 报告的单元格与块(utils/pageOwnExport)
import { CHART_BODIES, CHART_MINORS, mansionStarts } from './sky/astro';
import { bearing, chartRow } from './sky/info';
import { starName } from './sky/catalog';
import { BODY_NAMES, dms, hms, mode } from './sky/text';
import { eventText, phaseName, skyState } from './sky/tonight';
import { clock, timeAt } from './sky/observer';

const PAGES = { pages: 'planetarium' };

export function skyDoc(c, { scene, catalog, phase, cusps, minors, info, time, place, base, night, deep, nameOf, events, stars, frame }){
	if(!scene || !catalog){ return null; }
	const chart = { cusps, starts: mansionStarts(catalog, scene) };
	const rows = CHART_BODIES.concat(minors ? CHART_MINORS : []).map((id)=>chartRow(scene, id, chart)).filter(Boolean);
	const signAt = (r)=>{ const [z, d] = r.sign.split(' '); return c.join([z, c.num(d)], ' '); };
	const at = (r)=>`${r.alt < 0 ? '−' : ''}${Math.round(Math.abs(r.alt))}°`;
	const day = (jd)=>{ const t = timeAt(jd, base); return `${t.year}-${`${t.month}`.padStart(2, '0')}-${`${t.date}`.padStart(2, '0')}`; };
	// 界面函数给的字已经是当前语言的(名字、方位)就原样,其余照词表译
	const sections = [
		c.section('bodies', 'chart', '天体清单', [c.trimTable(c.table(['天体', '星座度数', '行向', '落宫', '入宿', '高度', '方位', '地平'], rows.map((r)=>[
			r.name, signAt(r), r.retro ? '逆行' : '', r.house ? `第${r.house}宫` : '', r.mansion, c.num(at(r)), c.raw(`${bearing(r.az)} ${Math.round(r.az)}°`), r.alt < 0 ? c.mute('地平下') : '地平上',
		])))], PAGES),
		c.section('moment', 'relation', '这一刻', [c.kvs([
			{ k: '本地恒星时', v: c.num(hms(scene.lst)) }, { k: '月龄', v: `${(scene.moonAge / 360 * 29.530588).toFixed(1)} 天` }, { k: '月相', v: phase || phaseName(scene.moonAge) }, { k: '太阳高度', v: c.num(dms(scene.sunAlt, { sign: true, seconds: false })) },
			{ k: '黄赤交角', v: c.num(dms(scene.eps)) }, { k: '儒略日', v: c.num(scene.jd.toFixed(5)) }, { k: '画出的恒星', v: stars ? `${stars.toLocaleString('en-US')} 颗` : '' },
		])], PAGES),
	];
	if(info){
		sections.unshift(c.section('picked', 'chart', c.raw(info.title), [
			c.kvs([{ k: '类别', v: info.type }, { k: '别名', v: c.list((info.names || []).map((x)=>c.raw(x))) }, { k: '编号', v: c.list((info.ids || []).map((x)=>c.raw(x))) }, { k: '所属', v: info.belongs || '' }]),
			...[].concat(...(info.groups || []).map((g)=>[c.subhead(g.title), c.kvs(g.rows.map(([k, v, keep])=>({ k, v: keep === 'keep' ? c.raw(v) : v })))])),
			c.subhead('位置'), c.kvs(info.at.rows.map(([k, v, dir])=>({ k, v: dir ? c.raw(v) : c.num(v) }))),
			info.stars && info.stars.length ? c.subhead('主要的星') : null, info.stars && info.stars.length ? c.para(c.list(info.stars.map((s)=>starName(s, mode())).filter(Boolean).map((x)=>c.raw(x)))) : null,
		].filter(Boolean), PAGES));
	}
	if(night){
		const { Sun, Moon } = night.bodies, tw = night.twilight.astronomical, hm = (jd)=>(jd === null || jd === undefined ? '—' : c.num(clock(jd, base)));
		const list = (events || []).map((e)=>({ e, t: eventText(e) })).filter((x)=>x.t.text);
		sections.push(c.section('tonight', 'timeline', '今夜', [
			c.kvs([
				{ k: '月相', v: phaseName(night.moonAge) }, { k: '照亮', v: c.num(`${Math.round(night.moonLit * 100)}%`) },
				Sun.state ? { k: '太阳', v: Sun.state === 'up' ? '整天在地平以上' : '整天在地平以下' } : { k: '日落', v: Sun.set === null ? '不落' : hm(Sun.set) },
				{ k: '天全黑', v: tw.state === 'up' ? '不会全黑' : c.join([hm(tw.dusk), hm(tw.dawn)], ' – ') },
				Sun.state ? null : { k: '日出', v: Sun.rise === null ? '不升' : hm(Sun.rise) },
				Moon.state ? { k: '月亮', v: Moon.state === 'up' ? '整夜在天上' : '不升起' } : null, Moon.state || Moon.rise === null ? null : { k: '月出', v: hm(Moon.rise) }, Moon.state || Moon.set === null ? null : { k: '月落', v: hm(Moon.set) },
			].filter(Boolean)),
			c.subhead('看得见的行星'), night.planets.length ? c.table(['天体', '时段', '方位', '最高'], night.planets.map((p)=>[BODY_NAMES[p.id], c.num(`${clock(p.from, base)} – ${clock(p.to, base)}`), c.raw(p.side), c.num(`${Math.round(p.top)}°`)])) : c.para('这一夜没有肉眼行星'),
			deep && deep.length ? c.subhead('值得看的星云星系') : null, deep && deep.length ? c.table(['天体', '最高的时刻', '高度', '用什么看'], deep.map(({ o, best, top, need })=>[c.raw(nameOf({ kind: 'dso', id: o.i })), c.num(clock(best, base)), c.num(`${Math.round(top)}°`), need])) : null,
		].filter(Boolean), PAGES));
		if(list.length){ sections.push(c.section('events', 'timeline', '接下来', [c.trimTable(c.table(['日期', '天象', '说明'], list.map(({ e, t })=>[c.num(day(e.jd)), t.text, t.note || ''])))], PAGES)); }
	}
	return {
		title: '天文馆',
		figure: frame ? ()=>c.pictureOf(frame()) : null,
		head: [
			{ k: '时间', v: c.num(time), top: true }, { k: '地点', v: c.raw(place.name || ''), top: true },
			{ k: '经纬度', v: c.num(`${Math.abs(place.lat).toFixed(4)}°${place.lat < 0 ? 'S' : 'N'} ${Math.abs(place.lon).toFixed(4)}°${place.lon < 0 ? 'W' : 'E'}`) },
			{ k: '天色', v: skyState(scene.sunAlt) }, { k: '选中', v: info ? c.raw(info.title) : '' },
		],
		sections,
	};
}
