// 左栏「起卦」里要填东西的几种六爻起法:自己摇的钱(字/背,吃 coinFace 口径)、逐爻四态、米卦、掷骰、两个字的画数、两次声音、只看方位。
// 一次只画 method 那一种;一直挂着,换起法、换盘式都不丢已经填的。统一出口 onCast({ lines:[6 个 0/1 初→上], moving:[1-6], cast })。
// 另附寻物方位小盘(先天八卦双向量)。
import React, { Component } from 'react';
import { message } from 'antd';

import { XQButton as Button, XQInputNumber as InputNumber, XQSelect as Select, XQSideNote } from '../xq-ui';
import { Gua8 } from '../gua/GuaConst';
import { isUiLongLabels, useUiScriptMode } from '../../utils/uiEnglish';
import { PAD_STEPS } from './main/castSteps';

const { Option } = Select;
const YAO_WORD = ['初', '二', '三', '四', '五', '上'];
const YAO_FROM_TOP = [5, 4, 3, 2, 1, 0];   // 卦从下往上画,录入也按这个次序摆:上爻在最上
const C = { muted: 'var(--horosa-astro-muted, #928b82)', accent: 'var(--horosa-accent, #e7bd75)', line: 'var(--horosa-astro-line, rgba(215,173,105,0.18))' };

// 一掷是老少阴阳哪一种(兼容 coinFace 镜像);单、拆、重、交是它们摇卦时的叫法
function tossName(backs, face){
	const y = coinTossToYao(backs, face);
	if(y.change){ return y.value === 1 ? { rel: '重', yy: '老阳', mark: '○', dong: true } : { rel: '交', yy: '老阴', mark: '×', dong: true }; }
	return y.value === 1 ? { rel: '单', yy: '少阳', mark: '丶', dong: false } : { rel: '拆', yy: '少阴', mark: '--', dong: false };
}

// 三钱一掷:backs=背面数(0-3);face='standard' 背为阳 /'alt' 字为阳
export function coinTossToYao(backs, face){
	const b = face === 'alt' ? 3 - backs : backs; // alt=字为阳:等价镜像
	if(b === 3){ return { value: 1, change: true }; }  // 三背=重=老阳
	if(b === 0){ return { value: 0, change: true } ; } // 三字=交=老阴
	if(b === 1){ return { value: 1, change: false }; } // 一背两字=单=少阳
	return { value: 0, change: false };                // 两背一字=拆=少阴
}
// 米卦/报数通用:上卦数%8(0作8)、下卦数%8、动爻数%6(0作6)
export function numsToGua(nUp, nDown, nMove){
	const g = (n) => ((n - 1) % 8 + 8) % 8; // 1-8 → Gua8 下标(乾1..坤8 即 Gua8 顺序)
	const up = Gua8[g(nUp === 0 ? 8 : nUp)];
	const down = Gua8[g(nDown === 0 ? 8 : nDown)];
	const move = ((nMove - 1) % 6 + 6) % 6 + 1;
	return { lines: [...down.value, ...up.value], moving: [move] };
}
// 先天卦数:乾1兑2离3震4巽5坎6艮7坤8(=Gua8 顺序);方位外应:后天八方→取象成卦
export const FANGWEI = [{ k: '北', g: 5 }, { k: '东北', g: 6 }, { k: '东', g: 3 }, { k: '东南', g: 4 }, { k: '南', g: 2 }, { k: '西南', g: 7 }, { k: '西', g: 1 }, { k: '西北', g: 0 }];
// 方位外应成卦(页面「方位」按钮与 AI 起卦同一份):方位取先天卦为上卦,上卦数 + 时辰数取下卦,(卦数 + 时辰数) 取动爻
export function fangweiToGua(fangIdx, hourNum){
	const g = FANGWEI[fangIdx] ? FANGWEI[fangIdx].g : 0;
	const h = Number(hourNum) || 0;
	const up = Gua8[g], down = Gua8[(g + h) % 8];
	const move = ((g + 1 + h - 1) % 6) + 1;
	return { lines: [...down.value, ...up.value], moving: [move] };
}
// 单数字起卦(六爻页「数字起卦」与 AI 起卦同一份):数位对半,前半数位和取上卦、后半取下卦(余 0 作坤),
// 动爻 = (两半之和 + addend) 取 6 余(余 0 作上爻);addend:加时辰 = 时辰序数(子 1 … 亥 12),只取总和 = 0
export function singleNumberGua(numStr, addend){
	const nstr = `${numStr == null ? '' : numStr}`.replace(/\D/g, '');
	if(!nstr){ return null; }
	const pos = Math.floor(nstr.length / 2);
	let upcnt = 0; let downcnt = 0;
	for(let i = 0; i < pos; i++){ upcnt += Number(nstr.charAt(i)); }
	for(let i = pos; i < nstr.length; i++){ downcnt += Number(nstr.charAt(i)); }
	let up = upcnt % 8 - 1; up = up < 0 ? 7 : up;
	let down = downcnt % 8 - 1; down = down < 0 ? 7 : down;
	const dong = upcnt + downcnt;
	let idx = (dong + (Number(addend) || 0)) % 6 - 1; idx = idx < 0 ? 5 : idx;
	return { up, down, dongIdx: idx, upSum: upcnt, downSum: downcnt, lines: [...Gua8[down].value, ...Gua8[up].value], moving: [idx + 1] };
}

