// 六爻页 · 卦下拉、右栏信息与底部快捷栏的渲染(左栏在 castPanel,设置弹窗在 settingsModal)
// 从 GuaZhanMain.js 按职责拆出的 GuaZhanMain 方法:this 仍是 GuaZhanMain 实例,门面里 mixinMethods(GuaZhanMain, …) 原样挂回原型(与写在类里等价)。
// 读源码的检查读「子模块 + 门面」全集(scripts/source-sets.json)。
import { XQSelect as Select, XQTabs as Tabs } from '../../xq-ui';
import QuickDockBar from '../../common/QuickDockBar';
import GuaDesc from '../GuaDesc';
import { Gua64, Gua8 } from '../../gua/GuaConst';
import LiuYaoDuanJueView from '../LiuYaoDuanJueView';
import LiuYaoZhanLeiView from '../LiuYaoZhanLeiView';
import MeiHuaTiYongView from '../meihua/MeiHuaTiYongView';
import MeiHuaLeiXiangView from '../meihua/MeiHuaLeiXiangView';
import { LiuYaoZhuangTable, LiuYaoYongShenView, LiuYaoDongBianView, LiuYaoRelatedCards, LiuYaoShenShaView, LiuYaoReference, LiuYaoXunKong, LiuYaoManualCards, LiuYaoRiYueView, LiuYaoShenShaExView, LiuYaoYueLiuShenView, LiuYaoTianshiView } from '../LiuYaoBoard';
import { visualFloorPx } from '../../../utils/zoomDomain';
import { guaText } from './gua';
import { yearGzByBoundary } from './snapshot';
const {Option} = Select;
const { TabPane } = Tabs;
const RIGHT_TABS = ['overview', 'zhuang', 'duanjue', 'zhanlei', 'ref', 'gua', 'tiyong', 'leixiang'];

