import React from 'react';
import { connect  } from 'dva';
import { withRouter } from 'umi';
import { ConfigProvider } from "antd";
import zhCN from "antd/es/locale/zh_CN";
import enUS from "antd/es/locale/en_US";
import App from './app';
import moment from 'moment';
import 'moment/locale/zh-cn';
import { setGlobalStore, } from '../utils/storageutil';
import { UI_EN, UI_JA, SCRIPT_APPLIED_EVENT, getStoredScriptMode, currentScriptMode } from '../utils/scriptMode';
import { installPlainDialogButtons } from '../utils/dialogButtonText';

installPlainDialogButtons();

function RootLayout(props){
    const {children, location} = props;
    moment.locale('zh-cn');
    // 英文 / 日文界面:antd 自带的字(日期面板 / 分页 / 空态)换成该语言的语言包;全局 moment 语言不动(按日期格式算出的数据不随界面变)
    const [uiMode, setUiMode] = React.useState(()=>getStoredScriptMode());
    React.useEffect(()=>{
        const onApplied = (e)=>setUiMode((e && e.detail && e.detail.mode) || currentScriptMode());
        window.addEventListener(SCRIPT_APPLIED_EVENT, onApplied);
        return ()=>window.removeEventListener(SCRIPT_APPLIED_EVENT, onApplied);
    }, []);
    // 日文语言包只有日文档用得上:切到日文时才载入(不进首屏);载入前沿用中文包
    const [jaJP, setJaJP] = React.useState(null);
    React.useEffect(()=>{
        if(uiMode !== UI_JA || jaJP){ return undefined; }
        let alive = true;
        Promise.all([import('antd/es/locale/ja_JP'), import('moment/locale/ja')])
            // 载入 moment 的日文包会把全局语言顺手切成 ja:立刻切回(载完前已切走时不会再重画,不能指望下次渲染改回)
            .then(([m])=>{ moment.locale('zh-cn'); if(alive){ setJaJP(m.default || m); } })
            .catch(()=>{});
        return ()=>{ alive = false; };
    }, [uiMode, jaJP]);

    // 两字按钮不自动插空格(「今 日」挨着「3天」字距不一):全站统一关掉
    return (
        <ConfigProvider locale={uiMode === UI_EN ? enUS : (uiMode === UI_JA && jaJP ? jaJP : zhCN)} autoInsertSpaceInButton={false}>
            <App>
                {children}
            </App>
        </ConfigProvider>
    );    
}

function mapStateToProps(state){
    setGlobalStore(state);
    return {
        ...state,
    };
}

export default withRouter(connect(mapStateToProps)(RootLayout));

