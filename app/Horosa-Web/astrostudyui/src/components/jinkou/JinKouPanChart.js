import { isUiEnglish, isUiPhraseMode } from '../../utils/uiEnglish';
import * as d3 from 'd3';
import { leapPrefix } from '../../utils/lunarText';
import * as AstroConst from '../../constants/AstroConst';
import { formatDate } from '../../utils/helper';
import { drawTextH, } from '../graph/GraphHelper';
import LRCircleChart from '../liureng/LRCircleChart';
import LRChart from '../liureng/LRChart';
import KeChart from '../liureng/KeChart';
import ChuangChart from '../liureng/ChuangChart';
import GodChart from '../liureng/GodChart';
import * as LRConst from '../liureng/LRConst';
import { HourZi, } from '../gua/GuaConst';
import { JinKouElementColor } from './JinKouCalc';
import { fitSvgDesignBox, fitSvgTextWidth } from '../../utils/svgDesignBox';
import { enBoardWord, estTextWidth, wrapBoardWords } from '../graph/enBoardText';
import { svgBox } from '../../utils/svgBox';

// 金口诀盘的设计尺寸下限(CSS px):外边距 20×2 + 标题 50 + 两行象限各 ≥ 338(表格段 72+150+76 + 两处间距 20 + 象限内边距 20)= 766 高,
// 末段四行神煞每行 19 高,字不压到格线;
// 宽 660 是四课 / 三传两张表的字号与列宽拐点(实测:宽 540 时最小字 9 px、互叠 16 对,≥ 660 稳定)。
// 盘比它小时按设计尺寸画、viewBox 整体等比缩回(此前按实际宽度直接画、字号随宽线性缩,1.8 档宽 271 时最小字不到 1 px;
// 又靠撑高 702 + 中栏双滚动兜住高度)。放得下时不写 viewBox,逐像素不变。
export const JK_DESIGN_MIN_W = 660;
export const JK_DESIGN_MIN_H = 766;

function safeText(val, def = '—'){
	if(val === undefined || val === null || val === ''){
		return def;
	}
	return `${val}`;
}

// 格里的字:空的写「—」,有字一律写全(放不下由字号去让,见 drawText)
const cellText = (txt)=>safeText(txt, '') || '—';

// 行标签列的字号:整列用同一个字号,按最长的标签缩到列宽内(不低于 min),标签不截成「人…」。
function fitLabelFontSize(labels, width, base, min){
	let longest = 1;
	(labels || []).forEach((one)=>{
		const len = safeText(one, '').length;
		if(len > longest){
			longest = len;
		}
	});
	const fit = Math.floor(width / (longest * 0.95));
	return Math.max(min, Math.min(base, fit));
}

// 英文界面:三段表的格子按英文词长另排列宽与行高(中文一两个字的格子放不下 Monthly General),标签一个字号、值一个字号。
// 用词取本盘的短写(分区 jinkouboard):贵神神煞写 Gui Shen Sha,与右边「干煞 Stem Sha / 月煞 Month Sha」同一种写法
const EN_SCOPE = 'jinkouboard cnyibu';
const EN_LABEL_SIZE = 10.5;
const EN_VALUE_SIZE = 11.5;
const isLatin = (t)=>!/[\u2e80-\u9fff]/.test(t);

// 神煞一行的几项:一行放得下就一行,放不下从中间哪一项断开能让较长的那行最短就从哪断
function splitShaLine(value, room){
	const items = `${value || ''}`.split('、').map((t)=>enBoardWord(t === '无' ? 'None' : t, EN_SCOPE)).filter(Boolean);
	const whole = items.join(', ');
	if(items.length < 2 || estTextWidth(whole, EN_VALUE_SIZE) <= room){ return [whole]; }
	let best = null;
	for(let i = 1; i < items.length; i += 1){
		const pair = [`${items.slice(0, i).join(', ')},`, items.slice(i).join(', ')];
		const longest = Math.max(...pair.map((t)=>estTextWidth(t, 10)));
		if(!best || longest < best.longest){ best = { pair, longest }; }
	}
	return best.pair;
}

function extractBranch(value){
	if(value === undefined || value === null){
		return '';
	}
	const txt = `${value}`;
	const match = txt.match(/[子丑寅卯辰巳午未申酉戌亥]/);
	return match ? match[0] : txt;
}

