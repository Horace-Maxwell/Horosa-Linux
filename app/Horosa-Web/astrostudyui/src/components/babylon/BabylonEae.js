// components/babylon/BabylonEae.js —— P6 天象预兆(国家占卜)。
// 中栏:四国-四方月食地理罗盘 + 二元律图示;右栏:分段结构·代表条文·颜色·行星预兆义。
import { Component } from 'react';
import { EAE, FOUR_LANDS, BABYLON_COLORS, NOTES, landOfMonth } from '../../divination/data/babylonianData';
import BabylonFrame from './BabylonFrame';
import { svgFitRef } from '../../utils/svgDesignBox';

class BabylonEae extends Component{
	renderCompass(){
		const ink = 'var(--xq-bab-ink)';
		const gold = 'var(--xq-bab-gold)';
		const W = 480, C = W / 2, R = 168;
		const bab = this.props.bab;
		const birthLand = bab ? landOfMonth(Math.floor(bab.babylonianDate.month.n)) : null;
		// 方位角(N上/E右/S下/W左)
		const AT = { '北': -90, '东': 0, '南': 90, '西': 180 };
		// 四国各占一个象限:分界在两方之间(45°),国名落在自己那一格正中
		const Q = Math.PI / 4;
		const at = (ang, r)=>`${C + Math.cos(ang) * r},${C + Math.sin(ang) * r}`;
		const sector = (a)=>`M${at(a - Q, R * 0.42)} L${at(a - Q, R)} A${R},${R} 0 0 1 ${at(a + Q, R)} L${at(a + Q, R * 0.42)} A${R * 0.42},${R * 0.42} 0 0 0 ${at(a - Q, R * 0.42)} Z`;
		return (
			<svg role="group" aria-label="月食方位分野图" className="horosa-plain-text-board" viewBox={`0 0 ${W} ${W}`} style={{ width: '100%', height: '100%' }}>
				<circle cx={C} cy={C} r={R} fill="var(--xq-bab-disc)" stroke="rgba(122,94,48,0.35)" strokeWidth="1" />
				<circle cx={C} cy={C} r={R * 0.42} fill="none" stroke="rgba(122,94,48,0.25)" strokeWidth="0.8" strokeDasharray="4,3" />
				<text data-horosa-prose="" x={C} y={C + 4} fontSize="11" fill={ink} textAnchor="middle" opacity="0.85">月面四象限</text>
				{FOUR_LANDS.map((l) => {
					const a = AT[l.dir] * Math.PI / 180;
					const x = C + Math.cos(a) * R * 0.7, y = C + Math.sin(a) * R * 0.7;
					const lx = C + Math.cos(a) * (R + 22), ly = C + Math.sin(a) * (R + 22);
					const hl = birthLand && birthLand.land === l.land;
					return (
						<g key={l.dir}>
							{hl ? <path d={sector(a)} fill={gold} fillOpacity="0.14" stroke={gold} strokeWidth="1.4" /> : null}
							<line x1={C + Math.cos(a + Q) * R * 0.42} y1={C + Math.sin(a + Q) * R * 0.42}
								x2={C + Math.cos(a + Q) * R} y2={C + Math.sin(a + Q) * R}
								stroke="rgba(122,94,48,0.45)" strokeWidth="0.8" />
							<text x={x} y={y - 6} fontSize="13" fill={hl ? gold : ink} textAnchor="middle" fontWeight={hl ? 700 : 600}>{l.land.split('(')[0]}</text>
							<text data-horosa-prose="" x={x} y={y + 10} fontSize="9.5" fill={ink} textAnchor="middle" opacity="0.9">{l.dir}方 · {l.wind}</text>
							<text data-horosa-prose="" x={x} y={y + 24} fontSize="9" fill={ink} textAnchor="middle" opacity="0.8">主 {l.months.join('/')} 月</text>
							<text x={lx} y={ly + 4} fontSize="12" fill={ink} textAnchor="middle" opacity="0.8">{l.dir}</text>
						</g>
					);
				})}
				<text data-horosa-prose="" ref={svgFitRef(W - 16, 7)} x={C} y={W - 30} fontSize="9.5" fill={ink} textAnchor="middle" opacity="0.8">食时变暗之象限 → 该国之灾；全食 → 普世之灾</text>
				<text data-horosa-prose="" ref={svgFitRef(W - 16, 7)} x={C} y={W - 16} fontSize="9" fill={ink} textAnchor="middle" opacity="0.8">二元律：右=吉·左=凶；明=吉·暗=凶</text>
				{birthLand ? <text data-horosa-prose="" x={C} y={26} fontSize="10" fill={gold} textAnchor="middle">本盘生月({Math.floor(this.props.bab.babylonianDate.month.n)} 月)所主：{birthLand.land}</text> : null}
			</svg>
		);
	}

	render(){
		return (
			<BabylonFrame frame={this.props.frame} right={(
				<>
					<div className="horosa-babylon-card">
						<div className="horosa-babylon-card-title">大预兆系列 · 四神分段</div>
						<div className="horosa-babylon-scroll-x"><table className="horosa-babylon-table">
							<thead><tr><th>段</th><th>泥板</th><th>内容</th></tr></thead>
							<tbody>
								{EAE.segments.map((s, i) => (
									<tr key={i}><td>{s.god}</td><td className="num">{s.tablets}</td><td>{s.content}{s.caveat ? <span style={{ color: 'var(--horosa-text-secondary)' }}>(⚠ {s.caveat})</span> : null}</td></tr>
								))}
							</tbody>
						</table></div>
						<div className="horosa-babylon-caveat">{EAE.scale}</div>
					</div>
					<div className="horosa-babylon-card">
						<div className="horosa-babylon-card-title">代表条文(逐字/权威转写)</div>
						{EAE.examples.map((e, i) => (
							<div key={i} style={{ marginBottom: 6 }}>
								<span className="horosa-babylon-badge is-lead">{e.type}</span>
								<div style={{ marginTop: 2, fontStyle: 'italic' }}>{e.text}</div>
							</div>
						))}
						<div className="horosa-babylon-caveat">{EAE.exampleCaveat}</div>
					</div>
					<div className="horosa-babylon-card">
						<div className="horosa-babylon-card-title">颜色象征</div>
						{BABYLON_COLORS.map((c, i) => (
							<div key={i}>· {c.color} — {c.planet}:{c.meaning}{c.caveat ? '(⚠ 各条不一)' : ''}</div>
						))}
					</div>
					<div className="horosa-babylon-card">
						<div className="horosa-babylon-card-title">行星预兆主题</div>
						{EAE.planetOmens.map((p, i) => (
							<div key={i}>· <b>{p.cn}</b>:{p.theme}</div>
						))}
						<div className="horosa-babylon-caveat">{EAE.verbs} 二元属性(右/左、明/暗、日期、象限)+ 四国地理叠加得出所指之国与时机。{NOTES.fourLands}</div>
					</div>
				</>
			)}>
				<div className="horosa-babylon-stage">
					<div className="horosa-babylon-svgwrap">{this.renderCompass()}</div>
					<div className="horosa-babylon-under">
						<div className="horosa-babylon-card">
							<div className="horosa-babylon-card-title">解读机制</div>
							<div>{EAE.mechanism}</div>
							<div className="horosa-babylon-caveat">{EAE.ritual}</div>
						</div>
					</div>
				</div>
			</BabylonFrame>
		);
	}
}

export default BabylonEae;
