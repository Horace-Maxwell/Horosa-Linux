// AI 对话侧栏的下拉:没选时的占位字与选中的字同一条线 —— 两条规则的居中、留白、行高逐项相同。
import path from 'path';
const { parseLess } = require('../../../utils/__tests__/helpers/lessRules');
const { readSource } = require('../../../utils/__tests__/helpers/sourceSet');

const rules = parseLess(readSource(path.resolve(__dirname, '..', 'chat', 'advanced.less')));
const of = (part)=>rules.filter((r)=>r.sel.some((s)=>s.indexOf('.pane.pane') === 0 && s.indexOf('ant-select-single') > 0 && s.indexOf(part) > 0)).reduce((m, r)=>({ ...m, ...r.decls }), {});

test('占位字与选中的字上下位置一致', ()=>{
	const item = of('.ant-select-selection-item');
	const hint = of('.ant-select-selection-placeholder');
	['align-self', 'padding-top', 'padding-bottom', 'line-height'].forEach((k)=>{
		expect(item[k]).toBeTruthy();
		expect([k, hint[k] && hint[k].v]).toEqual([k, item[k].v]);
	});
});
