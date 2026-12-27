// 计算器的记号表:计算服务给的清单 → 分类、中文名、点一下往算式里放什么。纯函数。
import { FORMULA_NAMES } from './formulaNames';

const NAME = {}, ORDER = {};
FORMULA_NAMES.forEach(([zh, keys])=>keys.forEach((k, i)=>{ NAME[k] = zh; ORDER[k] = i; }));

export const CATEGORIES = [
	['common', '常用'], ['angle', '角度'], ['<Operator>', '算术'], ['<Binary Relation>', '比较'], ['<Boolean Operator>', '逻辑'], ['<Bitwise Operator>', '位运算'],
	['<Unary Function>', '一个数的函数'], ['<Binary Function>', '两个数的函数'], ['<3-args Function>', '三个数的函数'], ['<Variadic Function>', '一串数的函数'],
	['<Calculus Operator>', '求和与微积分'], ['<Random Variable>', '随机数'], ['<Constant Value>', '常数'], ['<Unit>', '单位'],
];
const COMMON = [
	{ show: '180/pi', name: '弧度转角度', put: '180/pi', kind: 'value' },
	{ show: 'pi/180', name: '角度转弧度', put: 'pi/180', kind: 'value' },
	{ show: 'pi', name: '圆周率', put: 'pi', kind: 'value' },
	{ show: 'e', name: '自然对数的底', put: 'e', kind: 'value' },
	{ show: 'b2.', name: '后面写二进制数，如 b2.101', put: 'b2.', kind: 'prefix' },
	{ show: 'h.', name: '后面写十六进制数，如 h.ff', put: 'h.', kind: 'prefix' },
	{ show: '[true]', name: '成立，等于 1', put: '[true]', kind: 'value' },
	{ show: '[false]', name: '不成立，等于 0', put: '[false]', kind: 'value' },
];
const ANGLE = [
	{ show: '[deg]', name: '度', put: '[deg]', kind: 'value' },
	{ show: "[']", name: '角分', put: "[']", kind: 'value' },
	{ show: "['']", name: '角秒', put: "['']", kind: 'value' },
];
const VALUE_TYPES = ['<Random Variable>', '<Constant Value>', '<Unit>'];
const BINARY = ['<Boolean Operator>', '<Binary Relation>', '<Bitwise Operator>'];

// 写法整理:去掉多余空格与可省的参数
export function tidySyntax(s){
	return `${s || ''}`.replace(/\s*,\s*<[^>]*>\s*/g, '').replace(/\(\s+/g, '(').replace(/\s+\)/g, ')').replace(/\s*,\s*/g, ', ').replace(/\s{2,}/g, ' ').trim();
}
function itemOf(row){
	const syntax = tidySyntax(row.syntax), key = `${row.name || ''}`;
	const base = { show: syntax, name: NAME[key] || `${row.desc || ''}`.replace(/^<[^>]*>\s*/, ''), type: row.type, key };
	if(VALUE_TYPES.indexOf(row.type) >= 0){ return { ...base, put: key, kind: 'value' }; }
	if(row.type === '<Operator>' || BINARY.indexOf(row.type) >= 0){
		if(/^~p$|^@~a$/.test(syntax)){ return { ...base, put: key, kind: 'prefix' }; }
		if(/^n[!%]$/.test(syntax)){ return { ...base, put: key, kind: 'suffix' }; }
		return { ...base, put: ` ${key} `, kind: 'binary' };
	}
	return { ...base, put: syntax, kind: 'call' };
}
// 清单 → { 分类: [{ show, name, put, kind, also }] };同名的几种写法并成一行
export function groupFormula(list){
	const out = { common: COMMON, angle: ANGLE };
	(list || []).forEach((row)=>{
		if(!row || row.syntax === 'EulerPol' || row.name === 'EulerPol'){ return; }
		const it = itemOf(row), group = out[it.type] = out[it.type] || [];
		const same = NAME[it.key] ? group.find((x)=>x.name === it.name) : null;
		if(!same){ group.push({ ...it, also: [] }); return; }
		if(ORDER[it.key] < ORDER[same.key]){ same.also.unshift(same.show); Object.assign(same, it); }else{ same.also.push(it.show); }
	});
	return out;
}

// 点一下记号:放在光标处(选中的一段会被函数包进去),回新的算式与该选中的范围
export function insertToken(expr, start, end, item){
	const text = `${expr || ''}`, before = text.slice(0, start), sel = text.slice(start, end), after = text.slice(end);
	const glue = /[0-9.)\]a-zA-Z%!]\s*$/.test(before) && item.kind !== 'binary' && item.kind !== 'suffix' ? '*' : '';
	if(item.kind === 'call'){
		const m = /^([^(]+)\((.*)\)$/.exec(item.put);
		const args = m ? m[2] : '', name = m ? m[1] : item.put;
		const variadic = /\.\.\./.test(args);
		const first = args.split(/[,;]/)[0].trim();
		const inner = sel ? (variadic ? sel : args.replace(first, ()=>sel)) : (variadic ? '' : args);
		const head = `${before}${glue}${name}(`;
		const next = `${head}${inner})${after}`;
		if(sel){ return { text: next, start: head.length + inner.length + 1, end: head.length + inner.length + 1 }; }
		return { text: next, start: head.length, end: head.length + (variadic ? 0 : first.length) };
	}
	const put = item.kind === 'binary' && !before.trim() ? item.put.trimStart() : item.put;
	const next = `${before}${glue}${put}${after}`, at = before.length + glue.length + put.length;
	return { text: next, start: at, end: at };
}

// 变量:一行或一段一个「名=值」;写错的那一段原样回给界面
export function badVariable(raw){
	const segs = `${raw === undefined || raw === null ? '' : raw}`.split(/[,\n]/).map((x)=>x.trim()).filter(Boolean);
	return segs.find((s)=>{ const p = s.split('='); return p.length !== 2 || !p[0].trim() || !p[1].trim(); }) || '';
}
// 计算服务的回值:不是有限数就是算不出来
export function finiteValue(v){ return v === undefined || v === null || v === '' || !Number.isFinite(Number(v)) ? null : Number(v); }

export function showNumber(v){
	const a = Math.abs(v);
	if(a !== 0 && (a >= 1e15 || a < 1e-9)){ return `${Number(v.toPrecision(12))}`; }
	return `${Number(v.toPrecision(14))}`;
}
// 二进制写法:整数写全;小数点后太长的只写前面一截,末尾带省略号
export function binaryText(v){
	const s = Number(v).toString(2), dot = s.indexOf('.');
	return dot < 0 || s.length <= dot + 25 ? s : `${s.slice(0, dot + 25)}…`;
}
