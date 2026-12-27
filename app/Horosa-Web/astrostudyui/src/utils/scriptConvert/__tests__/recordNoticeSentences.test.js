// 记录库提示 / 启动遮罩 / 存储体检的整句(真表,不 mock):英文、日文档都得整句换掉,不留中文
// (这些句子此前拼成一长串,英日句式对不上、半截露中文;改成一句一个文字节点后逐句查)
import { toJa } from '../jaConverter';
import { toEn } from '../enConverter';

const CJK_HAN = /[\u3400-\u9fff]/;
const KANA = /[\u3040-\u30ff]/;
const SENTENCES = [
	'已删除 5 条。',
	'其中 2 条回收站写不进，已直接记进删除日志。',
	'其中 3 条因本地存储空间不足没能留进回收站或删除日志，请用顶部提示里的「导出这些记录」留一份。',
	'名人库里这位已有档案（在归档里或另建过），跳过 2 条。',
	'重启没有成功。可稍后再试，或打开「诊断」查看日志。',
	'重启没有成功。可稍后再试，或打开「诊断」查看日志（原始错误在诊断信息里）。',
	'已用时 45 秒',
	'命盘库 3 条',
	'事盘回收站 2 条',
	'批量导入：成功 4 个，跳过 1 个坏项',
	'另有 1 条因本地存储空间不足没有改成。',
	'影子副本里还有下面这些记录比本机新或本机没有：',
];

describe('分句后的提示整句换掉', ()=>{
	test('英文档:不留汉字', ()=>{
		SENTENCES.forEach((s)=>{ expect([s, toEn(s)]).toEqual([s, expect.not.stringMatching(CJK_HAN)]); });
	});
	test('日文档:整句有假名、不留简体专用字形的中文原句', ()=>{
		SENTENCES.forEach((s)=>{
			const ja = toJa(s);
			// 日文整句多半带假名;「経過 45 秒」这类全汉字的日文按译文认
			expect([s, KANA.test(ja) || /^経過 /.test(ja)]).toEqual([s, true]);
			expect(ja).not.toBe(s);
		});
	});
	test('带原文槽的句子:槽里的报错原样带过去,句子本身换掉', ()=>{
		expect(toEn('重启没有成功：磁盘已满。可稍后再试，或打开「诊断」查看日志。')).toMatch(/^Restart failed: /);
		expect(toJa('本地事盘文件解析失败：x.json')).toMatch(/^ローカルの占断ファイル/);
		expect(toEn('计划不可读（bad-json），请换个说法再试')).toMatch(/bad-json/);
	});
});
