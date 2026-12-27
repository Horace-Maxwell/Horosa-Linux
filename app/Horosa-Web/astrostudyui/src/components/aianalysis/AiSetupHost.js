// 在别的页面里就地配 AI:接口配置的编辑窗(供应商预设 / Key / 地址 / 模型清单 / 高级参数)与联网检索的配置窗。
// 与 AI 分析页同一个编辑窗、同一套保存 / 拉取 / 测试(main/dialogs · templateProviderActions · workspaceActions),这里只替它拿着表单与开合。
// request = { nonce, kind:'provider', profile(空 = 新增) } | { nonce, kind:'web' };存完写进同一个库,各处靠库的变更事件重读。
import React from 'react';
import { Form } from 'antd';
import { XQModal } from '../xq-ui';
import { renderProviderModal } from './main/dialogs';
import { applyProviderPresetToFormCb, buildProviderFormValues } from './main/providerForm';
import { saveProviderForm } from './main/templateProviderActions';
import { fetchModelsAndEmbeddings } from './main/workspaceActions';
import WebSearchPanel from './WebSearchPanel';

const noop = ()=>{};

export default function AiSetupHost({ request, onDone }){
	const [form] = Form.useForm();
	const [editing, setEditing] = React.useState(null);
	const [open, setOpen] = React.useState(false);
	const [advanced, setAdvanced] = React.useState(false);
	const [web, setWeb] = React.useState(false);
	React.useEffect(()=>{
		if(!request){ return; }
		if(request.kind === 'web'){ setWeb(true); return; }
		setEditing(request.profile || null);
		form.setFieldsValue(buildProviderFormValues(request.profile || null));
		setAdvanced(false);
		setOpen(true);
	}, [request && request.nonce]);   // eslint-disable-line react-hooks/exhaustive-deps
	const close = (v)=>{ setOpen(!!v); if(!v && onDone){ onDone(); } };
	return (
		<React.Fragment>
			{renderProviderModal({
				editingProvider: editing, providerModalOpen: open, setProviderModalOpen: close, setProviderAdvancedOpen: setAdvanced, setEditingProvider: setEditing,
				providerForm: form, providerAdvancedOpen: advanced,
				applyProviderPresetToForm: (type)=>applyProviderPresetToFormCb({ providerForm: form }, type),
				saveProviderForm: ()=>saveProviderForm({
					providerForm: form, editingProvider: editing, setProviderProfiles: noop, setProviderModalOpen: close, setProviderAdvancedOpen: setAdvanced, setEditingProvider: setEditing,
					fetchModelsAndEmbeddings: (p)=>fetchModelsAndEmbeddings({ setProviderProfiles: noop }, p),
				}),
			})}
			<XQModal title="联网检索" open={web} footer={null} width={720} destroyOnClose onCancel={()=>{ setWeb(false); if(onDone){ onDone(); } }}>{web ? <WebSearchPanel /> : null}</XQModal>
		</React.Fragment>
	);
}
