// 皇极轨策 · 左栏 —— 起卦法之专属输入（按 schoolNeeds 显隐）+ 流派预设 + 十开关 + 十应之录。
//
// 🔴 死控件一律隐藏、不留「勾了不生效」之惑（schoolNeeds 声明式）。
import React, { Component } from 'react';
import { Input, Select } from 'antd';
import { XQSideSection, XQButton as Button, XQCheckbox, XQInputNumber } from '../xq-ui';
import {
	GUICE_OPTION_META, GUICE_SCHOOL_OPTIONS, applyPreset, setOption, schoolNeeds, qiguaFaInputs,
} from './guiceSchools';
import { QI_GUA_FA, WEIREN_QU, JING_WU_BU_KE, ziOf, ziZhanWay } from './core/guiceQiGua';
import { strokesFor } from '../gua/meihua/strokesLazy';
import { FANG_WEI } from './core/guiceShiFang';

const { Option } = Select;
const ZHI = ['子', '丑', '寅', '卯', '辰', '巳', '午', '未', '申', '酉', '戌', '亥'];
const GUA8 = ['乾', '兑', '离', '震', '巽', '坎', '艮', '坤'];

class GuiceControls extends Component {
	set(key, value) {
		const next = setOption(this.props.settings, key, value);
		if (this.props.onSettings) this.props.onSettings(next);
	}

	setInput(key, value) {
		if (this.props.onInput) this.props.onInput({ ...(this.props.inputs || {}), [key]: value });
	}

	/**
	 * 一项设置。
	 * 🔴 opts.row=true 走横排两端对齐（照仓内既有之 heluo-switch-field）——
	 *    开关须用之：select-field 本为下拉而设、是 column 向，Switch 塞进去会被拉成一条全宽的杠。
	 */
	field(label, node, hint, opts) {
		const row = opts && opts.row;
		return (
			<label className={`horosa-huangji-select-field${row ? ' horosa-heluo-switch-field' : ' is-wide'}`} key={label}>
				<span>{label}</span>
				{node}
				{hint ? <em className="horosa-guice-hint">{hint}</em> : null}
			</label>
		);
	}

	/** 一组设置 —— 分组成卡(左栏统一:XQSideSection 可折叠,图标按组语义,storageKey 持久化) */
	group(title, children) {
		const kids = (Array.isArray(children) ? children : [children]).filter(Boolean);
		if (!kids.length) return null;
		const icon = { '起卦': 'target', '流派': 'sliders', '演算': 'quickNote' }[title] || 'sliders';
		return (
			<XQSideSection key={title} iconName={icon} title={title} storageKey={`guice.${title}`}
				className="horosa-huangji-input-section horosa-guice-group">
				{kids}
			</XQSideSection>
		);
	}