class JinKouPanChart {
	// bgColor / color 按访问时读当前调色板(切明暗后重画即新色);显式赋值仍优先 —— 构造期 this.x = AstroColor.y 会把旧主题的色存进实例
	get bgColor(){ return this._bgColorOverride !== undefined ? this._bgColorOverride : AstroConst.AstroColor.Fill; }
	set bgColor(v){ this._bgColorOverride = v; }
	get color(){ return this._colorOverride !== undefined ? this._colorOverride : AstroConst.AstroColor.Stroke; }
	set color(v){ this._colorOverride = v; }
	constructor(options){
		this.chartId = options.id;
		this.chartObj = options.chartObj;
		this.fields = options.fields;
		this.tooltipId = options.tooltipId;
		this.nongli = options.nongli;
		this.liureng = options.liureng;
		this.runyear = options.runyear;
		this.gender = options.gender;
		this.zhangshengElem = options.zhangshengElem;
		this.guireng = options.guireng;
		this.jinkouData = options.jinkouData;

		this.margin = 20;
		this.svgTopgroup = null;
		this.svg = null;

		this.fontSize = 20;
		this.labelBg = LRConst.getHouseColor(0);

		this.rengs = [];
		this.yue = null;
		if(this.chartObj){
			for(let i=0; i<this.chartObj.objects.length; i++){
				const obj = this.chartObj.objects[i];
				if(obj.id === AstroConst.SUN){
					this.yue = LRConst.getSignZi(obj.sign);
					break;
				}
			}
		}

		this.ke = null;
	}

	set chart(chartobj){
		this.chartObj = chartobj;
		this.yue = null;
		if(!chartobj || !chartobj.objects){
			return;
		}
		for(let i=0; i<chartobj.objects.length; i++){
			const obj = chartobj.objects[i];
			if(obj.id === AstroConst.SUN){
				this.yue = LRConst.getSignZi(obj.sign);
				break;
			}
		}
	}

	set jinkou(data){
		this.jinkouData = data;
	}

	draw(){
		if(this.chartObj === undefined || this.chartObj === null){
			return null;
		}
		// 同 JinKouChart.drawChart:空盘对象 / 农历未到位不画(取贵人、取四课都要日柱)
		if(!this.chartObj.nongli || !this.chartObj.nongli.dayGanZi){
			return null;
		}
		const svgdom = document.getElementById(this.chartId);
		if(svgdom === undefined || svgdom === null){
			return null;
		}
		if(svgBox(svgdom).width === 0 || svgBox(svgdom).height === 0){
			return null;
		}
		const { width, height } = fitSvgDesignBox(svgdom, JK_DESIGN_MIN_W, JK_DESIGN_MIN_H);

		const realW = width - this.margin * 2;
		const realH = height - this.margin * 2;

		// 调色板(明暗主题)在每次 draw 时重读,而非构造时缓存一次——
		// 否则盘底(bgColor)/描边(color)/标签底(labelBg)停在「图表对象构造那一刻」的旧主题,
		// 切暗黑后整块盘底仍是白色(很丑)。配合 JinKouChart 的 appearance observer 重绘,主题即时跟随。
		this.labelBg = LRConst.getHouseColor(0);

		const svgid = `#${this.chartId}`;
		this.svg = d3.select(svgid);
		this.svg.html('');
		this.svg.attr('stroke', this.color).attr('stroke-width', 1);

		this.svgTopgroup = this.svg.append('g');
		this.svgTopgroup.append('rect')
			.attr('fill', this.bgColor)
			.attr('stroke', this.color)
			.attr('x', this.margin)
			.attr('y', this.margin)
			.attr('width', realW)
			.attr('height', realH);

		const titleH = 50;
		const w = realW / 2;
		const h = (realH - titleH) / 2;
		const cords = [];
		cords[0] = { x: this.margin, y: this.margin + titleH, w: w, h: h };
		cords[1] = { x: this.margin + w, y: this.margin + titleH, w: w, h: h };
		cords[2] = { x: this.margin, y: this.margin + titleH + h, w: w, h: h };
		cords[3] = { x: this.margin + w, y: this.margin + titleH + h, w: w, h: h };

		const titleords = { x: this.margin, y: this.margin, w: realW, h: titleH };
		this.drawLiuRengCircle(cords[0]);
		this.drawKeChuan(cords[1]);
		this.drawJinKouTables(cords[2]);
		this.drawRightGodPanels(cords[3]);
		this.drawTitle(titleords);
		return null;
	}

