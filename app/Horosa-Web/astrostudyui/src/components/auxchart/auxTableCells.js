// 辅盘几张换算盘右栏表格的单元格:行星字形按本色、黄经写成「星座符号 + 度分」。
// 调色板只在渲染时读(函数里现取 AstroColor,不缓存),切明暗跟着重画。
import * as AstroConst from '../../constants/AstroConst';
import * as AstroText from '../../constants/AstroText';
import { XQTable } from '../xq-ui';
import { signElementInk } from '../../utils/signElementInk';
import { isUiEnglish, useUiLongLabels } from '../../utils/uiEnglish';
import { FactorGlyph } from '../germany/GermanyKit';

const norm = (x)=>(((x % 360) + 360) % 360);
const ANGLES = ['Asc', 'Desc', 'MC', 'IC'];
const ink = (id)=>{
	if(ANGLES.indexOf(id) >= 0){ return undefined; }   // 四角写的是字,跟正文同色
	const c = AstroConst.AstroColor || {};
	return c[id] || c.Stroke || 'var(--horosa-text)';
};

export function planetName(id){
	return (AstroText.AstroMsgCN && AstroText.AstroMsgCN[id]) || id;
}

// 右栏的表:全站表格皮,与量化盘同一副内衬;不翻页,跟着右栏一起滚
// 列宽按中文定;日文同一格的字多一半,收一档字号(germany.less)、数字列按比例收窄,省下的让给名目列。
// 名目本身很长的列自己给 ja / en(那一种语言下的宽)
const JA_COL = (w)=>Math.round((w - 12) * 0.86 + 8);
export function LabTable({ columns: given, rows, rowKey, rowClassName }){
	const long = useUiLongLabels();
	const ja = long && !isUiEnglish();
	const columns = given.map(({ ja: jaWidth, en: enWidth, ...c })=>{
		const width = ja ? (jaWidth || (c.width && JA_COL(c.width))) : (long && enWidth);
		return width ? { ...c, width } : c;
	});
	return <XQTable className="xq-ger-table is-static" size="small" columns={columns.map((c)=>({ dataIndex: c.key, ...c }))} dataSource={rows || []} rowKey={rowKey || 'id'} rowClassName={rowClassName} pagination={false} locale={{ emptyText: '还没有数据' }} />;
}

// 点:本色字形 + 名字;四角写字;small = 名字下面的一行小字
export function pointCell(id, small){
	return <span className="xq-ger-cell"><FactorGlyph id={id} tone={ink(id)} />{small ? stackCell(planetName(id), small) : <span>{planetName(id)}</span>}</span>;
}

// 一串点只排字形(悬停看名字);没有就画一道横
export function pointList(list, retro){
	const ids = list || [];
	if(!ids.length){ return <span className="xq-aux-muted">—</span>; }
	return <span className="xq-ger-cell">{ids.map((id, i)=><span key={id} className="xq-ger-cell">{i && retro ? <i className="xq-ger-op">/</i> : null}<FactorGlyph id={id} tone={ink(id)} />{retro && i === ids.length - 1 ? <span title="逆行">℞</span> : null}</span>)}</span>;
}

// 上下两行:上面主要的,下面小一号
export function stackCell(main, small, end){
	return <span className={`xq-aux-stack${end ? ' is-end' : ''}`}>{typeof main === 'string' ? <span>{main}</span> : main}{small ? <small>{small}</small> : null}</span>;
}

// 合相表的行:后端对每一对给甲乙、乙甲两条,这里只留先来的那条(顺序照后端)
export function conjunctionRows(list){
	const seen = new Set();
	return (list || []).filter((row)=>{
		const key = [row.a, row.b].slice().sort().join('+');
		if(seen.has(key)){ return false; }
		seen.add(key);
		return true;
	}).map((row)=>({ ...row, key: `${row.a}-${row.b}` }));
}

// 合相误差:写到第三位小数;0.1° 以内加粗、0.5° 以外转淡(与中点盘的相位表同一判据)
export function orbCell(v){
	const n = Math.abs(Number(v));
	if(v === null || v === undefined || !Number.isFinite(n)){ return '—'; }
	return <span className={`xq-ger-row-sep${n <= 0.1 ? ' is-tight' : (n > 0.5 ? ' is-loose' : ' is-mid')}`}>{n.toFixed(3)}°</span>;
}

// 后端给「座 + 座内度」的行 → 黄经
export function rowLon(row){
	if(Number.isFinite(Number(row.lon))){ return Number(row.lon); }
	const at = AstroConst.LIST_SIGNS.indexOf(row.sign);
	return at < 0 ? NaN : at * 30 + Number(row.signlon);
}

// 度分:16.715 → 16°43′(分四舍五入,进位到 60 时进一度)
export function degMin(value){
	const v = Number(value);
	if(!Number.isFinite(v)){ return '—'; }
	let d = Math.floor(v);
	let m = Math.round((v - d) * 60);
	if(m === 60){ d += 1; m = 0; }
	return `${d}°${String(m).padStart(2, '0')}′`;
}

// 黄经:回归十二座符号 + 座内度分;strong 时数字加粗(变换后那一列)
export function lonCell(lon, strong){
	const v = Number(lon);
	if(!Number.isFinite(v)){ return '—'; }
	const n = norm(v);
	const sign = AstroConst.LIST_SIGNS[Math.floor(n / 30) % 12];
	const title = `${planetName(sign)} · ${n.toFixed(2)}°`;
	return (
		<span className={`xq-ger-cell${strong ? ' is-strong' : ''}`} title={title}>
			<span>{degMin(n % 30)}</span><span className="xq-ger-glyph" style={{ color: signElementInk(sign) }}>{AstroText.AstroMsg[sign]}</span>
		</span>
	);
}

// 星座名 + 度分(不等分黄道 / 银河黄道这类没有符号的分段)
export function segCell(name, deg){
	if(!name){ return '—'; }
	return <span className="xq-ger-cell is-nowrap"><span>{name}</span><span className="xq-aux-num">{degMin(deg)}</span></span>;
}

// 位移:变换后 − 本命,取 −180..180 的最短弧,带正负号
export function shiftCell(from, to){
	const a = Number(from);
	const b = Number(to);
	if(!Number.isFinite(a) || !Number.isFinite(b)){ return '—'; }
	const d = ((b - a + 540) % 360) - 180;
	if(Math.abs(d) < 0.005){ return <span className="xq-aux-muted">不动</span>; }
	if(180 - Math.abs(d) < 0.005){ return <span className="xq-aux-muted">对冲 180°</span>; }
	return <span className="xq-aux-num">{`${d > 0 ? '+' : '−'}${Math.abs(d).toFixed(2)}°`}</span>;
}

// 分组:七政与三王星 / 小行星与虚点 / 四轴。每组第一行上沿加重一道线
const MAJOR = ['Sun', 'Moon', 'Mercury', 'Venus', 'Mars', 'Jupiter', 'Saturn', 'Uranus', 'Neptune', 'Pluto'];
export function pointGroup(id){
	if(ANGLES.indexOf(id) >= 0){ return 'angles'; }
	return MAJOR.indexOf(id) >= 0 ? 'major' : 'minor';
}
export function groupRowClass(rows){
	return (row, idx)=>(idx > 0 && rows[idx - 1] && pointGroup(rows[idx - 1].id) !== pointGroup(row.id) ? 'is-group' : '');
}
