// 宿主页切子页签的同一段收尾:换到这一页 + 把「停在哪页」记进全局状态(currentSubTab)。
// 两件事并成一次渲染:此前换页渲一次、记完全局状态整页又渲一次,第二次什么都没变。
// afterShown(可选)在这一页渲染到位之后跑一次(各宿主用它把当前盘交给子页的钩子)。
import { unstable_batchedUpdates as batchedUpdates } from 'react-dom';
import { tabSwitchBatchEnabled } from './perfFlags';

export function switchSubTab(host, key, afterShown){
	const remember = ()=>{
		if(host.props.dispatch){
			host.props.dispatch({ type: 'astro/save', payload: { currentSubTab: key } });
		}
	};
	if(!tabSwitchBatchEnabled()){
		host.setState({ currentTab: key }, ()=>{ if(afterShown){ afterShown(); } remember(); });
		return;
	}
	batchedUpdates(()=>{
		host.setState({ currentTab: key }, afterShown);
		remember();
	});
}
