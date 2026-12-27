// 天文馆 · 今夜:日月升落、天黑到天亮、看得见的行星,以及接下来的天象(一句话一条)。
import { computeScene } from './scene';
import { dayAlmanac } from './almanac';
import { apply, clamp, horizonAngles, R2D } from './vec';
import { BODY_NAMES, dms } from './text';
import { bearing } from './info';

export const PHASES = ['新月', '蛾眉月', '上弦月', '盈凸月', '满月', '亏凸月', '下弦月', '残月'];
// 朔、上弦、望、下弦只在前后约半天内叫这个名字,其余归蛾眉、凸月
export function phaseName(age){
	const a = ((age % 360) + 360) % 360, near = Math.round(a / 90);
	return Math.abs(a - near * 90) < 6.2 ? PHASES[(near % 4) * 2] : PHASES[Math.floor(a / 90) * 2 + 1];
}
// 某一夜(正午到次日正午)的月相:按半夜零点算,同一夜里不变。页头、「今夜」、导出都从这里取;星历没盖到就回 null
export function nightPhase(sampler, observer, noon){
	const s = Number.isFinite(noon) ? sampler(noon + 0.5) : null, sc = s ? computeScene(s, observer, '') : null;
	return sc ? { name: phaseName(sc.moonAge), age: sc.moonAge, lit: sc.bodies.Moon.lit } : null;
}
export const SKY_STATES = [[-0.833, '白天'], [-6, '日出日落前后'], [-12, '薄暮或黎明'], [-18, '天色将尽'], [-91, '夜']];
export const skyState = (sunAlt)=>SKY_STATES.find(([h])=>sunAlt > h)[1];

const SHOWERS = {
	QUA: '象限仪座流星雨', GUM: '小熊座 γ 流星雨', ACE: '半人马座 α 流星雨', LYR: '天琴座流星雨', PPU: '船尾座 π 流星雨', ETA: '宝瓶座 η 流星雨', ELY: '天琴座 η 流星雨', ARI: '白羊座昼间流星雨', JBO: '六月牧夫座流星雨', JPE: '七月飞马座流星雨',
	GDR: '七月天龙座 γ 流星雨', SDA: '宝瓶座 δ 南流星雨', CAP: '摩羯座 α 流星雨', ERI: '波江座 η 流星雨', PER: '英仙座流星雨', KCG: '天鹅座 κ 流星雨', AUR: '御夫座流星雨', SPE: '九月英仙座 ε 流星雨', SLY: '九月天猫座流星雨', DSX: '六分仪座昼间流星雨',
	OCT: '十月鹿豹座流星雨', DRA: '十月天龙座流星雨', EGE: '双子座 ε 流星雨', ORI: '猎户座流星雨', LMI: '小狮座流星雨', STA: '金牛座南流星雨', NTA: '金牛座北流星雨', LEO: '狮子座流星雨', AMO: '麒麟座 α 流星雨', NOO: '十一月猎户座流星雨',
	PHO: '凤凰座流星雨', PUP: '船尾座与船帆座流星雨', MON: '麒麟座流星雨', HYD: '长蛇座 σ 流星雨', GEM: '双子座流星雨', COM: '后发座流星雨', URS: '小熊座流星雨',
};
const SEASONS = { march: '春分', june: '夏至', september: '秋分', december: '冬至' };
const MOON_PHASES = { new: '新月', first: '上弦', full: '满月', last: '下弦' };

const moonNote = (rate, moon)=>(moon < 0.3 ? `${rate}，月光不碍事` : (moon < 0.7 ? `${rate}，月光有些影响` : `${rate}，月光很亮`));
// 一条天象 → { text, look:看哪颗, when, note }
export function eventText(e){
	const name = BODY_NAMES[e.body], other = BODY_NAMES[e.other];
	switch(e.kind){
	case 'solarEclipse': return { text: { total: '日全食', annular: '日环食', partial: '日偏食' }[e.type], note: `本地太阳最多被遮住 ${Math.round(Math.min(1, e.obscuration) * 100)}%`, look: 'Sun', big: true };
	case 'lunarEclipse': return { text: { total: '月全食', partial: '月偏食', penumbral: '半影月食' }[e.type], note: e.altitude > 0 ? '本地看得到食甚' : '食甚时月亮在本地地平线下', look: 'Moon', big: e.type !== 'penumbral' };
	case 'moonPhase': return { text: MOON_PHASES[e.phase], look: 'Moon' };
	case 'moonDistance': return { text: e.side === 'perigee' ? '月亮离地球最近' : '月亮离地球最远', note: `${Math.round(e.km).toLocaleString('en-US')} 公里`, look: 'Moon' };
	case 'opposition': return { text: `${name}冲日`, note: '整夜可见，这一年里最亮、离地球最近', look: e.body, big: true };
	case 'conjunction': return { text: e.side ? (e.side === 'inferior' ? `${name}下合` : `${name}上合`) : `${name}合日`, note: '与太阳同方向，看不到', look: e.body };
	case 'elongation': return { text: e.side === 'east' ? `${name}东大距` : `${name}西大距`, note: e.side === 'east' ? `日落后在西边看，离太阳 ${e.angle.toFixed(1)}°` : `日出前在东边看，离太阳 ${e.angle.toFixed(1)}°`, look: e.body, big: true };
	case 'station': return { text: e.turn === 'retrograde' ? `${name}开始逆行` : `${name}恢复顺行`, look: e.body };
	case 'approach': return { text: `${name}与${other}靠近`, note: `相距 ${dms(e.angle, { seconds: false })}`, look: e.body, span: e.angle, big: e.angle < 1 };
	case 'season': return { text: SEASONS[e.season], look: 'Sun' };
	case 'meteors': return { text: SHOWERS[e.code] || '流星雨', note: moonNote(e.zhr ? `每小时最多约 ${e.zhr} 颗` : '每年多少不一定', e.moon), radiant: { kind: 'radiant', id: e.code, ra: e.ra, dec: e.dec, name: SHOWERS[e.code] || '流星雨', zhr: e.zhr, speed: e.speed, from: e.from, to: e.to, wide: 84 }, big: e.zhr >= 50 };
	default: return { text: '' };
	}
}
export { SHOWERS };

