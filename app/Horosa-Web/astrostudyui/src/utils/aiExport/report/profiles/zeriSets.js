// 择日十门的登记:版式 + 词表。词表 = 择日自己的几个词 + 那一门的整份词表(六壬、八字、星盘的在 terms.js,与它互相引用,用到时才取)。
import { REPORT_TERMS, REPORT_PATTERNS } from '../terms';
import { expandZh } from '../zhText';
import { bracketTitles } from './kit';
import { readIndia } from './indiachart';
import { zeriBuild } from './zeri';
import { ZERI_TERMS, ZERI_PATTERNS, SKY_ZERI_PATTERNS, ZERI_LAST, zeriZh } from './zeriTerms';
import { withNatal } from './auxTerms';
import { taiyiZh } from './taiyi';
import { TAIYI_TERMS, TAIYI_PATTERNS } from './taiyiTerms';
import { QIMEN_TERMS, QIMEN_PATTERNS } from './qimenTerms';
import { sanshiTerms, sanshiPatterns } from './sanshiunitedTerms';
import { ZIWEI_TERMS, ZIWEI_PATTERNS } from './ziweiTerms';
import { GUOLAO_TERMS, GUOLAO_PATTERNS } from './guolaoTerms';
import { INDIA_TERMS, INDIA_PATTERNS, indiaZh } from './indiachartTerms';
import { ALMANAC_TERMS, ALMANAC_PATTERNS } from './almanacTerms';

// 词表合并只做一次
function merged(key, terms, patterns, more){
	let t = null;
	let p = null;
	return {
		build: zeriBuild(key),
		get terms(){ if(!t){ t = { ...ZERI_TERMS, ...terms() }; } return t; },
		get patterns(){ if(!p){ p = ZERI_PATTERNS.concat(patterns(), ZERI_LAST); } return p; },
		...(more || {}),
		zh: (s, lang)=>zeriZh(more && more.zh ? more.zh(s, lang) : s),
	};
}
// 课体、局那两列:表头已写明,英文格里不再重复 Pattern、Ju,也不带释义,一行放得下
const LESSON = [[/^课·(.+)$/, (m, t)=>t(m[1]).replace(' Pattern', '').replace(/ \([^()]+\)$/, ''), (m, t)=>t(m[1])]];
const JU = [[/^([阴阳])遁([一二三四五六七八九])局([上中下])元$/, (m)=>`${m[1] === '阴' ? 'Yin' : 'Yang'} Dun ${'一二三四五六七八九'.indexOf(m[2]) + 1}, ${{ 上: 'Upper', 中: 'Middle', 下: 'Lower' }[m[3]]} Epoch`, null]];
const bare = (s)=>`${s}`.replace(/^课·/, '');
const sky = withNatal({ build: zeriBuild('tianxing') }, ZERI_TERMS, SKY_ZERI_PATTERNS.concat(ZERI_LAST));
const natalZh = sky.zh;
sky.zh = (s)=>zeriZh(natalZh(s));
export const zeriProfiles = {
	tianxing: sky,
	bazizeri: merged('bazizeri', ()=>REPORT_TERMS.bazi, ()=>REPORT_PATTERNS.bazi, { zh: (s)=>expandZh('bazi', s) }),
	liurengzeri: merged('liurengzeri', ()=>REPORT_TERMS.liureng, ()=>LESSON.concat(REPORT_PATTERNS.liureng), { zh: (s)=>expandZh('liureng', bare(s)) }),
	taiyizeri: merged('taiyizeri', ()=>TAIYI_TERMS, ()=>TAIYI_PATTERNS, { zh: taiyiZh }),
	qimenzeri: merged('qimenzeri', ()=>QIMEN_TERMS, ()=>JU.concat(QIMEN_PATTERNS), { read: bracketTitles }),
	sanshizeri: merged('sanshizeri', sanshiTerms, ()=>LESSON.concat(sanshiPatterns()), { read: bracketTitles, zh: (s)=>taiyiZh(bare(s)) }),
	ziweizeri: merged('ziweizeri', ()=>ZIWEI_TERMS, ()=>ZIWEI_PATTERNS, { zh: (s)=>expandZh('ziwei', s) }),
	qizhengzeri: merged('qizhengzeri', ()=>GUOLAO_TERMS, ()=>GUOLAO_PATTERNS),
	indiazeri: merged('indiazeri', ()=>INDIA_TERMS, ()=>INDIA_PATTERNS, { read: readIndia, zh: indiaZh }),
	huanglizeri: merged('huanglizeri', ()=>ALMANAC_TERMS, ()=>ALMANAC_PATTERNS),
};
