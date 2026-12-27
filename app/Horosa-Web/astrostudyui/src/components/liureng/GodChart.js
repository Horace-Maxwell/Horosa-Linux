import * as AstroConst from '../../constants/AstroConst';
import * as LRConst from './LRConst';
import {randomStr, isNumber} from '../../utils/helper';
import { drawTextH } from '../graph/GraphHelper';
import { fitSvgTextWidth } from '../../utils/svgDesignBox';
import { isUiEnglish } from '../../utils/uiEnglish';
import { enBoardWord, layoutKeyValueRows } from '../graph/enBoardText';


class GodChart {
	// color 按访问时读当前调色板(切明暗后重画即新色);显式赋值仍优先 —— 构造期 this.x = AstroColor.y 会把旧主题的色存进实例
	get color(){ return this._colorOverride !== undefined ? this._colorOverride : AstroConst.AstroColor.Stroke; }
	set color(v){ this._colorOverride = v; }
	constructor(option){
		this.owner = option.owner;
		this.title = option.title;
		this.gods = option.gods ? option.gods : [];

		this.x = option.x;
		this.y = option.y;
		this.width = option.width;
		this.height = option.height;

		this.divTooltip = option.divTooltip;

		this.id = 'chart' + randomStr(8);

		this.svg = null;
		this.bgColor = LRConst.getHouseColor(0);
		this.margin = 2;
		this.titleFontSize = 20;
		this.godFontSize = 16;

	}

	draw(){
		this.owner.select('#' + this.id).remove();
		let container = this.owner.append('g').attr('id', this.id);
		this.svg = container;
		this.svg.append('rect')
			.attr('fill', AstroConst.AstroColor.ChartBackgroud)
			.attr('x', this.x).attr('y', this.y)
			.attr('width', this.width).attr('height', this.height);

		this.drawGods();
	}

	// 英文界面:逐字拆开画的字译不了、也排不成英文;整词画成一段文字,名太长按词折行,一张表同一个字号
	drawGodsEnglish(){
		const pad = 5;
		const th = this.titleFontSize + this.margin * 2;
		const scope = `${/长生/.test(this.title) ? 'bazi ' : ''}cnyibu liureng glyphtext`;   // 十二长生的单字(衰 / 病 / 墓)用八字页那套译名
		const g = this.svg.append('g').attr('data-horosa-i18n', scope);
		const inner = this.width - pad * 2;
		const put = (txt, x, y, size, maxW, anchor, weight, group)=>{
			const t = g.append('text')
				.attr('x', x).attr('y', y)
				.attr('text-anchor', anchor).attr('dominant-baseline', 'central')
				.attr('font-size', size).attr('font-weight', weight)
				.style('fill', this.color)
				.text(txt);
			fitSvgTextWidth(t.node(), maxW, 8, group);
		};
		g.append('rect').attr('fill', this.bgColor).attr('x', this.x).attr('y', this.y).attr('width', this.width).attr('height', th);
		put(this.title, this.x + this.width / 2, this.y + th / 2, 13, inner, 'middle', 600);
		const top = this.y + th + this.margin;
		const height = this.height - th - this.margin * 2;
		const words = this.gods.map((god)=>({ k: enBoardWord(god.key, scope), v: enBoardWord(god.value, scope) }));
		const plan = layoutKeyValueRows(words, { width: inner, height, max: 11 });
		if(plan){
			plan.rows.forEach((r)=>{
				r.lines.forEach((line, i)=>put(line, this.x + pad, top + r.y + plan.lineH * (i + 0.5), plan.size, inner, 'start', 500, this.id));
				put(r.v, this.x + this.width - pad, top + r.y + plan.lineH * 0.5, plan.size, inner, 'end', 500, this.id);
			});
			return;
		}
		// 条目太多、折行也放不下:一行一条,整张表收成同一个字号
		const rowH = height / Math.max(1, words.length);
		const size = Math.min(11, rowH * 0.8);
		const keyW = (inner - pad) * 0.62;
		words.forEach((r, i)=>{
			const cy = top + rowH * (i + 0.5);
			put(r.k, this.x + pad, cy, size, keyW, 'start', 500, this.id);
			put(r.v, this.x + this.width - pad, cy, size, inner - pad - keyW, 'end', 500, this.id);
		});
	}

	drawGods(){
		if(isUiEnglish()){ this.drawGodsEnglish(); return; }
		let x = this.x;
		let y = this.y;
		let w = this.width;
		let h = this.titleFontSize + this.margin*2;
		let realW = this.width - this.margin*2;
		let realH = this.height - this.margin*2;

		this.svg.append('rect')
			.attr('fill', this.bgColor)
			.attr('x', x).attr('y', y)
			.attr('width', w).attr('height', h);

		let txtdata = this.title.split('');
		drawTextH(this.svg, txtdata, x, y, w, h, this.margin*2, this.color, 400);
		
		y = y + h + this.margin;
		let namewidth = this.godFontSize*3;
		if(namewidth > realW / 2){
			namewidth = realW / 2;
		}
		let nameX = x + this.margin;
		let godX = x + namewidth + this.margin*2;
		let godH = this.godFontSize * 1.5;
		let godw = realW - namewidth - this.margin*2;
		let godsH = realH - h - this.margin*2;
		let eachH = godsH / this.gods.length;
		if(eachH < godH){
			godH = eachH;
		}

		
		for(let i=0; i<this.gods.length; i++){
			let god = this.gods[i];
			let txtdata = god.key.split('');
			drawTextH(this.svg, txtdata, nameX, y, namewidth, godH, this.margin, this.color, 300);
			
			txtdata = god.value.split('');
			let tmp = [];
			let txt = '';
			let numcnt = 0;
			for(let j=0; j<txtdata.length; j++){
				txt = txt + txtdata[j];
				if(isNumber(txtdata[j])){
					numcnt = numcnt + 1;
					if(txt.length === 2){
						tmp.push(txt);
						txt = '';	
					}
				}else{
					tmp.push(txt);
					txt = '';
				}	
			}
			
			txtdata = tmp;
			let totalw = (this.godFontSize + this.margin) * (god.value.lenght - numcnt/2);
			if(totalw < godw){
				godw = totalw;
			}

			drawTextH(this.svg, txtdata, godX, y, godw, godH, this.margin, this.color, 100);

			y = y + godH;	
		}
	}

}

export default GodChart;
