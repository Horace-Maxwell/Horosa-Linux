// 六爻页 · 「六爻与梅花设置」弹窗:断卦 / 梅花 / 起卦 / 盘面 / 神煞 五页。改了当场生效,不用点确定。
// 从 GuaZhanMain.js 按职责拆出的 GuaZhanMain 方法:this 仍是 GuaZhanMain 实例,门面里 mixinMethods(GuaZhanMain, …) 挂回原型。
// 读源码的检查读「子模块 + 门面」全集(scripts/source-sets.json)。
// 条件不满足的项置灰并写明原因(照全站惯例),不藏起来。
import { Modal } from 'antd';
import { XQSelect as Select, XQTabs as Tabs, XQModal, XQCheckbox, XQRadio, XQSwitch, XQSegmented, XQSettingGroup, XQSettingRow } from '../../xq-ui';
import { ZiList } from '../../gua/GuaConst';
import { normalizeLiuyaoSettings, factoryLiuyaoSettings } from '../../gua/liuyaoSchools';
import { SHENSHA_EX, yueLingNames } from '../../gua/liuyaoShenShaEx';
import { SHENSHA_META, DEFAULT_SHENSHA_SET } from '../../gua/liuyaoShenSha';
import { MULTI_DONG_LABEL, TI_RULE_LABEL } from '../../gua/meihua/settings';
import '../guazhanPanel.less';

const { Option } = Select;
const { TabPane } = Tabs;
const optsOf = (label)=>Object.keys(label).map((v)=>({ v, l: label[v] }));

/** 一项里选一个:两三个选项直接摆开,再多用下拉。onPick(值) */
function PickOne({ value, options, disabled, onPick, ...aria }){
	if(options.length <= 3){
		return <XQSegmented {...aria} value={value} disabled={disabled} options={options.map((o)=>({ value: o.v, label: o.l }))} onChange={(e)=>onPick(e.target.value)} />;
	}
	return (
		<Select {...aria} dropdownMatchSelectWidth={false} value={value} disabled={disabled} onChange={onPick}>
			{options.map((o)=><Option key={String(o.v)} value={o.v}>{o.l}</Option>)}
		</Select>
	);
}

const RELATED = [['bian', '之卦'], ['hu', '互卦'], ['fu', '伏神'], ['zong', '综卦'], ['cuo', '错卦']];

