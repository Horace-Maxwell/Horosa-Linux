// 显示层真转换(DOM):同一元素里全是文字节点时会被拼回一句再换语言 —— 「项名：说明」、删除日志行、存储页自动备份行
// 各段分开包住后,英文不留汉字、日文整句换(用户起的名字与时刻原样,不换日本字形)
import React from 'react';
import ReactDOM from 'react-dom';
import { applyScriptMode, UI_EN, UI_JA, __resetScriptModeForTest } from '../../scriptMode';
import { labelDetail } from '../../../components/user/unifiedRestoreFlow';
import { rowView } from '../../../components/user/DeletedLogPanel';

const HAN = /[\u3400-\u9fff]/;
const tick = ()=>new Promise((r)=>setTimeout(r, 60));
function view(){
	const e = { purgedAt: '2026-01-02 03:04:05', record: { name: '李四', birth: '1990-01-01 08:00:00' } };
	const unnamed = { purgedAt: '2026-01-02 03:04:05', record: { birth: '1990-01-01 08:00:00' } };
	const parts = (x)=>({ name: x.record.name, placeholder: '(未命名命盘)', time: x.record.birth });
	return (
		<div>
			<ul>
				<li id="a">{labelDetail('命盘', '导入 3 条。')}</li>
				<li id="b">{labelDetail('其它数据', '没能保存（可能是存储空间不足）')}</li>
			</ul>
			<div id="c">{rowView(e, parts, ()=>'')}</div>
			<div id="d">{rowView(unnamed, parts, ()=>'')}</div>
		</div>
	);
}
afterEach(()=>{ __resetScriptModeForTest(); document.body.innerHTML = ''; });
test.each([[UI_EN], [UI_JA]])('%s:项名与说明分开换、名字与时刻原样', async (mode)=>{
	const host = document.createElement('div');
	document.body.appendChild(host);
	ReactDOM.render(view(), host);
	await applyScriptMode(mode);
	await tick();
	const t = (id)=>host.querySelector(`#${id}`).textContent;
	if(mode === UI_EN){
		['a', 'b', 'd'].forEach((id)=>expect(t(id)).not.toMatch(HAN));
		expect(t('a')).toMatch(/^Chart: /);
		expect(t('c')).toBe('李四 · 1990-01-01 08:00:00 · deleted 2026-01-02 03:04:05');
	}else{
		expect(t('a')).toMatch(/^出生図：.*件/);
		expect(t('a')).not.toMatch(/条/);
		expect(t('b')).not.toMatch(/没能|存储/);
		expect(t('c')).toMatch(/^李四 · /);   // 人名不换日本字形(李四 本就同形,另看下面张三)
		expect(t('d')).not.toMatch(/未命名命盘/);
	}
	ReactDOM.unmountComponentAtNode(host);
});
