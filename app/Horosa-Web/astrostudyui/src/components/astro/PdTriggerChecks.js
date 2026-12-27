// 主限法「附加促发」四项(映点 / 界 / 平行 / 急动)与界系下拉 —— 主限法表与主限天球共用。
// 当前方向 / 弧算法下不起作用的置灰并写明原因(规则单源 pdSettingInertReason);已勾上的保持可点,方便改回。
import { XQSelect as Select, XQCheckbox } from '../xq-ui';
import { PD_TERMS_VARIANT_OPTIONS } from './pdMethodConfig';

/**
 * @param values { pdtype, pdAntiscia, pdTerms, termsVariant, pdParallel, pdRaptParallel }(都是 0 / 1,界系 0–4)
 * @param inertReason (key)=>'' | 原因
 * @param onChange (patch)=>void:只带改了的那一项
 */
export default function PdTriggerChecks({ values, inertReason, onChange, popupClassName }){
	const v = values || {};
	const item = (key, label)=>{
		const reason = inertReason ? inertReason(key) : '';
		const on = v[key] === 1;
		return (
			<XQCheckbox
				key={key}
				style={{ marginLeft: 0, ...(reason ? { opacity: 0.5 } : null) }}
				disabled={!!reason && !on}
				checked={on}
				onChange={(e)=>onChange({ [key]: e.target.checked ? 1 : 0 })}
			><span title={reason ? `当前不起作用：${reason}` : ''}>{label}</span></XQCheckbox>
		);
	};
	const mundane = v.pdtype === 1;
	return (
		<>
			{item('pdAntiscia', '映点')}
			{item('pdTerms', '界')}
			{v.pdTerms === 1 ? (
				<Select
					size='small'
					style={{ width: 96 }}
					value={v.termsVariant}
					onChange={(n)=>onChange({ termsVariant: (Number.isFinite(Number(n)) && n >= 0 && n <= 4) ? Number(n) : 0 })}
					dropdownMatchSelectWidth={false}
					popupClassName={popupClassName}
					options={PD_TERMS_VARIANT_OPTIONS}
				/>
			) : null}
			{item('pdParallel', mundane ? '世界平行' : '平行')}
			<XQCheckbox
				style={{ marginLeft: 0 }}
				checked={v.pdRaptParallel === 1}
				disabled={!mundane}
				onChange={(e)=>onChange({ pdRaptParallel: e.target.checked ? 1 : 0 })}
			>
				<span title={!mundane ? '急动平行是严格世界主限技法：先把「方向」切到 In Mundo' : ''}>急动</span>
			</XQCheckbox>
		</>
	);
}
