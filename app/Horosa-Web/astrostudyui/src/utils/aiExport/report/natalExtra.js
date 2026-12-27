// 本命七政(与三王星、交点、上升中天)的位置:时主、推运、回归几门的快照只写主星名,「落哪座哪宫、主宰哪几宫」要从同一张命盘上取。
import { SIGNS } from './natalFacts';
import { civilJdnOfDateStr } from '../../dateStrSafe';

const NAME = { Sun: '太阳', Moon: '月亮', Mercury: '水星', Venus: '金星', Mars: '火星', Jupiter: '木星', Saturn: '土星', Uranus: '天王星', Neptune: '海王星', Pluto: '冥王星', 'North Node': '北交', 'South Node': '南交', Asc: '上升', MC: '中天' };
const SIGN_IDS = ['Aries', 'Taurus', 'Gemini', 'Cancer', 'Leo', 'Virgo', 'Libra', 'Scorpio', 'Sagittarius', 'Capricorn', 'Aquarius', 'Pisces'];
const houseOf = (v)=>Number((/^House(\d+)$/.exec(`${v || ''}`) || [])[1]) || 0;

// 盘与出生日期对得上才用:换了人、盘还没重算出来时宁可不写
export function natalExtraOf(chartObj, date){
	const chart = chartObj && chartObj.chart;
	const born = chartObj && chartObj.params && chartObj.params.birth;
	if(!chart || !Array.isArray(chart.objects) || !born || !date){ return undefined; }
	const a = civilJdnOfDateStr(`${born}`);
	if(!Number.isFinite(a) || a !== civilJdnOfDateStr(`${date}`)){ return undefined; }
	const out = {};
	chart.objects.concat(Array.isArray(chart.angles) ? chart.angles : []).forEach((o)=>{
		const name = o && NAME[o.id];
		const s = SIGN_IDS.indexOf(o && o.sign);
		const lon = Number(o && o.signlon);
		if(!name || s < 0 || !Number.isFinite(lon)){ return; }
		out[name] = {
			sign: SIGNS[s], deg: Math.floor(lon), min: Math.floor((lon - Math.floor(lon)) * 60 + 1e-6), house: houseOf(o.house) || undefined,
			...(o.id === 'Asc' || o.id === 'MC' ? {} : { rules: (o.ruleHouses || []).map(houseOf).filter(Boolean).sort((x, y)=>x - y) }), ...(Number(o.lonspeed) < 0 ? { retro: true } : {}),
		};
	});
	return Object.keys(out).length ? out : undefined;
}
// 推运、辅盘的快照把本命黄经写成一两位小数,换算成分会差一两分:命盘上有准确度分的用命盘的(差出 0.11° 说明不是同一点,不换)
export function sharpLon(extra, name, lon){
	const g = ((extra && extra.natal) || {})[name];
	if(!g || !Number.isFinite(g.deg) || lon === null || !Number.isFinite(lon)){ return lon; }
	const x = SIGNS.indexOf(g.sign) * 30 + g.deg + (g.min || 0) / 60;
	return Math.abs((((x - lon) % 360) + 540) % 360 - 180) < 0.11 ? x : lon;
}
