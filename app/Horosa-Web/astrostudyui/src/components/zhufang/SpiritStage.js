// 灵名字母中栏:五个要点各得一字,按希伯来文从右往左排成一行;下面是二十二字母表,再下面是宫头主星的五字。
import React from 'react';
import { SPIRIT_POINT_CN } from '../../utils/zhufangArts';
import { SCRIPT_KEEP_CLASS } from '../../utils/scriptMode';
import { useUiScriptMode } from '../../utils/uiEnglish';
import useBoxWidth from '../../utils/useBoxWidth';
import { LETTERS } from './zhufangText';

export const PLANET_CN = { Sun: '太阳', Moon: '月亮', Mercury: '水星', Venus: '金星', Mars: '火星', Jupiter: '木星', Saturn: '土星' };
const SIGNS = ['白羊', '金牛', '双子', '巨蟹', '狮子', '处女', '天秤', '天蝎', '射手', '摩羯', '水瓶', '双鱼'];
// 日文的星座名都带「座」字(双子座),中文、英文界面用短名
export function lonParts(lon, ja){
	if(lon === null || lon === undefined || !Number.isFinite(Number(lon))){ return { sign: '—', deg: '' }; }
	const v = ((Number(lon) % 360) + 360) % 360; return { sign: `${SIGNS[Math.floor(v / 30)]}${ja ? '座' : ''}`, deg: `${(v % 30).toFixed(1)}°` };
}
export const letterOf = (l)=>(l && l.index ? LETTERS[l.index - 1] : null);
// 宫头主星的几行:所选四宫之外再加第十一宫;所选里已经有它就不重复列
export const houseRows = (sn)=>(sn.quadrantRows.some((r)=>Number(r.house) === 11) ? sn.quadrantRows : [...sn.quadrantRows, { ...sn.eleventh, house: 11, extra: true }]);
export function Glyph({ children, className = '' }){ return <span className={`zfx-heb ${SCRIPT_KEEP_CLASS} ${className}`.trim()} lang="he" dir="rtl">{children}</span>; }

export default function SpiritStage({ sn, pick, onPick }){
	const [box, w] = useBoxWidth();
	const ja = useUiScriptMode() === 'ja';
	const five = sn.ibnEzra;
	const used = {};
	five.forEach((r)=>{ if(r.letter){ (used[r.letter.index] = used[r.letter.index] || []).push(SPIRIT_POINT_CN[r.id] || r.id); } });
	return (
		<div className={`zfx-spirit${w && w < 640 ? ' is-narrow' : ''}${w && w < 480 ? ' is-tight' : ''}`} ref={box}>
			<div className="zfx-spirit-word" role="group" aria-label="五要点字母">
				{five.map((r)=>{
					const l = letterOf(r.letter);
					const pos = lonParts(r.lon, ja);
					return (
						<button type="button" key={r.id} className="zfx-letter" aria-pressed={!!l && pick === r.letter.index} disabled={!l} onClick={()=>onPick(pick === r.letter.index ? 0 : r.letter.index)}>
							<Glyph>{l ? l[0] : '—'}</Glyph>
							<span className="zfx-letter-name">{l ? l[1] : '—'}</span>
							<span className="zfx-letter-from">{SPIRIT_POINT_CN[r.id] || r.id}</span>
							<span className="zfx-letter-pos"><span>{pos.sign}</span> <span>{pos.deg}</span></span>
						</button>
					);
				})}
			</div>
			<div className="zfx-abc-title">二十二字母，从右往左数</div>
			<div className="zfx-abc" role="group" aria-label="二十二字母">
				{LETTERS.map((l, i)=>(
					<button type="button" key={l[0]} className={used[i + 1] ? 'zfx-abc-cell is-used' : 'zfx-abc-cell'} aria-pressed={pick === i + 1} aria-label={l[1]} onClick={()=>onPick(pick === i + 1 ? 0 : i + 1)}>
						<Glyph>{l[0]}</Glyph><span>{i + 1}</span>
					</button>
				))}
			</div>
			<div className="zfx-abc-title">宫头那一度由谁作主，就取它落处的字</div>
			<div className="zfx-houses">
				{houseRows(sn).map((r)=>{
					const l = letterOf(r.letter);
					return (
						<button type="button" key={`${r.house}-${r.extra ? 'x' : ''}`} className={r.extra ? 'zfx-house is-extra' : 'zfx-house'} aria-pressed={!!l && pick === r.letter.index} disabled={!l} onClick={()=>onPick(pick === r.letter.index ? 0 : r.letter.index)}>
							<Glyph>{l ? l[0] : '—'}</Glyph>
							<span className="zfx-house-no">{`第 ${r.house} 宫`}</span>
							<span className="zfx-house-lord">{PLANET_CN[r.almuten] || r.almuten}</span>
							<span className="zfx-house-score">{`${r.score} 分`}</span>
						</button>
					);
				})}
			</div>
		</div>
	);
}