	/** 起卦法之专属输入 —— 切法只显该法所需 */
	renderQiGuaInputs() {
		const s = this.props.settings;
		const inp = this.props.inputs || {};
		const need = qiguaFaInputs(s.qiguaFa);
		const out = [];
		if (need.indexOf('nums') >= 0) {
			out.push(this.field('所报之数（一数或两数，逗号分）',
				<Input value={inp.numsText || ''} placeholder="如 35　或　3,2"
					onChange={(e) => this.setInput('numsText', e.target.value)} />,
				'报一数：其数为上卦、时数为下卦；报二数：先数为上、后数为下'));
		}
		if (need.indexOf('wuShu') >= 0) {
			out.push(this.field('物数', <XQInputNumber min={1} max={9999} value={inp.wuShu} onChange={(v) => this.setInput('wuShu', v)} />));
		}
		if (need.indexOf('shengShu') >= 0) {
			out.push(this.field('声数', <XQInputNumber min={1} max={9999} value={inp.shengShu} onChange={(v) => this.setInput('shengShu', v)} />));
		}
		if (need.indexOf('text') >= 0) {
			out.push(this.field('所占之字',
				<Input value={inp.text || ''} placeholder="一字至百字" onChange={(e) => this.setInput('text', e.target.value)} />,
				'一字：取左右字画（草书不可得卦）；两三字：取笔画；四至十字：以平仄声调；十一字以上：止用字数'));
			out.push(this.field('书体',
				<Select value={inp.shu || 'kai'} onChange={(v) => this.setInput('shu', v)}>
					<Option value="kai">楷书</Option><Option value="cao">草书（一字则不可得卦）</Option>
				</Select>));
			const chars = ziOf(inp.text);
			const n = chars.length;
			if (n === 1 && (inp.shu || 'kai') === 'kai') {
				out.push(this.field('左之阳画', <XQInputNumber min={1} max={99} value={(inp.tones || {}).leftStrokes} onChange={(v) => this.setInput('tones', { ...(inp.tones || {}), leftStrokes: v })} />, '彳、丿之属为左'));
				out.push(this.field('右之阴画', <XQInputNumber min={1} max={99} value={(inp.tones || {}).rightStrokes} onChange={(v) => this.setInput('tones', { ...(inp.tones || {}), rightStrokes: v })} />, '一、乙、丶之属为右'));
			} else if (ziZhanWay(n) === 'bihua') {
				// 康熙笔画自动填，每个字都能改；改过的按「第几个字 + 字」记，换了字就不再沿用
				const own = inp.strokes || {};
				const shown = strokesFor(inp.text, own);
				chars.forEach((c, i) => {
					const k = `${i}${c}`;
					out.push(this.field(`「${c}」笔画`, <XQInputNumber min={1} max={99} value={shown[i] || undefined}
						onChange={(v) => this.setInput('strokes', { ...own, [k]: v })} />, i === 0 ? '两字、三字数笔画：自动填的是康熙笔画，可改' : ''));
				});
			} else if (n >= 4 && n <= 10) {
				out.push(this.field(`平仄声调（${n} 字，逗号分）`,
					<Input value={inp.tonesText || ''} placeholder="如 平,去,平,上"
						onChange={(e) => this.setInput('tonesText', e.target.value)} />,
					'平1 上2 去3 入4 —— 四字以上不数画数'));
			}
		}
		if (need.indexOf('zhang') >= 0) {
			out.push(this.field('丈数', <XQInputNumber min={1} max={999} value={inp.zhang} onChange={(v) => this.setInput('zhang', v)} />));
			out.push(this.field('尺数', <XQInputNumber min={1} max={999} value={inp.chi} onChange={(v) => this.setInput('chi', v)} />, '本法不加时；寸数不用'));
		} else if (need.indexOf('chi') >= 0) {
			out.push(this.field('尺数', <XQInputNumber min={1} max={999} value={inp.chi} onChange={(v) => this.setInput('chi', v)} />));
			out.push(this.field('寸数', <XQInputNumber min={1} max={999} value={inp.cun} onChange={(v) => this.setInput('cun', v)} />, '本法加时；分数不用'));
		}
		if (need.indexOf('wuGuaNum') >= 0) {
			out.push(this.field('物之卦',
				<Select value={inp.wuGuaNum} onChange={(v) => this.setInput('wuGuaNum', v)} placeholder="择物象所属之卦">
					{GUA8.map((g, i) => <Option key={g} value={i + 1}>{`${g}（${i + 1}）`}</Option>)}
				</Select>));
			out.push(this.field('所来之方位',
				<Select value={inp.fangGuaNum} onChange={(v) => this.setInput('fangGuaNum', v)} placeholder="择方位所属之卦">
					{GUA8.map((g, i) => <Option key={g} value={i + 1}>{`${g}（${i + 1}）`}</Option>)}
				</Select>));
		}
		if (need.indexOf('kind') >= 0) {
			out.push(this.field('静物之属',
				<Select value={inp.kind || '屋宅初创'} onChange={(v) => this.setInput('kind', v)}>
					{['屋宅初创', '树木初置', '器置成'].map((k) => <Option key={k} value={k}>{k}</Option>)}
					{JING_WU_BU_KE.map((k) => <Option key={k} value={k}>{`${k}（不可起卦）`}</Option>)}
				</Select>,
				'「群物之动」「江河山石」无初创之时可稽 → 本法不可起卦'));
		}
		if (need.indexOf('qu') >= 0) {
			out.push(this.field('所取之端',
				<Select value={inp.qu || 'yusheng'} onChange={(v) => this.setInput('qu', v)}>
					{WEIREN_QU.map((q) => <Option key={q.key} value={q.key}>{q.label}</Option>)}
				</Select>, '语多则只用初听一句或末后一句'));
			out.push(this.field('其数', <XQInputNumber min={1} max={9999} value={inp.shu2} onChange={(v) => this.setInput('shu2', v)} />));
		}
		return out;
	}

