import { cnPunct } from '../cnPunct';

test('挨着汉字的半角标点换成全角,括号成对换', ()=>{
	expect(cnPunct('照原样保留,只重排了分段')).toBe('照原样保留，只重排了分段');
	expect(cnPunct('藏在海底的金子, 有才而深藏')).toBe('藏在海底的金子，有才而深藏');
	expect(cnPunct('父母 (出生层次) 为主:先看它')).toBe('父母（出生层次）为主：先看它');
	expect(cnPunct('共 12 条;第 3 条见下')).toBe('共 12 条；第 3 条见下');
	expect(cnPunct('何以如此?再看一遍!')).toBe('何以如此？再看一遍！');
	expect(cnPunct('上停--额')).toBe('上停——额');
});

test('网址、时刻、比例、西文里的不动;空值给空串', ()=>{
	expect(cnPunct('https://zh.wikisource.org/wiki/淵海子平')).toBe('https://zh.wikisource.org/wiki/淵海子平');
	expect(cnPunct('1,177 chars (as sourced), 12:30')).toBe('1,177 chars (as sourced), 12:30');
	expect(cnPunct('比例 1:1:1')).toBe('比例 1:1:1');
	expect(cnPunct(null)).toBe('');
	expect(cnPunct(undefined)).toBe('');
});
