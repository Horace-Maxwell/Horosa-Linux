import { cloneElement, isValidElement, useCallback, useMemo, } from 'react';
import { Popover } from 'antd';
import { currentScriptMode, toDisplayScript } from '../../utils/scriptMode';
import { isUiPhraseMode, useUiScriptMode } from '../../utils/uiEnglish';

// 英文 / 日文档:释义长文在渲染前整行换(渲染后一行会拆成粗体 / 正文几个节点,逐节点就对不上整行的译文);
// 没有整行译文的行原样交给页面的逐节点转换。数据本身不动(导出 / AI 仍是中文)。
const MEANING_SCOPE = 'astromeaning';
// 「辰——露牙，…」:支名加象,日文词表只收后半句
const JA_BRANCH = /^([子丑寅卯辰巳午未申酉戌亥])——(.+?)。?$/;
// { html } = 已排好加粗与重点色的一行(奇门象意):原样放,由页面按说明自带的分区逐段换
function isHtmlLine(line){
	return !!line && typeof line === 'object' && typeof line.html === 'string';
}
function displayLine(line){
	if(isHtmlLine(line) || !isUiPhraseMode()){ return line; }
	// 行首的粗体小题(「**其吉：**…」)是排版时加的,词表收的是不带「**」的整句:先按整句查,查不到再小题、正文各查各的
	const m = /^\*\*([^*]+[：:])\*\*(.+)$/.exec(`${line}`);
	const z = m ? null : JA_BRANCH.exec(`${line}`);
	if(z && currentScriptMode() === 'ja'){ return `${z[1]}——${toDisplayScript(z[2], MEANING_SCOPE).replace(/。?$/, '。')}`; }
	if(!m){ return toDisplayScript(line, MEANING_SCOPE); }
	const whole = toDisplayScript(m[1] + m[2], MEANING_SCOPE);
	const cut = whole.search(/[：:]/);
	if(cut > 0 && !(currentScriptMode() === 'en' && /[\u3400-\u9fff]/.test(whole))){ return `**${whole.slice(0, cut + 1)}**${whole.slice(cut + 1)}`; }
	const head = toDisplayScript(m[1], MEANING_SCOPE);
	return `**${head}**${/[a-z]:$/.test(head) ? ' ' : ''}${toDisplayScript(m[2], MEANING_SCOPE)}`;
}

function normalizeTip(tip){
	if(!tip){
		return null;
	}
	if(typeof tip === 'string'){
		return {
			title: '',
			tips: `${tip}`.split(/\r?\n/),
		};
	}
	if(Array.isArray(tip)){
		return {
			title: '',
			tips: tip.map((item)=>`${item}`),
		};
	}
	if(typeof tip === 'object'){
		const title = tip.title ? `${tip.title}` : '';
		const tips = Array.isArray(tip.tips)
			? tip.tips.map((item)=>(isHtmlLine(item) ? item : `${item}`))
			: (tip.tips !== undefined && tip.tips !== null && tip.tips !== ''
				? [`${tip.tips}`]
				: []);
		return {
			...tip,
			title,
			tips,
		};
	}
	return null;
}

export function isMeaningEnabled(flag){
	return flag === 1 || flag === true;
}

