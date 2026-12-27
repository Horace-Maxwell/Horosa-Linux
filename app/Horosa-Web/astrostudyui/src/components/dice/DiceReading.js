// 骰子的结果:三颗并排写大,下面逐颗写出意思(文字与盘上悬停的释义同一份)。
import React from 'react';
import * as AstroText from '../../constants/AstroText';
import { toDisplayScript } from '../../utils/scriptMode';
import { isUiPhraseMode, useUiScriptMode, userNameClass } from '../../utils/uiEnglish';
import { buildMeaningTipByCategory } from '../astro/AstroMeaningData';
import { Card, FactorGlyph } from '../germany/GermanyKit';
import './dice.less';

// 英文 / 日文档整行换译文(拆成粗体与正文之后就对不上整行了),与悬停释义同一分区
const shown = (line)=>(isUiPhraseMode() ? toDisplayScript(line, 'astromeaning') : line);
const nameOf = (id)=>(AstroText.AstroMsgCN && AstroText.AstroMsgCN[id]) || (AstroText.AstroTxtMsg && AstroText.AstroTxtMsg[id]) || id;

function bold(text){
	return `${text}`.split(/(\*\*[^*]+\*\*)/g).filter(Boolean).map((part, i)=>(/^\*\*/.test(part) ? <b key={i}>{part.slice(2, -2)}</b> : part));
}

export function Meaning({ tip }){
	useUiScriptMode();   // 切任一档都重画:这里自己按档换字
	if(!tip){ return null; }
	const lines = (tip.tips || []).map((t)=>shown(`${t || ''}`).trim()).filter((t)=>t && t !== '==');
	return (
		<div className="xq-dice-meaning">
			{lines.map((t, i)=>(/^#+\s/.test(t)
				? <h4 key={i}>{t.replace(/^#+\s*/, '').replace(/^\*\*(.*)\*\*$/, '$1')}</h4>
				: <p key={i}>{bold(t)}</p>))}
		</div>
	);
}

// 还没掷:三格照样摆着,只是空的
export function DiceBlank(){
	return (
		<Card title="骰子结果">
			<div className="xq-dice-faces is-blank">
				{['行星', '星座', '宫位'].map((name)=>(
					<div key={name}>
						<span className="xq-dice-number">—</span>
						<strong>{name}</strong>
					</div>
				))}
			</div>
		</Card>
	);
}

export default function DiceReading({ text, at, planet, sign, house }){
	useUiScriptMode();
	const houseId = `House${Number(house) + 1}`;
	const faces = [
		{ key: 'planet', id: planet, face: <FactorGlyph id={planet} /> },
		{ key: 'sign', id: sign, face: <FactorGlyph id={sign} /> },
		{ key: 'house', id: houseId, face: <span className="xq-dice-number">{Number(house) + 1}</span> },
	];
	return (
		<>
			<Card title="骰子结果">
				{text ? <p className={`xq-dice-question ${userNameClass(text) || ''}`.trim()}>{text}</p> : null}
				<div className="xq-dice-faces">
					{faces.map((f)=>(
						<div key={f.key}>
							{f.face}
							<strong>{nameOf(f.id)}</strong>
						</div>
					))}
				</div>
				{at ? <p className="xq-dice-at"><span>起盘时间</span><span>{at}</span></p> : null}
			</Card>
			{faces.map((f)=>{
				const tip = buildMeaningTipByCategory(f.key, f.id);
				return tip ? <Card key={f.key} title={shown(tip.title || nameOf(f.id)).replace(/[：:]\s*$/, '')}><Meaning tip={tip} /></Card> : null;
			})}
		</>
	);
}