export const panelMethods = {
	genGua64OptDom(){
		let doms = Gua64.map((item, idx)=>{
			let txt = item.name+'-'+item.house.name+'宫'+item.house.elem;
			return (
				<Option value={idx} key={idx} rec={item}>{txt}</Option>
			);
		});

		return doms;
	},

	genGua8Doms(){
		let doms = Gua8.map((item, idx)=>{
			return (
				<Option key={idx} value={idx}>{item.name+item.elem}</Option>
			);
		});
		return doms;
	},

	renderInfoRows(){
		const fields = this.props.fields || {};
		const nongli = this.state.nongli || {};
		const gua = this.state.currentGua !== null && Gua64[this.state.currentGua] ? Gua64[this.state.currentGua] : null;
		const dyvalues = this.getDongYaos();
		const fieldTime = fields.date && fields.time
			? `${fields.date.value.format('YYYY-MM-DD')} ${fields.time.value.format('HH:mm:ss')}`
			: '—';
		const geo = fields.lon && fields.lat ? `${fields.lon.value} ${fields.lat.value}` : '—';
		const gz = [yearGzByBoundary(nongli, this.state.liuyaoSettings), nongli.monthGanZi, nongli.dayGanZi, nongli.time || nongli.timeGanZi]
			.filter(Boolean)
			.join(' / ');

		return [
			['起卦时间', fieldTime],
			['地点', geo],
			['干支', gz || '—'],
			['当前本卦', gua ? guaText(gua) : '未生成'],
			['动爻', dyvalues.length ? dyvalues.map(idx=>`第${idx + 1}爻`).join('、') : '无'],
			['数字', this.state.number !== null && this.state.number !== undefined && this.state.number !== '' ? this.state.number : '—'],
		].map(([label, value])=>(
			<div className="horosa-guazhan-info-row" key={label}>
				<span>{label}</span>
				<strong>{value}</strong>
			</div>
		));
	},

	renderRightPanel(height, guadesc){
		const infoHeight = Math.max(visualFloorPx(420), height - 170);
		const meihuaFirst = this.state.meihua.board === 'meihua';
		const activeKey = RIGHT_TABS.indexOf(this.state.rightPanelTab) >= 0 ? this.state.rightPanelTab : 'overview';
		const analysis = this.getLiuyaoAnalysis();
		const meihua = this.getMeihuaAnalysis();
		const movingSet = new Set();
		(this.state.yao || []).forEach((y, i)=>{ if(y && y.change){ movingSet.add(i + 1); } });
		const scrollStyle = { maxHeight: infoHeight, overflowY: 'auto', paddingRight: 4 };
		const muted = { color: 'var(--horosa-astro-muted, #928b82)', fontSize: 13 };
		// 体用、类象两种盘下都在;梅花盘时排在最前
		const meihuaPanes = [
			<TabPane tab="体用" key="tiyong">
				<div className="horosa-guazhan-info-card" style={scrollStyle}>
					<MeiHuaTiYongView analysis={meihua} guaDesc={guadesc} onTopic={(k)=>this.setMeihuaTopic(k)} onPosture={(k)=>this.setMeihuaPosture(k)} onPick={(k)=>this.setMeihuaPick(k)} onGua={(g)=>this.showLeixiang(g)} onBook={(at)=>this.openBook(at)} />
				</div>
			</TabPane>,
			<TabPane tab="类象" key="leixiang">
				<div className="horosa-guazhan-info-card" style={scrollStyle}>
					<MeiHuaLeiXiangView analysis={meihua} gua={this.state.leixiangGua} onGua={(g)=>this.setState({ leixiangGua: g })} onYing={(list)=>this.setMeihuaYing(list)} onBook={(at)=>this.openBook(at)} />
				</div>
			</TabPane>,
		];
		return (
			<Tabs activeKey={activeKey} onChange={this.setRightPanelTab} defaultActiveKey="overview" tabPosition="top" className="horosa-guazhan-tabs gzp-right">
				{meihuaFirst ? meihuaPanes : null}
				<TabPane tab="概览" key="overview">
					<div className="horosa-guazhan-info-card" style={scrollStyle}>
						{analysis ? <LiuYaoXunKong analysis={analysis} /> : null}
						{this.renderInfoRows()}
						{analysis ? (
							<div style={{ marginTop: 12 }}>
								<div style={{ fontSize: 12, fontWeight: 600, color: 'var(--horosa-astro-label, #d6c7b0)', margin: '4px 0 6px' }}>用神 · 原忌仇</div>
								<LiuYaoYongShenView analysis={analysis} />
								{/* [典籍补齐] 世应关系/卦变吉凶/动态四态/间爻 提到概览显要位置 */}
								<div style={{ marginTop: 12 }}><LiuYaoManualCards analysis={analysis} /></div>
								<div style={{ fontSize: 12, fontWeight: 600, color: 'var(--horosa-astro-label, #d6c7b0)', margin: '12px 0 6px' }}>动变</div>
								<LiuYaoDongBianView analysis={analysis} />
								{/* 日辰月建引动/扩展神煞/月建六神 概览与断诀同源(受各自开关 gating) */}
								<div style={{ marginTop: 12 }}>
									<LiuYaoRiYueView analysis={analysis} />
									<LiuYaoShenShaExView analysis={analysis} />
									<LiuYaoYueLiuShenView analysis={analysis} />
								</div>
								{analysis.shenSha ? (
									<div>
										<div style={{ fontSize: 12, fontWeight: 600, color: 'var(--horosa-astro-label, #d6c7b0)', margin: '12px 0 6px' }}>神煞</div>
										<LiuYaoShenShaView analysis={analysis} />
									</div>
								) : null}
							</div>
						) : null}
					</div>
				</TabPane>
				<TabPane tab="装卦" key="zhuang">
					<div className="horosa-guazhan-info-card" style={scrollStyle}>
						{analysis ? (<div><LiuYaoZhuangTable analysis={analysis} movingSet={movingSet} hideXunKong /><LiuYaoRelatedCards analysis={analysis} /></div>) : <div style={muted}>还没起卦</div>}
					</div>
				</TabPane>
				<TabPane tab="断诀" key="duanjue">
					<div className="horosa-guazhan-info-card" style={scrollStyle}>
						{analysis ? <LiuYaoDuanJueView analysis={analysis} ctx={this.getDuanJueCtx()} /> : <div style={muted}>还没起卦</div>}
					</div>
				</TabPane>
				<TabPane tab="占类" key="zhanlei">
					<div className="horosa-guazhan-info-card" style={scrollStyle}>
						<LiuYaoZhanLeiView analysis={analysis} currentGuaName={this.state.currentGua !== null && Gua64[this.state.currentGua] ? Gua64[this.state.currentGua].name : ''} castLines={(this.state.yao || []).map((y)=>y && y.value)} />
						{/* 天时(晴雨)本就是一个占类 —— 「天时占法」设为古法档时在此列出各家判据;
						    通行档(父母主雨/子孙晴)时 analysis.tianshi 为 null,该卡自身返回 null 不占位。 */}
						<LiuYaoTianshiView analysis={analysis} />
					</div>
				</TabPane>
				<TabPane tab="参考" key="ref">
					<div className="horosa-guazhan-info-card" style={scrollStyle}>
						<LiuYaoReference analysis={analysis} />
					</div>
				</TabPane>
				<TabPane tab="卦辞" key="gua">
					<div className="horosa-guazhan-desc-panel">
						<GuaDesc height={infoHeight} value={guadesc} />
					</div>
				</TabPane>
				{meihuaFirst ? null : meihuaPanes}
			</Tabs>
		);
	},

	// 快捷栏契约:起卦动词=本页主键群(主键豁免——左栏长表单下会滚出视野);概览/卦辞=右栏
	// tab 镜像,撤。蓍草为第五种起卦收进 extras;「再摇一卦」语义比「随机卦」更贴复摇场景。
	renderBottomQuickDock(){
		return (
			<QuickDockBar
				page="guazhan"
				className="horosa-guazhan-quick-dock"
				hasResult={this.isGuaComplete()}
				// 「起」= 按此刻起卦;数字卦 / 自定义 / 蓍草起卦在左栏(不进栏重复)
				cast={{ key: 'timeGua', label: '时间卦', onClick: ()=>this.clickTimeGua() }}
				extras={[
					{ key: 'redoGua', label: `${this.state.btnGenGua || ''}`.indexOf('停止') === 0 ? '停止随机' : '再摇一卦', icon: 'quickFirdaria', needsResult: false, onClick: this.genGua },
				]}
				save={this.clickSaveCase}
				dispatch={this.props.dispatch}
			/>
		);
	},
};
