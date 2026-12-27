// antd 的命令式对话框(Modal.confirm / info / …)画在 ConfigProvider 之外,全站「两字按钮不插空格」管不到它,
// 按钮会写成「取 消」「确 定」。在应用入口装一次:按钮字包成片段,antd 就不再往两个字中间插空格。
import { Fragment, createElement } from 'react';
import { Modal } from 'antd';

const plain = (t)=>(typeof t === 'string' ? createElement(Fragment, null, t) : t);
let installed = false;

export function installPlainDialogButtons(){
	if(installed){ return; }
	installed = true;
	['confirm', 'info', 'success', 'error', 'warning', 'warn'].forEach((kind)=>{
		const raw = Modal[kind];
		if(typeof raw !== 'function'){ return; }
		Modal[kind] = (config)=>{
			const c = config || {};
			const two = kind === 'confirm' || c.okCancel;
			return raw({ ...c, okText: plain(c.okText || (two ? '确定' : '知道了')), ...(two ? { cancelText: plain(c.cancelText || '取消') } : {}) });
		};
	});
}
