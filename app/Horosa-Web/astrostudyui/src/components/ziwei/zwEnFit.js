import { currentScriptMode, toDisplayScript, UI_EN } from '../../utils/scriptMode';

// 英文界面:紫微盘内宫名 / 四化徽字 / 飞宫徽字的字号是按一两个汉字的宽度定的,译文(Wealth / Quan)更长 ——
// 按译文长度收字号落回原框。中文(简 / 繁)一律原样返回。两种盘式(ZWHouse / ZWHouseSangHe)共用。
// scope:译文所在的分区(盘格角标是 kincorner,其余都在 ziwei)
export function enFitFontSize(text, boxW, size, scope = 'ziwei'){
	if(currentScriptMode() !== UI_EN){ return size; }
	const src = `${text || ''}`;
	const shown = `${toDisplayScript(src, scope) || src}`;
	if(!shown || shown === src){ return size; }
	return Math.max(8, Math.min(size, (boxW * 0.94) / (shown.length * 0.6)));
}

// d3 选中的徽字(drawTextV 画出的逐字 text)按译文收字号。四个字母的(Quan)收到最小仍贴着徽框两边,
// 再收一档字重与字距,左右留出空
export function enFitBadgeText(sel, text, boxW, fallbackSize){
	if(currentScriptMode() !== UI_EN || !sel){ return; }
	const cur = parseFloat(sel.select('text').attr('font-size')) || fallbackSize;
	const fit = enFitFontSize(text, boxW * 0.9, cur);
	if(fit < cur){ sel.selectAll('text').attr('font-size', fit); }
	if(`${toDisplayScript(`${text || ''}`, 'ziwei')}`.length > 3){
		sel.selectAll('text').attr('font-weight', 700).attr('letter-spacing', '-0.03em');
	}
}

// 徽框左右的内缩:英文档占满一整列(相邻两列之间只留一线空),字才放得开;中文档原样
export function enBadgeInset(margin){
	return currentScriptMode() === UI_EN ? Math.min(margin, 0.6) : margin;
}

// 盘格里的宫名:去掉「宫」字。命宫去掉后只剩一个「命」字、没有单字译名,英文档写宫名环上那种短名(Life)
export function palaceCellName(name){
	const short = `${name || ''}`.replace(/[宫宮]$/, '');
	return currentScriptMode() === UI_EN && short === '命' ? toDisplayScript('命宫', 'ringpalace') : short;
}

// 宫名字号:英文档各宫同一把尺 —— 短名(Life)按六个字母算,不比旁边的 Wealth / Career 大出一截
export function palaceNameSize(name, boxW, size){
	if(currentScriptMode() !== UI_EN){ return size; }
	const shown = `${toDisplayScript(name, 'ziwei') || name}`;
	return Math.max(8, Math.min(size, (boxW * 0.94) / (Math.max(6, shown.length) * 0.53)));   // 粗体衬线字母平均约半个字宽;落笔后十二宫再按实测收成同一个字号
}

// 「来因」「身宫」小框:中文档竖排两字;英文档没法竖着拆字母,改成横写短词(Origin / Body)的小框,底边与竖排的框对齐。
// draw = 竖排的画法。返回占去的宽度,供下一个小框往左排
export function drawPalaceMark(svgOwner, word, { x, y, w, h, color }, draw){
	if(currentScriptMode() !== UI_EN){ draw(word.split('')); return w; }
	const shown = `${toDisplayScript(word, 'ziwei')}`.replace(/ Palace$/, '');
	const size = Math.max(10, Math.min(12, w * 0.8));
	const boxW = Math.round(shown.length * size * 0.58 + 8);
	const boxH = size + 6;
	const left = x + w - boxW;
	const top = y + h - boxH;
	const g = svgOwner.append('g');
	g.append('rect').attr('fill', 'transparent').attr('stroke', color).attr('rx', 3).attr('ry', 3)
		.attr('x', left).attr('y', top).attr('width', boxW).attr('height', boxH);
	g.append('text').attr('x', left + boxW / 2).attr('y', top + boxH / 2 + 0.5)
		.attr('dominant-baseline', 'middle').attr('text-anchor', 'middle')
		.attr('fill', color).attr('stroke', 'none').attr('font-size', `${size}px`).attr('font-weight', 600)
		.text(shown);
	return boxW;
}

// 星名下的庙旺字:一列只有一个汉字宽,英文整词(Temple / Prosperous)会压到旁边几列上。盘上写拼音短写(与 Lu / Quan / Ke / Ji 同一种写法),
// 整词放进悬停说明。中文档返回 null = 照旧画汉字
const STAR_LIGHT_SHORT = { 庙: 'Miao', 旺: 'Wang', 得: 'De', 地: 'Di', 利: 'Li', 平: 'Ping', 闲: 'Idle', 不: 'Bu', 陷: 'Xian' };
export function starLightShort(light){
	return currentScriptMode() === UI_EN ? (STAR_LIGHT_SHORT[light] || null) : null;
}
export function drawStarLightShort(svgOwner, light, { x, y, w, h, color }){
	const shown = starLightShort(light);
	const em = Array.from(shown).reduce((sum, ch)=>sum + (/[MW]/.test(ch) ? 0.95 : (/[il]/.test(ch) ? 0.3 : 0.6)), 0);
	const g = svgOwner.append('g');
	const t = g.append('text').attr('x', x + w / 2).attr('y', y + h / 2)
		.attr('dominant-baseline', 'middle').attr('text-anchor', 'middle')
		.attr('fill', color).attr('stroke', 'none').attr('font-weight', 600)
		.attr('font-size', `${Math.max(8, Math.min(h, 10, (w * 0.92) / em))}px`)
		.text(shown);
	t.append('title').text(`${shown} (${toDisplayScript(light, 'ziwei')})`);
	return g;
}

// 宫角的长生十二神:英文档横写拼音,去掉括号里的释义(Shuai (Decline) 会伸出宫格),右缘对齐。返回占去的宽度;中文档返回 0 = 照旧竖排
export function drawLifeStage(svgOwner, phase, { right, bottom, color }){
	if(currentScriptMode() !== UI_EN || !phase){ return 0; }
	const full = `${toDisplayScript(phase, 'ziwei')}`;
	const shown = full.replace(/\s*\(.*\)$/, '');
	const size = 11;
	const t = svgOwner.append('g').append('text').attr('x', right).attr('y', bottom - size / 2 - 1)
		.attr('dominant-baseline', 'middle').attr('text-anchor', 'end')
		.attr('fill', color).attr('stroke', 'none').attr('font-size', `${size}px`).attr('font-weight', 500)
		.text(shown);
	if(full !== shown){ t.append('title').text(full); }
	return Math.round(shown.length * size * 0.56) + 2;
}
