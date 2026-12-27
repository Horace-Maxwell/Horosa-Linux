// 六壬盘上天干的悬停说明:内容与奇门盘是同一份(dunjia/QimenXiangDoc 的「十天干」),这里只换成六壬说明卡认的形状。
import { creatTooltip } from '../../utils/helper';
import { buildQimenXiangTipObj, qimenDocTipLines, qimenDocI18nScope } from '../dunjia/QimenXiangDoc';
import { GanList } from './LRConst';

// 不是十天干之一(空位「◎」「空」、地支、空串)→ null = 不出说明
export function buildLiuRengStemTipObj(gan){
	const one = `${gan || ''}`.trim();
	const doc = GanList.indexOf(one) >= 0 ? buildQimenXiangTipObj('stem', one) : null;
	if(!doc){
		return null;
	}
	return {
		title: doc.title,
		tips: qimenDocTipLines(doc),
		i18n: qimenDocI18nScope('dunjia'),   // 译文与奇门页那张同一分区,各语言逐字相同
		fullHeight: true,
	};
}

// 给盘上一个天干(字或热区)挂说明;没有说明时什么都不挂,返回 false
export function bindLiuRengStemTip(divTooltip, target, gan){
	const tipObj = divTooltip && target ? buildLiuRengStemTipObj(gan) : null;
	if(!tipObj){
		return false;
	}
	creatTooltip(divTooltip, target, tipObj, null, true, true);
	target.style('cursor', 'help');
	return true;
}

// 盘头一行里八字四干各在第几个字:[起, 长]。汉字界面认「干支」两字相连,英文界面认「Bing Wu」这样的两词相连。
const PILLAR_STEM = /([甲乙丙丁戊己庚辛壬癸])(?=[子丑寅卯辰巳午未申酉戌亥])|\b(Jia|Yi|Bing|Ding|Wu|Ji|Geng|Xin|Ren|Gui)(?=[ -](?:Zi|Chou|Yin|Mao|Chen|Si|Wu|Wei|Shen|You|Xu|Hai)\b)/g;
export function pillarStemSpans(text){
	const spans = [];
	`${text || ''}`.replace(PILLAR_STEM, (word, cjk, latin, at)=>{
		spans.push([at, word.length]);
		return word;
	});
	return spans;
}
