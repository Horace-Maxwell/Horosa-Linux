// 风水纳气盘引擎 · 判读与导出:纳气 / 八卦分析与探针、AI 快照正文、合成画布、PNG / 报告 PNG / 报告 PDF 导出
// 从 fengshuiEngine.js 按职责拆出的 FengShuiEngine 方法:this 仍是 FengShuiEngine 实例,门面里 mixinMethods(FengShuiEngine, …) 原样挂回原型(与写在类里等价)。
// 读源码的检查读「子模块 + 门面」全集(scripts/source-sets.json)。
import { formatAngle, dirText } from '../fengshuiGeom';
import { harmForMarker, HARM_MAP, evalDragonTiger, scoreNaqi, gradeOf, REMEDY_LIB } from '../naqiRules';
import { GUA_8, composeHexagram, computeTiming, HEXAGRAM_TEXTS, HEXAGRAM_META, guaBySectorNum, computeRankShift, namePositionRelation, featureJudgment, GUA_TO_ROLE } from '../baguaCore';
import { say, sayDay, sayReport } from '../desk/sayText';
import { printHtmlDocument } from '../../../utils/printHtmlDocument';
import { base64ToBlob, saveBlobSmart } from '../../../utils/fileSave';
import { announceSave } from '../../../utils/saveNotice';
import { localDateTimeText } from '../../../utils/dateTimeParse';
import { buildReportPage, splitPages, printPagesHtml } from '../desk/reportPage';
import { PAPER_INK } from './draw';
import { TIPS, ADVICE, DISK_SKINS, sectorAdjacent } from './constants';

