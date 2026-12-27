// 六爻页 · 登记到命令面板(与 AI 助手的页面操作同一张表):切盘式、打开设置、蓍草起卦。时间卦、再摇一卦由底栏登记。
// 从 GuaZhanMain.js 按职责拆出的 GuaZhanMain 方法:this 仍是 GuaZhanMain 实例,门面里 mixinMethods(GuaZhanMain, …) 挂回原型。
import { registerCommands } from '../../../utils/commands/registry';

// 切走的页整页藏起但不卸载:不在前台时不列(没有排版的测试环境不按盒子判)
export function pageInFront(el){
	if(!el || el.closest('.ant-tabs-tabpane-hidden, [aria-hidden="true"], [hidden]')){ return false; }
	const laidOut = document.documentElement.getClientRects().length > 0;
	return !(laidOut && el.getClientRects().length === 0);
}

export const commandMethods = {
	registerPageCommands(){
		this._offCommands = registerCommands(this, ()=>(pageInFront(this.rootEl) ? this.pageCommands() : []));
	},
	pageCommands(){
		const mh = this.state.meihua.board === 'meihua';
		return [
			mh ? { id: 'guazhan.board.liuyao', group: '当前页', title: '切到六爻盘', keywords: '盘式 断易', agent: 'ui', run: ()=>this.setBoardMode('liuyao') }
				: { id: 'guazhan.board.meihua', group: '当前页', title: '切到梅花盘', keywords: '盘式 梅花易数 体用 互卦', agent: 'ui', run: ()=>this.setBoardMode('meihua') },
			{ id: 'guazhan.settings', group: '当前页', title: '打开六爻与梅花设置', keywords: '断卦 神煞 盘面', agent: 'ui', run: ()=>this.openSettings() },
			{ id: 'guazhan.cast.yarrow', group: '当前页', title: '蓍草起卦', keywords: '揲蓍', agent: 'write', run: ()=>this.clickYarrowGua() },
		];
	},
};
