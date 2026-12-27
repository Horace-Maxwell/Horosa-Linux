// 神数正传 · 五流派名单一源 + 「宿主不得静态引 lazy 组件」哨兵。
//
// 🔴 病例(实测栽过)：为让中栏盘题与左栏下拉共用流派名，把常量导在 ZhengChuanMain 里、
//    宿主静态 import 之 —— 而 ZhengChuanMain 正是宿主用 React.lazy 载入的那个组件，
//    遂成循环依赖：其时该导出解析为 undefined，整页当场崩
//    「Element type is invalid: expected a string … but got: undefined」。
//    且静态 import 会把其引擎从 lazy chunk 拖回宿主 chunk，lazy 前功尽弃。
//    治：常量另置一处零依赖的文件，宿主与组件各自引之。
import fs from 'fs';
import path from 'path';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import moment from 'moment';
import ZhengChuanMain from '../ZhengChuanMain';
import { SCHOOL_LABEL, SCHOOL_KEYS } from '../zhengchuanSchools';

const SRC = (...p) => path.join(__dirname, '..', '..', ...p);
const { jsxNodesInFile } = require('../../../utils/__tests__/helpers/jsxProps');
const { readSource, importedFrom } = require('../../../utils/__tests__/helpers/sourceSet');   // 拆成子模块的门面按「子模块 + 门面」全集读(scripts/source-sets.json)

describe('神数正传 · 流派名单一源', () => {
	test('五流派齐备', () => {
		expect(SCHOOL_KEYS).toEqual(['tieban', 'shaozi', 'dading', 'liuqin', 'xinyi']);
		SCHOOL_KEYS.forEach((k) => {
			expect(typeof SCHOOL_LABEL[k]).toBe('string');
			expect(SCHOOL_LABEL[k].length).toBeGreaterThan(1);
		});
	});

	test('🔴 常量文件零依赖（一有 import 便可能再度成环）', () => {
		const src = fs.readFileSync(SRC('shusuan', 'zhengchuanSchools.js'), 'utf8');
		expect(src).not.toMatch(/^import /m);
		expect(src).not.toMatch(/require\(/);
	});

	test('🔴 宿主不得静态 import 那个 lazy 组件（成环 → 整页崩）', () => {
		const host = readSource(SRC('kinastro', 'KinAstroMain.js'));
		// lazy 那行是应有的；除它之外不得再有指向 ZhengChuanMain 的静态 import
		expect(host).toMatch(/React\.lazy\([\s\S]{0,120}?ZhengChuanMain'\)\)/);   // 真代码带 webpackChunkName 注释，正则须容之
		// 按组件全集、解析后的模块路径判(类方法拆在 main/ 下时引入跟着方法走,相对路径随之变;写死一种路径会漏掉子文件里的静态引入)
		const facade = SRC('kinastro', 'KinAstroMain.js');
		expect(importedFrom(facade, SRC('shusuan', 'ZhengChuanMain')).size).toBe(0);
		// 流派名须自独立常量文件引
		expect(importedFrom(facade, SRC('shusuan', 'zhengchuanSchools')).size).toBeGreaterThan(0);
	});

	test('🔴 左栏下拉由单一源派生，不再手抄五行 Option（抄则必与盘题漂）', () => {
		const host = readSource(SRC('kinastro', 'KinAstroMain.js'));
		expect(host).toMatch(/Object\.keys\(ZHENGCHUAN_SCHOOL_LABEL\)/);
		const hostOptions = jsxNodesInFile(SRC('kinastro', 'KinAstroMain.js'), 'Option');
		SCHOOL_KEYS.forEach((k) => {
			expect([k, hostOptions.filter((o) => o.attrs.value === k && o.children && !/^\{/.test(o.children)).length]).toEqual([k, 0]);
		});
	});

	test('组件自单一源取盘题，不另存一份', () => {
		const cmp = fs.readFileSync(SRC('shusuan', 'ZhengChuanMain.js'), 'utf8');
		expect(cmp).toMatch(/from '\.\/zhengchuanSchools'/);
		expect(cmp).not.toMatch(/const SCHOOL_LABEL = \{/);
		expect(cmp).toContain('SCHOOL_LABEL[m.school]');
	});
});

// 右栏细目与「勾了没反应」之防:本技法诸选项各自只影响某一段,故细目把每一段都画出来,不分页藏起。
describe('神数正传 · 右栏细目', () => {
	const fields = { date: { value: moment('1953-06-24') }, time: { value: moment('1953-06-24 10:00:00') }, gender: { value: 1 }, timeAlg: { value: 1 }, lon: { value: '' } };
	const titles = (school) => { const h = renderToStaticMarkup(<ZhengChuanMain slot="aux" fields={fields} opts={{ school, item: '父母', sound: '日', ke: '一刻', gong: '乾', xqZhi: '子', xqYushu: '1' }} />); return { h, list: (h.match(/<h3>[^<]*<\/h3>/g) || []).map((x) => x.replace(/<[^>]*>/g, '')) }; };

	test('铁板:本命、流年各段一次画全(推算流程与结论在中栏);流年 108 年不截断', () => {
		const { h, list } = titles('tieban');
		expect(list).toEqual(['本命条文', '流年总纲', '流年条文（108 年全）']);
		expect((h.match(/<dt>\d+岁 /g) || []).length).toBe(108);
	});

	test('心易:三项所得与所缺都在,改哪一项都看得见', () => {
		const { list } = titles('xinyi');
		expect(list).toEqual(['八刻分命', '父母', '性情项', '这一派还缺什么']);
	});

	test('没有内容的段不出空标题', () => {
		['shaozi', 'dading', 'liuqin'].forEach((school) => {
			const { h, list } = titles(school);
			expect(list.length).toBeGreaterThan(0);
			expect(h).not.toMatch(/<\/div><\/section><section class="shus-sec"><\/section>/);
		});
	});
});
