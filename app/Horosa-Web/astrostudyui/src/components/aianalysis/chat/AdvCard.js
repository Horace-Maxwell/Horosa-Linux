// 「进阶」设置页的分类外壳与行组件(单一视觉来源):一类 = 标题 + 若干圆角组(组内细线)+ 右侧一栏;
// 行 = 全站设置页那一件 XQSettingRow(名字在左、控件在右、右缘对齐)。右侧一栏默认是「当前项说明」(悬停 / 聚焦哪一行就说哪一行),
// 有列表的分类把编辑面板放进这一栏(主从),不弹窗。面板自身只放内容,外壳与节奏由这里定。
// 说明两档:tip / help = 只在右栏或悬停提示里出;desc / hint = 常显,只写有后果的一短句(发给第三方 / 花额度 / 外部程序可读)。
// data-* 与 style 等透传到根节点(测试与 自动化驱动器按 data-* 定位)。
import React from 'react';
import { Button, ConfigProvider } from 'antd';
import { XQSwitch, XQSettingRow, XQIconButton } from '../../xq-ui';
import { AdvPageContext, AdvHitContext, AdvGateContext, AdvInspectContext, createInspectStore, useAdvHit, useHitCounter } from './advContext';
import styles from './advanced.less';

// 分区锚 id(左侧分类栏与自动化 / 视觉脚本按 [id]/[data-adv-section] 定位)
export const ADV_SECTION_IDS = {
	context: 'adv-context',
	bestof: 'adv-bestof',
	routes: 'adv-routes',
	persona: 'adv-persona',
	skills: 'adv-skills',
	systemone: 'adv-systemone',
	agent: 'adv-agent',
	agentMcp: 'adv-agent-mcp',
	agentServers: 'adv-agent-servers',
	agentWeb: 'adv-agent-web',
	agentRules: 'adv-agent-rules',
	agentLedger: 'adv-agent-ledger',
};

const cx = (...list)=>list.filter(Boolean).join(' ');
const texts = (...list)=>list.filter((x)=>typeof x === 'string' && x);

export function AdvStatus({ on, tone, children, ...rest }){
	const cls = cx(styles.status, on && styles.statusOn, tone === 'good' && styles.statusGood, tone === 'warn' && styles.statusWarn, tone === 'danger' && styles.statusDanger);
	return <span className={cls} {...rest}>{children}</span>;
}

// 右栏「当前项说明」:名字 · 说明 · 各选项的意思 · 默认值。没碰过任何一行时显示 about(这一类最要紧的那一项)
function AdvInspector({ store, about }){
	const [, bump] = React.useState(0);
	React.useEffect(()=>store.subscribe(()=>bump((n)=>n + 1)), [store]);
	const it = store.get() || about;
	if(!it){ return null; }
	return (
		<div className={styles.inspect}>
			<div className={styles.inspectTitle}>{it.label}</div>
			{it.help ? <div className={styles.inspectText}>{it.help}</div> : null}
			{(it.options || []).length ? (
				<dl className={styles.inspectList}>
					{it.options.map((o)=>(<React.Fragment key={o.label}><dt>{o.label}</dt><dd>{o.help}</dd></React.Fragment>))}
				</dl>
			) : null}
			{it.def !== undefined && it.def !== null && it.def !== '' ? <div className={styles.inspectDef}><span>默认</span><span>{it.def}</span></div> : null}
		</div>
	);
}