// 今夜值得看的星云星系:天全黑的时段里升得够高、够亮、铺得不太开的先排,梅西耶表里的名胜优先,同一类至多三个;
// 月亮在天上时,星系和星云让一让星团。按最高的时刻先后列
const FAINT = ['galaxy', 'galaxies', 'nebula', 'remnant', 'dark'];
export function deepSkyPicks(list, sampler, observer, night, most = 6){
	const tw = ['astronomical', 'nautical', 'civil'].map((k)=>night.twilight[k]).find((x)=>x.state !== 'up');
	if(!tw || !list.length){ return []; }
	const from = tw.dusk === null ? night.noon : tw.dusk, to = tw.dawn === null ? night.noon + 1 : tw.dawn, scenes = [];
	for(let i = 0; i <= 24; i += 1){ const s = sampler(from + (to - from) * i / 24); if(s){ scenes.push(computeScene(s, observer, '')); } }
	const ranked = [];
	list.forEach((o)=>{
		if(o.mag === null || o.mag > 9.5 || !(o.photo || /^[MC] \d/.test(o.ids[0]))){ return; }
		const up = scenes.map((sc)=>apply(sc.toHor, o.dir)[2]), k = up.indexOf(Math.max(...up)), at = scenes[k];
		// 两个取样点之间的最高处按抛物线估,与资料卡里的时刻对得上
		const l = up[k - 1], r = up[k + 1], bend = l === undefined || r === undefined ? 0 : l - 2 * up[k] + r, off = bend ? (l - r) / (2 * bend) : 0;
		const top = up[k] === undefined ? -1 : up[k] - (bend ? (l - r) * off / 4 : 0), best = at ? at.jd + off * (to - from) / 24 : null;
		const alt = Math.asin(clamp(top, -1, 1)) * R2D;
		if(!at || alt < 25){ return; }
		const wide = Math.max(1, o.maj || 0) * Math.max(1, o.min || o.maj || 0), thin = Math.max(0, o.mag + 2.5 * Math.log10(wide) - 13), moon = horizonAngles(at.bodies.Moon.hor)[1] > 0 ? at.bodies.Moon.lit : 0;
		const eye = o.mag + 0.25 * (1 / top - 1) + (FAINT.indexOf(o.kind) >= 0 ? thin * 0.8 + moon * 1.2 : moon * 0.6);
		ranked.push({ o, best, top: alt, eye, rank: eye - (/^M \d/.test(o.ids[0]) ? 2 : (/^C \d/.test(o.ids[0]) ? 0.7 : 0)), need: eye < 4.7 ? '肉眼' : (eye < 7.6 ? '双筒镜' : '天文望远镜') });
	});
	const kinds = {}, few = (k)=>{ kinds[k] = (kinds[k] || 0) + 1; return kinds[k] <= 3; };
	return ranked.sort((a, b)=>a.rank - b.rank).filter((x)=>few(x.o.kind)).slice(0, most).sort((a, b)=>a.best - b.best);
}

// 正午到次日正午这一夜
export function nightOf(sampler, observer, noon){
	const a = dayAlmanac(sampler, observer, noon, noon + 1);
	if(!a){ return null; }
	const N = 144, planets = ['Mercury', 'Venus', 'Mars', 'Jupiter', 'Saturn'].map((id)=>({ id, from: null, to: null, best: null, top: -90, az: 0 }));
	for(let i = 0; i <= N; i += 1){
		const t = noon + i / N, sc = computeScene(sampler(t), observer, '');
		planets.forEach((p)=>{
			const b = sc.bodies[p.id], [az, alt] = horizonAngles(b.seen);
			// 天够暗、离地平够高才算看得见(亮的要求低一些)
			if(alt < 4 || sc.sunAlt > (b.mag < -1.5 ? -3 : (b.mag < 0.5 ? -7 : -9)) || b.mag > 5.6){ return; }
			if(p.from === null){ p.from = t; }
			p.to = t; p.mag = b.mag;
			if(alt > p.top){ p.top = alt; p.best = t; p.az = az; }
		});
	}
	const moon = nightPhase(sampler, observer, noon);
	return { ...a, noon, planets: planets.filter((p)=>p.best !== null).map((p)=>({ ...p, side: bearing(p.az) })), moonAge: moon.age, moonLit: moon.lit };
}