	drawLiuRengCircle(cord){
		const w = cord.w - this.margin;
		const h = cord.h - this.margin;
		const x = cord.x + this.margin / 2;
		const y = cord.y + this.margin / 2;

		const opt = {
			chartObj: this.chartObj,
			fields: this.fields,
			x: x,
			y: y,
			width: w,
			height: h,
			owner: this.svgTopgroup,
			yue: this.yue,
			nongli: this.nongli,
			guireng: this.guireng,
		};

		let chartsvg = null;
		if(LRConst.LRChartType === LRConst.LRChart_Square){
			chartsvg = new LRChart(opt);
		}else{
			chartsvg = new LRCircleChart(opt);
		}
		this.rengs[0] = chartsvg;
		this.rengs[0].draw();
		this.ke = this.rengs[0].getKe();
	}

	drawKeChuan(cord){
		const w = (cord.w - this.margin * 2) * 4 / 7;
		const h = cord.h - this.margin;
		const x = cord.x + this.margin / 2;
		const y = cord.y + this.margin / 2;

		if(this.rengs.length === 0 || this.rengs[0] === undefined || this.rengs[0] === null){
			return;
		}

		let opt = {
			chartObj: this.chartObj,
			x: x,
			y: y,
			width: w,
			height: h,
			owner: this.svgTopgroup,
			ke: this.ke,
			nongli: this.nongli,
			guireng: this.guireng,
		};
		const kesvg = new KeChart(opt);
		this.rengs[1] = kesvg;
		this.rengs[1].draw();

		const w1 = (cord.w - this.margin * 2) * 3 / 7;
		const h1 = h;
		const x1 = cord.x + w + this.margin;
		const y1 = y;
		opt = {
			chartObj: this.chartObj,
			x: x1,
			y: y1,
			width: w1,
			height: h1,
			owner: this.svgTopgroup,
			ke: this.ke,
			nongli: this.nongli,
			guireng: this.guireng,
			liuRengChart: this.rengs[0],
		};
		const csvg = new ChuangChart(opt);
		this.rengs[2] = csvg;
		this.rengs[2].draw();
	}

	getColorByToken(token, def = AstroConst.AstroColor.TextStroke){
		const txt = `${token || ''}`;
		for(let i=0; i<txt.length; i++){
			const one = txt.substr(i, 1);
			if(LRConst.GanZiWuXing[one]){
				const elem = LRConst.GanZiWuXing[one];
				if(JinKouElementColor[elem]){
					return JinKouElementColor[elem];
				}
			}
		}
		return def;
	}

	resolveTextColor(color){
		return color && color !== '#262626' ? color : AstroConst.AstroColor.TextStroke;
	}

	drawCell(x, y, w, h, fill){
		this.svgTopgroup.append('rect')
			.attr('x', x)
			.attr('y', y)
			.attr('width', w)
			.attr('height', h)
			.attr('fill', fill || AstroConst.AstroColor.ChartBackgroud)
			.attr('stroke', this.color)
			.attr('stroke-width', 1);
	}

	// 英文档的一格:译成英文后按字母宽放字号;单个汉字(干支)照旧用大字。group 相同的收成同一个字号
	drawEnText({ x, y, w, h, text, fontSize = 16, padding = 4, align = 'center', color, fontWeight, bold, group, wrap }){
		// 四大空亡这一格的「无」是话,不是盘面字形(同 drawText)
		const shown = `${text}` === '无' ? 'None' : enBoardWord(text, EN_SCOPE);
		if(!shown){ return; }
		const latin = isLatin(shown);
		const size = Math.min(latin ? (group === 'jk-label' ? EN_LABEL_SIZE : EN_VALUE_SIZE) : fontSize, h * 0.82);
		// 一格里两个词(Metal Prosperous、Void/Four Voids):一行放不下就上下两行
		if(wrap && latin && estTextWidth(shown, size) > w - padding * 2){
			const lines = shown.includes('/') ? shown.split('/') : wrapBoardWords(shown, 9, w, 2);
			if(lines && lines.length === 2){
				lines.forEach((one, k)=>this.drawEnText({ x, y: y + h / 2 + (k - 1) * 12, w, h: 12 / 0.82, text: one, padding, align, color, fontWeight, bold, group }));
				return;
			}
		}
		const node = this.svgTopgroup.append('text')
			.attr('x', align === 'left' ? x + padding : x + w / 2)
			.attr('y', y + h / 2)
			.attr('data-horosa-i18n', EN_SCOPE)
			.attr('dominant-baseline', 'central')
			.attr('text-anchor', align === 'left' ? 'start' : 'middle')
			.attr('font-size', `${size}px`)
			.attr('font-weight', fontWeight || (bold ? 650 : 400))
			.attr('stroke', 'none')
			.attr('fill', color || AstroConst.AstroColor.TextStroke)
			.text(shown);
		fitSvgTextWidth(node.node(), Math.max(1, w - padding * 2), 7, latin ? group : '');
	}

