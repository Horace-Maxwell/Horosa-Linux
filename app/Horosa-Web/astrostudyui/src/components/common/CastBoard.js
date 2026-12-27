// 还没起课时中栏的空盘:照这一法本来的盘式把格子与宫名画出来,结果起出来后落在同样的位置。只有线与字,不带数据。
// 用 svg 画:宽窄高矮都按中栏自己缩放,不用量尺寸。
import React from 'react';
import { isUiEnglish, useUiLongLabels } from '../../utils/uiEnglish';

const T = ({ x, y, cls, children })=><text x={x} y={y} className={cls} textAnchor="middle" dominantBaseline="central">{children}</text>;
const Cell = ({ x, y, w, h })=><rect x={x} y={y} width={w} height={h} className="horosa-cast-line" />;

// 六壬:十二支围一圈,中间留空
const ZHI_AT = { 巳: [0, 0], 午: [1, 0], 未: [2, 0], 申: [3, 0], 酉: [3, 1], 戌: [3, 2], 亥: [3, 3], 子: [2, 3], 丑: [1, 3], 寅: [0, 3], 卯: [0, 2], 辰: [0, 1] };
function Zhi12(){
	return <>{Object.keys(ZHI_AT).map((z)=>{ const [c, r] = ZHI_AT[z]; return <g key={z}><Cell x={c * 150} y={r * 150} w={150} h={150} /><T x={c * 150 + 75} y={r * 150 + 75} cls="horosa-cast-name">{z}</T></g>; })}</>;
}

const GONG = [['巽', '四'], ['离', '九'], ['坤', '二'], ['震', '三'], ['中', '五'], ['兑', '七'], ['艮', '八'], ['坎', '一'], ['乾', '六']];
function Gong9({ x0 = 0, y0 = 0, size = 600 }){
	const u = size / 3;
	return (
		<>{GONG.map(([g, n], i)=>{
			const x = x0 + (i % 3) * u;
			const y = y0 + Math.floor(i / 3) * u;
			return (
				<g key={g}>
					<Cell x={x} y={y} w={u} h={u} />
					{g === '中' ? null : <><T x={x + u / 2} y={y + u / 2 - 12} cls="horosa-cast-name">{g}</T><T x={x + u / 2} y={y + u / 2 + 24} cls="horosa-cast-sub">{n}</T></>}
				</g>
			);
		})}</>
	);
}
// 三式:九宫外再围一圈十二支
const RING = { 巳: [1, 0], 午: [2, 0], 未: [3, 0], 申: [4, 1], 酉: [4, 2], 戌: [4, 3], 亥: [3, 4], 子: [2, 4], 丑: [1, 4], 寅: [0, 3], 卯: [0, 2], 辰: [0, 1] };
function GongZhi(){
	const b = 66;
	const u = (600 - b * 2) / 3;
	const at = (k)=>(k === 0 ? 0 : (k === 4 ? 600 - b : b + (k - 1) * u));
	const len = (k)=>(k === 0 || k === 4 ? b : u);
	return (
		<>
			<Cell x={0} y={0} w={600} h={600} />
			{Object.keys(RING).map((z)=>{ const [c, r] = RING[z]; return <g key={z}><Cell x={at(c)} y={at(r)} w={len(c)} h={len(r)} /><T x={at(c) + len(c) / 2} y={at(r) + len(r) / 2} cls="horosa-cast-sub">{z}</T></g>; })}
			<Gong9 x0={b} y0={b} size={600 - b * 2} />
		</>
	);
}
// 小六壬:六宫顺时针,中间一行留给按钮
const LIU = [['大安', 0, 0], ['留连', 1, 0], ['速喜', 2, 0], ['赤口', 2, 1], ['小吉', 1, 1], ['空亡', 0, 1]];
function Gong6(){
	return <>{LIU.map(([n, c, r])=><g key={n}><Cell x={c * 200} y={r * 400} w={200} h={200} /><T x={c * 200 + 100} y={r * 400 + 100} cls="horosa-cast-name">{n}</T></g>)}<Cell x={0} y={200} w={600} h={200} /></>;
}
// 一排空卦:每卦六条爻位
function Guas({ names }){
	const u = 600 / names.length;
	const w = Math.min(112, u - 26);
	return (
		<g data-horosa-i18n={names.length > 4 ? 'castguas cnyibu' : undefined}>{names.map((n, i)=>{
			const cx = u * (i + 0.5);
			return (
				<g key={n}>
					<T x={cx} y={26} cls="horosa-cast-sub">{n}</T>
					{Array.from({ length: 6 }, (_, k)=><rect key={k} x={cx - w / 2} y={62 + k * 34} width={w} height={14} rx={2} className="horosa-cast-yao" />)}
				</g>
			);
		})}</g>
	);
}
// 地占盾图:四母四女 → 四甥 → 两证 → 判官
const SHIELD = [['女', '女', '女', '女', '母', '母', '母', '母'], ['甥', '甥', '甥', '甥'], ['左证', '右证'], ['判官']];   // 译名在分区 castshield
function Shield(){
	return (
		<g data-horosa-i18n="castshield geomancy" data-horosa-prose>{SHIELD.map((row, r)=>{
			const u = 600 / row.length;
			return row.map((n, c)=><g key={`${r}-${c}`}><Cell x={c * u} y={r * 96} w={u} h={96} /><T x={c * u + u / 2} y={r * 96 + 48} cls="horosa-cast-sub">{n}</T></g>);
		})}</g>
	);
}

