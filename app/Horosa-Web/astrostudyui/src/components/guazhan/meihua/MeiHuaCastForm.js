// 左栏「起卦」里要填东西的几种梅花起法:报数、写几个字、听见几声、看见几件、看见什么在哪边、量得尺寸、同一时刻几家问。
// 一直挂着(不在用时画空),换起法、换盘式都不丢已经填的。起卦只交给 onCast(fa, input),算法在 gua/meihua。
import { useEffect, useState } from 'react';
import { XQButton as Button, XQInput as Input, XQInputNumber as InputNumber, XQSelect as Select, XQSegmented, XQSideNote } from '../../xq-ui';
import { SCRIPT_KEEP_CLASS } from '../../../utils/scriptMode';
import { FANG_WEI, GUA_NAMES } from '../../gua/meihua/bagua';
import { ziOf, ziZhanWay, ziZhanSplit, PING_ZE } from '../../gua/meihua/qigua';
import { warmStrokes, strokesFor } from '../../gua/meihua/strokesLazy';

const { Option } = Select;
export const MEIHUA_FORM_FA = ['baoshu', 'zizhan', 'shengyin', 'wushu', 'duanfa', 'measure', 'jiashu'];
const TONES = Object.keys(PING_ZE);
// 见到什么归哪一卦(卷一 八卦萬物屬類)
const THINGS = {
	乾: '老人、马、圆物、镜', 兑: '少女、羊、有口的、缺损的', 离: '中年女子、火、文书、有壳的', 震: '长男、龙蛇、竹木、乐器',
	巽: '长女、鸡、百草、绳、扇', 坎: '中年男子、水、鱼、猪', 艮: '少男、狗、山石、门', 坤: '老妇、牛、布、瓦器',
};
const NOTE = {
	baoshu: '先报的数作上卦，后报的作下卦，两数加时辰定动爻。只报一个数时，时辰作下卦。',
	zizhan: '一个字按左右两半的画数，两三个字按每字画数，四到十个字按平上去入，再多就只数字数。',
	shengyin: '听见几声，声数作上卦，时辰作下卦，两数相加定动爻。',
	wushu: '看见几件，件数作上卦，时辰作下卦，两数相加定动爻。',
	duanfa: '看见的人或东西归哪一卦，就作上卦；它在哪一边、从哪一边来，作下卦。成群乱动的、江河山石不起卦。',
	measure: '尺作上卦，寸作下卦，加时辰定动爻，分不用。量的是丈和尺时，丈作上卦，尺作下卦，不加时辰，寸不用。',
	jiashu: '几家在同一时刻来问，各加一个自己的数，比如姓的笔画。',
};
const Num = ({ label, before, unit, ...rest })=>(
	<label className="gzp-num">{before ? <span>{before}</span> : null}<InputNumber min={1} max={9999} precision={0} aria-label={label} {...rest} />{unit ? <span>{unit}</span> : null}</label>
);