	drawText(option){
		if(option.group && isUiEnglish()){ this.drawEnText(option); return; }
		const x = option.x;
		const y = option.y;
		const w = option.w;
		const h = option.h;
		const baseFont = option.fontSize ? option.fontSize : 16;
		const padding = option.padding !== undefined ? option.padding : 6;
		// 放不下就缩字号,字一个不丢
		const rawLen = option.text === undefined || option.text === null ? 0 : `${option.text}`.length;
		const room = Math.max(1, w - padding * 2);
		const align = option.align ? option.align : 'center';
		// 居中的字略宽时两边各压一点内距;靠左的只会往右伸、碰到右边线,按整字宽算
		const fitFont = rawLen > 0 ? room / (rawLen * (align === 'left' ? 1 : 0.95)) : baseFont;
		const fontSize = Math.max(Math.min(baseFont, fitFont, h * 0.82), 7);
		const color = option.color ? option.color : AstroConst.AstroColor.TextStroke;
		const fontWeight = option.fontWeight ? option.fontWeight : (option.bold ? 650 : 400);

		const tx = align === 'left' ? x + padding : x + w / 2;
		const anchor = align === 'left' ? 'start' : 'middle';
		let txt = '';
		let rawText = option.text === undefined || option.text === null ? '' : `${option.text}`;
		// 神煞行的「无」是话,不是盘面字形:英文档 None、日文档 なし(日文档盘面只换字形,不会把「無」换成话)
		if(rawText === '无' && isUiEnglish()){ rawText = 'None'; }else if(rawText === '无' && isUiPhraseMode()){ rawText = 'なし'; }
		if(option.allowEmpty && rawText === ''){
			txt = '';
		}else{
			txt = cellText((rawText === 'None' || rawText === 'なし') ? rawText : option.text);
		}
		const node = this.svgTopgroup.append('text')
			.attr('x', tx)
			.attr('y', y + h / 2)
			.attr('dominant-baseline', 'middle')
			.attr('text-anchor', anchor)
			.attr('font-size', `${fontSize}px`)
			.attr('font-weight', fontWeight)
			.attr('stroke', 'none')
			.attr('fill', color)
			.text(txt);
		// 上面按中文字数估的字号;界面译成英文后字串变长(将神名拼音)会越出格子 —— 译文落地后按实测宽再收一次(放得下就不动)。
		// 限宽取「格内可用宽」与「中文按这个字号的本来宽」中较大者:中文估宽本就略紧(压进内距),不因这次实测被再收小
		// 英文字串长,按中文宽放行会画出格子:英文档一律以格内可用宽为限
		fitSvgTextWidth(node.node(), isUiEnglish() ? room : Math.max(room, rawLen * fontSize), 7);
	}

