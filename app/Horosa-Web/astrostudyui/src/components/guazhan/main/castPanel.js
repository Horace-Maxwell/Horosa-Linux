// 六爻页 · 左栏:盘式切换、起卦(一次只露一种起法要填的)、这一卦、问什么。
// 从 GuaZhanMain.js 按职责拆出的 GuaZhanMain 方法:this 仍是 GuaZhanMain 实例,门面里 mixinMethods(GuaZhanMain, …) 挂回原型。
// 读源码的检查读「子模块 + 门面」全集(scripts/source-sets.json)。
import { sideSectionIcon } from '../../../constants/sideSectionIcons';
import { XQButton as Button, XQInputNumber as InputNumber, XQSelect as Select, XQSideSection, XQSideNote, XQSegmented } from '../../xq-ui';
import GuaZhanInput from '../GuaZhanInput';
import LiuYaoCastPad from '../LiuYaoCastPad';
import MeiHuaCastForm from '../meihua/MeiHuaCastForm';
import { CastSteps, Choices } from '../meihua/MeiHuaTiYongView';
import { faText } from '../../gua/meihua/say';
import { castHourZhi } from '../../gua/meihua/castNumbers';
import { zhiNum } from '../../gua/meihua/bagua';
import { POSTURES, POSTURE_LABEL } from '../../gua/meihua/yingqi';
import { normalizeLiuyaoSettings, LIUYAO_SCHOOL_OPTIONS, LIUYAO_PRESETS } from '../../gua/liuyaoSchools';
import { YONGSHEN_CATEGORIES } from '../../gua/liuyaoYongShen';
import { REMEMBERED_CAST_FA } from './pageSettings';
import '../guazhanPanel.less';

const { Option, OptGroup } = Select;
const YAO_WORD = ['初', '二', '三', '四', '五', '上'];

export const BOARD_OPTIONS = [{ value: 'liuyao', label: '六爻' }, { value: 'meihua', label: '梅花' }];

// 起法:key 就是 state.castFa。用哪种盘,那一家的起法排在前面
const FA_COMMON = { title: '常用', list: [['time', '时间起卦'], ['coins', '摇一卦'], ['baoshu', '报数']] };
const FA_MEIHUA = { title: '梅花', list: [['zizhan', '写几个字'], ['shengyin', '听见几声'], ['wushu', '看见几件'], ['duanfa', '看见什么在哪边'], ['measure', '量得尺寸'], ['jiashu', '同一时刻几家问']] };
const FA_COPY = { title: '照着录', list: [['toss', '自己摇的钱'], ['four', '逐爻老少阴阳'], ['cust', '上下卦自己定'], ['mi', '米卦'], ['dice', '掷骰']] };
const FA_MORE = { title: '另外', list: [['yarrow', '蓍草'], ['number', '一串数字'], ['cezi', '两个字的画数'], ['sound', '两次声音'], ['fangwei', '只看方位']] };
export const FA_GROUPS = { liuyao: [FA_COMMON, FA_COPY, FA_MORE, FA_MEIHUA], meihua: [FA_COMMON, FA_MEIHUA, FA_COPY, FA_MORE] };
export const FA_KEYS = FA_GROUPS.liuyao.reduce((all, g)=>all.concat(g.list.map((x)=>x[0])), []);

/** 起卦记录里的起法 → 左栏下拉里的那一项(载入事盘时用);下拉里没有的返 null */
export function panelFaOf(fa){
	if(fa === 'chicun' || fa === 'zhangchi'){ return 'measure'; }
	return FA_KEYS.indexOf(fa) >= 0 ? fa : null;
}

export const DONG_BY_OPTIONS = [[-1, '加时辰'], [-2, '加一个随机数'], [-3, '只用卦数']];
const YAO_OPTIONS = ['初爻', '二爻', '三爻', '四爻', '五爻', '上爻'];