/** 几个字按哪条取数:一句话 + 要补的画数或声调 */
function ZiRows({ text, own, setOwn, tones, setTones, half, setHalf }){
	const chars = ziOf(text);
	const n = chars.length;
	const way = n ? ziZhanWay(n) : '';
	if(!n){ return null; }
	if(!way){ return <p className="gzp-hint">最多一百个字。</p>; }
	if(way === 'yizi'){
		return (
			<>
				<p className="gzp-hint">左右两半的画数</p>
				<div className="gzp-pair">
					<Num label="左半画数" before="左半" value={half[0]} onChange={(v)=>setHalf([v, half[1]])} />
					<Num label="右半画数" before="右半" value={half[1]} onChange={(v)=>setHalf([half[0], v])} />
				</div>
			</>
		);
	}
	if(way === 'bihua'){
		const st = strokesFor(text, own);
		return (
			<>
				<p className="gzp-hint">康熙字典笔画</p>
				<div className={`gzp-pair${n === 3 ? ' is-three' : ''}`}>
					{chars.map((c, i)=>(
						<label key={`${i}${c}`} className="gzp-num"><b className={SCRIPT_KEEP_CLASS}>{c}</b>
							<InputNumber min={1} max={99} precision={0} aria-label={`第 ${i + 1} 个字的画数`} value={st[i] || undefined} onChange={(v)=>setOwn({ ...own, [`${i}${c}`]: v })} /></label>
					))}
				</div>
			</>
		);
	}
	if(way === 'shengdiao'){
		return (
			<>
				<p className="gzp-hint">平上去入</p>
				<div className="gzp-tones">
					{chars.map((c, i)=>(
						<div key={`${i}${c}`} role="group" aria-label={`第 ${i + 1} 个字的声调`}>
							<b className={SCRIPT_KEEP_CLASS}>{c}</b>
							{TONES.map((t)=><button key={t} type="button" className="gzp-tab" aria-pressed={tones[`${i}${c}`] === t} onClick={()=>setTones({ ...tones, [`${i}${c}`]: t })}>{`${t}声`}</button>)}
						</div>
					))}
				</div>
			</>
		);
	}
	const sp = ziZhanSplit(n);
	return <p className="gzp-hint">{`${n} 个字，只按字数：上 ${sp.up}，下 ${sp.lo}。`}</p>;
}