	drawTopLineSection(x, y, w, h){
		const meta = this.jinkouData && this.jinkouData.topInfo ? this.jinkouData.topInfo : {};
		const rowH = h / 2;
		const rows = [[{
			text: '地分',
			color: AstroConst.AstroColor.TextStroke,
			fill: this.labelBg,
			widthRate: 0.16,
		}, {
			text: safeText(meta.diFen, ''),
			color: this.getColorByToken(meta.diFen),
			fill: AstroConst.AstroColor.ChartBackgroud,
			widthRate: 0.17,
		}, {
			text: '月将',
			color: AstroConst.AstroColor.TextStroke,
			fill: this.labelBg,
			widthRate: 0.16,
		}, {
			text: safeText(meta.yuejiang, ''),
			color: this.getColorByToken(meta.yuejiang),
			fill: AstroConst.AstroColor.ChartBackgroud,
			widthRate: 0.17,
		}, {
			text: '占时',
			color: AstroConst.AstroColor.TextStroke,
			fill: this.labelBg,
			widthRate: 0.16,
		}, {
			text: safeText(meta.zhanshi, ''),
			color: this.getColorByToken(meta.zhanshi),
			fill: AstroConst.AstroColor.ChartBackgroud,
			widthRate: 0.18,
		}], [{
			text: '空亡',
			color: AstroConst.AstroColor.TextStroke,
			fill: this.labelBg,
			widthRate: 0.20,
		}, {
			text: safeText(meta.xunKong, ''),
			color: AstroConst.AstroColor.MC,
			fill: AstroConst.AstroColor.ChartBackgroud,
			widthRate: 0.28,
		}, {
			text: '四大空亡',
			color: AstroConst.AstroColor.TextStroke,
			fill: this.labelBg,
			widthRate: 0.24,
		}, {
			text: safeText(meta.siDaKong, ''),
			color: this.getColorByToken(meta.siDaKong, AstroConst.AstroColor.MC),
			fill: AstroConst.AstroColor.ChartBackgroud,
			widthRate: 0.28,
		}]];
		if(isUiEnglish()){
			const rates = [[0.15, 0.08, 0.31, 0.08, 0.3, 0.08], [0.33, 0.18, 0.33, 0.16]];
			rows.forEach((cells, r)=>cells.forEach((c, i)=>{ c.widthRate = rates[r][i]; }));
		}
		for(let r=0; r<rows.length; r++){
			const cells = rows[r];
			let cx = x;
			const cy = y + rowH * r;
			for(let i=0; i<cells.length; i++){
				const one = cells[i];
				const cw = w * one.widthRate;
				this.drawCell(cx, cy, cw, rowH, one.fill);
				this.drawText({
					x: cx,
					y: cy,
					w: cw,
					h: rowH,
					text: one.text,
					fontSize: 15,
					color: one.color,
					fontWeight: 600,
					group: i % 2 ? 'jk-value' : 'jk-label',
				});
				cx += cw;
			}
		}
	}

