// 审批卡上的几类行:将写进档案的时刻、起盘口径。卡上写什么 = 真写进去什么,一项不少(改了工具的写入字段,这里跟着列)。
import { parseBirthInput } from '../normalize/birthText';
import { getTechniqueSettingsSchema } from '../../techniqueMountSettings';
import { previewCalendar } from './_shared';

// 时刻:写进档案的是公历;用户按农历说的,原话与换出来的公历都列出(只写公历又标「农历」会让人看错)
export function previewMoment(text, calendar, opts){
	const { label = '起课时间', lunarLabel = '农历起课时间', ...parse } = opts || {};
	const b = parseBirthInput(text, { calendar: calendar || 'solar', ...parse });
	if(!b.ok){ return [[label, text], ['历法', previewCalendar(calendar), true]]; }
	const rows = calendar === 'lunar' ? [[lunarLabel, text], ['换成公历', b.birth]] : [[label, b.birth]];
	return b.timeGiven ? rows : rows.concat([['时辰', '未知，按正午 12:00 建档', true]]);
}
// 起盘口径:键换成齿轮上的名字、值换成选项上的字;认不出的照原样列(要写进去的一项都不藏)
export function previewOptions(technique, options){
	const schema = getTechniqueSettingsSchema(technique);
	const fields = schema && Array.isArray(schema.fields) ? schema.fields : [];
	return Object.keys(options && typeof options === 'object' ? options : {}).map((k)=>{
		const v = options[k];
		const f = fields.find((x)=>x && x.name === k);
		const hit = f && Array.isArray(f.options) ? f.options.find((o)=>`${o.value}` === `${v}`) : null;
		if(hit){ return [f.label || k, hit.label, true]; }
		if(f && f.type === 'switch'){ return [f.label || k, v === 1 || v === true || v === '1' ? '开' : '关', true]; }
		return [f ? f.label || k : k, v && typeof v === 'object' ? JSON.stringify(v) : v];
	});
}