function stripHeadingText(line){
	return `${line || ''}`
		.replace(/^#+\s*/, '')
		.replace(/^\*\*(.*)\*\*$/, '$1')
		.trim();
}

function isHeadingLine(line){
	return /^#+\s+/.test(`${line || ''}`.trim());
}

// 正文一行的样式
const LINE_STYLE = {marginBottom: 3, fontSize: 13, lineHeight: '21px', color: 'var(--horosa-text, #262626)', whiteSpace: 'pre-wrap'};

function renderInlineBold(text, keyPrefix = 'txt'){
	const str = `${text || ''}`;
	const parts = str.split(/(\*\*[^*]+\*\*)/g);
	return parts.filter((item)=>item !== '').map((part, idx)=>{
		if(/^\*\*[^*]+\*\*$/.test(part)){
			return (
				<strong key={`${keyPrefix}_b_${idx}`}>
					{part.substring(2, part.length - 2)}
				</strong>
			);
		}
		return <span key={`${keyPrefix}_t_${idx}`}>{part}</span>;
	});
}

export function renderMeaningContent(tip){
	const rawTip = normalizeTip(tip);
	const normalizedTip = rawTip ? { ...rawTip, title: displayLine(rawTip.title), tips: rawTip.tips.map(displayLine) } : null;
	if(!normalizedTip){
		return null;
	}
	const lines = [];
	if(normalizedTip.title){
		lines.push((
			<div key="title" style={{fontSize: 17, lineHeight: '24px', fontWeight: 700, color: 'var(--horosa-text, #1f1f1f)'}}>
				{normalizedTip.title}
			</div>
		));
		lines.push((
			<div key="title_sep" style={{borderTop: '1px solid var(--horosa-border, #d9d9d9)', margin: '6px 0 8px'}} />
		));
	}
	const tipLines = normalizedTip.tips;
	tipLines.forEach((line, idx)=>{
		if(isHtmlLine(line)){
			lines.push((
				<div
					key={`html_${idx}`}
					style={LINE_STYLE}
					dangerouslySetInnerHTML={{ __html: line.html }}
				/>
			));
			return;
		}
		const oneLine = `${line || ''}`;
		const trimmed = oneLine.trim();
		if(trimmed === '=='){
			lines.push((
				<div key={`sep_${idx}`} style={{borderTop: '1px solid var(--horosa-border, #e8e8e8)', margin: '6px 0'}} />
			));
			return;
		}
		if(trimmed === ''){
			lines.push(<div key={`blank_${idx}`} style={{height: 4}} />);
			return;
		}
		if(isHeadingLine(trimmed)){
			lines.push((
				<div key={`heading_wrap_${idx}`} style={{marginTop: 4, marginBottom: 6}}>
					<div style={{fontSize: 14, lineHeight: '20px', fontWeight: 700, color: 'var(--horosa-text, #262626)'}}>
						{renderInlineBold(stripHeadingText(trimmed), `heading_${idx}`)}
					</div>
					<div style={{borderTop: '1px solid var(--horosa-border, #efefef)', marginTop: 4}} />
				</div>
			));
			return;
		}
		lines.push((
			<div
				key={`line_${idx}`}
				style={LINE_STYLE}
			>
				{renderInlineBold(oneLine, `line_${idx}`)}
			</div>
		));
	});
	if(lines.length === 0){
		return null;
	}
	// 释义自带英文对照分区的(奇门象意说明框),根节点标上;其余照所在页取
	const i18nScope = typeof rawTip.i18n === 'string' && rawTip.i18n ? rawTip.i18n : undefined;
	// hug:条目都是短行的说明(奇门象意)按内容收窄,与奇门页那张同宽窄;长文释义仍是定宽
	return (
		<div
			data-horosa-i18n={i18nScope}
			style={{
				width: rawTip.hug ? 'max-content' : 560,
				maxWidth: 'min(560px, calc(100 * var(--horosa-lvw, 1vw) - 28px))',
				maxHeight: 'min(460px, calc(100 * var(--horosa-lvh, 1vh) - 28px))',
				overflowY: 'auto',
				overflowX: 'hidden',
				whiteSpace: 'normal',
				paddingRight: 4,
			}}
		>
			{lines}
		</div>
	);
}

function MeaningPopoverTrigger({ node, content, }){
	const getPopupContainer = useCallback(()=>{
		if(typeof document !== 'undefined' && document.body){
			return document.body;
		}
		return undefined;
	}, []);
	const customPlacement = useMemo(()=>{
		if(isValidElement(node) && node.props && node.props['data-meaning-placement']){
			return node.props['data-meaning-placement'];
		}
		return '';
	}, [node]);
	const triggerNode = useMemo(()=>{
		if(isValidElement(node)){
			return cloneElement(node, {
				style: {
					...(node.props && node.props.style ? node.props.style : {}),
					cursor: 'help',
				},
			});
		}
		return (
			<span
				style={{cursor: 'help'}}
			>
				{node}
			</span>
		);
	}, [node]);

	return (
		<Popover
			trigger="hover"
			placement={customPlacement || 'bottomLeft'}
			arrowPointAtCenter={!!customPlacement}
			mouseEnterDelay={0.08}
			mouseLeaveDelay={0.08}
			autoAdjustOverflow
			overlayStyle={{ maxWidth: 600 }}
			getPopupContainer={getPopupContainer}
			content={content}
		>
			{triggerNode}
		</Popover>
	);
}

export function wrapWithMeaning(node, enabled, tip){
	if(!enabled || !tip){
		return node;
	}
	if(!normalizeTip(tip)){
		return node;
	}
	// 气泡内容是渲染时按当前界面语言换好的字(显示层不记原文、切档还原不了):做成订语言的小组件,
	// 宿主不必各自订阅,切到任一档气泡里的释义都跟着重画
	return <MeaningPopoverTrigger node={node} content={<MeaningContent tip={tip} />} />;
}

function MeaningContent({ tip }){
	useUiScriptMode();
	return renderMeaningContent(tip);
}