	drawMiddleSection(x, y, w, h){
		const rows = this.jinkouData && this.jinkouData.rows ? this.jinkouData.rows : [];
		const yongLabel = this.jinkouData && this.jinkouData.yongYao ? this.jinkouData.yongYao.label : '';
		const cleanVal = (val)=>{
			const txt = safeText(val, '');
			if(txt === '-' || txt === '—' || txt === '无'){
				return '';
			}
			return txt;
		};
		const shortKong = (val)=>{
			let txt = cleanVal(val);
			if(txt === ''){
				return '';
			}
			txt = txt.replace(/四大空亡/g, '四空');
			txt = txt.replace(/空亡/g, '空');
			txt = txt.replace(/\s*[\/&]\s*/g, '/');
			return txt;
		};
		if(rows.length === 0){
			this.drawCell(x, y, w, h, AstroConst.AstroColor.ChartBackgroud);
			this.drawText({
				x: x,
				y: y,
				w: w,
				h: h,
				text: '暂无金口诀数据',
				fontSize: 18,
			});
			return;
		}
		const en = isUiEnglish();
		const widths = en ? [0.22, 0.07, 0.09, 0.045, 0.21, 0.22, 0.145] : [0.13, 0.09, 0.13, 0.07, 0.14, 0.19, 0.25];
		const rowH = h / rows.length;
		const xs = [x];
		for(let i=0; i<widths.length; i++){
			xs.push(xs[xs.length - 1] + w * widths[i]);
		}
		this.svgTopgroup.append('rect')
			.attr('x', x)
			.attr('y', y)
			.attr('width', w)
			.attr('height', h)
			.attr('fill', AstroConst.AstroColor.ChartBackgroud)
			.attr('stroke', 'none');
		const labelPad = 4;
		const labelFont = fitLabelFontSize(rows.map((r)=>r.label), w * widths[0] - labelPad * 2, 17, 11);
		for(let i=0; i<rows.length; i++){
			const row = rows[i];
			const showContent = cleanVal(row.content);
			// 阴阳列(紧邻干支)：阳=+、阴=−，与干支同色，旺衰列不再连写正负号。
			const ynSign = row.sign === '+' ? '+' : (row.sign === '-' ? '−' : '');
			const data = [
				{ text: row.label, color: AstroConst.AstroColor.TextStroke, align: 'center' },
				{ text: cleanVal(row.gan), color: this.resolveTextColor(row.ganColor), align: 'center' },
				{ text: showContent, color: this.resolveTextColor(row.contentColor), align: 'center' },
				{ text: ynSign, color: this.resolveTextColor(row.contentColor), align: 'center' },
				{ text: cleanVal(row.shenjiang), color: this.getColorByToken(showContent, '#5b3f91'), align: 'center' },
				{ text: cleanVal(row.power), color: this.resolveTextColor(row.powerColor), align: 'center' },
				{ text: shortKong(row.kong), color: row.kong && row.kong !== '—' ? AstroConst.AstroColor.MC : AstroConst.AstroColor.Stroke, align: 'center' },
			];
			for(let j=0; j<widths.length; j++){
				const cx = xs[j];
				const cw = xs[j + 1] - xs[j];
				if(j === 0){
					this.svgTopgroup.append('rect')
						.attr('x', cx)
						.attr('y', y + rowH * i)
						.attr('width', cw)
						.attr('height', rowH)
						.attr('fill', this.labelBg)
						.attr('stroke', 'none');
				}
				this.drawText({
					x: cx,
					y: y + rowH * i,
					w: cw,
					h: rowH,
					text: data[j].text,
					color: data[j].color,
					fontSize: j === 0 ? labelFont : 17,
					padding: j === 0 ? labelPad : undefined,
					align: data[j].align,
					allowEmpty: true,
					fontWeight: 600,
					group: j === 0 ? 'jk-label' : (j === 6 ? 'jk-kong' : 'jk-value'),
					wrap: j >= 4,
				});
			}
			if(yongLabel && row.label === yongLabel){
				const contentX = xs[2];
				const contentW = xs[3] - xs[2];
				const lineW = Math.max(22, contentW * 0.56);
				const lineX = contentX + (contentW - lineW) / 2;
				const lineY = y + rowH * i + (en ? Math.min(rowH / 2 + 12, rowH - 3) : rowH * 0.76);   // 英文档行矮一些,横线贴着字脚画
				this.svgTopgroup.append('line')
					.attr('x1', lineX)
					.attr('y1', lineY)
					.attr('x2', lineX + lineW)
					.attr('y2', lineY)
					.attr('stroke', AstroConst.AstroColor.TextStroke)
					.attr('stroke-width', 2);
			}
		}
		for(let i=1; i<rows.length; i++){
			this.svgTopgroup.append('line')
				.attr('x1', x)
				.attr('y1', y + rowH * i)
				.attr('x2', x + w)
				.attr('y2', y + rowH * i)
				.attr('stroke', this.color)
				.attr('stroke-width', 1);
		}
		this.svgTopgroup.append('line')
			.attr('x1', xs[1])
			.attr('y1', y)
			.attr('x2', xs[1])
			.attr('y2', y + h)
			.attr('stroke', this.color)
			.attr('stroke-width', 1);
		this.svgTopgroup.append('rect')
			.attr('x', x)
			.attr('y', y)
			.attr('width', w)
			.attr('height', h)
			.attr('fill', 'none')
			.attr('stroke', this.color)
			.attr('stroke-width', 1);
	}

	drawBottomSection(x, y, w, h){
		const rows = this.jinkouData && this.jinkouData.shenshaRows ? this.jinkouData.shenshaRows : [];
		if(rows.length === 0){
			this.drawCell(x, y, w, h, AstroConst.AstroColor.ChartBackgroud);
			return;
		}
		const rowH = h / rows.length;
		const en = isUiEnglish();
		const labelW = w * (en ? 0.31 : 0.22);
		const valueW = w - labelW;
		const labelPad = 4;
		const labelFont = fitLabelFontSize(rows.map((r)=>r.label), labelW - labelPad * 2, 16, 11);
		for(let i=0; i<rows.length; i++){
			const row = rows[i];
			const cy = y + rowH * i;
			this.drawCell(x, cy, labelW, rowH, this.labelBg);
			this.drawText({
				x: x,
				y: cy,
				w: labelW,
				h: rowH,
				text: row.label,
				fontSize: labelFont,
				padding: labelPad,
				fontWeight: 600,
				group: 'jk-label',
			});
			this.drawCell(x + labelW, cy, valueW, rowH, AstroConst.AstroColor.ChartBackgroud);
			if(en){
				const lines = splitShaLine(row.value, valueW - 16);
				const lineH = Math.min(rowH / lines.length, 13);
				lines.forEach((text, k)=>this.drawEnText({ x: x + labelW, y: cy + rowH / 2 + lineH * (k - lines.length / 2), w: valueW, h: lineH / 0.82, text, align: 'left', padding: 8, fontWeight: 600, group: 'jk-sha' }));
				continue;
			}
			this.drawText({
				x: x + labelW,
				y: cy,
				w: valueW,
				h: rowH,
				text: row.value,
				fontSize: 15,
				align: 'left',
				padding: 8,
				color: AstroConst.AstroColor.TextStroke,
				fontWeight: 600,
			});
		}
	}

