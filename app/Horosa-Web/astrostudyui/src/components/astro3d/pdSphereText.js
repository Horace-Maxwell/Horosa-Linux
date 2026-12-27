// 主限天球 · 文字:点位短名、弧度读法、一次推运写成一句话,以及「换了推运方法后还是不是同一次推运」。纯函数,不碰场景。
import * as AstroText from '../../constants/AstroText';
import { pdStarPointShort, parsePdStarPointId } from '../../utils/primaryDirectionSync';
import { isConverseRow, rowAgeYears } from './pdSphereMath';

const cnOf = (id)=>{
	if(id && `${id}`.indexOf('House') === 0){
		return `${`${id}`.slice(5)}宫`;
	}
	// S/P 扩展本体短名(与表格 pdBodyText 同义)
	const mc = /^Cusp(\d+)$/.exec(`${id || ''}`);
	if(mc){
		return `第${mc[1]}宫头`;
	}
	if(`${id}` === 'Syzygy'){
		return '产前朔望';
	}
	if(`${id}` === 'Spirit'){
		return '精神点';
	}
	return AstroText.AstroTxtMsg[id] || AstroText.AstroMsgCN[id] || `${id || ''}`;
};

// 全名(天王星、上升……):一行大字里用;没有全名的回到短名
const fullCnOf = (id)=>AstroText.AstroMsgCN[id] || cnOf(id);

/** 点位 id → 中文短名(与主限表 directionObjText 同一套 id 语法;此处不带宫位注记)。cn 可换成全名那一套 */
export function pdPointShortName(pid, cn = cnOf){
	const text = `${pid || ''}`;
	const parts = text.split('_');
	const starShort = pdStarPointShort(text, cn);
	if(starShort){
		return starShort;
	}
	if(parts.length < 2){
		return text;
	}
	if(parts[0] === 'T'){
		return `${cn(parts[2])}的${cn(parts[1])}界`;
	}
	if(parts[0] === 'A'){
		return `${cn(parts[1])}映点`;
	}
	if(parts[0] === 'C'){
		return `${cn(parts[1])}反映点`;
	}
	if(parts[0] === 'D'){
		return `${cn(parts[1])}右${parts[2]}°`;
	}
	if(parts[0] === 'S'){
		return `${cn(parts[1])}左${parts[2]}°`;
	}
	if(parts[0] === 'N'){
		if(parts[2] && parts[2] !== '0'){
			return `${cn(parts[1])}${parts[2]}°`;
		}
		return cn(parts[1]);
	}
	// P2 扩展迫星七前缀短名(时间轴章/播放盖章/AI「动画所指」同用;绝不裸 ID)
	if(parts[0] === 'PD'){
		return `${cn(parts[1])}平行点`;
	}
	if(parts[0] === 'PC'){
		return `${cn(parts[1])}反平行点`;
	}
	if(parts[0] === 'MP' || parts[0] === 'RP'){
		const axis = { '0': 'MC', '90': 'ASC', '180': 'IC', '270': 'DSC' }[parts[2]] || parts[2];
		return `${cn(parts[1])}${parts[0] === 'MP' ? '世平行' : '急平行'}·${axis}`;
	}
	if(parts[0] === 'LT'){
		return `${`${cn(parts[1])}`.replace(/^Pars /, '')}点`;
	}
	if(parts[0] === 'HC'){
		const mh = /^Cusp(\d+)$/.exec(`${parts[1] || ''}`);
		return `第${mh ? mh[1] : parts[1]}宫头`;
	}
	return text;
}

/** 点位全名(太阳、水星右 120°):球外的说明文字用,单字「日 / 水」离了盘面读不出是星 */
export const pdPointFullName = (pid)=>pdPointShortName(pid, fullCnOf).replace(/([^左右\d])(\d+°)$/, '$1 $2');

/** 弧度值 → 度分文本(逆向负弧显示绝对值,方向语义由 顺/逆 前缀承担) */
export function arcDegreeText(arc){
	const num = Math.abs(Number(arc));
	if(!Number.isFinite(num)){
		return `${arc || ''}`;
	}
	let d = Math.floor(num);
	let m = Math.round((num - d) * 60);
	if(m >= 60){
		m = 0;
		d += 1; // 分进位到 60 → 度 +1,免度数少 1(如 5.999→原显 5°00′,应 6°00′)
	}
	return `${d}°${m < 10 ? '0' : ''}${m}′`;
}