// 一类设置。nav = { text, on, tone }:左侧分类栏里这一类的状态小字;aside = 放进右栏的编辑面板(不传 = 当前项说明);
// asideKey = 右栏正开着哪一项:窗口窄时编辑面板落在清单下面,换一项就把它带进视野
export function AdvCard({ title, status, tip, desc, actions, id, reset, about, aside, asideKey, nav, className, children, ...rest }){
	const page = React.useContext(AdvPageContext);
	const hits = useHitCounter(typeof title === 'string' ? title : '');
	const storeRef = React.useRef(null);
	if(!storeRef.current){ storeRef.current = createInspectStore(); }
	const store = storeRef.current;
	const live = page.band === 'wide' && !aside;   // 右栏正在显示说明时,行上不再重复挂系统悬停提示
	const inspect = React.useMemo(()=>({ store, live }), [store, live]);
	const { onHits, onStatus } = page;
	const count = hits.searching ? hits.count : null;
	React.useLayoutEffect(()=>{ if(id){ onHits(id, count); } }, [onHits, id, count]);
	const asideRef = React.useRef(null);
	const keyRef = React.useRef(asideKey);
	const { band } = page;
	React.useEffect(()=>{
		if(keyRef.current === asideKey){ return; }
		keyRef.current = asideKey;
		const el = asideRef.current;
		if(asideKey && band !== 'wide' && el && typeof el.scrollIntoView === 'function'){ el.scrollIntoView({ block: 'nearest' }); }
	}, [asideKey, band]);
	const navText = nav ? nav.text : ''; const navOn = !!(nav && nav.on); const navTone = nav ? nav.tone : undefined;
	React.useLayoutEffect(()=>{ if(id && navText){ onStatus(id, { text: navText, on: navOn, tone: navTone }); } }, [onStatus, id, navText, navOn, navTone]);
	const resetBtn = reset && reset.visible !== false
		? <Button size="small" type="text" className={styles.resetBtn} data-adv-reset="1" onClick={reset.onClick}>{reset.label || '恢复默认'}</Button>
		: null;
	return (
		<AdvInspectContext.Provider value={inspect}>
			<AdvHitContext.Provider value={hits.value}>
				<section hidden={hits.hidden || undefined} className={cx(styles.card, hits.hidden && styles.off, className)} id={id || undefined} data-adv-section={id || undefined} {...rest}>
					<div className={styles.cardHead} onMouseEnter={tip ? ()=>store.set({ k: `#${id || title}`, label: title, help: tip }) : undefined}>
						<div className={styles.title} role="heading" aria-level={3}><span title={!live && tip ? tip : undefined} className={hits.own ? styles.hit : undefined}>{title}</span>{status}</div>
						{actions || resetBtn ? <div className={styles.headActions}>{actions}{resetBtn}</div> : null}
						{desc ? <div className={styles.desc}>{desc}</div> : null}
					</div>
					<div className={styles.split}>
						<div className={styles.main}>{children}</div>
						<div ref={asideRef} className={cx(styles.aside, !aside && styles.asideInfo)}>{aside || <AdvInspector store={store} about={about} />}</div>
					</div>
				</section>
			</AdvHitContext.Provider>
		</AdvInspectContext.Provider>
	);
}

// 一组设置:小组标题 + 圆角框,框内行与行之间一道细线。extra = 组标题右侧的动作;hint = 标题后面的一短句(有后果才写)
export function AdvGroup({ title, titleProps, hint, extra, className, children, ...rest }){
	const hits = useHitCounter(typeof title === 'string' ? title : '');
	return (
		<AdvHitContext.Provider value={hits.value}>
			<div hidden={hits.hidden || undefined} className={cx(styles.group, hits.hidden && styles.off, className)} {...rest}>
				{title || extra ? (
					<div className={styles.groupHead}>
						{title ? <span {...(titleProps || {})} className={cx(styles.groupTitle, hits.own && styles.hit)}>{title}</span> : null}
						{hint ? <span className={styles.groupHint}>{hint}</span> : null}
						{extra ? <span className={styles.groupExtra}>{extra}</span> : null}
					</div>
				) : null}
				<div className={styles.rows}><div className={styles.rowsIn}>{children}</div></div>
			</div>
		</AdvHitContext.Provider>
	);
}

// 控件列:「恢复默认」在左、控件在右,控件右缘始终对齐。外层元素恒在 —— 出现 / 消失「恢复默认」不会让正在输入的控件重建
function AdvControl({ onReset, children, ...aria }){
	const el = React.isValidElement(children) ? children : null;
	const named = el && el.props && (el.props['aria-label'] || el.props['aria-labelledby']);
	return (
		<span className={styles.ctl}>
			{onReset ? <Button size="small" type="text" className={styles.resetBtn} data-adv-row-reset="1" onClick={onReset}>恢复默认</Button> : null}
			{el && !named ? React.cloneElement(el, aria) : children}
		</span>
	);
}

// 名字 + 控件一行。help = 说明(右栏 / 悬停);hint = 名字下面常显的一短句;options = [{ label, help }] 各选项的意思;def = 默认值(字);
// changed + onReset = 与默认不同时行上出「恢复默认」;sub = 某个开关的下级项(缩进一级);k = 搜索别名键;extra = 落在这一行下面的东西
export function AdvRow({ label, help, title, hint, k, options, def, changed, onReset, sub, stacked, children, extra, className, ...rest }){
	const inspect = React.useContext(AdvInspectContext);
	const gated = React.useContext(AdvGateContext);
	const { hit, own } = useAdvHit(texts(label, hint, help).concat((options || []).map((o)=>o.label)), k);
	const tip = title || help;
	const show = inspect && (help || options || def) ? ()=>inspect.store.set({ k: k || label, label, help, options, def }) : undefined;
	return (
		<div {...rest} hidden={!hit || undefined} className={cx(styles.row, sub && styles.rowSub, gated && styles.rowGated, !hit && styles.off, className)} onMouseEnter={show} onFocus={show}>
			<XQSettingRow className={styles.setRow} stacked={!!stacked} title={(inspect && inspect.live ? undefined : tip) || undefined}
				label={own ? <span className={styles.hit}>{label}</span> : label} hint={hint}
				control={<AdvControl onReset={changed ? onReset : null}>{children}</AdvControl>} />
			{extra ? <div className={styles.rowExtra}>{extra}</div> : null}
		</div>
	);
}