export default class LiuYaoCastPad extends Component{
	constructor(props){
		super(props);
		// 手动录入默认爻态:少阳(默认=现状)/少阴 —— 逐掷录入(背面数 1↔2)与逐爻四态(7↔8)同步按档。
		const yin = props.defaultYaoState === 'shaoyin';
		// 逐掷录入的「背面数」按 coinFace 口径取:standard 少阳=1背/少阴=2背;alt(字为阳)镜像 → 少阳=2背/少阴=1背。
		// 此前恒按 standard 取,「字为阳」口径下初始六行显示与默认爻态阴阳反。
		const mirror = props.coinFace === 'alt';
		const backsOf = (isYin) => (isYin ? (mirror ? 1 : 2) : (mirror ? 2 : 1));
		this.state = {
			tosses: [0, 1, 2, 3, 4, 5].map(() => backsOf(yin)), // 每爻背面数(0-3),初→上
			// 先放一组数,改成自己数出来、掷出来的;清空了没补上不起卦
			mi1: 8, mi2: 8, mi3: 6,
			dice1: 1, dice2: 1, dice3: 6,
			fourState: yin ? [8, 8, 8, 8, 8, 8] : [7, 7, 7, 7, 7, 7], // 逐爻四态:6老阴7少阳8少阴9老阳
			zi1: '', zi2: '',
			fangwei: 0, hourNum: '',   // 时辰数空着 = 起卦时间的时辰(props.hourNo)
			sound1: 1, sound2: 1, // 声音起卦:闻声数(上卦/下卦)
		};
	}
	// 切换字/背口径时镜像已录背面数(3−b),使各行阴阳/动静显示不变。
	componentDidUpdate(prevProps){
		if(prevProps.coinFace !== this.props.coinFace && (prevProps.coinFace === 'alt') !== (this.props.coinFace === 'alt')){
			this.setState((st) => ({ tosses: (st.tosses || []).map((b) => 3 - b) }));
		}
	}
	// cast = 起法与演算,随卦存(见 gua/meihua/castBy.castInfo)
	emit(lines, moving, cast){
		if(this.props.onCast){ this.props.onCast({ lines, moving, cast }); }
	}
	castCoins = () => {
		const face = this.props.coinFace || 'standard';
		const lines = [], moving = [];
		this.state.tosses.forEach((b, i) => {
			const y = coinTossToYao(b, face);
			lines.push(y.value);
			if(y.change){ moving.push(i + 1); }
		});
		this.emit(lines, moving, { fa: 'toss' });
	};
	// 几个数都填了才返回;缺了提醒一句
	filled(...keys){
		const list = keys.map((k)=>Number(this.state[k]));
		if(list.every((n)=>n > 0)){ return list; }
		message.warning('先把几个数都填上');
		return null;
	}
	castMi = () => {
		const ns = this.filled('mi1', 'mi2', 'mi3');
		if(!ns){ return; }
		const [mi1, mi2, mi3] = ns;
		const r = numsToGua(mi1, mi2, mi3);
		this.emit(r.lines, r.moving, { fa: 'mi', steps: PAD_STEPS.mi(mi1, mi2, mi3, r.moving[0]) });
	};
	castDice = () => {
		const ns = this.filled('dice1', 'dice2', 'dice3');
		if(!ns){ return; }
		const [dice1, dice2, dice3] = ns;
		const r = numsToGua(dice1, dice2, dice1 + dice2 + dice3);
		this.emit(r.lines, r.moving, { fa: 'dice', steps: PAD_STEPS.dice(dice1, dice2, dice3, r.moving[0]) });
	};
	castFour = () => {
		const lines = [], moving = [];
		this.state.fourState.forEach((v, i) => {
			lines.push(v === 7 || v === 9 ? 1 : 0);
			if(v === 6 || v === 9){ moving.push(i + 1); }
		});
		this.emit(lines, moving, { fa: 'four' });
	};
	castZi = () => {
		const ns = this.filled('zi1', 'zi2');
		if(!ns){ return; }
		const [n1, n2] = ns;
		const r = numsToGua(n1, n2, n1 + n2);
		this.emit(r.lines, r.moving, { fa: 'cezi', steps: PAD_STEPS.cezi(n1, n2, r.moving[0]) });
	};
	castFang = () => {
		const { fangwei } = this.state;
		const h = Number(this.state.hourNum) || Number(this.props.hourNo) || 0;
		if(!h){ message.warning('先填上时辰数'); return; }
		const r = fangweiToGua(fangwei, h);
		const n = FANGWEI[fangwei].g + 1;
		this.emit(r.lines, r.moving, { fa: 'fangwei', steps: PAD_STEPS.fangwei(FANGWEI[fangwei].k, n, h, r.moving[0]) });
	};
	castSound = () => {
		const ns = this.filled('sound1', 'sound2');
		if(!ns){ return; }
		const [n1, n2] = ns;
		const r = numsToGua(n1, n2, n1 + n2);
		this.emit(r.lines, r.moving, { fa: 'sound', steps: PAD_STEPS.sound(n1, n2, r.moving[0]) });
	};
	form(note, body, cast){
		return (
			<form className="gzp-form" onSubmit={(e) => { e.preventDefault(); cast(); }}>
				<XQSideNote>{note}</XQSideNote>
				{body}
				<Button htmlType="submit" type="primary" className="gzp-act">起卦</Button>
			</form>
		);
	}
	num(key, label, more){
		return <InputNumber min={1} aria-label={label} placeholder={label} value={this.state[key] || undefined} onChange={(v) => this.setState({ [key]: v || '' })} {...more} />;
	}
	// 名字在上、数字框在下:几个数并排时看得出哪个是哪个
	field(key, label, more){
		return <label className="gzp-field"><span>{label}</span>{this.num(key, label, { placeholder: undefined, ...more })}</label>;
	}
	renderToss(){
		const face = this.props.coinFace || 'standard';
		return (
			<>
				<p className="gzp-hint" title={face === 'alt' ? '字算阳：三枚全是字为老阳，全是背为老阴。' : '背算阳：三枚全是背为老阳，全是字为老阴。'}>背朝上的枚数</p>
				<div className="gzp-toss">
					{YAO_FROM_TOP.map((i) => {
						const b = this.state.tosses[i];
						const nm = tossName(b, face);
						return (
							<div key={i} className="horosa-castpad-toss-row" role="group" aria-label={`${YAO_WORD[i]}爻`}>
								<span className="horosa-castpad-toss-yao">{`${YAO_WORD[i]}爻`}</span>
								<div className="horosa-castpad-toss-btns">
									{[0, 1, 2, 3].map((n) => (
										<button key={n} type="button" className="gzp-tab" aria-pressed={b === n} aria-label={`${n}背`}
											onClick={() => { const t = this.state.tosses.slice(); t[i] = n; this.setState({ tosses: t }); }}>{n}</button>
									))}
								</div>
								<span className={`gzp-toss-name${nm.dong ? ' is-dong' : ''}`}>{`${nm.rel}·${nm.yy}`}<i aria-hidden="true">{nm.mark}</i></span>
							</div>
						);
					})}
				</div>
			</>
		);
	}
	renderFour(){
		return (
			<div className="gzp-four">
				{YAO_FROM_TOP.map((i) => (
					<label key={i} className="gzp-num"><span>{`${YAO_WORD[i]}爻`}</span>
						<Select value={this.state.fourState[i]} aria-label={`${YAO_WORD[i]}爻`}
							onChange={(nv) => { const t = this.state.fourState.slice(); t[i] = nv; this.setState({ fourState: t }); }}>
							<Option value={7}>少阳</Option>
							<Option value={8}>少阴</Option>
							<Option value={9}>老阳○</Option>
							<Option value={6}>老阴✕</Option>
						</Select>
					</label>
				))}
			</div>
		);
	}
	render(){
		switch(this.props.method){
			case 'toss': return this.form('第一次是初爻。老阳、老阴是动爻。', this.renderToss(), this.castCoins);
			case 'four': return this.form('老阳、老阴是动爻。', this.renderFour(), this.castFour);
			case 'mi': return this.form('头两撮定上卦和下卦，第三撮定动爻。', (
				<div className="gzp-pair is-three">{this.field('mi1', '第一撮')}{this.field('mi2', '第二撮')}{this.field('mi3', '第三撮')}</div>
			), this.castMi);
			case 'dice': return this.form('头两次定上卦和下卦，三次加起来定动爻。', (
				<div className="gzp-pair is-three">{this.field('dice1', '第一次', { max: 8 })}{this.field('dice2', '第二次', { max: 8 })}{this.field('dice3', '第三次', { max: 6 })}</div>
			), this.castDice);
			case 'cezi': return this.form('前一个字的画数作上卦，后一个作下卦，两数相加定动爻。', (
				<div className="gzp-pair">{this.field('zi1', '前字画数')}{this.field('zi2', '后字画数')}</div>
			), this.castZi);
			case 'sound': return this.form('先听见的几声作上卦，后听见的几声作下卦，两数相加定动爻。', (
				<div className="gzp-pair">{this.field('sound1', '先听见几声')}{this.field('sound2', '后听见几声')}</div>
			), this.castSound);
			case 'fangwei': return this.form('动静从哪一方来，那一方的卦作上卦，加上时辰数定下卦和动爻。时辰数：子一、丑二，到亥十二；空着就用上面时间的时辰。', (
				<>
					<Select dropdownMatchSelectWidth={false} aria-label="哪一方" value={this.state.fangwei} onChange={(v) => this.setState({ fangwei: v })}>
						{FANGWEI.map((f, i) => <Option key={f.k} value={i}>{f.k}</Option>)}
					</Select>
					<label className="gzp-num"><span>时辰数</span>{this.num('hourNum', '时辰数', { max: 12, placeholder: this.props.hourNo ? `${this.props.hourNo}` : undefined })}</label>
				</>
			), this.castFang);
			default: return null;
		}
	}
}