	drawJinKouTables(cord){
		const x = cord.x + this.margin / 2;
		const y = cord.y + this.margin / 2;
		const w = cord.w - this.margin;
		const h = cord.h - this.margin;

		if(!this.jinkouData || !this.jinkouData.ready){
			this.drawCell(x, y, w, h, AstroConst.AstroColor.ChartBackgroud);
			this.drawText({
				x: x,
				y: y,
				w: w,
				h: h,
				text: '点击右侧“起盘”后显示金口诀盘',
				fontSize: 20,
			});
			return;
		}

		const gap = 10;
		if(isUiEnglish()){
			// 英文档:神煞一行常要两行字,把中间四行匀一点高度给它
			const top = Math.floor(h * 0.19);
			const mid = Math.floor(h * 0.38);
			this.drawTopLineSection(x, y, w, top);
			this.drawMiddleSection(x, y + top + gap, w, mid);
			this.drawBottomSection(x, y + top + mid + gap * 2, w, h - top - mid - gap * 2);
			return;
		}
		let topH = Math.floor(h * 0.16);
		let middleH = Math.floor(h * 0.50);
		if(topH < 72){
			topH = 72;
		}
		if(middleH < 150){
			middleH = 150;
		}
		if(topH + middleH + gap * 2 > h - 44){
			middleH = Math.max(120, h - topH - gap * 2 - 40);
		}
		const bottomH = h - topH - middleH - gap * 2;

		this.drawTopLineSection(x, y, w, topH);
		this.drawMiddleSection(x, y + topH + gap, w, middleH);
		this.drawBottomSection(x, y + topH + gap + middleH + gap, w, bottomH);
	}

	getRunYear(){
		return [{
			key: '行年',
			value: (this.runyear && this.runyear.year) || '—',
		}, {
			key: '年龄',
			value: this.runyear && this.runyear.age !== undefined && this.runyear.age !== null ? `${this.runyear.age}岁` : '—',
		}, {
			key: '性别',
			value: this.gender === 0 ? '女' : (this.gender === 1 ? '男' : '未知'),
		}];
	}

	getXun(){
		const dunDing = this.liureng.xun['遁丁'] || extractBranch(this.liureng.xun['旬丁']);
		return [{
			key: '旬空',
			value: this.liureng.xun['旬空'],
		}, {
			key: '旬首',
			value: this.liureng.xun['旬首'],
		}, {
			key: '旬尾',
			value: this.liureng.xun['旬尾'],
		}, {
			key: '遁丁',
			value: dunDing,
		}];
	}

	getData(obj){
		if(!obj || typeof obj !== 'object'){
			return [];
		}
		const res = [];
		for(const k in obj){
			const data = {
				key: k,
				value: obj[k],
			};
			const pidx = k.indexOf('(');
			if(pidx >= 0){
				data.key = k.substr(0, pidx);
			}
			if(data.value instanceof Array){
				data.value = data.value.join('');
			}
			res.push(data);
		}
		return res;
	}