// 一个功能一行:名字 + 右侧开关。开关元素由调用方以 control 传入(data-* 锚点字面留在调用方源码里,哨兵与驱动器按它定位);
// 不传 control 时退回内置开关(switchProps 透传)。tip = 说明;desc = 常显的一短句;children 落在这一行下面。
export function AdvSwitchRow({ title, tip, desc, checked, onChange, switchProps, control, children, ...rest }){
	const extra = React.Children.toArray(children).length > 0;
	return (
		<AdvRow {...rest} label={title} help={tip} hint={desc} extra={extra ? children : null}>
			{control || <XQSwitch checked={!!checked} onChange={onChange} checkedChildren="开" unCheckedChildren="关" {...(switchProps || {})} />}
		</AdvRow>
	);
}

// 总闸:off 时里面的行都还在,但变灰、不能点。写成 disabled={条件} 的控件条件为假时要给 undefined(给 false 会顶掉总闸)。
// 里层 ConfigProvider 不传的这几项会被它写成空(两字按钮又插回空格、译文对不上),所以把外层的原样交回去
const KEEP_CONFIG = ['csp', 'autoInsertSpaceInButton', 'direction', 'space', 'virtual', 'dropdownMatchSelectWidth'];
export function AdvGate({ off, children }){
	const parentOff = React.useContext(AdvGateContext);
	const gated = !!(off || parentOff);
	const outer = React.useContext(ConfigProvider.ConfigContext);
	const keep = {};
	KEEP_CONFIG.forEach((k)=>{ if(outer && outer[k] !== undefined){ keep[k] = outer[k]; } });
	return (
		<AdvGateContext.Provider value={gated}>
			<ConfigProvider {...keep} componentDisabled={gated}>{children}</ConfigProvider>
		</AdvGateContext.Provider>
	);
}
export function useAdvGated(){ return React.useContext(AdvGateContext); }

// 列表里的一项(主从):点名字 = 在右栏打开它;ops = 行尾动作;selected = 右栏正开着它;plain = 名字是一句话(不加粗)
export function AdvItem({ name, meta, tags, plain, title, onSelect, selected, selectProps, ops, search, k, className, ...rest }){
	const gated = React.useContext(AdvGateContext);
	const { hit, own } = useAdvHit(texts(...(search || []), typeof name === 'string' ? name : ''), k);
	const main = (
		<>
			<span className={cx(styles.itemName, plain && styles.itemPlain)} title={title}>{own && typeof name === 'string' ? <span className={styles.hit}>{name}</span> : name}{tags}</span>
			{meta ? <span className={styles.itemMeta}>{meta}</span> : null}
		</>
	);
	return (
		<div {...rest} hidden={!hit || undefined} className={cx(styles.row, styles.item, selected && styles.itemOn, gated && styles.rowGated, !hit && styles.off, className)}>
			{onSelect
				? <button type="button" {...(selectProps || {})} className={styles.itemMain} disabled={gated || undefined} aria-current={selected ? 'true' : undefined} onClick={onSelect}>{main}</button>
				: <div className={styles.itemMain}>{main}</div>}
			{ops ? <div className={styles.itemOps}>{ops}</div> : null}
		</div>
	);
}

// 不带左名右控的整行内容(按钮组、输入条、说明)。search = 参与搜索的字
export function AdvBlock({ search, k, className, children, ...rest }){
	const gated = React.useContext(AdvGateContext);
	const { hit } = useAdvHit(texts(...(search || [])), k);
	return <div {...rest} hidden={!hit || undefined} className={cx(styles.row, styles.block, gated && styles.rowGated, !hit && styles.off, className)}>{children}</div>;
}

// 右栏编辑面板:标题 + 关闭 / 正文 / 底部动作
export function AdvEditor({ title, extra, onClose, foot, className, children, ...rest }){
	return (
		<div className={cx(styles.editor, className)} {...rest}>
			<div className={styles.editorHead}>
				<span className={styles.editorTitle}>{title}</span>
				{extra}
				{onClose ? <XQIconButton size="small" type="text" iconName="close" aria-label="关闭" onClick={onClose} /> : null}
			</div>
			<div className={styles.editorBody}>{children}</div>
			{foot ? <div className={styles.editorFoot}>{foot}</div> : null}
		</div>
	);
}

// 编辑面板里的一格:名字在上、控件在下(整宽);inline = 名字在左、控件在右(开关、短数字)
export function AdvField({ label, hint, inline, children, ...rest }){
	const idRef = React.useRef('');
	if(!idRef.current){ fieldSeq += 1; idRef.current = `adv-field-${fieldSeq}`; }
	const el = React.isValidElement(children) && typeof children.type !== 'string' ? React.cloneElement(children, { 'aria-labelledby': idRef.current }) : children;
	return (
		<div className={cx(styles.field, inline && styles.fieldInline)} {...rest}>
			<span className={styles.fieldLabel} id={idRef.current}>{label}</span>
			{el}
			{hint ? <span className={styles.fieldHint}>{hint}</span> : null}
		</div>
	);
}
let fieldSeq = 0;

export { styles as advStyles };