export default function MeiHuaCastForm({ fa, seed, onCast }){
	const [nums, setNums] = useState([undefined, undefined]);
	const [text, setText] = useState('');
	const [own, setOwn] = useState({});
	const [tones, setTones] = useState({});
	const [half, setHalf] = useState([undefined, undefined]);
	const [count, setCount] = useState({});
	const [wu, setWu] = useState(undefined);
	const [fang, setFang] = useState(undefined);
	const [unit, setUnit] = useState('chicun');
	const [len, setLen] = useState([undefined, undefined]);
	const [, setReady] = useState(false);

	// 笔画表用到字占才取;取回来补上自动画数
	useEffect(()=>{
		if(fa !== 'zizhan'){ return undefined; }
		let cancelled = false;
		warmStrokes().then(()=>{ if(!cancelled){ setReady(true); } });
		return ()=>{ cancelled = true; };
	}, [fa]);

	// 载入事盘:把当时填的放回来(自己刚起的卦,放回来的就是刚填的那些)
	useEffect(()=>{
		const i = seed && seed.input;
		if(!i){ return; }
		const g = (n)=>GUA_NAMES[Number(n) - 1];
		switch(seed.fa){
			case 'baoshu': setNums([(i.nums || [])[0], (i.nums || [])[1]]); break;
			case 'shengyin': case 'wushu': setCount((c)=>({ ...c, [seed.fa]: i.count || undefined })); break;
			case 'jiashu': setCount((c)=>({ ...c, jiashu: i.extra || undefined })); break;
			case 'duanfa': { const f = FANG_WEI.find((x)=>x.gua === g(i.fang)); setWu(g(i.wu)); setFang(f ? f.key : undefined); break; }
			case 'chicun': setUnit('chicun'); setLen([i.chi || undefined, i.cun || undefined]); break;
			case 'zhangchi': setUnit('zhangchi'); setLen([i.zhang || undefined, i.chi || undefined]); break;
			case 'zizhan': {
				const cs = ziOf(i.text);
				const keyed = (list)=>cs.reduce((o, c, k)=>(list && list[k] ? { ...o, [`${k}${c}`]: list[k] } : o), {});
				setText(cs.join(''));
				if(cs.length === 1){ setHalf([(i.strokes || [])[0], (i.strokes || [])[1]]); }else{ setOwn(keyed(i.strokes)); }
				setTones(keyed(i.tones));
				break;
			}
			default:
		}
	}, [seed]);

	if(MEIHUA_FORM_FA.indexOf(fa) < 0){ return null; }
	const cast = ()=>{
		switch(fa){
			case 'baoshu': return onCast('baoshu', { nums });
			case 'jiashu': return onCast('jiashu', { extra: count.jiashu });
			case 'duanfa': return onCast('duanfa', { wu, fang });
			case 'measure': return onCast(unit, unit === 'chicun' ? { chi: len[0], cun: len[1] } : { zhang: len[0], chi: len[1] });
			case 'zizhan': {
				const cs = ziOf(text);
				const way = ziZhanWay(cs.length);
				return onCast('zizhan', {
					text, strokes: way === 'yizi' ? half : (way === 'bihua' ? strokesFor(text, own) : []),
					tones: way === 'shengdiao' ? cs.map((c, i)=>tones[`${i}${c}`] || '') : [],
				});
			}
			default: return onCast(fa, { count: count[fa] });
		}
	};
	return (
		<form className="gzp-form" onSubmit={(e)=>{ e.preventDefault(); cast(); }}>
			<XQSideNote>{NOTE[fa]}</XQSideNote>
			{fa === 'baoshu' ? (
				<div className="gzp-pair">
					<InputNumber min={1} max={99999} precision={0} placeholder="先报" aria-label="先报的数" value={nums[0]} onChange={(v)=>setNums([v, nums[1]])} />
					<InputNumber min={1} max={99999} precision={0} placeholder="后报，可不填" aria-label="后报的数" value={nums[1]} onChange={(v)=>setNums([nums[0], v])} />
				</div>
			) : null}
			{fa === 'zizhan' ? (
				<>
					<Input value={text} maxLength={160} onChange={(e)=>setText(e.target.value)} placeholder="把字写在这里" aria-label="用来起卦的字" />
					<ZiRows text={text} own={own} setOwn={setOwn} tones={tones} setTones={setTones} half={half} setHalf={setHalf} />
				</>
			) : null}
			{fa === 'shengyin' ? <Num label="听见几声" unit="声" value={count.shengyin} onChange={(v)=>setCount({ ...count, shengyin: v })} /> : null}
			{fa === 'wushu' ? <Num label="看见几件" unit="件" value={count.wushu} onChange={(v)=>setCount({ ...count, wushu: v })} /> : null}
			{fa === 'jiashu' ? <Num label="这一家加的数" placeholder="比如姓的画数" value={count.jiashu} onChange={(v)=>setCount({ ...count, jiashu: v })} /> : null}
			{fa === 'duanfa' ? (
				<>
					<Select value={wu} onChange={setWu} placeholder="看见什么" aria-label="看见什么">
						{GUA_NAMES.map((g)=><Option key={g} value={g}><b className="gzp-opt-gua">{g}</b><span>{THINGS[g]}</span></Option>)}
					</Select>
					<Select value={fang} onChange={setFang} placeholder="在哪一边" aria-label="在哪一边">
						{FANG_WEI.map((f)=><Option key={f.key} value={f.key}>{f.label}</Option>)}
					</Select>
				</>
			) : null}
			{fa === 'measure' ? (
				<>
					<XQSegmented value={unit} onChange={(e)=>setUnit(e.target.value)} aria-label="用哪两个单位" options={[{ value: 'chicun', label: '尺和寸' }, { value: 'zhangchi', label: '丈和尺' }]} />
					<div className="gzp-pair">
						<Num label={unit === 'chicun' ? '几尺' : '几丈'} unit={unit === 'chicun' ? '尺' : '丈'} value={len[0]} onChange={(v)=>setLen([v, len[1]])} />
						<Num label={unit === 'chicun' ? '几寸' : '几尺'} unit={unit === 'chicun' ? '寸' : '尺'} value={len[1]} onChange={(v)=>setLen([len[0], v])} />
					</div>
				</>
			) : null}
			<Button htmlType="submit" type="primary" className="gzp-act">起卦</Button>
		</form>
	);
}