/** 表行一句话摘要(时间轴悬停提示与 AI「当前动画所指」共用) */
export function rowSummary(row){
	if(!row){
		return '';
	}
	const conv = isConverseRow(row);
	const name = pdPointFullName;
	return `${conv ? '逆向' : '顺向'} ${arcDegreeText(row.arc)} ${name(row.prom)} → ${name(row.sig)}${row.date ? ` · ${row.date}` : ''}`;
}

const ASPECT_NAME = { 0: '合相', 60: '六分相', 90: '四分相', 120: '三分相', 180: '对分相' };

/** 迫星 id → { name 推的是谁, aspect 用哪个相位去碰(没有相位说法的点为 '') } */
export function promissorParts(pid){
	const star = parsePdStarPointId(pid);
	if(star){
		const deg = Number(star.deg) || 0;
		return { name: star.name, aspect: ASPECT_NAME[deg] || `${deg}°` };
	}
	const m = /^([DSN])_(.+)_(\d+)$/.exec(`${pid || ''}`);
	if(m){
		const deg = Number(m[3]);
		return { name: fullCnOf(m[2]), aspect: ASPECT_NAME[deg] || `${deg}°` };
	}
	return { name: pdPointShortName(pid, fullCnOf), aspect: '' };
}

/** 年龄:41 岁 4 个月;不满一岁只说月 */
export function ageText(age){
	if(!Number.isFinite(age) || age < 0){ return ''; }
	const total = Math.floor(age * 12 + 1e-6);
	const y = Math.floor(total / 12);
	const m = total % 12;
	if(y === 0){ return `${Math.max(1, m)} 个月`; }
	return m === 0 ? `${y} 岁` : `${y} 岁 ${m} 个月`;
}

/** 这段弧在天上转了多久(出生后 / 出生前) */
export function skyTimeText(days){
	const min = Math.max(1, Math.round(Math.abs(Number(days) || 0) * 1440));
	const h = Math.floor(min / 60);
	const m = min % 60;
	const before = Number(days) < 0;
	if(h === 0){ return before ? `出生前 ${m} 分钟` : `出生后 ${m} 分钟`; }
	return before ? `出生前 ${h} 小时 ${m} 分` : `出生后 ${h} 小时 ${m} 分`;
}

/** 一次推运拆成几段话:几岁 · 哪一天 · 谁推到谁 · 什么相位(分段给,各语言各自排顺序) */
export function rowStory(row, birthMs){
	if(!row){ return null; }
	const p = promissorParts(row.prom);
	const q = promissorParts(row.sig);
	return {
		age: ageText(rowAgeYears(row, birthMs)),
		date: `${row.date || ''}`.trim().split(/\s+/)[0].replace(/\//g, '-'),
		from: p.name,
		to: q.aspect && q.aspect !== ASPECT_NAME[0] ? pdPointShortName(row.sig, fullCnOf) : q.name,
		aspect: p.aspect,
		converse: isConverseRow(row),
		arc: arcDegreeText(row.arc),
	};
}

/** 换推运方法 / 换算后找回同一次推运:迫星、应星、顺逆都相同;同名多行(同一相位绕天再来)取弧最近的那行。找不到返 -1 */
export function sameDirectionIndex(rows, row){
	if(!row || !Array.isArray(rows)){ return -1; }
	const conv = isConverseRow(row);
	let best = -1;
	let gap = Infinity;
	rows.forEach((r, i)=>{
		if(!r || r.prom !== row.prom || r.sig !== row.sig || isConverseRow(r) !== conv){ return; }
		const d = Math.abs(Number(r.arc) - Number(row.arc));
		if(d < gap){ gap = d; best = i; }
	});
	return best;
}

/** 没选过任何一行时「播放」从哪一次开始:今天之后最近的一次;都过了就第一行 */
export function nextRowIndex(rows, birthMs, nowAge){
	const list = Array.isArray(rows) ? rows : [];
	let best = -1;
	let gap = Infinity;
	list.forEach((r, i)=>{
		const age = rowAgeYears(r, birthMs);
		const d = age - (Number.isFinite(nowAge) ? nowAge : 0);
		if(Number.isFinite(d) && d >= 0 && d < gap){ gap = d; best = i; }
	});
	return best >= 0 ? best : (list.length ? 0 : -1);
}