// ── 寻物方位小盘(现代法):三硬币和值奇阳偶阴×6 → 上卦=个人向量(面北框)/下卦=地理向量 → 合成方位 ──
const XIANTIAN_FANG = { 乾: '南', 兑: '东南', 离: '东', 震: '东北', 巽: '西南', 坎: '西', 艮: '西北', 坤: '北' };
const FANG_VEC = { 北: [0, 1], 东北: [1, 1], 东: [1, 0], 东南: [1, -1], 南: [0, -1], 西南: [-1, -1], 西: [-1, 0], 西北: [-1, 1] };
const PERSON_FRAME = { 南: '后', 北: '前', 东: '右', 西: '左', 东南: '右后', 东北: '右前', 西南: '左后', 西北: '左前' }; // 面朝正北
export function xunWuCompute(lines){
	if(!lines || lines.length !== 6){ return null; }
	const tri = (bits) => ({ '111': '乾', '110': '兑', '101': '离', '100': '震', '011': '巽', '010': '坎', '001': '艮', '000': '坤' })[bits.join('')];
	const down = tri(lines.slice(0, 3)), up = tri(lines.slice(3, 6));
	const upFang = XIANTIAN_FANG[up], downFang = XIANTIAN_FANG[down];
	const v1 = FANG_VEC[upFang], v2 = FANG_VEC[downFang];
	const sum = [v1[0] + v2[0], v1[1] + v2[1]];
	const norm = (n) => (n === 0 ? 0 : n > 0 ? 1 : -1);
	const key = Object.keys(FANG_VEC).find((k) => FANG_VEC[k][0] === norm(sum[0]) && FANG_VEC[k][1] === norm(sum[1])) || (sum[0] === 0 && sum[1] === 0 ? '原地(两向相抵)' : '');
	return { up, down, upFang, downFang, personHint: PERSON_FRAME[upFang], combined: key };
}
export function LiuYaoXunWu({ lines }){
	useUiScriptMode();
	const r = xunWuCompute(lines);
	if(!r){ return <div style={{ color: C.muted, fontSize: 12 }}>还没起卦</div>; }
	return (
		<div style={{ border: `1px solid ${C.line}`, borderRadius: 8, padding: '8px 10px', fontSize: 13 }}>
			{isUiLongLabels() ? (
				// 英文 / 日文:方位、身位各自译(连写的「先天西→身位「左」」对不上译表)
				<div data-horosa-i18n="liuyaotab guazhan">
					<div><span>上卦</span> <b style={{ color: C.accent }}>{r.up}</b>{': '}<span>先天方位</span> <span>{r.upFang}</span> → <span>身位</span> <span>{r.personHint}</span></div>
					<div><span>下卦</span> <b style={{ color: C.accent }}>{r.down}</b>{': '}<span>地理方位</span> <span>{r.downFang}</span></div>
				</div>
			) : <div>上卦 <b style={{ color: C.accent }}>{r.up}</b>(先天{r.upFang}→身位「{r.personHint}」) + 下卦 <b style={{ color: C.accent }}>{r.down}</b>(地理{r.downFang})</div>}
			<div style={{ marginTop: 4 }}><span>合成方位：</span><b style={{ color: C.accent }} data-horosa-i18n="liuyaotab guazhan">{r.combined || '—'}</b>　<span style={{ color: C.muted, fontSize: 12 }}>(今法：双向量合成，占遗失作方位参考)</span></div>
		</div>
	);
}
