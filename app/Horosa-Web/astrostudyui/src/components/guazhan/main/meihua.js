// 六爻页 · 梅花盘的数据与改动入口:切盘式、手选动爻、看成哪一占、坐站走、当时看见听见什么、梅花取法、梅花起卦法。
// 从 GuaZhanMain.js 按职责拆出的 GuaZhanMain 方法:this 仍是 GuaZhanMain 实例,门面里 mixinMethods(GuaZhanMain, …) 挂回原型。
// 读源码的检查读「子模块 + 门面」全集(scripts/source-sets.json)。
//
// 卦只有一份(state.yao)。切盘式不碰 yao / nongli / guaOrigin,不重新起卦。
// 落盘规矩同本页其他设置:只在亲手改时写本机;载入事盘用事盘里那一套,不写回。
import { message } from 'antd';
import DateTime from '../../comp/DateTime';
import { analyzeMeihua, meihuaSignature, normalizeYing } from '../../gua/meihua/facade';
import { castByMeihua, castInfo } from '../../gua/meihua/castBy';
import { normalizeMeihuaState, meihuaForNewGua, BOARD_MODES } from '../../gua/meihua/state';
import { MEIHUA_PAGE_SETTINGS, normalizeMeihuaSettings } from '../../gua/meihua/settings';
import { castHourZhi } from '../../gua/meihua/castNumbers';
import { zhiNum } from '../../gua/meihua/bagua';
import { meihuaArgsOf } from '../meihua/meihuaSnapshot';
import { GUAZHAN_PAGE_SETTINGS, TIME_CAST_KEYS, REMEMBERED_CAST_FA, timeCastOpts } from './pageSettings';

// 梅花取法逐键落盘(登记见 utils/pageSettingsRegistry 的 meihua 一条)
const save = (key, value)=>MEIHUA_PAGE_SETTINGS.save({ [key]: value });
const SAVE_MEIHUA = {
	multiDong: (v)=>save('multiDong', v),
	tiRule: (v)=>save('tiRule', v),
	ziShi: (v)=>save('ziShi', v),
	showNum: (v)=>save('showNum', v),
	showYaoci: (v)=>save('showYaoci', v),
};