export const exportCardMethods = {
	// ── 快照（AI 分析挂载文本）──────────────────────────────────
	buildAiSnapshotText() {
		if (this.techMode === 'bagua') return this.buildBaguaSnapshotText();
		return this.buildNaqiSnapshotText();
	},

	buildNaqiSnapshotText() {
		const periodLabel = this.periodMode === 'current' ? '1964-2044' : '2044-2124';
		const headerLines = [
			`生成时间：${localDateTimeText(Date.now())}`,
			`单元门角度：${formatAngle(this.unitAzimuth)}   入户门角度：${formatAngle(this.doorImageAngle)}   盘旋转：${formatAngle(this.getDiskRotation())}   运期：${periodLabel}`,
		];
		// 纳气快照只遍历纳气标记(与判定面板 currentModeMarkers 同源);此前把「父/母/厨房灶」等八卦标记
		// 列入 [标记判定]/[冲突清单],期望方位因无 category 被写成水位。
		const naqiList = this.naqiMarkers();
		const details = naqiList.map((m) => {
			const ev = this.evaluateMarker(m);
			const position = ev.sector ? `${ev.sector.num}·${ev.sector.name}·${ev.actual === 'wind' ? '气位' : '水位'}` : (ev.center ? '中宫(盘心，不计)' : '未定位');
			return { marker: m, ev, position };
		});
		const markerLines = naqiList.length
			? ['| 序 | 标记 | 位置 | 状态 |', '| --- | --- | --- | --- |',
				...details.map((d, i) => {
					const st = d.ev.center ? '不计' : d.marker.category === 'neutral' ? '观察' : d.ev.ok ? '位置合适' : '位置冲突';
					return `| ${i + 1}. | ${d.marker.label} | ${d.position} | ${st} |`;
				})]
			: ['暂无标记'];
		const conflictLines = details.filter((d) => d.marker.category !== 'neutral' && d.ev.sector && !d.ev.ok)
			.map((d) => `${d.marker.label}：${d.position}（期望 ${d.ev.expected === 'wind' ? '气位' : '水位'}）`);
		const unknownLines = details.filter((d) => !d.ev.sector && !d.ev.center).map((d) => `${d.marker.label}：未定位`);
		const stats = { windOk: 0, waterOk: 0, windBad: 0, waterBad: 0, unknown: 0 };
		details.forEach((d) => {
			if (d.ev.center) return;   // 中宫不计
			if (!d.ev.sector) stats.unknown += 1;
			else if (d.marker.category === 'wind') d.ev.ok ? (stats.windOk += 1) : (stats.windBad += 1);
			else if (d.marker.category === 'water') d.ev.ok ? (stats.waterOk += 1) : (stats.waterBad += 1);
		});
		const statsLine = `气位正确 ${stats.windOk} 项，气位冲突 ${stats.windBad} 项；水位正确 ${stats.waterOk} 项，水位冲突 ${stats.waterBad} 项；未定位 ${stats.unknown} 项。`;
		const suggestionLines = [];
		if (!naqiList.length) suggestionLines.push('当前没有标注，可先放置门、窗、床、灶、沙发等关键点。');
		else {
			if (stats.windBad > 0) suggestionLines.push('存在气位冲突，建议将气位类标注调整到气位扇区。');
			if (stats.waterBad > 0) suggestionLines.push('存在水位冲突，建议将水位类标注调整到水位扇区。');
			if (stats.unknown > 0) suggestionLines.push('有未定位标注，请确认盘心、房屋框或角度输入。');
			if (stats.windBad === 0 && stats.waterBad === 0 && stats.unknown === 0) suggestionLines.push('当前标注均在合适位置，可继续完善细节。');
		}
		const out = [];
		const push = (title, rows) => { out.push(`[${title}]`); (rows || []).forEach((l) => out.push(`${l}`)); out.push(''); };
		push('起盘信息', headerLines);
		push('标记判定', [statsLine, ...markerLines]);
		push('冲突清单', conflictLines.length ? conflictLines : ['暂无冲突标记']);
		if (unknownLines.length) push('未定位标注', unknownLines);
		const na = this.buildNaqiAnalysis();
		const harmRows = na.markers.filter((x) => x.harm).map((x) => `| ${x.label} | ${(x.sector && x.sector.name) || '—'} | ${x.harm.label} | ${x.harm.affect} |`);
		na.houseHarms.forEach((h) => harmRows.push(`| ${h.label} | — | — | ${h.affect} |`));
		if (harmRows.length) push('破局危害', ['| 标记 | 方位 | 危害 | 影响 |', '| --- | --- | --- | --- |', ...harmRows]);
		if (na.dragonTiger) push('龙虎灶台', [`${na.dragonTiger.pattern}·${na.dragonTiger.text}`]);
		else if (na.dragonTigerHint) push('龙虎灶台', [na.dragonTigerHint]);
		if (na.probe) push('移动盘', [`${na.probe.centerLabel}为太极：${na.probe.items.map((i) => `${i.label}在${i.sectorName}${i.windOrWater ? (i.windOrWater === 'wind' ? '·气位' : '·水位') : ''}`).join('；')}`]);
		push('吉凶评分', [na.markers.length ? `综合 ${na.score} 分（${na.grade}）` : '还没有标记，暂不评分']);
		if (na.remedies.length) push('缓解建议', na.remedies.flatMap((r) => r.items));
		push('使用要点', TIPS);
		push('建议汇总', suggestionLines);
		push('纳气建议', [ADVICE]);
		while (out.length && !out[out.length - 1]) out.pop();
		return out.join('\n');
	},

	buildBaguaSnapshotText() {
		const skinLabel = (DISK_SKINS.find((s) => s.key === this.diskSkin) || {}).label || '绘制盘';
		const out = [];
		const push = (title, rows) => { out.push(`[${title}]`); (rows || []).forEach((l) => out.push(`${l}`)); out.push(''); };
		push('起盘信息', [
			`生成时间：${localDateTimeText(Date.now())}`,
			`单元门角度：${formatAngle(this.unitAzimuth)}   入户门角度：${formatAngle(this.doorImageAngle)}   盘旋转：${formatAngle(this.getDiskRotation())}   盘面样式：${skinLabel}`,
		]);
		push('八卦定位', [`正北角度：${formatAngle(this.baguaOrient)}`, ...GUA_8.map((g) => `${g.dir}${g.gua}（${g.family}）`)]);
		const an = this.buildBaguaAnalysis();
		const memberRows = an.members.length ? an.members.map((m) => {
			if (!m.roomGua) return `${m.role}（${m.benmingGua}）：标记未落在盘内`;
			if (!m.hex) return `${m.role}（${m.benmingGua}）·居${m.roomDir}：方位有误`;
			const sx = m.shenxing && m.shenxing.same ? '（名位相同·家和万事兴）' : '';
			return `${m.role}·居${m.roomDir}·${m.hex.name}${sx}：${m.text ? m.text.xiang : ''}`;
		}) : ['暂无成员，请在户型图上放置成员标记'];
		push('成员卦象', memberRows);
		const featureRows = an.features.map((f) => (f.judge ? f.judge.text : `${f.label}：标记未落在盘内`));
		if (featureRows.length) push('四类象格局', featureRows);
		const timingRows = an.members.filter((m) => m.hex && m.timing).map((m) => {
			const base = `${m.timing.window}${m.timing.accelerated ? '·偏快' : m.timing.slowed ? '·偏缓' : ''}`;
			const rk = m.rankShift && m.rankShift.dir !== '平' ? `，排位${m.rankShift.dir}约 ${m.rankShift.years} 年` : '';
			return `${m.role}·${m.hex.name}：${base}${rk}`;
		});
		if (timingRows.length) push('应期成格', timingRows);
		const adviceRows = an.members.filter((m) => m.text).map((m) => `${m.role}·${m.hex.name}：${m.text.advice}`);
		if (adviceRows.length) push('改运建议', adviceRows);
		while (out.length && !out[out.length - 1]) out.pop();
		return out.join('\n');
	},

	// ── 导出 ───────────────────────────────────────────────────
	// 图、外框、标记画成一张:画面包住整张图和外框,底子是纸色;字号按成图大小放,缩小了看也清楚
	renderCompositeCanvas() {
		if (!this.imgLoaded) return null;
		const iw = this.img.width, ih = this.img.height;
		const sf = Math.max(1, Math.min(3, 1600 / Math.max(iw, ih)));   // 小图放大到够清楚
		const vs = Math.max(iw, ih) * sf / 860;
		const box = { l: 0, t: 0, r: iw * sf, b: ih * sf };
		if (this.rect.active) {
			const f = this.getRing(sf, { x: 0, y: 0 }, vs);
			const r = this.getSkinImage() ? f.r : f.out + 30 * vs;
			const pts = [{ x: f.cx - r, y: f.cy - r }, { x: f.cx + r, y: f.cy + r }];
			pts.forEach((p) => { box.l = Math.min(box.l, p.x); box.t = Math.min(box.t, p.y); box.r = Math.max(box.r, p.x); box.b = Math.max(box.b, p.y); });
		}
		const ex = document.createElement('canvas');
		ex.width = Math.round(box.r - box.l);
		ex.height = Math.round(box.b - box.t);
		const ectx = ex.getContext('2d');
		ectx.fillStyle = PAPER_INK.panel;
		ectx.fillRect(0, 0, ex.width, ex.height);
		this.paintScene(ectx, sf, { x: -box.l, y: -box.t }, { ink: PAPER_INK, vs });
		return ex;
	},

	// 存图片:走全站同一个出口(桌面版弹系统存储框选位置,网页版下载),存没存成都有提示
	downloadDataUrl(filename, dataUrl) {
		return announceSave(saveBlobSmart(filename, base64ToBlob(dataUrl, 'image/png')), '已导出图片');
	},

	// 导出的图与报告跟界面语言走(盘上的字由 paintScene 换,报告的字先整段换好再排)
	exportPng() {
		const ex = this.renderCompositeCanvas();
		if (!ex) return;
		return this.downloadDataUrl(`${this.exportName('盘面')}.png`, ex.toDataURL('image/png'));
	},

	// 报告的抬头与分节:{ title, lead, sections: [{ title, lines: [{ k, text, tone }] }] }。tone: good / bad / muted
	reportSections() {
		if (this.techMode === 'bagua') {
			const an = this.buildBaguaAnalysis();
			const secs = [{ title: '起盘信息', lines: [{ k: '正北', text: formatAngle(this.baguaOrient) }, { k: '盘心', text: '房屋正中（太极点）' }] }];
			const ml = [];
			if (!an.members.length) ml.push({ text: '还没有放成员。', tone: 'muted' });
			an.members.forEach((m) => {
				if (!m.roomGua || !m.hex) { ml.push({ k: `${m.role}（${m.benmingGua}）`, text: '标记没有落在盘里', tone: 'muted' }); return; }
				const tag = (m.meta && m.meta.tag) || 'neutral';
				ml.push({ k: m.role, text: `住${m.roomDir}，得${m.hex.name}`, tone: tag === 'caution' ? 'bad' : tag === 'auspicious' ? 'good' : '' });
				const more = [m.timing ? `应期 ${m.timing.window}` : '', m.rankShift && m.rankShift.dir !== '平' ? `应期约${m.rankShift.dir} ${m.rankShift.years} 年` : '', m.shenxing && m.shenxing.same ? '名位相同，家和' : ''].filter(Boolean).join('　');
				if (more) ml.push({ k: ' ', text: more, tone: 'muted' });
				const t = m.text || {};
				[['象意', t.xiang], ['婚姻', t.marriage], ['事业', t.career], ['健康', t.health]].forEach(([k, v]) => { if (v) ml.push({ k: ' ', text: `${k}：${v}` }); });
			});
			secs.push({ title: '成员卦象', lines: ml });
			if (an.features.length) {
				secs.push({ title: '四类象格局', lines: an.features.map((f) => ({
					k: f.label, text: f.judge ? f.judge.text : '标记没有落在盘里',
					tone: f.judge && f.judge.tag === 'caution' ? 'bad' : f.judge && f.judge.tag === 'auspicious' ? 'good' : (f.judge ? '' : 'muted'),
				})) });
			}
			const adv = an.members.filter((m) => m.text && m.text.advice).map((m) => ({ k: m.role, text: m.text.advice }));
			if (adv.length) secs.push({ title: '改运建议', lines: adv });
			const got = an.members.filter((m) => m.hex);
			return { title: '八卦阳宅', lead: got.length ? `${got.map((m) => `${m.role}得${m.hex.name}`).join('，')}。` : '', sections: secs };
		}
		const na = this.buildNaqiAnalysis();
		const w = na.markers.filter((m) => m.category === 'wind');
		const wa = na.markers.filter((m) => m.category === 'water' && !m.kitchen);
		const secs = [{ title: '起盘信息', lines: [
			{ k: '单元门', text: formatAngle(this.unitAzimuth) }, { k: '入户门', text: formatAngle(this.doorImageAngle) }, { k: '盘旋转', text: formatAngle(this.getDiskRotation()) },
			{ k: '运期', text: this.periodMode === 'current' ? '1964–2044' : '2044–2124' }] }];
		secs.push({ title: na.markers.length ? `吉凶评分 ${na.score} 分（${na.grade}）` : '吉凶评分', lines: [{ text: `气位 ${w.filter((m) => m.ok && m.sector).length}/${w.length} 合适，水位 ${wa.filter((m) => m.ok && m.sector).length}/${wa.length} 合适。` }] });
		secs.push({ title: '标记判定', lines: na.markers.length ? na.markers.map((m) => ({
			k: m.label,
			text: `${m.sector ? `${dirText(m.sector.name)}，${m.actual === 'wind' ? '气位' : '水位'}` : (m.center ? '在盘心，不计' : '未定位')}${m.center ? '' : `，${m.category === 'neutral' ? '观察' : m.kitchen ? '归厨房看' : m.sector ? (m.ok ? '位置合适' : '位置冲突') : '不计'}`}`,
			tone: m.category === 'neutral' || !m.sector ? 'muted' : (m.ok || m.kitchen) ? 'good' : 'bad',
		})) : [{ text: '还没有标记。', tone: 'muted' }] });
		const harmL = na.markers.filter((m) => m.harm).map((m) => ({ k: m.label, text: m.harm.affect, tone: 'bad' }));
		(na.houseHarms || []).forEach((h) => harmL.push({ k: h.label, text: h.affect, tone: 'bad' }));
		if (harmL.length) secs.push({ title: '破局危害', lines: harmL });
		if (na.dragonTiger) secs.push({ title: '龙虎灶台', lines: [{ k: na.dragonTiger.pattern, text: na.dragonTiger.text }] });
		if (na.probe && na.probe.items.length) secs.push({ title: `移动盘（${na.probe.centerLabel}为太极）`, lines: na.probe.items.map((i) => ({ k: i.label, text: `${dirText(i.sectorName)}${i.windOrWater ? (i.windOrWater === 'wind' ? '，气位' : '，水位') : ''}` })) });
		const rem = (na.remedies || []).flatMap((r) => r.items).map((text) => ({ text }));
		if (rem.length) secs.push({ title: '缓解建议', lines: rem });
		return { title: '纳气盘', lead: na.markers.length ? `综合 ${na.score} 分，${na.grade}。` : '', sections: secs };
	},

	buildReportCanvas() {
		const composite = this.renderCompositeCanvas();
		if (!composite) return null;
		const { title, lead, sections } = sayReport(this.reportSections());
		const now = new Date();
		return buildReportPage({
			eyebrow: `${say('星阙')} · ${say('风水')}　${sayDay(now)}`,
			title, lead, image: composite, sections, foot: say('方位的吉凶只作参考，还要合着住的人的命盘一起看。'),
		});
	},

	exportName(kind) { return `${say(this.techMode === 'bagua' ? '八卦阳宅' : '纳气盘')}-${say(kind)}`; },

	exportReportPng() {
		const rc = this.buildReportCanvas();
		if (!rc) return;
		return this.downloadDataUrl(`${this.exportName('判定报告')}.png`, rc.toDataURL('image/png'));
	},

	printReport() {
		const rc = this.buildReportCanvas();
		if (!rc) return;
		const urls = splitPages(rc).map((page) => page.toDataURL('image/png'));
		// 隐藏 iframe 打印(桌面 webview 吞 window.open 新窗口,旧写法点了没反应)
		return printHtmlDocument(printPagesHtml(this.exportName('判定报告'), urls));
	},

	// ── 纳气盘法分析（破局危害 / 双卫 / 龙虎 / 评分 / 移动盘）─────
	buildNaqiAnalysis() {
		const naqiMarkers = this.currentModeMarkers();
		const evals = naqiMarkers.map((m) => ({ m, ev: this.evaluateMarker(m) }));
		const stoves = evals.filter((e) => e.m.type === 'stove' && e.ev.sector);
		evals.forEach((e) => {
			e.kitchen = e.m.type === 'sink' && !!e.ev.sector && stoves.some((s) => sectorAdjacent(s.ev.sector.num, e.ev.sector.num));
		});
		const markers = evals.map((e) => {
			const broken = e.m.category !== 'neutral' && e.ev.sector && !e.ev.ok && !e.kitchen;
			const harm = broken ? harmForMarker(e.m.category, e.ev.actual, e.ev.sector.num) : null;
			return {
				id: e.m.id, label: e.m.label, short: e.m.short, type: e.m.type, category: e.m.category, color: e.m.color,
				sector: e.ev.sector ? { num: e.ev.sector.num, name: e.ev.sector.name } : null,
				actual: e.ev.actual, ok: e.ev.ok, kitchen: !!e.kitchen, harm, center: !!e.ev.center,
				facingAngle: (e.m.facingAngle === null || e.m.facingAngle === undefined) ? null : e.m.facingAngle,
			};
		});
		const harms = markers.filter((x) => x.harm).map((x) => x.harm);
		const bathInWind = evals.filter((e) => (e.m.type === 'bathroom' || e.m.type === 'toilet') && e.ev.sector && e.ev.actual === 'wind').length;
		const houseHarms = [];
		if (bathInWind >= 2) { houseHarms.push(HARM_MAP['double-bath']); harms.push(HARM_MAP['double-bath']); }
		let dragonTiger = null;
		let dragonTigerHint = null;
		const stove = naqiMarkers.find((m) => m.type === 'stove');
		if (stove) {
			const kitchen = evals.find((e) => e.kitchen);
			if (stove.facingAngle === null || stove.facingAngle === undefined) dragonTigerHint = '请先标灶口朝向（点灶台“画灶口朝向”）';
			else if (!kitchen) dragonTigerHint = '请在厨房放置水槽（与灶台同/邻扇区）';
			else dragonTiger = evalDragonTiger(stove, kitchen.m, stove.facingAngle);
		}
		const windOk = markers.filter((x) => x.category === 'wind' && x.ok && x.sector).length;
		const waterOk = markers.filter((x) => x.category === 'water' && x.ok && x.sector && !x.kitchen).length;
		const score = scoreNaqi({ windOk, waterOk, harms, dragonTiger });
		const grade = gradeOf(score);
		const dtRemedy = dragonTiger && dragonTiger.remedyKey ? [dragonTiger.remedyKey] : [];
		const remedyKeys = Array.from(new Set([...harms.map((h) => h && h.remedyKey), ...dtRemedy].filter(Boolean)));
		const remedies = remedyKeys.map((k) => ({ key: k, items: REMEDY_LIB[k] || [] }));
		return { markers, harms, houseHarms, dragonTiger, dragonTigerHint, score, grade, remedies, probe: this.buildProbe() };
	},

	buildProbe() {
		if (this.diskCenterMode !== 'marker') return null;
		const naqiMarkers = this.currentModeMarkers();
		const center = naqiMarkers.find((m) => m.id === this.selectedMarkerId);
		if (!center || !['bed', 'desk', 'sofa'].includes(center.type)) return null;
		const items = naqiMarkers.filter((m) => m.id !== center.id && (m.category === 'wind' || m.category === 'water')).map((m) => {
			const ev = this.evaluateMarker(m);
			return { label: m.label, sectorName: ev.sector ? ev.sector.name : '未定位', windOrWater: ev.sector ? ev.actual : null };
		});
		return { centerLabel: center.label, items };
	},

	// ── 八卦阳宅法分析（读图上 bagua 标记：成员→名上位下64卦+应期+排位+形神；格局→四类象）──
	buildBaguaAnalysis() {
		const list = this.currentModeMarkers();
		const dirOf = (gua) => (gua ? (GUA_8.find((g) => g.gua === gua) || {}).dir || '' : '');
		const sectorGuaOf = (m) => {
			const sector = this.getSectorForPoint(m);
			return { sector: sector ? { num: sector.num, name: sector.name } : null, gua: sector ? guaBySectorNum(sector.num) : null };
		};
		const members = list.filter((m) => m.kind === 'member').map((m) => {
			const { sector, gua: roomGua } = sectorGuaOf(m);
			const benmingGua = m.benmingGua;
			const hex = roomGua ? composeHexagram(benmingGua, roomGua) : null;
			return {
				id: m.id, role: m.role, benmingGua, color: m.color, sector, roomGua, roomDir: dirOf(roomGua),
				hex, text: hex ? HEXAGRAM_TEXTS[hex.no] : null, meta: hex ? HEXAGRAM_META[hex.no] : null,
				timing: hex ? computeTiming(hex, { benmingGua, roomGua }) : null,
				rankShift: roomGua ? computeRankShift(benmingGua, roomGua) : null,
				shenxing: roomGua ? namePositionRelation(benmingGua, roomGua) : null,
			};
		});
		const features = list.filter((m) => m.kind === 'feature').map((m) => {
			const { sector, gua } = sectorGuaOf(m);
			return { id: m.id, feature: m.feature, label: m.label, short: m.short, color: m.color, sector, gua, roomDir: dirOf(gua), family: gua ? GUA_TO_ROLE[gua] : '', judge: gua ? featureJudgment(m.feature, gua) : null };
		});
		return { members, features };
	},
};
