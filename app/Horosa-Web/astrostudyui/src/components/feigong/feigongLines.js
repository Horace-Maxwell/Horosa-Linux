// 飞宫小奇门右栏的各行。简体 / 繁体照旧连写成一句;英文 / 日文界面把一行拆成几段各自成节点,逐段译 ——
// 单字(干支、门、建除)与「宫·神·星·门」这类拼句连写时对不上译表,会整行留着中文。
import React from 'react';
import { isUiEnglish, isUiLongLabels, useUiScriptMode } from '../../utils/uiEnglish';
import { hansShown } from '../../utils/hansDisplay';
import { GONG_GUA, BA_MEN_JI_XIONG } from './core/feigongConst';

export const FEIGONG_WORDS = 'feigong jianchu cnyibu';

// 一段一个节点,段间用分隔号
export function Bits({ list, sep }){
	const gap = sep || (isUiEnglish() ? ' · ' : '·');
	return list.filter((x)=>x !== null && x !== undefined && x !== '').map((x, i)=>(
		<React.Fragment key={i}>{i ? gap : null}<span>{typeof x === 'string' ? hansShown(x) : x}</span></React.Fragment>
	));
}
const palace = (g)=>(GONG_GUA[g] ? `${g} ${GONG_GUA[g]}宫` : '中宫');

// 行名:「日支未」「正月·建寅」「主宫3门」
export function LineName({ plain, list, sep = ' ' }){
	useUiScriptMode();
	return isUiLongLabels() ? <Bits list={list} sep={sep} /> : <>{plain}</>;
}

// 主客落宫:「癸 落 3 宫(震)」
export function SeatLine({ word, gong }){
	useUiScriptMode();
	return isUiLongLabels() ? <Bits list={[word, palace(gong)]} /> : <>{`${word} 落 ${gong} 宫(${GONG_GUA[gong] || '中'})`}</>;
}

// 宫面:「门生 干辛 | 子·玉堂·破」
export function PalaceLine({ gd }){
	useUiScriptMode();
	const gan = gd.gan || [];
	if(!isUiLongLabels()){ return <>{`门${gd.men || '—'} 干${gan.join('') || '—'} | ${gd.zhis.map((z)=>`${z.zhi}·${z.shen}·${z.xing}`).join(' ')}`}</>; }
	return (
		<>
			<Bits list={[gd.men ? `${gd.men}门` : '—', ...(gan.length ? gan : ['—'])]} />
			{gd.zhis.map((z)=><div key={z.zhi}><Bits list={[z.zhi, z.shen, z.xing]} /></div>)}
		</>
	);
}

// 命宫:「3(震) · 调整数 23 · 值五宫看戊转己」
export function LifeLine({ mg }){
	useUiScriptMode();
	const via = mg.zhiWu && mg.via ? mg.via : null;
	if(!isUiLongLabels()){ return <>{`${mg.gong}(${GONG_GUA[mg.gong] || '中'}) · 调整数 ${mg.adjusted}${via ? ` · 值五宫看${via.join('转')}` : ''}`}</>; }
	return <Bits list={[palace(mg.gong), <Bits key="n" sep=" " list={['调整数', `${mg.adjusted}`]} />, via ? <><Bits sep=" " list={['值五宫看']} />{' '}<Bits sep=" → " list={via} /></> : null]} />;
}

// 流年一格的下半:「天刑·除·惊门」
export function YearStars({ y }){
	useUiScriptMode();
	return isUiLongLabels() ? <Bits list={[y.shen, y.xing, `${y.men}门`]} /> : <>{`${y.shen}·${y.xing}·${y.men}门`}</>;
}

// 流月:「8宫 · 玄武·成·伤门 · 月对命宫：生我(大吉)」
export function MonthLine({ ly, rel, sunyi }){
	useUiScriptMode();
	if(!isUiLongLabels()){ return <>{`${ly.gong}宫 · ${ly.shen}·${ly.xing}·${ly.men}门${rel ? ` · 月对命宫：${rel}${sunyi ? `(${sunyi})` : ''}` : ''}`}</>; }
	return (
		<>
			<Bits list={[palace(ly.gong), ly.shen, ly.xing, `${ly.men}门`]} />
			{rel ? <div><Bits sep=" " list={['月对命宫', rel, sunyi ? <>(<span>{sunyi}</span>)</> : null]} /></div> : null}
		</>
	);
}

// 断语:「天刑(凶)：……」「除·青龙:……」「惊(凶)：……」
export function SayingLine({ name, tag, alias, text, colon = '：' }){
	useUiScriptMode();
	const plain = `${name}${tag !== undefined ? `(${tag || ''})` : ''}${alias ? `·${alias}` : ''}${colon}${text || ''}`;
	if(!isUiLongLabels()){ return <>{hansShown(plain)}</>; }
	return (
		<>
			<Bits list={[name, alias]} />{tag ? <>{isUiEnglish() ? ' ' : null}(<span>{tag}</span>)</> : null}{isUiEnglish() ? ': ' : '：'}<span>{text}</span>
		</>
	);
}
export const gateSaying = (men, duan)=>({ name: isUiLongLabels() ? `${men}门` : men, tag: BA_MEN_JI_XIONG[men] || '', text: (duan || {}).ti || '' });

// 应期:「中宫乙庚 → 冲；中宫二干余合化对，……；日支未，冲位丑(……)、合位午(……)」
const DUE_SAY = { 定时: '合，为定时，主缓成、合则事就', 驿马: '为驿马，主动、应于千里之外', 冲: '主冲动，取地支冲位应期' };
export function DueLine({ yq }){
	useUiScriptMode();
	if(!isUiLongLabels()){ return <>{`中宫${yq.zhongGong.join('')} → ${yq.shi}${yq.yiMa ? '(驿马·动)' : yq.dingShi ? '(定时·合)' : ''}；${yq.note}`}</>; }
	return (
		<>
			<div><Bits sep=" " list={['中宫', ...yq.zhongGong]} />{isUiEnglish() ? ': ' : '：'}<span>{DUE_SAY[yq.shi]}</span></div>
			{yq.chongZhi ? <div><Bits sep=" " list={['冲位', yq.chongZhi]} />{isUiEnglish() ? ' (' : '（'}<span>冲事不吉/凶事减凶</span>{isUiEnglish() ? ')' : '）'}</div> : null}
			{yq.heZhi ? <div><Bits sep=" " list={['合位', yq.heZhi]} />{isUiEnglish() ? ' (' : '（'}<span>合则缓、主成</span>{isUiEnglish() ? ')' : '）'}</div> : null}
		</>
	);
}

// 按所问事项点出该看哪一神 / 星
export function TopicFocus({ kind, word }){
	useUiScriptMode();
	if(!word){ return null; }
	const name = kind === 'shen' ? '重点看原神' : '重点看天星';
	return isUiLongLabels() ? <>{isUiEnglish() ? ' (' : '（'}<span>{name}</span> <span>{word}</span>{isUiEnglish() ? ')' : '）'}</> : <>{`（${name} ${word}）`}</>;
}
