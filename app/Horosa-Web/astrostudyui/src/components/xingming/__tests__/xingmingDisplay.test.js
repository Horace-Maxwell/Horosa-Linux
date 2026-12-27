// 姓名页显示用的两件:注音(姓读姓氏音、名里多音字不猜)、半角标点上界面换全角。
import { pinyinOf } from '../core/namePinyin';
import { cnPunct } from '../core/cnPunct';
import { splitName } from '../xingmingSnapshot';
import { glyphSize } from '../XingMingBoard';

test('注音:作姓时按姓氏音,名里有几个音的不写', ()=>{
	expect(['单', '仇', '曾', '区', '查', '解'].map((c)=>pinyinOf(c, 'surname')).map((x)=>`${x}`.normalize('NFD').replace(/[\u0300-\u036f]/g, ''))).toEqual(['shan', 'qiu', 'zeng', 'ou', 'zha', 'xie']);
	expect(pinyinOf('李', 'surname')).toBeTruthy();
	expect(pinyinOf('𫖯', 'given') || '').toBe('');
});

test('全角标点:汉字旁边的换,数字与外文之间的不碰', ()=>{
	expect(cnPunct('障碍多难,中途挫折;依据:第 44 页(明列)')).toBe('障碍多难，中途挫折；依据：第 44 页（明列）');
	expect(cnPunct('18,980 天')).toBe('18,980 天');
	expect(cnPunct('12:30')).toBe('12:30');
	expect(cnPunct(undefined)).toBe('');
});

test('只写了一个复姓、又指明按复姓:整串是姓', ()=>{
	expect(splitName('欧阳', { split: 2 })).toMatchObject({ surname: '欧阳', given: '' });
	expect(splitName('李明', { split: 2 })).toMatchObject({ surname: '李', given: '明' });
});

test('中栏窄时五格图的字按格宽收,任何格数都不会字压着字;放得下时是原来的四档', ()=>{
	const share = { 'is-l': 0.23, 'is-m': 0.16, 'is-s': 0.11, 'is-xs': 0.055 };
	expect([3, 4, 5, 6, 7, 9, 10].map((n)=>glyphSize(n, 760).px)).toEqual([92, 92, 76, 76, 52, 52, 30]);
	expect(glyphSize(4, 0)).toEqual({ size: 'is-l', px: 92 });   // 还没量到宽度:按大的来
	[247, 310, 420].forEach((w)=>[3, 5, 7].forEach((n)=>{ const g = glyphSize(n, w); expect(g.px).toBeLessThanOrEqual(w * share[g.size]); }));
});
