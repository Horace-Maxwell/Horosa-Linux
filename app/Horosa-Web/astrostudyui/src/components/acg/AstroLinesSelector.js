// 占星地图 · 选哪些线:一颗星一行,四列是它的四条角线。点星名整行勾 / 取消,点列名整列勾 / 取消。
import { memo } from 'react';
import * as AstroConst from '../../constants/AstroConst';
import { ACG_ANGLE_CN, bodyName } from '../../utils/acgLineModel';
import { AstroLines, AsteroidLines, getAllLines, getPlanetLines } from './AcgHelper';
import { useAcgInk } from './acgInk';
import { Glyph } from './acgMarks';
import { XQButton, XQCheckItem, XQToolbar } from '../xq-ui';

const COLUMNS = [[AstroConst.ASC, 'asc'], [AstroConst.DESC, 'desc'], [AstroConst.MC, 'mc'], [AstroConst.IC, 'ic']];

function AstroLinesSelector({ value, onChange }){
	const on = new Set(Array.isArray(value) ? value : []), ink = useAcgInk();
	const send = (list)=>{ if(onChange){ onChange(list); } };
	// 这一组都勾着 → 全取消;否则全勾上。其余原样
	const flip = (group)=>{ const all = group.every((x)=>on.has(x)), rest = Array.from(on).filter((x)=>!group.includes(x)); send(all ? rest : rest.concat(group)); };
	const table = (bodies)=>(
		<div className="acg-picks">
			<div className="acg-picks-row is-head">
				<span />
				{COLUMNS.map(([k, a])=><button key={k} type="button" onClick={()=>flip(bodies.map((b)=>`${b}:${k}`))}><Glyph of={k} /><span>{ACG_ANGLE_CN[a]}</span></button>)}
			</div>
			{bodies.map((b)=>(
				<div key={b} className="acg-picks-row">
					<button type="button" onClick={()=>flip(COLUMNS.map(([k])=>`${b}:${k}`))}>
						<Glyph of={b} color={ink.line[b]} />
						<span style={{ color: ink.text[b] }}>{bodyName(b)}</span>
					</button>
					{COLUMNS.map(([k, a])=><XQCheckItem key={k} checked={on.has(`${b}:${k}`)} aria-label={`${bodyName(b)} ${ACG_ANGLE_CN[a]}`} onClick={()=>flip([`${b}:${k}`])}><Glyph of="Asp0" color={ink.line[b]} /><Glyph of={k} color={ink.line[b]} /></XQCheckItem>)}
				</div>
			))}
		</div>
	);
	return (
		<div className="horosa-selector-drawer horosa-acg-lines-selector">
			<XQToolbar className="horosa-acg-lines-toolbar">
				<XQButton size="small" onClick={()=>send(getAllLines())}>全选</XQButton>
				<XQButton size="small" onClick={()=>send(getPlanetLines())}>只看十大行星</XQButton>
				<XQButton size="small" onClick={()=>send([])}>全部清除</XQButton>
			</XQToolbar>
			{table(AstroLines)}
			<div className="xq-setting-subtitle xq-setting-subtitle-ruled">小行星（勾选即启用）</div>
			{table(AsteroidLines)}
		</div>
	);
}

// 抽屉收着时页面每重画一次不跟着重画这八十格
export default memo(AstroLinesSelector);
