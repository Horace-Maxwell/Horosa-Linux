import React from 'react';
import { useUiScriptMode } from '../../utils/uiEnglish';
import { UI_EN, UI_JA } from '../../utils/scriptMode';

// 整页的主角:一句能判的话。首页的空白句、断语页的句子、现成例子的每一行都是它,只是里面的词块不同:
//   可以点的地方由外面传进来(cond / result / dir / p0 是节点),这里只管连接词与先后。
// 连接词按语种各写一套:「如果…那么…会更常见吗」拆成几段字,逐段查对照表拼不成通顺的英文、日文(语序不同)。
//   kind = 问法;dirValue = 方向(日文「有差别吗」的助词与「更多吗」不同);hasCond = 「占几成」有没有人群条件;
//   condNoun = 条件说的是哪种人(「凡是女性」「女性里」,不写成「凡是是女性的人」);rk = 结果是哪一类(见 claimText.resultKind)
export function SentenceLine({ kind, cond, result, dir, p0, dirValue = 'greater', hasCond = true, condNoun = false, rk = 'none' }){
	const mode = useUiScriptMode();
	const nb = (x)=><span className="verify-nobr">{x}</span>;
	// 词块是按钮,它后面的逗号会被单独折到下一行行首:逗号跟词块包在一起(词块里的长词照样能折行)
	const hug = (x, mark)=><span className="verify-hug">{x}{mark}</span>;
	if(mode === UI_EN){
		const job = rk === 'job';
		const res = job || rk === 'event' ? <span className="verify-lower">{result}</span> : result;
		if(kind === 'implication'){ return <React.Fragment>{condNoun ? 'For everyone listed as ' : 'Whenever '}{hug(cond, ',')} {job ? 'is the person always in this line of work: ' : 'is it always '}{nb(<React.Fragment>{res}?</React.Fragment>)}</React.Fragment>; }
		if(kind === 'rate'){ return <React.Fragment>{hasCond ? <React.Fragment>{condNoun ? 'Among those listed as ' : 'Among people where '}{hug(cond, ',')}</React.Fragment> : 'In the whole sample,'} is the share {rk === 'who' || job ? 'of' : 'with'} {res} {nb(<React.Fragment>{dir} than {p0}?</React.Fragment>)}</React.Fragment>; }
		return <React.Fragment>If {hug(cond, ',')} is {job ? <React.Fragment>the occupation “{res}”</React.Fragment> : res} {nb(<React.Fragment>{dir}?</React.Fragment>)}</React.Fragment>;
	}
	if(mode === UI_JA){
		const two = dirValue === 'two-sided';
		if(kind === 'implication'){ return <React.Fragment>{hug(cond, condNoun ? 'は、' : '人は、')}みな{result}に{nb('当てはまりますか？')}</React.Fragment>; }
		if(kind === 'rate'){ return <React.Fragment>{hasCond ? hug(cond, condNoun ? 'のうち、' : '人のうち、') : '全員のうち、'}{result}の割合は {p0} {two ? 'と' : 'より'}{nb(<React.Fragment>{dir}{two ? 'がありますか？' : 'ですか？'}</React.Fragment>)}</React.Fragment>; }
		return <React.Fragment>もし{hug(cond, nb('なら、'))}{result}{two ? 'に' : 'は'}{nb(<React.Fragment>{dir}{two ? 'がありますか？' : 'なりますか？'}</React.Fragment>)}</React.Fragment>;
	}
	if(kind === 'implication'){
		const verb = rk === 'job' || rk === 'who' ? '都是' : (rk === 'other' ? '都满足' : '都会');
		return <React.Fragment>凡是{hug(cond, condNoun ? '，' : '的人，')}{verb}{nb(<React.Fragment>{result}吗？</React.Fragment>)}</React.Fragment>;
	}
	if(kind === 'rate'){ return <React.Fragment>{hasCond ? hug(cond, condNoun ? '里，' : '的人里，') : '整批人里，'}{result}{rk === 'job' || rk === 'who' ? '占几成？' : '的占几成？'}{dirValue === 'two-sided' ? '和' : '比'} {p0} {nb(<React.Fragment>{dir}吗？</React.Fragment>)}</React.Fragment>; }
	return <React.Fragment>如果{hug(cond, '，')}那么{result}会{nb(<React.Fragment>{dir}吗？</React.Fragment>)}</React.Fragment>;
}

