// 河洛理数 · 中栏(要目、四柱、起卦详情、先天卦、后天卦、大限流年总表,一页铺完)与右栏细目。数全由 HeLuoMain.getModel 与 heluoLocal 算好,这里只画;大限流年总表在 HeLuoYears。
// 拼出来的短句(「内木旺／外金死」之类)保持原写法:英日文按这些句式译。
import React from 'react';
import { enT2s as plain } from '../../utils/scriptConvert/enT2s';
import {
	periodLiShu, duiGua, yaoText, guaInfo, yaoName,
	classifyErShu, zhongZong, shunFanShu, seasonFit, isXiongPair, mingGe, wangShuai, jiNian, shiJi,
} from '../../utils/heluoLocal';
import { Cell, Facts as RawFacts, Grid, PillarGrid, Sec, Stage, Strip, fourPillars as pillarsOf, has } from './StageParts';
import HeLuoYears, { GuaName, LiShu, Verdict } from './HeLuoYears';

// 引擎里的短句(卦名、断语、节候)是繁体底本;界面用字按当前语言走,先归一成简体再出。经文(orig)交给 Facts:简体界面折成简体,别的界面照原字。
function Facts({ rows, wide }){
	return <RawFacts wide={wide} rows={rows.filter(Boolean).map((r)=>(typeof r[1] === 'string' && !(r[2] && r[2].orig) ? [r[0], plain(r[1])] : r))} />;
}

const Gua = ({ children })=><span data-horosa-i18n="huangji">{plain(children || '')}</span>;
// 元堂爻位高下(古籍):五 > 二 > 三、四 > 初、上
const YUAN_RANK = { 5: '上吉（五最尊）', 2: '次吉（二得中）', 3: '中平（三四）', 4: '中平（三四）', 1: '下（初上位卑）', 6: '下（初上位卑）' };

// 六爻一列:纳甲六亲世应 · 爻画 · 爻名,元堂那一爻提亮
function GuaTable({ gua, najia }){
	return (
		<div className="shus-yaos">
			{[6, 5, 4, 3, 2, 1].map((p)=>{
				const nj = najia.find((x)=>x.yao === p) || {};
				const yang = gua.lines[p - 1] === 1;
				return (
					<div key={p} className={p === gua.yuan ? 'is-yuan' : ''}>
						<span><span className="shus-nowrap">{`${nj.liuqin || ''}${nj.ganzhi || ''}`}</span>{nj.shiYing ? <> <em className="shus-nowrap">{nj.shiYing}</em></> : null}</span>
						<i className={yang ? 'is-yang' : 'is-yin'}>{yang ? null : <><b /><b /></>}</i>
						<span>{yaoName(gua.lines, p)}</span>
					</div>
				);
			})}
		</div>
	);
}

const qiText = (ws)=>(ws ? `内${ws.low.wuxing}${ws.low.state}／外${ws.up.wuxing}${ws.up.state}` : '');

// 一卦一段:左边六爻,右边卦意与理数;下面经文(卦义、卦辞、总诀)与元堂那一爻的爻辞,全部写出
function GuaBlock({ m, title, sub, gua, najia, slot }){
	const { jg, extras } = m;
	const info = guaInfo(gua.name) || {};
	const dui = duiGua(gua.name);
	const yt = yaoText(gua.name, gua.yuan) || {};
	const ni = (info.mingtiao || {})[slot] || '';
	const paras = [
		['卦义', info.meaning], ['卦辞', info.guaci], ['总诀', info.zongjue], ['易经爻辞', yt.yaoci], ['摘要', yt.detail], ['诗歌', yt.shige], ['爻辞推命', ni],
	].filter((x)=>has(x[1]));
	return (
		<Sec title={title} extra={<span className="shus-quiet">{sub}</span>}>
			<Grid cols={2}>
				<Cell className="is-gua">
					<strong className="shus-gua-name"><GuaName g={gua} /> <Verdict v={info.verdict} /></strong>
					<GuaTable gua={gua} najia={najia(gua.name)} />
				</Cell>
				<Cell>
					<Facts rows={[
						['元堂', <><span>{yaoName(gua.lines, gua.yuan)}</span> <Verdict v={yt.verdict} /></>],
						['卦气', extras.season ? qiText(wangShuai(gua.name, extras.season)) : ''],
						['卦意', info.gist, { orig: true }],
						['互卦', <span data-horosa-i18n="huangji">{plain(dui.hu)}</span>], ['覆卦', <span data-horosa-i18n="huangji">{plain(dui.fu)}</span>],
						['理数', periodLiShu(gua.lines, jg).length ? <LiShu lines={gua.lines} jg={jg} /> : ''],
					]} />
				</Cell>
			</Grid>
			{paras.length ? <RawFacts rows={paras.map(([k, v])=>[k, v, { orig: true }])} /> : <p className="shus-quiet">（空爻·无条文）</p>}
		</Sec>
	);
}

