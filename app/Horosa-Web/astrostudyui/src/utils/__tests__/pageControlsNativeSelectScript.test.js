// AI 控件工具读写原生下拉:界面是繁 / 英 / 日时选项上的字已换过,现值、匹配、可选清单都要按原文(与 antd 下拉一致)
jest.mock('../scriptMode', ()=>{
	const actual = jest.requireActual('../scriptMode');
	// 模拟「页面显示的是译文、原文记在转换器里」:原文放在 data-orig 上
	const orig = (n)=>{
		if(!n){ return ''; }
		if(n.getAttribute && n.getAttribute('data-orig')){ return n.getAttribute('data-orig'); }
		return n.textContent || '';
	};
	return { ...actual, readOriginalText: (root, read)=>(root && root.nodeType === 1 && root.getAttribute('data-orig') ? orig(root) : read(root)) };
});
import { scanControls, operateControl } from '../aiTools/pageControls';

const wait = ()=>Promise.resolve();

test('原生下拉:现值 / 按原文选 / 可选清单都给原文', async ()=>{
	document.body.innerHTML = `<div id="mainContent"><select aria-label="宫制">
		<option value="0" data-orig="整宫制">Whole Sign</option>
		<option value="3" data-orig="普拉西度制" selected>Placidus</option></select></div>`;
	const row = scanControls({ kind: 'select' }).controls[0];
	expect(row.value).toBe('普拉西度制');
	const ok = await operateControl(row.ref, '整宫制', { wait });
	expect(ok.ok).toBe(true);
	expect(document.querySelector('select').value).toBe('0');
	const miss = await operateControl(scanControls({ kind: 'select' }).controls[0].ref, 'Koch', { wait });
	expect(miss.ok).toBe(false);
	expect(miss.data.options).toEqual(['整宫制', '普拉西度制']);
});