export const meihuaMethods = {
	/** 梅花那一份分析(单一来源 analyzeMeihua);六爻没齐返 null。翻动中六爻一帧一变,不算 */
	getMeihuaAnalysis(){
		if(this.isFlipping()){ return null; }
		const args = meihuaArgsOf(this.state);
		const key = meihuaSignature(args);
		const hit = this._meihuaMemo.get(key);
		if(hit !== undefined){ return hit; }
		const a = analyzeMeihua(args);
		this._meihuaMemo.set(key, a);
		return a;
	},

	patchMeihua(patch){
		this.setState((prev)=>({ meihua: normalizeMeihuaState({ ...prev.meihua, ...patch }) }));
	},

	/** 切盘式:'liuyao' | 'meihua'。右栏正停在另一种盘的首页时跟着换,停在别的页不动 */
	setBoardMode(board){
		if(BOARD_MODES.indexOf(board) < 0 || board === normalizeMeihuaState(this.state.meihua).board){ return; }
		GUAZHAN_PAGE_SETTINGS.save({ boardMode: board });
		this.patchMeihua({ board });
		const [from, to] = board === 'meihua' ? ['overview', 'tiyong'] : ['tiyong', 'overview'];
		if((this.state.rightPanelTab || 'overview') === from){ this.setState({ rightPanelTab: to }); }
	},
	/** 盘上点了哪个单卦:右栏翻到「类象」那一卦 */
	showLeixiang(gua){ this.setState({ rightPanelTab: 'leixiang', leixiangGua: gua }); },
	/** 翻原文:典籍抽屉落到那一段 */
	openBook(at){ this.setState({ bookAt: at }); },
	/** 换一爻:1..6;null = 回到按取法来 */
	setMeihuaPick(pos){ this.patchMeihua({ pick: pos }); },
	/** 看成哪一占:十八占的键;null = 跟占测事项走 */
	setMeihuaTopic(key){ this.patchMeihua({ topic: key }); },
	setMeihuaPosture(p){ this.patchMeihua({ posture: p }); },
	/** 当时看见听见什么:[{ kind, gua, note }],至多三条 */
	setMeihuaYing(list){ this.patchMeihua({ ying: normalizeYing(list) }); },

	/** 改一项梅花取法(multiDong / tiRule / ziShi / showNum / showYaoci) */
	changeMeihuaSetting(key, value){
		if(!SAVE_MEIHUA[key]){ return; }
		SAVE_MEIHUA[key](value);
		this.setState((prev)=>{
			const m = normalizeMeihuaState(prev.meihua);
			return { meihua: { ...m, settings: normalizeMeihuaSettings({ ...m.settings, [key]: value }) } };
		});
	},
	resetMeihuaSettings(){
		MEIHUA_PAGE_SETTINGS.reset();
		this.setState((prev)=>({ meihua: { ...normalizeMeihuaState(prev.meihua), settings: normalizeMeihuaSettings(null) } }));
	},

	/** 时间起卦三项(timeYear / timeLeap / timeDayRoll):改了,眼前是时间卦就按新取法重起 */
	changeTimeCastOption(key, value){
		if(TIME_CAST_KEYS.indexOf(key) < 0){ return; }
		this.applyTimeCastOptions({ [key]: value });
	},
	resetTimeCastOptions(){
		const d = GUAZHAN_PAGE_SETTINGS.defaults();
		const patch = {};
		TIME_CAST_KEYS.forEach((k)=>{ if(this.state[k] !== d[k]){ patch[k] = d[k]; } });
		if(Object.keys(patch).length){ this.applyTimeCastOptions(patch); }
	},
	applyTimeCastOptions(patch){
		GUAZHAN_PAGE_SETTINGS.save(patch);
		this.setState(patch, ()=>{
			if(this.state.currentGua !== null && (this.state.guaOrigin || 'time') === 'time' && !this.isFlipping() && !this.castInFlight()){
				this.genTimeGua();
			}
		});
	},
	/** 起法:只记不用填东西的三种 */
	setCastFa(fa){
		if(REMEMBERED_CAST_FA.indexOf(fa) >= 0){ GUAZHAN_PAGE_SETTINGS.save({ castFa: fa }); }
		this.setState({ castFa: fa });
	},

	/** 空态的文字链:左栏换到这种起法,光标落到第一个要填的地方 */
	pickCastFa(fa){
		this.setCastFa(fa);
		setTimeout(()=>{
			const box = this.rootEl && this.rootEl.querySelector('.gzp-cast');
			const el = box && box.querySelector('.gzp-form input, .gzp-form button, .gzp-act');
			if(el){ el.focus(); }
		}, 60);
	},
	/** 按此刻起一卦:左栏时间换到此刻(盘的时区),再照时间起 */
	castNow(){
		const f = this.props.fields || {};
		const dt = DateTime.nowForChart(f.zone ? f.zone.value : undefined);
		const patch = { date: { value: dt.clone() }, time: { value: dt.clone() }, ad: { value: dt.ad }, zone: { value: dt.zone } };
		const follows = (this.state.guaOrigin || 'time') === 'time' && !this.castInFlight();   // 时间卦随左栏时间重起,不用再起一次
		this.setCastFa('time');
		this.onFieldsChange(patch);
		if(!follows){ this.clickTimeGua({ ...f, ...patch }); }
	},

	/**
	 * 梅花各起法起一卦(baoshu / wushu / shengyin / zizhan / zhangchi / chicun / duanfa / dongwu / jiashu / jingwu / weiren / ziji)。
	 * input 见 castBy.js。填得不够时当场提示一句、不动眼前的卦;返回是否起了。
	 */
	castMeihua(fa, input){
		const opts = { ...timeCastOpts(this.state), ziShi: normalizeMeihuaState(this.state.meihua).settings.ziShi };
		// 先拿一个完整的时刻试一遍:只为早点说出「还差什么」,不等农历回来才报
		const dry = castByMeihua(fa, input, { year: '甲子', monthInt: 1, dayInt: 1, time: '甲子' }, opts);
		if(dry.error){ message.warning(dry.error); return false; }
		this.stopFlipping();
		this.requestNongli(this.genFields(), ()=>{
			const r = castByMeihua(fa, input, this.state.nongli, opts);
			if(r.error){ message.warning(r.error); return; }
			this.placeCast(r.lines, r.moving, r.cast);
		});
		return true;
	},

	/** 把起好的六爻放上盘(卦、动爻、起卦记录一次落定) */
	placeCast(lines, moving, cast, origin){
		const yao = this.emptyYao();
		for(let i = 0; i < 6; i++){
			yao[i].value = lines[i];
			yao[i].change = (moving || []).indexOf(i + 1) >= 0;
		}
		const guaidx = this.getCurrentGua(yao);
		this.setupYao(yao, guaidx);
		const key = (list)=>(list || []).map((y)=>`${y.value}${y.change ? '*' : ''}`).join('');
		this.setState((prev)=>({
			yao, currentGua: guaidx, guaOrigin: origin || 'cast', cast,
			// 时间卦因日界等设置变动重起、起出来还是同一卦同一时辰:手选的动爻、记下的见闻不丢
			meihua: key(prev.yao) === key(yao) && prev.cast && prev.cast.shi === cast.shi ? prev.meihua : meihuaForNewGua(prev.meihua),
		}), ()=>{ this.requestGuaDesc(); });
	},

	/** 直接选卦、改动爻、逐爻随机:这一卦不再是原来那样起出来的,演算不留;时辰沿用(没有就等干支落定再补) */
	castPatch(fa, extra){
		return (prev)=>({
			cast: castInfo(fa, prev.nongli, { shi: extra && extra.keepShi && prev.cast ? prev.cast.shi : undefined }),
			meihua: meihuaForNewGua(prev.meihua),
		});
	},
	/** 先落卦、后到干支的几种起法:干支到了把起卦时辰记下,只记一次 */
	sealCastShi(renew){
		this.setState((prev)=>{
			if(!prev.cast || (prev.cast.shi && !renew)){ return null; }
			const shi = zhiNum(castHourZhi(prev.nongli));
			return shi && shi !== prev.cast.shi ? { cast: { ...prev.cast, shi } } : null;
		});
	},
};