// 句子里的方向词:英文、日文在句中是小写 / 连用的形,与菜单里的叫法不同
const DIR_IN_LINE = {
	[UI_EN]: { association: { greater: 'more common', less: 'less common', 'two-sided': 'any more or less common' }, rate: { greater: 'higher', less: 'lower', 'two-sided': 'different' } },
	[UI_JA]: { association: { greater: 'より多く', less: 'より少なく', 'two-sided': '差' }, rate: { greater: '高い', less: '低い', 'two-sided': '差' } },
};
export function useDirWord(){
	const mode = useUiScriptMode();
	return (kind, value, label)=>{ const t = DIR_IN_LINE[mode]; return (t && t[kind === 'rate' ? 'rate' : 'association'][value]) || label; };
}

// 几条之间的连接词与「不是」:按语种各写一套(理由同上)
const JOIN = { [UI_EN]: { all: ' and ', any: ' or ' }, [UI_JA]: { all: '、かつ', any: '、または' } };
export function useJoinWords(){
	const mode = useUiScriptMode();
	const t = JOIN[mode] || { all: '，并且', any: '，或者' };
	const not = (node, at)=>{
		if(mode === UI_EN){ return at === 'cond' ? <React.Fragment>it is not true that {node}</React.Fragment> : <React.Fragment>not “{node}”</React.Fragment>; }
		if(mode === UI_JA){ return at === 'title' ? <React.Fragment>「{node}」でない</React.Fragment> : <React.Fragment>「{node}」に当てはまらない{at === 'result' ? 'こと' : ''}</React.Fragment>; }
		return <React.Fragment>不是「{node}」</React.Fragment>;
	};
	return { join: (how)=>(how === 'any' ? t.any : t.all), not };
}
// 中文的「不是」写进这一条里头:四柱里有伤官 → 四柱里没有伤官;火星在白羊座 → 火星不在白羊座;演员 → 不是演员;结婚 → 没有「结婚」
const FLIP = { 没有: '有', 有: '没有', 在: '不在', 是: '不是', 含: '不含', 透: '没有透' };
export function notText(text, kind){
	if(kind === 'event'){ return `没有「${text}」`; }
	if(kind === 'noun'){ return `不是${text.replace(/^是/, '')}`; }
	return /没有|有|在|是|含|透/.test(text) ? text.replace(/没有|有|在|是|含|透/, (x)=>FLIP[x]) : `不是${text}`;
}

// 断语名:自动起的「条件 → 结果」两半各成一段、几条的再逐条拆开,跟着界面语言走;自己起的名字原样
function TitleHalf({ text }){
	const words = useJoinWords();
	const t = `${text}`; const any = t.indexOf(' 或 ') >= 0;   // 一边的几条只用一种连接
	return t.split(any ? ' 或 ' : ' 且 ').map((x, i)=>{
		const neg = x.indexOf('不是「') === 0 && x.slice(-1) === '」' ? x.slice(3, -1) : '';
		return <React.Fragment key={i}>{i ? words.join(any ? 'any' : 'all') : null}{neg ? words.not(<span>{neg}</span>, 'title') : <span>{x}</span>}</React.Fragment>;
	});
}
export function ClaimTitle({ title }){
	const t = `${title || ''}`; const at = t.indexOf(' → ');
	if(at < 0){ return <span className="horosa-script-keep">{t}</span>; }
	return <span><span><TitleHalf text={t.slice(0, at)} /></span>{' → '}<span><TitleHalf text={t.slice(at + 3)} /></span></span>;
}

// 用「·」隔开的几项:一项一个 span,逐项对照译文(拼成一整串就对不上了)
export function DotLine({ parts }){
	return (parts || []).filter(Boolean).map((x, i)=><React.Fragment key={x}>{i ? ' · ' : ''}<span>{x}</span></React.Fragment>);
}