	drawRightGodPanels(cord){
		const x = cord.x + this.margin / 2;
		const y = cord.y + this.margin / 2;
		const w = cord.w - this.margin;
		const h = cord.h - this.margin;

		if(this.liureng === undefined || this.liureng === null){
			this.drawCell(x, y, w, h, AstroConst.AstroColor.ChartBackgroud);
			this.drawText({
				x: x,
				y: y,
				w: w,
				h: h,
				text: '起盘后显示行年/旬日/旺衰/神煞',
				fontSize: 18,
			});
			return;
		}

		const gap = this.margin / 2;
		const cw = (w - gap * 2) / 3;
		const ch = (h - gap) / 2;
		const p1 = { x: x, y: y, w: cw, h: ch };
		const p2 = { x: x + cw + gap, y: y, w: cw, h: ch };
		const p3 = { x: x + (cw + gap) * 2, y: y, w: cw, h: ch };
		const p4 = { x: x, y: y + ch + gap, w: cw, h: ch };
		const p5 = { x: x + cw + gap, y: y + ch + gap, w: cw, h: ch };
		const p6 = { x: x + (cw + gap) * 2, y: y + ch + gap, w: cw, h: ch };

		new GodChart({
			x: p1.x,
			y: p1.y,
			width: p1.w,
			height: p1.h,
			owner: this.svgTopgroup,
			title: '行年',
			gods: this.getRunYear(),
		}).draw();

		new GodChart({
			x: p2.x,
			y: p2.y,
			width: p2.w,
			height: p2.h,
			owner: this.svgTopgroup,
			title: '旬日',
			gods: this.getXun(),
		}).draw();

		new GodChart({
			x: p3.x,
			y: p3.y,
			width: p3.w,
			height: p3.h,
			owner: this.svgTopgroup,
			title: '旺衰',
			gods: this.getData(this.liureng.season),
		}).draw();

		new GodChart({
			x: p4.x,
			y: p4.y,
			width: p4.w,
			height: p4.h,
			owner: this.svgTopgroup,
			title: '基础神煞',
			gods: this.getData(this.liureng.gods),
		}).draw();

		new GodChart({
			x: p5.x,
			y: p5.y,
			width: p5.w,
			height: p5.h,
			owner: this.svgTopgroup,
			title: '干煞',
			gods: this.getData(this.liureng.godsGan),
		}).draw();

		new GodChart({
			x: p6.x,
			y: p6.y,
			width: p6.w,
			height: p6.h,
			owner: this.svgTopgroup,
			title: '月煞',
			gods: this.getData(this.liureng.godsMonth),
		}).draw();
	}

	drawTitle(cord){
		let txt = '';
		if(this.liureng){
			if(this.nongli){
				txt = `真太阳时：${this.nongli.birth}`;
			}
			const fourcol = this.liureng.fourColumns;
			if(fourcol){
				txt = `${txt}； 八字：${fourcol.year.ganzi}年 ${fourcol.month.ganzi}月 ${fourcol.day.ganzi}日 ${fourcol.time.ganzi}时`;
			}
			if(this.nongli){
				const leap = leapPrefix(this.nongli);
				txt = `${txt}（${leap}${this.nongli.month}${this.nongli.day}）`;
			}

		}else if(this.nongli){
			const leap = leapPrefix(this.nongli);
			txt = `真太阳时：${this.nongli.birth}； 农历：${this.nongli.year}年 ${this.nongli.monthGanZi}月 ${this.nongli.dayGanZi}日 ${this.nongli.time}时（${leap}${this.nongli.month}${this.nongli.day}）`;
		}else{
			const dt = new Date();
			const h = dt.getHours();
			const zi = HourZi[h];
			txt = `起卦时间：${formatDate(dt)} ${zi}时`;
		}

		const marg = 2;
		let fontsz = 15;
		let unitLen = txt.length > 9 ? (txt.length - 9) : txt.length;
		if(unitLen <= 0){
			unitLen = 1;
		}
		let len = unitLen * fontsz;
		if(len > cord.w){
			len = cord.w;
			fontsz = cord.w / unitLen;
		}
		const hh = fontsz + marg * 2;
		const x = cord.x + cord.w / 2 - len / 2;
		const y = cord.y + cord.h / 2;
		drawTextH(this.svgTopgroup, [txt], x, y, len, hh, marg, this.color);
		// 盘头单行长串:按实测长度缩到盘宽(放得下不动;界面换成英文后更长,下一帧重量 —— 与卦占盘头同法)
		const top = this.svgTopgroup && this.svgTopgroup.node ? this.svgTopgroup.node() : null;
		const g = top ? top.lastChild : null;
		fitSvgTextWidth(g && g.querySelector ? g.querySelector('text') : null, cord.w - 8, 8);
	}

}

export default JinKouPanChart;
