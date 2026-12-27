// 天空 ⇄ 平面盘:两头页面各报各的(天空报镜头与天体,盘报每颗星画在哪),中间的动画归 ProjectionStage。
import { getDvaApp } from 'umi';
import * as AstroConst from '../../constants/AstroConst';
import * as AstroText from '../../constants/AstroText';
import { toDisplayScript } from '../../utils/scriptMode';
import { readChartAnchors } from '../../utils/chartBodyMarks';
import { ProjectionStage, motionReduced } from './ProjectionStage';

// 能化成的盘:key = 页面键
export const FLAT_CHARTS = Object.freeze([
	{ key: 'astrochart', label: '占星盘' },
	{ key: 'guolao', label: '七政四余' },
	{ key: 'indiachart', label: '印度盘' },
]);

const HAN = { Sun: '日', Moon: '月', Mercury: '水', Venus: '金', Mars: '火', Jupiter: '木', Saturn: '土', Uranus: '天', Neptune: '海', Pluto: '冥' };
const BRANCHES = ['戌', '酉', '申', '未', '午', '巳', '辰', '卯', '寅', '丑', '子', '亥'];       // 白羊起:降娄戌
const SERIF = '-apple-system, BlinkMacSystemFont, "SF Pro Text", "PingFang SC", "Hiragino Sans GB", "HorosaRareCJK", sans-serif';
const wording = (key)=>(key === 'guolao'
	? { glyph: (id)=>({ text: HAN[id] || '', font: SERIF, color: AstroConst.AstroColor[id] }), signs: BRANCHES, signFont: SERIF }
	: { glyph: (id)=>({ text: AstroText.AstroMsg[id], font: AstroConst.AstroChartFont, color: AstroConst.AstroColor[id] }), signs: AstroConst.LIST_SIGNS.map((s)=>AstroText.AstroMsg[s]), signFont: AstroConst.AstroChartFont });

const ANGLES = ['Asc', 'Desc', 'MC', 'IC'];
const astroState = ()=>{ try{ const app = getDvaApp(); return app && app._store ? app._store.getState().astro : null; }catch(e){ return null; } };
let playing = null;
const start = (o)=>{ if(playing){ playing.stop(); } playing = new ProjectionStage({ ...o, onDone: ()=>{ playing = null; if(o.onDone){ o.onDone(); } } }); return playing; };

/**
 * 天球(天文馆 / 3D 星盘)→ 平面盘。
 * @param {object|null} o.sky 引擎的 projectionScene();null = 没有能投影的天球,直接换页
 * @param {DOMRect} o.box 动画盖住哪一块(浏览器坐标),o.sky.cam 的 x、y 从它的左上角量起
 * @param {string} o.key 化成哪张盘 @param {Function} o.go 真正去换页 / 起盘
 * @param {boolean} o.fresh 要不要等一张新盘(天空的时刻不是当前盘的)
 */
export function flattenSky({ sky, box, key, go, fresh }){
	if(!sky || motionReduced() || typeof document === 'undefined'){ go(); return; }
	try{ if(document.fonts && document.fonts.load){ document.fonts.load(`20px ${AstroConst.AstroChartFont}`); } }catch(e){ /* 字体没到就先用系统字 */ }
	const before = (astroState() || {}).chartObj;
	let since = 0;
	start({ sky, box, go, ...wording(key), waitText: toDisplayScript('正在起盘…'), other: ()=>{
		const st = astroState();
		if(!st || st.currentTab !== key || (fresh && st.chartObj === before)){ return null; }
		const found = readChartAnchors(document);
		if(!found || (found.svg.closest('[aria-busy="true"]') && !fresh)){ since = 0; return null; }
		// 盘重画时节点整批换掉:连着两拍都在才算画定
		since += 1;
		return since > 1 ? found : null;
	} });
}

// ---------- 平面盘 → 天球 ----------
const ports = {};                                                             // 天文馆 / 3D 星盘开好以后把引擎放在这里(各自的 projectionScene() 没准备好时给 null)
export function offerSky(key, engine){ ports[key] = engine; return ()=>{ if(ports[key] === engine){ delete ports[key]; } }; }

const lonOf = (chart, id)=>{ const o = (chart.objects || []).concat(chart.angles || []).find((x)=>x && x.id === id); return o && Number.isFinite(Number(o.lon)) ? Number(o.lon) : null; };

/** 从正看着的这张盘升到天球(key:planetarium 那时的星空 / astrochart3D 3D 星盘)。页面上没有能对上的盘 → 直接换页 */
export function riseToSky(key, go){
	const found = typeof document === 'undefined' || motionReduced() ? null : readChartAnchors(document), st = astroState(), chart = st && st.chartObj && st.chartObj.chart;
	const asc = chart ? lonOf(chart, 'Asc') : null, mc = chart ? lonOf(chart, 'MC') : null;
	if(!found || asc === null || mc === null){ go(); return; }
	const pane = found.svg.closest('.ant-tabs-tabpane') || found.svg.parentElement, chartObj = st.chartObj;
	const bodies = Object.keys(found.bodies).map((id)=>{ const o = (chart.objects || []).find((x)=>x && x.id === id); return o && !ANGLES.includes(id) ? { id, lon: Number(o.lon), lat: Number(o.lat) || 0 } : null; }).filter(Boolean);
	const box = pane.getBoundingClientRect();
	start({
		toSky: true, anchors: found, box, go, ...wording(st.currentTab), waitText: toDisplayScript(key === 'planetarium' ? '正在打开天文馆…' : '正在搭天球…'),
		sky: { asc, mc, bodies, stars: [], lines: [], zenith: [0, 0, 1], east: [1, 0, 0], indoors: key === 'astrochart3D' },
		other: ()=>{ const s = astroState(), port = ports[key]; return port && s && s.chartObj === chartObj ? port.projectionScene(box) : null; },
	});
}
