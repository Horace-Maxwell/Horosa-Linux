import { handleError } from './utils/helper';
import { installWindowSizePersistence } from './utils/windowSizePersistence';
import { installExternalLinkDelegate } from './utils/externalLink';
import { notePageChartFields } from './utils/pageChartOrb';
import { installAccessibleToasts } from './utils/accessibleToasts';
import { installQuietWave } from './utils/quietWave';

if (typeof window !== 'undefined' && typeof EventTarget !== 'undefined') {
    const proto = EventTarget.prototype;
    const addEventListener = proto && proto.addEventListener;
    if (addEventListener && !window.__horosaDomNodeInsertedPatched) {
        proto.addEventListener = function(type, listener, options) {
            if (type === 'DOMNodeInserted') {
                return;
            }
            return addEventListener.call(this, type, listener, options);
        };
        window.__horosaDomNodeInsertedPatched = true;
    }
}

installWindowSizePersistence();
// 外链一律交系统浏览器(桌面 webview 吞新窗口请求;不带 target 的外链会把主窗口导航走)
installExternalLinkDelegate();
// 全站提示挂进常驻的播报区:读屏念得到「已保存 / 没存成 / 已撤销」(antd 4 的提示容器不带播报区)
installAccessibleToasts();
// 按钮水波的颜色写在按钮自己身上:点一下不再让整页重算两次样式
installQuietWave();

export const dva = {
    config: {
        onError(err) {
            console.log(err);
            handleError(err);
        },
        // 页面当前这张盘的容许度随快照留档(只存字段引用,用到才算签名);AI 挂载据此判页面快照能不能直接用
        onStateChange(state) {
            notePageChartFields(state && state.astro && state.astro.fields);
        },
    },
}