	/** 十开关 —— needs 控显隐、disabled 出其由 */
	renderOptions() {
		const s = this.props.settings;
		const need = schoolNeeds(s);
		const entries = GUICE_OPTION_META.map((m) => {
			if (m.needs) {
				const k = Object.keys(m.needs)[0];
				if (!need[k]) return null;   // 死控件隐藏
			}
			// 神煞附于时方(guicePan 只在 shiFang 开时携带 shenSha)——时方关则单开
			// 神煞全无可视效果=「勾了没反应」。诚实呈现:禁用+说明,开「参时方」即随之生效。
			const dis = (m.key === 'shenSha' && !s.shiFang)
				? '神煞附于时方而行(古籍同体)，先开「时方」即随之生效'
				: (need.disabled && need.disabled[m.key]);
			if (m.type === 'switch') {
				return { isSwitch: true, chip: (
					<XQCheckbox key={m.key} checked={!!s[m.key]} disabled={!!dis}
						title={typeof dis === 'string' && dis ? dis : m.label}
						onChange={(e) => this.set(m.key, e.target.checked)}>{m.label}</XQCheckbox>
				) };
			}
			return { isSwitch: false, node: this.field(m.label,
				<Select value={s[m.key]} disabled={!!dis} dropdownMatchSelectWidth={false} onChange={(v) => this.set(m.key, v)}>
					{m.options.map((o) => <Option key={o.value} value={o.value}>{o.label}</Option>)}
				</Select>, dis || '') };
		}).filter(Boolean);
		// 一行两个(用户三轮定案):下拉全数集中一张两列网格(十应名目等后位下拉上移补空隙,
		// 杜绝半宽孤行);开关(神煞/时方)改双列描金芯片(house 风格同六爻/塔罗显示项),
		// 注解不再占正文 —— 禁用缘由挪进芯片 title 提示。
		const selects = entries.filter((e) => !e.isSwitch).map((e) => e.node);
		const switches = entries.filter((e) => e.isSwitch);
		const out = [];
		if (selects.length) {
			out.push(<div className="horosa-huangji-select-grid horosa-guice-pair-grid" key="pair-selects">{selects}</div>);
		}
		if (switches.length) {
			out.push(
				<div className="horosa-guazhan-toggle-grid horosa-guice-toggle-grid" key="pair-switches">
					{switches.map((e) => e.chip)}
				</div>
			);
		}
		return out;
	}

	/** 时方之输入 —— 方应须知「来占之人所坐立之方位」，非机可代 */
	renderShiFangInput() {
		const s = this.props.settings;
		if (!s.shiFang || s.shuXi === 'meihua') return null;   // 梅花不用时方 → 并此输入亦不出
		const inp = this.props.inputs || {};
		return this.field('占者所坐立之方',
			<Select value={inp.fangKey} allowClear placeholder="不录则方应从缺"
				onChange={(v) => this.setInput('fangKey', v)}>
				{FANG_WEI.map((f) => <Option key={f.key} value={f.key}>{`${f.label}（${f.gua}）`}</Option>)}
			</Select>,
			'古籍：以体为主，看来占之人在何方位；生体或比和则吉，克体则凶，体生之亦不吉');
	}

	render() {
		const s = this.props.settings;
		return (
			<>
				{this.group('起卦', [
					this.field('起卦法',
						<Select value={s.qiguaFa} dropdownMatchSelectWidth={false} onChange={(v) => this.set('qiguaFa', v)}>
							{QI_GUA_FA.map((f) => <Option key={f.key} value={f.key}>{f.label}</Option>)}
						</Select>,
						// 加时非可选 —— 由法自定，故此处照实说，不做成开关（做了也不生效 = 死控件）
						schoolNeeds(s).addHour ? '本法加时' : `本法不加时（${schoolNeeds(s).disabled.addHour}）`),
					...this.renderQiGuaInputs(),
					this.field('占事',
						<Input.TextArea rows={2} value={(this.props.inputs || {}).askEvent || ''}
							placeholder="所占何事" onChange={(e) => this.setInput('askEvent', e.target.value)} />),
				])}
				{this.group('流派', [
					this.field('流派预设',
						<Select value={s.school} dropdownMatchSelectWidth={false}
							onChange={(v) => { if (this.props.onSettings) this.props.onSettings(applyPreset(v, this.props.settings)); }}>
							{GUICE_SCHOOL_OPTIONS.map((o) => <Option key={o.value} value={o.value}>{o.label}</Option>)}
							{s.school === 'custom' ? <Option value="custom">自定义</Option> : null}
						</Select>),
				])}
				{this.group('演算', [
					...this.renderOptions(),
					this.renderShiFangInput(),
				])}
				{/* 三要十应在右栏「十应」页里直接填(七项选填放左栏会把「起卦」顶出去) */}
				<Button className="horosa-guice-qigua-btn" type="primary" block size="small"
					onClick={() => { if (this.props.onQiGua) this.props.onQiGua(); }}>起卦</Button>
				{/* 「分歧做成可切换、未载之格显式标缺」的处置原则详见帮助文档「卜·其他 · 象数推演 · 皇极轨策」
				    ——「左边栏永不放大段解释」铁律。 */}
			</>
		);
	}
}

export default GuiceControls;
export { ZHI, GUA8 };