export const castPanelMethods = {
	/** 左栏时间的时辰数(子一…亥十二):已起过卦的用那一刻的时柱,还没起过的看钟点 */
	castHourNo(){
		const zhi = castHourZhi(this.state.nongli);
		if(zhi){ return zhiNum(zhi); }
		const tv = this.props.fields && this.props.fields.time && this.props.fields.time.value;
		const h = tv && tv.format ? parseInt(tv.format('HH'), 10) : NaN;
		return Number.isFinite(h) ? Math.floor(((h + 1) % 24) / 2) + 1 : null;
	},

	renderInputPanel(opts, upopts, downopts, dyvalues){
		const board = this.state.meihua.board;
		return (
			<div className="horosa-guazhan-input-stack gzp-stack">
				<XQSegmented className="gzp-board" value={board} options={BOARD_OPTIONS} onChange={(e)=>this.setBoardMode(e.target.value)} name="guazhan-board" aria-label="看哪种盘" />
				<XQSideSection iconName={sideSectionIcon('time')} title="时间与地点" collapsible={false}>
					<div className="horosa-guazhan-time-control">
						<GuaZhanInput
							fields={this.props.fields}
							hook={this.timeHook}
							onFieldsChange={this.onFieldsChange}
						/>
					</div>
				</XQSideSection>
				{this.renderCastSection(upopts, downopts)}
				{this.renderGuaSection(opts, dyvalues)}
				{this.renderAskSection()}
				{board === 'meihua' ? null : this.renderShaSummary()}
				<div className="gzp-foot">
					<Button onClick={()=>this.openSettings()}>设置…</Button>
					<Button onClick={this.clickSaveCase}>保存</Button>
				</div>
			</div>
		);
	},

	// 开着哪些神煞:一行小结,点开就是设置里的「神煞」一页
	renderShaSummary(){
		const s = normalizeLiuyaoSettings(this.state.liuyaoSettings);
		const on = !!(s.shensha && s.shensha.on);
		return (
			<button type="button" className="gzp-sha" aria-haspopup="dialog" onClick={()=>this.openSettings('shensha')}>
				<span>{on ? `基础神煞 · 已选 ${(s.shensha.set || []).length}` : '基础神煞 · 关'}</span><em>／</em><span>{s.shenshaEx && s.shenshaEx.on ? '扩展 · 开' : '扩展 · 关'}</span>
			</button>
		);
	},

	renderCastSection(upopts, downopts){
		const fa = this.state.castFa;
		const board = this.state.meihua.board;
		const groups = FA_GROUPS[board] || FA_GROUPS.liuyao;
		const steps = this.state.cast && this.state.cast.steps ? this.state.cast.steps : [];
		const open = !!this.state.stepsOpen;
		return (
			<XQSideSection iconName="liuyao" title="起卦" collapsible={false} className="gzp-sec gzp-cast">
				<Select value={fa} onChange={(v)=>this.setCastFa(v)} aria-label="起法" listHeight={420}>
					{groups.map((g)=>(
						<OptGroup key={g.title} label={g.title}>
							{g.list.map(([k, label])=><Option key={k} value={k}>{label}</Option>)}
						</OptGroup>
					))}
				</Select>
				{REMEMBERED_CAST_FA.indexOf(fa) >= 0 ? this.renderPlainCast(fa) : null}
				{fa === 'cust' ? this.renderCustCast(upopts, downopts) : null}
				{fa === 'number' ? this.renderNumberCast() : null}
				<MeiHuaCastForm fa={fa} seed={this.state.cast} onCast={(k, input)=>this.castMeihua(k, input)} />
				<LiuYaoCastPad method={fa} hourNo={this.castHourNo()} coinFace={normalizeLiuyaoSettings(this.state.liuyaoSettings).coinFace} defaultYaoState={normalizeLiuyaoSettings(this.state.liuyaoSettings).defaultYaoState} key={normalizeLiuyaoSettings(this.state.liuyaoSettings).defaultYaoState} onCast={this.onManualCast} />
				{steps.length ? (
					<>
						<button type="button" className="xq-hall-link gzp-how" aria-expanded={open} onClick={()=>this.setState({ stepsOpen: !open })}>{open ? '收起算法' : '怎么算的'}</button>
						{open ? <CastSteps cast={this.state.cast} fa={faText({ cast: this.state.cast })} /> : null}
					</>
				) : null}
			</XQSideSection>
		);
	},

	// 不用填东西的三种:时间起卦、摇一卦(可停,也可一爻一爻来)、蓍草
	renderPlainCast(fa){
		if(fa === 'coins'){
			const stop = `${this.state.btnGenGua || ''}`.indexOf('停止') === 0;
			return (
				<>
					<XQSideNote>三枚钱摇六次，停下的那一刻就是这一卦。</XQSideNote>
					<Button type="primary" className="gzp-act" onClick={this.genGua}>{stop ? '停下' : '摇一卦'}</Button>
					<div className="gzp-yao-row" role="group" aria-label="一爻一爻来">
						<span>逐爻</span>
						{YAO_WORD.map((w, i)=>{
							const on = `${this.state.btnName[i]}`.indexOf('停止') === 0;
							return <button key={w} type="button" className="gzp-tab" aria-pressed={on} aria-label={this.state.btnName[i]} disabled={this.state.btnDisabled[i]} onClick={()=>this.genYao(i)}>{on ? '停' : w}</button>;
						})}
					</div>
				</>
			);
		}
		if(fa === 'yarrow'){
			return (
				<>
					<XQSideNote>照五十根蓍草分二、挂一、揲四的机会来取，六爻一次出齐。</XQSideNote>
					<Button type="primary" className="gzp-act" onClick={this.clickYarrowGua}>起卦</Button>
				</>
			);
		}
		return (
			<>
				<XQSideNote>按上面的时间起：年、月、日的数相加定上卦，再加时辰定下卦和动爻。改了时间，这一卦跟着重起；别的起法起出来就定住，改时间只换干支。</XQSideNote>
				<Button type="primary" className="gzp-act" onClick={()=>{ this.clickTimeGua(); }}>起卦</Button>
			</>
		);
	},

	renderCustCast(upopts, downopts){
		return (
			<form className="gzp-form" onSubmit={(e)=>{ e.preventDefault(); this.clickCustGua(); }}>
				<div className="gzp-pair">
					<Select dropdownMatchSelectWidth={false} allowClear={true} placeholder="上卦" aria-label="上卦" value={this.state.upGuaIdx === null ? undefined : this.state.upGuaIdx} onChange={this.upGuaIdxChanged}>{upopts}</Select>
					<Select dropdownMatchSelectWidth={false} allowClear={true} placeholder="下卦" aria-label="下卦" value={this.state.downGuaIdx === null ? undefined : this.state.downGuaIdx} onChange={this.downGuaIdxChanged}>{downopts}</Select>
				</div>
				<label className="gzp-line"><span>动爻</span>
					<Select dropdownMatchSelectWidth={false} aria-label="动爻怎么定" onChange={this.custGuaDongYaoChanged} value={this.state.custGuaDongYao}>
						{DONG_BY_OPTIONS.map(([v, l])=><Option key={v} value={v}>{l}</Option>)}
						{YAO_OPTIONS.map((l, i)=><Option key={i} value={i}>{l}</Option>)}
					</Select>
				</label>
				<Button htmlType="submit" type="primary" className="gzp-act">起卦</Button>
			</form>
		);
	},

	renderNumberCast(){
		return (
			<form className="gzp-form" onSubmit={(e)=>{ e.preventDefault(); this.clickNumGua(); }}>
				<XQSideNote>一串数字从中间分两半，每半各位相加：前半定上卦，后半定下卦。位数是单的，后半多一位。</XQSideNote>
				<InputNumber value={this.state.number} onChange={this.numberChanged} min={0} placeholder="比如电话、车牌的数字" aria-label="一串数字" />
				<label className="gzp-line"><span>动爻</span>
					<Select dropdownMatchSelectWidth={false} aria-label="动爻怎么定" onChange={this.numGuaDongYaoChanged} value={this.state.numGuaDongYao}>
						{DONG_BY_OPTIONS.map(([v, l])=><Option key={v} value={v}>{v === -3 ? '只用各位之和' : l}</Option>)}
						{YAO_OPTIONS.map((l, i)=><Option key={i} value={i}>{l}</Option>)}
					</Select>
				</label>
				<Button htmlType="submit" type="primary" className="gzp-act">起卦</Button>
			</form>
		);
	},

	renderGuaSection(opts, dyvalues){
		const flip = this.isFlipping();
		const toggle = (i)=>this.dongyaoChanged(dyvalues.indexOf(i) >= 0 ? dyvalues.filter((x)=>x !== i) : dyvalues.concat([i]).sort());
		return (
			<XQSideSection iconName={sideSectionIcon('switches')} title="这一卦" collapsible={false} className="gzp-sec">
				<Select
					allowClear={true}
					showSearch={true}
					showArrow={true}
					placeholder='64卦'
					aria-label="六十四卦"
					filterOption={this.filterGua}
					value={this.state.currentGua === null ? undefined : this.state.currentGua}
					onChange={this.changeGua}
				>
					{opts}
				</Select>
				<div className="gzp-yao-row" role="group" aria-label="哪几爻动">
					<span>动爻</span>
					{YAO_WORD.map((w, i)=><button key={w} type="button" className="gzp-tab" aria-pressed={dyvalues.indexOf(i) >= 0} aria-label={`${YAO_OPTIONS[i]}动`} disabled={flip || !this.isGuaComplete()} onClick={()=>toggle(i)}>{w}</button>)}
				</div>
			</XQSideSection>
		);
	},

	renderAskSection(){
		const s = normalizeLiuyaoSettings(this.state.liuyaoSettings);
		const mh = this.state.meihua.board === 'meihua' ? this.getMeihuaAnalysis() : null;
		const cheng = mh && !mh.pending && !mh.verdict.tianshi ? mh.yingqi.cheng : null;   // 问天时不用体用推日子
		const schools = LIUYAO_SCHOOL_OPTIONS.slice();
		if(s.school === 'custom'){ schools.push({ value: 'custom', label: '自定义' }); }
		// 不单列的流派(如旧事盘的「卜筮正宗」,与通用逐项相同)被选中时补一项显示名,下拉不露内部键名
		if(s.school && s.school !== 'custom' && !schools.some((o)=>o.value === s.school) && LIUYAO_PRESETS[s.school]){
			schools.push({ value: s.school, label: LIUYAO_PRESETS[s.school].label });
		}
		return (
			<XQSideSection iconName={sideSectionIcon('target')} title="问什么" collapsible={false} className="gzp-sec">
				<Select dropdownMatchSelectWidth={false} aria-label="占测事项" value={s.askType} onChange={(v)=>this.changeLiuyaoOption('askType', v)} showSearch optionFilterProp="children">
					{YONGSHEN_CATEGORIES.map((c)=>(<Option key={c.key} value={c.key}>{c.label}</Option>))}
				</Select>
				{this.state.meihua.board === 'meihua' ? null : (
					<label className="gzp-line"><span>流派</span>
						<Select dropdownMatchSelectWidth={false} aria-label="流派" value={s.school} onChange={(v)=>this.changeLiuyaoPreset(v === 'custom' ? s.school : v)}>
							{schools.map((o)=>(<Option key={o.value} value={o.value}>{o.label}</Option>))}
						</Select>
					</label>
				)}
				{this.state.meihua.board !== 'meihua' && LIUYAO_PRESETS[s.school] && LIUYAO_PRESETS[s.school].note ? <XQSideNote>{LIUYAO_PRESETS[s.school].note}</XQSideNote> : null}
				{cheng ? (
					<div className="gzp-line"><span>问的时候</span>
						<Choices label="问的时候坐着、站着还是走着" value={cheng.posture} options={POSTURES.map((k)=>({ value: k, label: POSTURE_LABEL[k] }))} onPick={(k)=>this.setMeihuaPosture(k)} />
					</div>
				) : null}
			</XQSideSection>
		);
	},
};
