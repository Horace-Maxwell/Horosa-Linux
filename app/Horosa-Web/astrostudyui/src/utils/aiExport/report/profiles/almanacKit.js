// 黄历几页(农历、老黄历、通书、日子馆)共用的取数件:一份快照里分出各页、日期、方位、吉凶。只排不断。
import { raw, gz, join, strong, isBlankCell } from '../cells';
import { readSnapshot } from '../snapshotDoc';
import { GAN, ZHI } from '../ganzhi';
import { ZHI_SHENGXIAO } from '../../../zhiShengxiao';
import { lunarText } from './xiaoshuKit';

export const GZ_RE = `[${GAN.join('')}][${ZHI.join('')}]`;
// 「黄历」一次导出的是看过的几页,各页都有「起盘信息」「方法说明」:段名前加上页名,免得并成一段
const PAGES = ['农历', '老黄历', '通书择日', '日子馆'];
const SEP = '／';
export function splitPages(text){
	let page = '';
	return `${text || ''}`.split('\n').map((l)=>{
		const t = l.trim();
		const p = t.match(/^【(.+)】$/);
		if(p && PAGES.indexOf(p[1]) >= 0){ page = p[1]; return ''; }
		const m = t.match(/^\[(.+)\]$/);
		if(!m){ return l; }
		// 榜名里带着两个数,段名统一成静态的,数另起两行
		const top = m[1].match(/^(个性化吉日榜) Top (\d+)／全年候选 (\d+)$/);
		return `[${page ? page + SEP : ''}${top ? top[1] : m[1]}]${top ? `\n入榜：${top[2]}\n候选：${top[3]}` : ''}`;
	}).join('\n');
}
// 某一页自己的快照(取段名时不用再写页名)
export function pageOf(snap, page){
	const pre = page ? page + SEP : '';
	const own = snap.titles.filter((t)=>!pre || t.indexOf(pre) === 0);
	const at = (fn)=>(t, ...more)=>snap[fn](pre + t, ...more);
	return { ...snap, titles: own.map((t)=>t.slice(pre.length)), has: at('has'), lines: at('lines'), rawLines: at('rawLines'), kvs: at('kvs'), kv: at('kv'), tables: at('tables'), table: at('table'), tableMap: at('tableMap') };
}
export const pagesIn = (snap)=>PAGES.filter((p)=>snap.titles.some((t)=>t.indexOf(p + SEP) === 0));
// 「◆ 小段」写法的一整份日课(附在日子馆后面)→ 当一份快照读
export const nestedDay = (snap, title)=>readSnapshot(snap.rawLines(title).map((l)=>l.replace(/^◆\s*(.+)$/, '[$1]')).join('\n'));

export const items = (v)=>`${v || ''}`.split('、').map((x)=>x.trim()).filter((x)=>x && x !== '（无）' && x !== '无' && x !== '—');
export const wide = (line)=>`${line || ''}`.split(/　+/).map((x)=>x.trim()).filter(Boolean);
// 「癸：甲　乙：丙」一行几项
export function pairs(lines){
	const out = {};
	(lines || []).forEach((l)=>wide(l).forEach((x)=>{ const m = x.match(/^([^：:]{1,8})[：:]\s*(.+)$/); if(m && out[m[1]] === undefined){ out[m[1]] = m[2].trim(); } }));
	return out;
}

// 「2026-12-25 星期五」「2026-12-25 周五」
const WEEK = { 日: '周日', 一: '周一', 二: '周二', 三: '周三', 四: '周四', 五: '周五', 六: '周六' };
export function readDate(v){
	const m = `${v || ''}`.trim().match(/^(-?\d{1,5}-\d{1,2}-\d{1,2})(?:\s+(?:星期|周)(.))?/);
	return m ? { ymd: m[1], week: WEEK[m[2]] || '' } : { ymd: '', week: '' };
}
export const dateCell = (d)=>(d.ymd ? join([raw(d.ymd), d.week], ' ') : '');
// 大白话的词(星期、农历日、方位、生肖、吉凶):英文版不用再附原文,一格一个「(周二)」只占地方
export const word = (v)=>(typeof v === 'string' && !isBlankCell(v) ? { k: 'word', v } : v);
// 「2026年冬月十七」→「丙午年冬月十七」:农历年按正月初一换,拿年数推干支,不借立春换年的年柱
export const lunarOf = (v)=>lunarText(v).replace(/^(\d+)年/, (a, y)=>{ const n = (Number(y) + 56) % 60; return `${GAN[n % 10]}${ZHI[n % 12]}年`; });
export const dayNo = (ymd)=>Number((`${ymd || ''}`.match(/-(\d{1,2})$/) || [])[1]);
export const monthKey = (ymd)=>`${ymd || ''}`.replace(/-\d{1,2}$/, '');

// 「丙午年 庚子月 癸酉日 戊午时」
export function pillarsOf(v){
	return `${v || ''}`.split(/\s+/).map((x)=>x.match(new RegExp(`^(${GZ_RE})([年月日时])$`))).filter(Boolean).map((m)=>({ gz: m[1], u: m[2] }));
}
export const pillarsCell = (l)=>(l.length ? join(l.map((x)=>({ k: 'gzu', v: x.gz, u: x.u })), ' ') : '');

// 吉凶:建除一项快照里留着代号
const LUCK = { good: '吉', neutral: '平', bad: '凶', caution: '慎' };
export const luckOf = (v)=>LUCK[v] || v || '';
// 吉加粗,凶照写:一列扫下来先看见能用的
export const luckCell = (v)=>{ const l = luckOf(v); return /^(上*吉|吉)$/.test(l) ? strong(word(l)) : word(l); };

// ── 方位
export const SIDES = [['正北', '坎'], ['东北', '艮'], ['正东', '震'], ['东南', '巽'], ['正南', '离'], ['西南', '坤'], ['正西', '兑'], ['西北', '乾']];
const GONG = { 1: '正北', 2: '西南', 3: '正东', 4: '东南', 5: '中宫', 6: '西北', 7: '正西', 8: '东北', 9: '正南' };
export const sideOfGong = (n)=>GONG[n] || '';
export function sideOf(v){
	const s = `${v || ''}`;
	const m = s.match(/[东西][南北]|[东南西北]/);
	return m ? (m[0].length === 1 ? `正${m[0]}` : m[0]) : (/中/.test(s) ? '中宫' : '');
}
// 与某支相冲的支、生肖
export const clashOf = (z)=>ZHI[(ZHI.indexOf(z) + 6) % 12] || '';
export const animalOf = (z)=>ZHI_SHENGXIAO[z] || '';

export const gzCell = (v)=>gz(v);
export const some = (l)=>l.filter((it)=>it && !isBlankCell(it.v));