function QiGua({ m }){
	const { chart, jg, extras } = m;
	const eshu = classifyErShu(chart.tian, chart.di);
	const mg = mingGe(chart, jg);
	const xp = isXiongPair(chart.xian.lines, chart.hou.lines);
	const jn = jiNian(m.birthYear, { huangdiOffset: (m.opts && m.opts.huangdiOffset) || 2697 });
	const sj = shiJi(chart, jg);
	const wsX = extras.season ? wangShuai(chart.xian.name, extras.season) : null;
	const wsH = extras.season ? wangShuai(chart.hou.name, extras.season) : null;
	return (
		<Sec title="起卦详情">
			<Facts rows={[
				['纪年', jn ? `黄帝 ${jn.huangdi} 年 · ${jn.yuan}${jn.yunNo}运 · ${jn.ganzhi}` : '—'],
				['简断', extras.jianDuan],
				['数理', `天数 ${chart.tian}·${extras.shuLi.tian}　地数 ${chart.di}·${extras.shuLi.di}`],
				['数名', `${eshu.primary || '—'}${eshu.severity.length ? `（${eshu.severity.join('·')}）` : ''}`],
				['气运', extras.sanhou || '—'],
				['值月消息卦', extras.xiaoxi.gua ? `${extras.xiaoxi.monthLabel}月建${m.monthZhi}·${extras.xiaoxi.gua}` : '—'],
				['元气化工', `天元 ${jg.yuan.tian.gua}・地元 ${jg.yuan.di.gua}・化工 ${(jg.huagong.guas || []).join('/') || '—'}`],
				['先后天变化', extras.bianYi],
				['五命', `${m.fourPillars.year}生人・${m.nayin || ''}${extras.benWei.length ? `（${extras.benWei.join('、')}）` : ''}`],
				['元堂爻位', `${yaoName(chart.xian.lines, chart.xian.yuan)}·${YUAN_RANK[chart.xian.yuan] || '—'}`],
				['命格', `吉${mg.jiCount}/12 ${mg.jiGe || '—'}　凶${mg.xiongCount}/12 ${mg.xiongGe || '—'}`],
				['十吉', sj ? `${sj.hitCount}/10　${sj.hit.join('、') || '—'}` : '—'],
				['先天卦气', qiText(wsX)], ['后天卦气', qiText(wsH)],
				['命局对体', xp ? `先后天${xp}（凶·防灾咎）` : ''],
			]} />
		</Sec>
	);
}

export function HeLuoCenter({ m, najia, jieQi }){
	const { chart, fourPillars: fp } = m;
	return (
		<Stage title="河洛理数">
			<Strip cols={4} items={[['先天卦', <GuaName g={chart.xian} />], ['后天卦', <GuaName g={chart.hou} />], ['天数', <><span className="shus-num">{chart.tian}</span> <Gua>{chart.tianGua}</Gua></>], ['地数', <><span className="shus-num">{chart.di}</span> <Gua>{chart.diGua}</Gua></>]]} />
			<PillarGrid list={pillarsOf([fp.year, fp.month, fp.day, fp.hour])} />
			<QiGua m={m} />
			<GuaBlock m={m} title="先天卦" sub="本命·主前段" gua={chart.xian} najia={najia} slot="xiantian" />
			<GuaBlock m={m} title="后天卦" sub="主后段" gua={chart.hou} najia={najia} slot="houtian" />
			<Sec title="大限与流年"><HeLuoYears m={m} jieQi={jieQi} /></Sec>
		</Stage>
	);
}