// 六爻装卦表:五列六行,上爻在上
const YAO_COLS = [['六神', 60], ['伏神', 160], ['本卦', 300], ['世应', 430], ['变卦', 530]];
function LiuYao(){
	const en = useUiLongLabels() && isUiEnglish();   // 英文「Changed Hexagram」长:世应一列往左让一点,两个表头不挨着
	return (
		<>
			{YAO_COLS.map(([n, x])=><T key={n} x={en && n === '世应' ? 414 : x} y={20} cls="horosa-cast-sub">{n}</T>)}
			<path className="horosa-cast-line" d="M0 42H600" />
			{['上爻', '五爻', '四爻', '三爻', '二爻', '初爻'].map((n, i)=>{
				const y = 74 + i * 56;
				return (
					<g key={n}>
						<T x={218} y={y} cls="horosa-cast-sub">{n}</T>
						<rect x={250} y={y - 8} width={130} height={16} rx={2} className="horosa-cast-yao" />
						<rect x={480} y={y - 8} width={100} height={16} rx={2} className="horosa-cast-yao" />
						<path className="horosa-cast-rule" d={`M0 ${y + 28}H600`} />
					</g>
				);
			})}
		</>
	);
}

// [画法, 高, 按钮放在盘中间的空处(否则放盘下面)]
const BOARDS = {
	zhi12: [Zhi12, 600, true],
	gong9: [Gong9, 600, true],
	gongzhi: [GongZhi, 600, true],
	gong6: [Gong6, 600, true],
	shield: [Shield, 384, false],
	guice: [()=><Guas names={['本卦', '互卦', '变卦', '错卦', '综卦']} />, 260, false],
	liuyao: [LiuYao, 384, false],
	meihua: [()=><Guas names={['本卦', '互卦', '变卦']} />, 260, false],
};

export default function CastBoard({ board, title, error, children }){
	const [Draw, h, inside] = BOARDS[board] || BOARDS.gong9;
	return (
		<div className={`horosa-cast-start is-${board}${inside ? ' is-inside' : ''}`}>
			<h2 className="horosa-cast-title">{title}</h2>
			<div className="horosa-cast-plate">
				<svg className="horosa-plain-text-board" viewBox={`-2 -2 604 ${h + 4}`} preserveAspectRatio="xMidYMid meet" aria-hidden="true" focusable="false"><Draw /></svg>
				<div className="horosa-cast-acts">
					{error ? <p className="xq-hall-error" role="alert">{error}</p> : null}
					{children}
				</div>
			</div>
		</div>
	);
}
