// 数据导入导出与存储提示的整句(真表,不 mock):句子由代码现场生成(导入报错行直接从源码抽),新加一句没登记译文就红
import fs from 'fs';
import path from 'path';
import { readSource } from '../../__tests__/helpers/sourceSet';   // 门面按全集读(门面 + 子模块)
import { toJa, setKanjiBase } from '../jaConverter';
import { toEn } from '../enConverter';
import { toHant, toHantClassic } from '../hantConverter';
import { splitSentences, noZoneSentences, toastRecordImport, toastRecordWrite, toastRecordBatch, invalidItemsSentences, RECORD_NOT_PERSISTED_NOTE, RECORD_DELETE_NOT_PERSISTED_NOTE, RECORD_BATCH_DELETE_NOT_PERSISTED_NOTE, TRASH_PURGE_NOT_PERSISTED_NOTE } from '../../recordStoreNotice';
import { aiWorkspaceUnavailableText } from '../../unifiedBackup';
import { idbPreviewDetail, idbResultDetail } from '../../unifiedBackup/idbSections';
import { recordImportConfirmText, trashPurgeFailedText } from '../../../components/user/recordListText';
import { restoreNoteText, restoreCheckNotes } from '../../../components/user/unifiedRestoreFlow';
import { incidentNoticeText, memoryNoticeText, corruptResetNoticeText } from '../../../components/common/LocalStoreHealthBanner';
const HAN = /[\u3400-\u9fff]/;
const KANA = /[\u3040-\u30ff]/;
function texts(node){ if(node === null || node === undefined || node === false){ return []; } if(typeof node === 'string'){ return [node]; } if(Array.isArray(node)){ return node.flatMap(texts); } if(node.props){ return texts(node.props.children); } return [`${node}`]; }
test('导入报错 / 导入提示 / 导入确认 / 全量恢复的行与说明 / 存储横幅:由代码生成的每一句,英文不留汉字、日文整句换成日文', ()=>{
	setKanjiBase(toHant, toHantClassic);
	const src = fs.readFileSync(path.join(__dirname, '../../interchangeFormats.js'), 'utf8');
	const errs = Array.from(src.matchAll(/errors\.push\(`([^`]+)`\)/g)).map((m)=>m[1].replace(/\$\{[^}]+\}/g, '3'));
	const toasts = [];
	const api = { success: (c)=>toasts.push(...texts(c)), warning: (c)=>toasts.push(...texts(c)), error: (c)=>toasts.push(...texts(c)) };
	['导入', '导入本地事盘备份', '导入本地命盘备份', '从其他软件导入', '导回 NDJSON'].forEach((label)=>{
		toastRecordImport(api, 'chart', { imported: 5, merged: 1, keptLocal: 2, skippedDeleted: 1, dupSkipped: 1, failed: 1, total: 9, invalidItems: [{ name: '甲', reason: '没有起课时间' }, { name: '乙' }] }, { label });
		toastRecordImport(api, 'chart', { imported: 0, failed: 2 }, { label });
	});
	const confirm = [
		...recordImportConfirmText({ adds: 2, updates: 1, keptLocal: 3, merges: 1, skippedDeleted: 1, dupSkips: 2, total: 6, invalidItems: [{ name: '甲', reason: '没有起课时间' }] }),
		...recordImportConfirmText({ adds: 2, updates: 1, sameCid: 'backup', total: 6 }),
		...recordImportConfirmText({ adds: 2, updates: 1, sameCid: 'merge', total: 6 }),
	];
	const restore = [
		'新增 3 条。', '同一 ID 的 3 条一律用备份里的（整条替换本机的）。', '同一 ID 备份里较新的 3 条整条替换本机的（置顶、星标、归档等列表状态留本机的）。', '同一 ID 本机较新或一样新的 3 条保留本机的。', '本机在这份备份之后删掉的 3 条不带回（仍在回收站或删除日志里）。', '与本机已有记录同名同生辰跳过 3 条。',
		'导入 3 条。', '本机在这份备份之后删掉的 3 条没有带回。', '3 条与本机已有记录同名同生辰，已跳过。', '3 条因存储空间不足没有导入。', '本机存储不可用，只在本次运行有效，请先导出。',
		'每项取本机与备份里较严的一档，不会放宽本机。', '按备份收紧：联网检索、无头分析出口、信任的档案。', '已按备份收紧：联网检索、网页读取。', '保留本机的：AI 助手行动能力、写入动作审批。', '没能保存（可能是存储空间不足），仍是本机原来的：联网检索。',
		'没能保存（可能是存储空间不足），缺这一项的旧命盘仍按本机原来的取值显示。', '没能保存（可能是存储空间不足），本机缺这一项的旧命盘可能改按新盘缺省显示。', '备份里这项不可用，保留本机原来的取值。', '备份里这项不可用，已保留本机原来的取值。', '按备份里的设置定下来。', '已按备份里的设置定下来。',
		...splitSentences('备份里不可用、保留本机原来取值的：「宿占人事十二宫起宫」。按备份里的设置定下来的：「宿占人事十二宫起宫」。备份里不可用、已保留本机原来取值的：「宿占人事十二宫起宫」。已按备份里的设置定下来的：「宿占人事十二宫起宫」。'), '这一项也没能保存，缺这一项的旧命盘仍按本机原来的取值显示。',
		'本机存储不可用。', '页面没有刷新；恢复写进去的设置重启软件后生效（在那之前界面上改的全局设置不会保存）。', '请先在列表里导出一份备份，排查存储后再恢复。',
		...[{}, { settingsComplete: true }].flatMap((m)=>[{}, { sameCid: 'backup' }].flatMap((o)=>splitSentences(restoreNoteText(m, o)))),
	];
	const banner = [
		...splitSentences(incidentNoticeText({ at: 1, sections: ['charts', 'cases'], kinds: { charts: 'reset' } })),
		...splitSentences(incidentNoticeText({ at: 1, sections: ['charts', 'aiWorkspace'] })),
		...splitSentences(incidentNoticeText({ at: 1, sections: ['aiWorkspace'], kinds: { aiWorkspace: 'unavailable' } })),
		'上次退出前最后的保存可能没写进本机存储。', '影子副本里还有下面这些记录比本机新或本机没有：', '命盘库 3 条。', '事盘回收站 2 条。', '在你选择之前，这几个库暂停写影子副本（之后新存的记录没有影子保护）。', '关掉这条提示后，可在命盘列表「数据管理 ▾」›「存储健康」里再选。',
		'解析出 3 条记录。', '另有 3 行无法解析，已跳过。',
		...noZoneSentences([{ line: 2, name: 'A', zone: '+08:00' }], 3), ...noZoneSentences(Array.from({ length: 9 }, (_, i)=>({ line: i + 2, name: 'A', zone: '+08:00' })), 12), ...noZoneSentences([{ zone: '+08:00' }, { zone: '+08:00' }], 2),
		...splitSentences(idbPreviewDetail([1, 2])), ...splitSentences(idbResultDetail({ ok: true, added: 2, kept: 1, dropped: 1 })), ...splitSentences(idbResultDetail({ ok: false })),
	];
	const all = Array.from(new Set([...errs, ...toasts, ...confirm, ...restore, ...banner].map((s)=>s.trim()).filter((s)=>HAN.test(s))));
	const out = [];
	expect(all.length).toBeGreaterThan(80);
	all.forEach((s)=>{
		const en = toEn(s);
		const ja = toJa(s);
		const enBad = HAN.test(en);
		const jaBad = !KANA.test(ja) || /[库盘条备录档删]/.test(ja);
		if(enBad || jaBad){ out.push(`${enBad ? 'EN' : '  '}${jaBad ? 'JA' : '  '} ${s}\n      en: ${en}\n      ja: ${ja}`); }
	});
	expect(out).toEqual([]);
	// 记录名是原文(用户起的名字),句子本身照换
	expect(toEn('例如：甲 / 乙。')).toBe('For example: 甲 / 乙.');
	expect(toJa('例如：甲 / 乙。')).toBe('例：甲 / 乙。');
	// 安全开关名单:逐个换成该语言的名称(「信任的档案」不再被逐字误拆)
	expect(toEn('按备份收紧：联网检索、无头分析出口、信任的档案。')).toBe('Will tighten to match the backup: Web Search, Headless Analysis Endpoint, Trusted records.');
	expect(toJa('保留本机的：AI 助手行动能力、写入动作审批。')).toBe('このコンピュータの設定のままの項目：AI アシスタントのアクション機能、書き込み操作の承認。');
	// 两个库一起坏:原文槽里的库名清单逐项换成日本字形的名称(此前整串照写简体)
	[memoryNoticeText({ corrupt: ['命盘库', '事盘库'] }), memoryNoticeText({ corruptUnarchived: ['命盘库', '事盘库'] }), corruptResetNoticeText(['命盘库', '事盘库'])].forEach((t)=>{
		expect(toJa(t)).toMatch(/^出生図ライブラリ、占断ライブラリの保存内容/);
		expect(toEn(t)).not.toMatch(HAN);
	});
	// 用户起的名字混在清单里:整串照写,不半译
	expect(toJa('张三、命盘库的存储内容损坏，原内容已原样留档；本次运行新存的命盘 / 事盘只在内存，重启后会丢失。重启软件会尝试从影子副本找回（找不回就从空库开始，原内容仍在留档里）；也可以从最近的自动备份恢复。')).toMatch(/^张三、命盘库の保存内容/);
	expect(toEn('设置类整值替换，备份里没有的设置项（来源为默认）本机复位默认。')).toBe('Settings are replaced as a whole, and settings missing from the backup (source: default) are reset to their defaults on this computer.');
	// 套在「」里的设置名:日文档去括号查、套回日文括号(此前只换字形)
	expect(toJa('保留本机的：「宿占人事十二宫起宫」。')).toBe('このコンピュータの設定のままの項目：「宿占の人事十二宮の起宮」。');
	expect(toJa('没能保存（可能是存储空间不足），本机缺「宿占人事十二宫起宫」的旧命盘可能改按新盘缺省显示。')).toContain('「宿占の人事十二宮の起宮」がない');
	// 带标签的导入完成句:标签按该语言的名称换
	expect(toEn('导入本地事盘备份完成：新增或替换 4 条。')).toBe('Import Local Case Backup finished: 4 added or replaced.');
});

const JA_KANJI_OK = { '⚠ 未通过': '⚠ 不合格', '更新时间': '更新日時', '保存位置：': '保存先：', '（2 条）': '(2件)', '更新时间：': '更新日時：', '删于': '削除日時' };
test('只在本次运行有效的括注、批量部分失败、跳过清单、AI 工作区与合并行、合并中断、断语导出、存储页、切换失败:每一句英日都换', ()=>{
	setKanjiBase(toHant, toHantClassic);
	const unifiedSrc = readSource(path.join(__dirname, '../../unifiedBackup.js'));
	const merges = Array.from(unifiedSrc.matchAll(/(?:const (?:LIST|DELETED_LOG|TRASH)_MERGE_DETAIL = |mergeResultDetail\(r, )'([^']+)'/g)).map((m)=>m[1]);
	const notes = Array.from(unifiedSrc.matchAll(/const LOCAL_(?:ARCHIVED|CORRUPT_PREVIEW)_NOTE = '([^']+)'/g)).map((m)=>m[1]);
	expect(merges.length).toBeGreaterThanOrEqual(5);
	expect(notes.length).toBe(2);
	const toasts = [];
	const api = { success: (c)=>toasts.push(...texts(c)), warning: (c)=>toasts.push(...texts(c)), error: (c)=>toasts.push(...texts(c)) };
	const all = [
		...[RECORD_NOT_PERSISTED_NOTE, RECORD_DELETE_NOT_PERSISTED_NOTE, RECORD_BATCH_DELETE_NOT_PERSISTED_NOTE, TRASH_PURGE_NOT_PERSISTED_NOTE],
		'另有 3 条因本地存储空间不足没有改成。',
		// 记录名用拉丁字母(名字本身照原文,这里只看句子有没有换)
		...invalidItemsSentences([{ name: 'A', reason: '没有起课时间' }, { name: 'B' }, { name: 'C' }, { name: 'D' }, { name: 'E' }, { name: 'F' }, { name: 'G' }]),
		...invalidItemsSentences([{ name: 'A' }, { name: 'B', reason: '没有起课时间' }]),
		...['', 'version'].map((r)=>`${aiWorkspaceUnavailableText(r)}，这一部分不会写入（写进去刷新就没了）。`),
		'共 3 条记录。', '同一 ID 的保留本机的。', '密钥不随备份，恢复后需重填。', '本机正文没随备份的书，这份备份里带着同一文件正文的会补回（按文件认，不论编号）。', '备份里没带正文的书，本机已有同一文件正文的会用那份正文补上。',
		...merges.map((t)=>(/[。！？]$/.test(t) ? t : `${t}。`)), ...merges, ...notes, '备份里 3 条超出上限未并入。', '数据格式不对，将跳过',
		...restoreCheckNotes({ reasons: ['newer-version', 'checksum-bad'], badSections: ['a', 'b'] }), ...restoreCheckNotes({ reasons: ['checksum-bad'] }),
		'已并入 3 条。', '第 3 条已并进主记录，但没能移入回收站（本地存储空间不足），它还在列表里。', '其余 3 条还没合并。', '清理空间后先手动删掉这条，再对剩下的重新合并（重复合并会把备注与日志再拼一遍）。', '合并中断：本地存储空间不足。', '请先导出清理后重试。',
		'已导出命题与命例文件（3 张命盘）。', '两个文件要放在同一个文件夹、命例文件名别改，在终端跑 ./horosa verify 命题.claim.json。', '命例文件里有姓名、备注与人生事件，给别人前留意。',
		'已导出整条断语。', '含 3 份旧版留档。', '含 3 次运行记录。', '人名已去掉。', '其中 3 次运行没带上逐例明细，文件里只有那几次的裁决与计数。', '3 次不在这台电脑上。', '3 次暂时读不出来。', '3 次还没读出来。', '可经「⋯ → 导入凭据 / 命题文件 / 整条断语…」放回。',
		'最老备份抽验：', '已自验', '⚠ 未通过',
		'之前发现这些数据出过问题：命盘库、事盘库。', '成功恢复这几部分后自动清掉；确认已经处理好了也可以点「已处理」。',
		'已导出删掉的命盘 3 条', '已导出删掉的事盘 3 条', '导出删掉的命盘失败', '导出删掉的事盘失败',
		'英文对照加载失败，界面保持原来的语言。', '日文对照加载失败，界面保持原来的语言。', '繁体字库加载失败，界面保持原来的语言。',
		'已恢复一条未命名事盘（2026-01-01 08:00:00）。', '已恢复一条未命名事盘。', '更新时间', '保存位置：',
		'上次成功：', '上次失败：', '某项数据', '之前发现这些数据出过问题：命盘库、事盘库。', '已恢复一张未命名命盘（1990-01-01 08:00:00）。', '已恢复一张未命名命盘。',
		'断事日志：', '疑似重复：', '（2 条）', '备注:', '更新时间：', '删于', '当前关系：右为左的「父母」', '没存的改动也一起放进回收站。', '已删除「Alpha」，进了回收站。', '清空回收站',
		'删掉的断语连同 2 份旧版留档与结果一起进回收站（左栏底部），可以放回。', '删掉的断语连同结果一起进回收站（左栏底部），可以放回。', '这条正在运行，删除会先停下。',
	];
	toastRecordWrite(api, 'chart', '已保存'); toastRecordBatch(api, 'chart', { ok: 2, failed: 1 }, (n)=>`已置顶 ${n} 条`);
	const list = Array.from(new Set([...all, ...toasts].map((x)=>x.trim()).filter((x)=>HAN.test(x))));
	const out = [];
	list.forEach((x)=>{
		const en = toEn(x);
		const ja = toJa(x);
		const enBad = HAN.test(en);
		// 日文本来就只用汉字的词(不合格 / 更新日時)不算没换:看换后的字面是否已不同于中文原文
		const jaBad = (!KANA.test(ja) && !JA_KANJI_OK[x]) || (JA_KANJI_OK[x] && ja !== JA_KANJI_OK[x]) || /[库盘条备录档删]/.test(ja);
		if(enBad || jaBad){ out.push(`${enBad ? 'EN' : '  '}${jaBad ? 'JA' : '  '} ${x}\n      en: ${en}\n      ja: ${ja}`); }
	});
	expect(out).toEqual([]);
	// 「来源不健康」日文一个叫法;英文回收站一律 Trash
	expect(toJa('之后写的自动备份都标了「来源不健康」，修剪时出事之前最近一份完整的备份一直留着。')).toContain('元データに異常あり');
	expect(toEn('删掉的断语连同结果一起进回收站（左栏底部），可以放回。')).toContain('Trash');
	// 同一概念一个叫法:本机 = this computer / このコンピュータ,全量备份 = フルバックアップ,断语 = judgment / 判断,数据管理菜单名与按钮同
	expect(toJa('删掉的断语连同 2 份旧版留档与结果一起进回收站（左栏底部），可以放回。')).toMatch(/^削除した判断/);
	expect(toEn('删掉的断语连同 2 份旧版留档与结果一起进回收站（左栏底部），可以放回。')).toMatch(/^The deleted judgment/);
	expect(toJa('已记入断事日志')).toBe('判断ログに記録しました');
	expect(toEn('已导出删掉的命盘 1 条')).toBe('Exported deleted charts: 1');
	expect(toEn('含 1 次运行记录。')).toBe('Run records included: 1.');
	expect(toEn('之前发现这些数据出过问题：命盘库、事盘库。')).toBe('Problems were found earlier in: Chart Library, Case Library.');
});

test('用户起的名字照原样写:正好是对照表里的词也不翻({n|keep} 槽),四处句式同一口径', ()=>{
	setKanjiBase(toHant, toHantClassic);
	['财运', '婚姻', '测试', '工作,换不换'].forEach((name)=>{
		['已恢复：', '库里已有同一张，已按副本恢复：', '库里已有同一条，已按副本找回：'].forEach((head)=>{
			expect(toEn(`${head}${name}`)).toMatch(new RegExp(`${name}$`));
		});
		['删除「N」？', '已删除「N」，进了回收站。', '已永久删除「N」', '重做删除会把「N」放进回收站。', '撤销会把「N」放进回收站。', '已放回「N」',
			'直接永久删除「N」？删了找不回来(全量备份里有的除外)。也可以先取消，到回收站永久删除几条旧的腾出地方。',
			'回收站已满 200 条：这次会把最早删的「N」永久清掉(找不回来，全量备份里有的除外)。', '已把「N」置顶(可撤销)', '已新建事盘「N」(六壬)'].forEach((tpl)=>{
			const zh = tpl.replace('N', name);
			const en = toEn(zh); const ja = toJa(zh);
			expect(en).toContain(name);
			expect(HAN.test(en.replace(name, ''))).toBe(false);
			expect(ja).toContain(name);
			expect(KANA.test(ja)).toBe(true);
		});
	});
	expect(toEn('例如：财运 / 婚姻。')).toBe('For example: 财运 / 婚姻.');
	expect(toEn('当前关系：右为左的「配偶」（财运 是 婚姻 的配偶）')).toMatch(/财运.*婚姻/);
});

test('提示语里引着的名字(方案 / 技能 / 模板 / 标签 / 报告 …)都是用户起的,一律照原样写', ()=>{
	setKanjiBase(toHant, toHantClassic);
	const lines = ['已保存方案「N」', '已保存方案「N」(覆盖了同名的旧方案)', '已保存方案「N」；方案已满 40 个，移除了最旧的「M」', '已保存方案「N」(覆盖了同名的旧方案)；方案已满 40 个，移除了最旧的「M」、「N」、「M」 等 5 个', '已删除方案「N」',
		'已导入：新增 3 个；覆盖 2 个(「N」、「M」)', '已导入：新增 3 个；覆盖 2 个(「N」、「M」)；因满 40 个移除最旧的 1 个(「M」)', '将新增 3 个；覆盖本机同名的「N」、「M」；方案满 40 个，会移除最旧的「M」。', '方案已满 40 个，保存会移除最旧的「N」。',
		'技能「N」已保存(v3)', '已导入技能「N」', '触发词已被技能「N」使用', '正在读取「N」…', '选中「N」', '已挂上「N」', '自动化规则「N」未执行', '择日方案「N」', '新建模版「N」', '命盘「N」', '事盘「N」', '标签「N」→ M',
		'组合「N」里有 2 份资料已不在资料库，没挂上', '奇门择日「N」2026-03-04 起', '【合盘】本人「N」× 对方「M」'];
	[['主方案', '婚姻'], ['太阳', '工作']].forEach(([n, m])=>lines.forEach((l)=>{
		const zh = l.replace(/N/g, n).replace(/M/g, m); const en = toEn(zh), ja = toJa(zh);
		(l.match(/[NM]/g) || []).forEach((k)=>{ const w = k === 'N' ? n : m; expect(`${zh} ⇒ ${en}`.split('⇒')[1]).toContain(w); expect(ja).toContain(w); });
		expect(HAN.test(en.split(n).join('').split(m).join(''))).toBe(false);
	}));
});

test('全量恢复 AI 工作区那一行 / 彻底删除没做成 / 健康体检:每句整句换', ()=>{
	setKanjiBase(toHant, toHantClassic);
	['写入 3 条。', '本机已有保留 2 条。', '补回正文 1 本（本机那本正文没随备份，这份备份里带着同一文件的正文）。', '备份里没带正文的 1 本用同一文件的正文补上（本机已有的，或这份备份里另一条带着的）。', '4 条没有写进（可能是存储空间不足）。',
		trashPurgeFailedText(1), trashPurgeFailedText(3), '最近一次自动备份失败。', '没写成（原始错误见诊断信息）。', '建议先手动导出一份全量备份。', '命盘 3 条、事盘 1 条，结构都完好', '撤销这一步？', '重做这一步？'].forEach((s)=>{
		expect(HAN.test(toEn(s))).toBe(false);
		expect(KANA.test(toJa(s)) || /なし$/.test(toJa(s))).toBe(true);
		expect(toJa(s)).not.toMatch(/[备盘条录档删]/);
	});
});

test('英文数目是 1:名词与动词一起用单数;序号后面的不动', ()=>{
	expect(toEn('导出 CSV 成功：1 条')).not.toMatch(/\b1 (records|entries|items)\b/);
	expect(toEn('刷新已有记录的出生数据 1 条。')).toBe('Birth data refreshed on 1 existing record.');
	expect(toEn('刷新已有记录的出生数据 3 条。')).toBe('Birth data refreshed on 3 existing records.');
	expect(toEn('另有 1 行无法解析，已跳过。')).toBe('1 more line could not be read (skipped).');
	expect(toEn('已为 1 条追加标签')).toBe('Tags added to 1 record');
});

test.each([['共 1 个时段', '1 time window'], ['共 3 个时段', '3 time windows'], ['共 11 个时段', '11 time windows']])('数目是一时用单数:%s', (zh, en)=>{
	expect(toEn(zh, 'zeri')).toBe(en);
});