export function HeLuoDetail({ m }){
	const { chart, jg, fourPillars, st } = m;
	const season = m.extras && m.extras.season;
	const yn = (g)=>`${g.name}（${yaoName(g.lines, g.yuan)}）`;
	const yq = (o)=>`${o.gua}${o.present ? '（命卦藏·应）' : '（命卦无）'}`;
	const wx = season ? wangShuai(chart.xian.name, season) : null;
	const wh = season ? wangShuai(chart.hou.name, season) : null;
	const sj = shiJi(chart, jg);
	const jn = jiNian(m.birthYear, { huangdiOffset: (m.opts && m.opts.huangdiOffset) || 2697 });
	const miss = sj ? sj.items.filter((x)=>!x.ok).map((x)=>x.name) : [];
	const sf = shunFanShu(chart.tian, chart.di, chart.yangLing);
	const sft = seasonFit(chart.tian, chart.di, season);
	return (
		<div className="shus-detail">
			<Sec title="四柱"><Facts rows={[['年柱', fourPillars.year], ['月柱', fourPillars.month], ['日柱', fourPillars.day], ['时柱', fourPillars.hour]]} /></Sec>
			<Sec title="起卦"><Facts rows={[
				['天数', `${chart.tian} → ${chart.tianGua}`], ['地数', `${chart.di} → ${chart.diGua}`],
				['先天卦', yn(chart.xian)], ['后天卦', yn(chart.hou)],
				['节气', st && st.term ? `${st.houLabel || st.term}${st.tuyong ? ' · 土用' : ''}` : '—'],
			]} /></Sec>
			<Sec title="卦气" note="元气主根基禀赋，化工主名誉际遇（命卦藏之为应）"><Facts rows={[
				['天元气', yq(jg.yuan.tian)], ['地元气', yq(jg.yuan.di)],
				['反天元', yq(jg.fanYuan.tian)], ['反地元', yq(jg.fanYuan.di)],
				['化工', `${jg.huagong.guas.join('/') || '—'}${jg.huagong.present.length ? `（藏${jg.huagong.present.join('')}）` : ''}`],
				['反化工', `${jg.fanhua.guas.join('/') || '—'}${jg.fanhua.present.length ? `（藏${jg.fanhua.present.join('')}）` : ''}`],
			]} /></Sec>
			<Sec title="得失·二数·元堂"><Facts rows={[
				['得势', jg.deSheng ? '✓ 纳甲相逢' : '无'], ['得时', jg.deTime ? '✓ 卦月相逢' : '无'], ['得体', yq(jg.deTi)],
				['二数', `天${jg.erShu.tian}·${jg.erShu.tianState}／地${jg.erShu.di}·${jg.erShu.diState}`],
				['顺逆', `${sf.label}${sft ? `／${sft.season}宜·天${sft.tian}地${sft.di}` : ''}`],
				['众宗', zhongZong(chart.xian.lines, chart.xian.yuan) || '无'],
				['元堂', `${jg.yuanTang.dangWei ? '当位' : '不当位'}·${jg.yuanTang.youYing ? '有应' : '无应'}·${jg.yuanTang.heLi ? '顺气' : '逆气'}`],
				['判格', jg.xie ? '协（藏元气、化工）' : '不协'],
			]} /></Sec>
			<Sec title="旺衰·十吉·纪年"><Facts rows={[
				['时令', season || ''],
				['先天卦气', wx ? `内 ${wx.low.wuxing}${wx.low.state}／外 ${wx.up.wuxing}${wx.up.state}` : ''],
				['后天卦气', wh ? `内 ${wh.low.wuxing}${wh.low.state}／外 ${wh.up.wuxing}${wh.up.state}` : ''],
				['十吉·合', sj ? `${sj.hitCount}/10${sj.hit ? `　${sj.hit.join('、') || '—'}` : ''}` : ''],
				['十吉·缺', miss.length ? miss.join('、') : '（俱全）'],
				['纪年', jn ? `黄帝 ${jn.huangdi} 年 · ${jn.yuan}${jn.yunNo}运 · ${jn.ganzhi}` : ''],
			]} /></Sec>
		</div>
	);
}
