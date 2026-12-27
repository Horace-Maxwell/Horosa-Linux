// 紫微、策天、七政三门共用的「此刻」栏。
import { raw, gz, join, kvs, onPaper, inText } from '../cells';

// 「命宫 未」。英文里宫名加支加拼音太长,窄列会从支与拼音之间折断:支的拼音十二宫表里已有,别的表只写支
export const seatOf = (name, pillar)=>({ ...join([name, gz(pillar)], ' '), seat: [name, pillar] });
const zhiOnly = (c)=>{
	if(!c || typeof c !== 'object'){ return c; }
	if(c.seat){ return { ...c, v: [c.seat[0], raw(c.seat[1])], sep: '\u00a0' }; }
	return Array.isArray(c.v) ? { ...c, v: c.v.map(zhiOnly) } : c;
};
export const enSeat = (t)=>(t ? { ...t, en: [].concat(t.en || [t]).map((b)=>(b.rows ? { ...b, rows: b.rows.map((r)=>r.map(zhiOnly)) } : b)) } : t);

// 浅底栏里外各有留边,量宽时没算进去:行尾垫几个空格占住那点差额。前面放一个可断点,
// 万一还是放不下,换行的是空格,不是末一个数字
export const SPARE = '\u200b\u00a0\u00a0\u00a0\u00a0';
const bare = (x)=>{
	if(typeof x === 'string'){ return x.replace(/\u200b\u00a0+$/, ''); }
	if(Array.isArray(x)){ return x.map(bare); }
	if(x && typeof x === 'object'){ const out = {}; Object.keys(x).forEach((k)=>{ out[k] = bare(x[k]); }); return out; }
	return x;
};
// 版面用垫了空格的,文字档不垫
export const nowBlocks = (items)=>{
	const paper = (l)=>onPaper(kvs(l, { variant: 'now', span: '5,6,12' }));
	return [{ ...paper(items), en: [paper(items.map((x)=>({ ...x, v: zhiOnly(x.v) })))] }, inText(kvs(bare(items), { variant: 'now' }))];
};
