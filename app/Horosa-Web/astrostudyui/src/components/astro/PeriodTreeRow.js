// 分层时段树的一行(黄道星释 / 十年大运共用):层级 · 符号与名称 · 起讫 · 标记 …… 时长(靠右);第二行是可选的小字说明。
// 四层各一种颜色(--horosa-direction-level-1…4);当前那一段另有底色与「当前」二字。
import React from 'react';
import './periodTree.less';

export default function PeriodTreeRow({ level, glyph, name, range, duration, current, tags, hint, title }){
	const list = (Array.isArray(tags) ? tags : []).filter(Boolean);
	const tone = Math.min(4, Math.max(1, Number(level) || 1));
	return (
		<div className={`horosa-period-row xq-period-row xq-period-tone-${tone} horosa-period-l${level}${current ? ' is-current' : ''}`} title={title || undefined}>
			<div className="horosa-period-line">
				<span className="horosa-period-level">{`L${level}`}</span>
				<span className="horosa-period-name">{glyph}{name}</span>
				<span className="horosa-period-range">{range}</span>
				{current ? <span className="horosa-period-tag is-now">当前</span> : null}
				{list.map((t)=><span className="horosa-period-tag" key={t.key} title={t.title || undefined}>{t.text}</span>)}
				{duration ? <span className="horosa-period-span">{duration}</span> : null}
			</div>
			{hint ? <div className="horosa-period-hint">{hint}</div> : null}
		</div>
	);
}