export const settingsMethods = {
	openSettings(tab){ this.setState((prev)=>({ settingsOpen: true, settingsTab: tab || prev.settingsTab || 'read' })); },
	closeSettings(){ this.setState({ settingsOpen: false }); },

	/** 全部回出厂:六爻断卦设置(连占测事项、用神手选、本命年支)、梅花取法、时间起卦三项 */
	resetAllSettings(){
		this.setLiuyaoSettingsByUser(()=>factoryLiuyaoSettings());
		this.resetMeihuaSettings();
		this.resetTimeCastOptions();
	},

	// 选一个 / 开关 / 勾选:断卦设置(changeLiuyaoOption)共用
	settingSelect(label, key, opts, extra){
		const s = normalizeLiuyaoSettings(this.state.liuyaoSettings);
		const x = extra || {};
		return (
			<XQSettingRow key={key} label={label} hint={x.hint} title={x.tip} disabled={!!x.disabled}
				control={<PickOne value={s[key]} disabled={!!x.disabled} options={opts} onPick={(v)=>this.changeLiuyaoOption(key, v)} />} />
		);
	},
	settingSwitch(label, key, tip){
		const s = normalizeLiuyaoSettings(this.state.liuyaoSettings);
		return <XQSettingRow key={key} label={label} title={tip} control={<XQSwitch checked={!!s[key]} onChange={(on)=>this.changeLiuyaoOption(key, on)} />} />;
	},
	settingCheck(label, key){
		const s = normalizeLiuyaoSettings(this.state.liuyaoSettings);
		return <XQCheckbox key={key} checked={!!s[key]} onChange={(e)=>this.changeLiuyaoOption(key, e.target.checked)}>{label}</XQCheckbox>;
	},

	renderSettingsRead(){
		const s = normalizeLiuyaoSettings(this.state.liuyaoSettings);
		const csOff = s.tuChangsheng === 'off';
		const csHint = csOff ? '土长生选了「不标长生」' : undefined;
		return (
			<>
				<XQSettingGroup title="用神">
					<XQSettingRow label="用神" control={(
						<Select dropdownMatchSelectWidth={false} value={s.yongOverride || ''} onChange={(v)=>this.changeLiuyaoOption('yongOverride', v)}>
							<Option value="">自动(跟占测事项)</Option>
							{['父母', '兄弟', '子孙', '妻财', '官鬼', '世', '应'].map((k)=>(<Option key={k} value={k}>{k}</Option>))}
						</Select>
					)} />
					{this.settingSelect('本命(年支)', 'benming', [{ v: '', l: '不用' }].concat(ZiList.map((z)=>({ v: z, l: z }))))}
				</XQSettingGroup>
				<XQSettingGroup title="取法">
					{this.settingSelect('土长生', 'tuChangsheng', [{ v: 'water', l: '水土同宫' }, { v: 'fire', l: '火土同宫' }, { v: 'off', l: '不标长生' }])}
					{this.settingSelect('长生用法', 'changshengUse', [{ v: 'full12', l: '十二宫全用' }, { v: 'four', l: '只取生旺墓绝' }], { disabled: csOff, hint: csHint })}
					{this.settingSelect('生旺墓阴阳', 'changshengYinYang', [{ v: 'ziping', l: '分阴阳' }, { v: 'classic', l: '古法不分' }], { disabled: csOff, hint: csHint })}
					{this.settingSelect('变爻范围', 'bianyaoScope', [{ v: 'traditional', l: '传统(回头本位)' }, { v: 'blind', l: '盲派(作用他爻)' }])}
					{this.settingSelect('飞伏', 'fushen', [{ v: 'missing', l: '仅缺用神取' }, { v: 'all', l: '逐爻全标' }])}
					{this.settingSelect('月破', 'yuepoMode', [{ v: 'inMonth', l: '当月有效' }, { v: 'always', l: '不论出月' }])}
					{this.settingSelect('世身', 'shishen', [{ v: 'off', l: '不用' }, { v: 'standard', l: '子午持世身居初' }, { v: 'lichunfeng', l: '亥子持世身居初' }])}
					{this.settingSelect('天时占法', 'tianshiSchool', [{ v: 'fumu', l: '通行(父母雨子孙晴)' }, { v: 'ancient', l: '古法多套(五家分列)' }])}
					{/* 结构性空载置灰:64 卦 × 全部动爻组合(含多爻齐动)枚举,纳甲动变不存在戌↔丑本变对 → 两口径输出恒同
					    (金标 liuyaoOptionMatrixAudit 锁事实;若未来体系引入该载荷,金标红了再解除置灰) */}
					{this.settingSelect('进退神土路', 'jinTuiTu', [{ v: 'chain', l: '丑辰未戌连环' }, { v: 'break', l: '戌丑断开' }],
						{ disabled: true, tip: '六十四卦里没有哪一爻由戌变丑、由丑变戌，两种算法结果总是一样。' })}
				</XQSettingGroup>
				<XQSettingGroup title="断语里列哪些">
					<div className="xq-setting-block"><div className="xq-setting-checks">
						{this.settingCheck('卦身', 'guashen')}
						{this.settingCheck('六神', 'sixGods')}
						{this.settingCheck('余气', 'yuqi')}
						{this.settingCheck('断诀', 'doctrine')}
						{this.settingCheck('应期', 'yingqi')}
						{this.settingCheck('月建六神', 'yueLiushen')}
						{this.settingCheck('古法进阶', 'gufa')}
					</div></div>
				</XQSettingGroup>
			</>
		);
	},

	renderSettingsMeihua(){
		const m = this.state.meihua.settings;
		return (
			<>
				<XQSettingGroup title="梅花怎么断">
					{/* 四项都是一句话:直接竖着摆开,不藏进下拉 */}
					<XQSettingRow stacked label="不止一爻动时" title="原书一卦只动一爻。摇钱、蓍草会动几爻，也会一爻不动，这里定梅花看哪一爻。" control={(
						<XQRadio.Group className="gzp-radios" value={m.multiDong} onChange={(e)=>this.changeMeihuaSetting('multiDong', e.target.value)}
							options={Object.keys(MULTI_DONG_LABEL).map((v)=>({ value: v, label: MULTI_DONG_LABEL[v] }))} />
					)} />
					<XQSettingRow label="体用怎么分" title="动爻所在的半边和没动的半边，哪边是体，哪边是用。" control={(
						<PickOne value={m.tiRule} options={optsOf(TI_RULE_LABEL)} onPick={(v)=>this.changeMeihuaSetting('tiRule', v)} />
					)} />
					<XQSettingRow label="字占动爻加时辰" title="原书两个写字的例子都不加。改了以后，下一次写字起卦才用上。" control={<XQSwitch checked={m.ziShi} onChange={(on)=>this.changeMeihuaSetting('ziShi', on)} />} />
				</XQSettingGroup>
				<XQSettingGroup title="梅花盘">
					<XQSettingRow label="显示先天数" title="卦名旁边的数：乾一兑二，到坤八。" control={<XQSwitch checked={m.showNum} onChange={(on)=>this.changeMeihuaSetting('showNum', on)} />} />
					<XQSettingRow label="显示爻辞" control={<XQSwitch checked={m.showYaoci} onChange={(on)=>this.changeMeihuaSetting('showYaoci', on)} />} />
				</XQSettingGroup>
			</>
		);
	},

	renderSettingsCast(){
		return (
			<>
				<XQSettingGroup title="时间起卦">
					<XQSettingRow label="从哪天换年" title="起卦用的年数，从这一天换。不管神煞。" control={(
						<PickOne value={this.state.timeYear} options={[{ v: 'lichun', l: '立春' }, { v: 'lunar', l: '正月初一' }]} onPick={(v)=>this.changeTimeCastOption('timeYear', v)} />
					)} />
					<XQSettingRow label="闰月" control={(
						<PickOne value={this.state.timeLeap} options={[{ v: 'same', l: '按本月算' }, { v: 'half', l: '过了十五算下个月' }]} onPick={(v)=>this.changeTimeCastOption('timeLeap', v)} />
					)} />
					<XQSettingRow label="晚上十一点以后" control={(
						<PickOne value={this.state.timeDayRoll} options={[{ v: 'none', l: '日数还算当天' }, { v: 'follow', l: '跟着全站的换日设置' }]} onPick={(v)=>this.changeTimeCastOption('timeDayRoll', v)} />
					)} />
				</XQSettingGroup>
				<XQSettingGroup title="摇钱与录入">
					{this.settingSelect('字背口径', 'coinFace', [{ v: 'standard', l: '背为阳(火珠林系)' }, { v: 'alt', l: '字为阳(卜筮正宗系)' }], { tip: '录入自己摇的钱时用。' })}
					{this.settingSelect('随机概率源', 'randomAlgo', [{ v: 'coins', l: '三钱(动爻各1/8)' }, { v: 'yarrow', l: '大衍蓍草(3/16·1/16)' }], { tip: '「摇一卦」和逐爻摇的时候，动爻出现的机会。' })}
					{this.settingSelect('录入默认爻', 'defaultYaoState', [{ v: 'shaoyang', l: '少阳' }, { v: 'shaoyin', l: '少阴' }])}
				</XQSettingGroup>
				<XQSettingGroup title="防误触与快捷键">
					{this.settingSwitch('随机前确认', 'randomConfirm', '眼前的卦是自己起的，再摇之前先问一声。')}
					{this.settingSwitch('改爻快捷键(1-6)', 'yaoHotkeys', '按数字键 1 到 6，让那一爻动或不动。')}
				</XQSettingGroup>
			</>
		);
	},

	renderSettingsBoard(){
		const s = normalizeLiuyaoSettings(this.state.liuyaoSettings);
		// 之卦卡在「无动爻」或「变卦装法 = 仅装变爻」时本就不渲染:之卦简显、关联卦「之卦」没有可作用对象
		const moving = Array.isArray(this.state.yao) && this.state.yao.some((y)=>y && y.change);
		const bianOff = !moving || s.biangua === 'movingOnly';
		const bianHint = !moving ? '眼前的卦没有动爻' : '「变卦装法」选了「仅装变爻」';
		const sel = Array.isArray(s.relatedCards) ? s.relatedCards : null;
		return (
			<>
				<XQSettingGroup title="六爻盘">
					{this.settingSelect('变卦装法', 'biangua', [{ v: 'movingOnly', l: '仅装变爻' }, { v: 'full', l: '全装变卦' }])}
					{this.settingSelect('书写方向', 'writeDir', [{ v: 'bottomUp', l: '上爻在上' }, { v: 'topDown', l: '初爻在上' }])}
					{this.settingSelect('盘顶信息对齐', 'titleAlign', [{ v: 'center', l: '居中' }, { v: 'right', l: '靠右' }])}
					{this.settingSwitch('旺衰列', 'wangShuaiCol')}
					{this.settingSwitch('悬停提示', 'showTips')}
					<XQSettingRow label="之卦简显" hint={bianOff ? bianHint : undefined} disabled={bianOff} control={<XQSwitch checked={!!s.bianguaSimplify} disabled={bianOff} onChange={(on)=>this.changeLiuyaoOption('bianguaSimplify', on)} />} />
				</XQSettingGroup>
				<XQSettingGroup title="关联卦显示">
					<div className="xq-setting-block"><div className="xq-setting-checks">
						{RELATED.map(([k, l])=>(
							<XQCheckbox key={k} checked={!sel || sel.indexOf(k) >= 0} disabled={k === 'bian' && bianOff} title={(k === 'bian' && bianOff) ? bianHint : undefined}
								onChange={(e)=>this.changeLiuyaoRelatedCard(k, e.target.checked)}>{l}</XQCheckbox>
						))}
					</div></div>
				</XQSettingGroup>
			</>
		);
	},

	// 基础神煞(SHENSHA_META)+ 扩展神煞(SHENSHA_EX ∪ 月令);每组配 全选 / 清空 / 恢复默认
	renderSettingsShensha(){
		const s = normalizeLiuyaoSettings(this.state.liuyaoSettings);
		const exAll = Array.from(new Set(SHENSHA_EX.map((m)=>m.name).concat(yueLingNames()))); // 起例集与月令表同名四例去重
		const baseAll = SHENSHA_META.map((m)=>m.name);
		const baseOn = !!(s.shensha && s.shensha.on);
		const exOn = !!(s.shenshaEx && s.shenshaEx.on);
		// 全选 / 清空 / 恢复默认是绝对值(不随盘面那一组),照旧整组设置;逐项勾选走增量(changeLiuyaoSelection)
		const setBase = (set)=>this.changeLiuyaoOption('shensha', { set });
		const setEx = (set)=>this.changeLiuyaoOption('shenshaEx', { set });
		const tools = (on, list)=>list.map(([label, fn])=><button key={label} type="button" className="xq-setting-group-action" disabled={!on} onClick={fn}>{label}</button>);
		return (
			<>
				<XQSettingGroup title="怎么起">
					{this.settingSelect('定年界线', 'yearBoundary', [{ v: 'lichun', l: '立春换岁' }, { v: 'lunar', l: '正月初一' }], { tip: '照年支起的神煞、概览里写的年柱，都从这一天换。不管起卦的年数。' })}
					{this.settingSelect('贵人歌诀', 'guirenFa', [{ v: 'standard', l: '甲戊庚牛羊(庚丑未)' }, { v: 'geng_ma_hu', l: '庚辛逢马虎(庚寅午)' }])}
					<XQSettingRow label="神煞起例" disabled={!baseOn} control={(
						<PickOne disabled={!baseOn} value={s.shensha.base} options={[{ v: 'day', l: '以日干支起' }, { v: 'year', l: '以年干支起' }]} onPick={(v)=>this.changeLiuyaoOption('shensha', { base: v })} />
					)} />
				</XQSettingGroup>
				<XQSettingGroup title="基础神煞" extra={tools(baseOn, [['全选', ()=>setBase(baseAll.slice())], ['清空', ()=>setBase([])], ['恢复默认', ()=>setBase(DEFAULT_SHENSHA_SET.slice())]])}>
					<XQSettingRow label="列出基础神煞" control={<XQSwitch checked={baseOn} onChange={(on)=>this.changeLiuyaoOption('shensha', { on })} />} />
					<div className="xq-setting-block"><XQCheckbox.Group value={s.shensha.set} disabled={!baseOn}
						options={SHENSHA_META.map((m)=>({ label: m.name, value: m.name }))}
						onChange={(set)=>this.changeLiuyaoSelection('shensha', s.shensha.set, set, baseAll)} className="gzp-shensha" /></div>
				</XQSettingGroup>
				<XQSettingGroup title="扩展神煞" extra={tools(exOn, [['全选', ()=>setEx(exAll.slice())], ['清空', ()=>setEx([])], ['恢复默认', ()=>setEx(null)]])}>
					<XQSettingRow label="列出扩展神煞" control={<XQSwitch checked={exOn} onChange={(on)=>this.changeLiuyaoOption('shenshaEx', { on })} />} />
					<div className="xq-setting-block"><XQCheckbox.Group value={s.shenshaEx.set || exAll} disabled={!exOn}
						options={exAll.map((n)=>({ label: n, value: n }))}
						onChange={(set)=>this.changeLiuyaoSelection('shenshaEx', s.shenshaEx.set || exAll, set, exAll)} className="gzp-shensha" /></div>
				</XQSettingGroup>
			</>
		);
	},

	renderSettingsModal(){
		if(!this.state.settingsOpen){ return null; }
		return (
			<XQModal data-agent-ok="1" visible title="六爻与梅花设置" width={720} footer={null} className="gzp-modal" onCancel={()=>this.closeSettings()}>
				<Tabs activeKey={this.state.settingsTab || 'read'} onChange={(k)=>this.setState({ settingsTab: k })} className="gzp-tabs" destroyInactiveTabPane>
					<TabPane tab="断卦" key="read"><div className="gzp-page">{this.renderSettingsRead()}</div></TabPane>
					<TabPane tab="梅花" key="meihua"><div className="gzp-page">{this.renderSettingsMeihua()}</div></TabPane>
					<TabPane tab="起卦" key="cast"><div className="gzp-page">{this.renderSettingsCast()}</div></TabPane>
					<TabPane tab="盘面" key="board"><div className="gzp-page">{this.renderSettingsBoard()}</div></TabPane>
					<TabPane tab="神煞" key="shensha"><div className="gzp-page">{this.renderSettingsShensha()}</div></TabPane>
				</Tabs>
				<div className="gzp-modal-foot">
					<button type="button" className="xq-hall-link" onClick={()=>{
						Modal.confirm({
							title: '恢复默认设置？',
							content: '五页设置全部回到出厂默认，占测事项、流派、用神、本命年支也一起清回。摇出来、录进来的卦不变；按时间起的卦，换年或闰月的算法改过的话，会照默认重起。',
							okText: '恢复默认', cancelText: '取消',
							onOk: ()=>{ this.resetAllSettings(); },
						});
					}}>恢复默认设置</button>
				</div>
			</XQModal>
		);
	},
};
