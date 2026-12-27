// 择日结果的「课名」一列(日课、四柱、局、课传、命宫)存成 CSV / 日历文件时照界面语言写。
// 页面上这几个字由界面译表逐格换;存文件是一整串,先拆成一项一项再译,接回去。
import { toDisplayScript, currentScriptMode, UI_EN, UI_JA } from './scriptMode';

const SCOPE = 'components/zeri zeri calendar';
const say = (s)=>toDisplayScript(s, SCOPE);
const PILLARS = /^(?:[甲乙丙丁戊己庚辛壬癸][子丑寅卯辰巳午未申酉戌亥][年月日时])+$/;

function onePart(t){
	const en = currentScriptMode() === UI_EN;
	const ja = currentScriptMode() === UI_JA;
	if(PILLARS.test(t)){ return t.match(/..[年月日时]/g).map(say).join(' '); }
	if(t.indexOf('→') > 0){ return t.split('→').map(say).join(en ? ' → ' : '→'); }
	let m = t.match(/^太乙(\d+|\?)宫$/);
	if(m){ return en ? `Tai Yi in Palace ${m[1]}` : (ja ? `太乙${m[1]}宮` : say(t)); }
	m = t.match(/^(.)年四化$/);
	if(m){ return en ? `${say(m[1])} year transformations` : (ja ? `${m[1]}年の四化` : say(t)); }
	m = t.match(/^命宫(.)(.*)$/);
	if(m){ return [`${say('命宫')} ${say(m[1])}`, m[2] ? m[2].split('、').map(say).join(en ? ', ' : '、') : ''].filter(Boolean).join(en ? ': ' : ' '); }
	if(/^禄\S+ 权\S+ 科\S+ 忌\S+$/.test(t)){ return t.split(' ').map((x)=>`${toDisplayScript(x.charAt(0), 'ziwei')}${en ? ' ' : ''}${say(x.slice(1))}`).join(en ? ', ' : ' '); }
	return say(t);
}

export function zeriBadgeText(text){
	const t = `${text || ''}`;
	const mode = currentScriptMode();
	if(!t || (mode !== UI_EN && mode !== UI_JA)){ return say(t); }
	return t.split('·').map(onePart).join(mode === UI_EN ? ' · ' : '・');
}
export const zeriBadgeHeader = say;
