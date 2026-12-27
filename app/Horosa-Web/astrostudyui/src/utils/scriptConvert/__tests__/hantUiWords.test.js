// 繁体界面的软件用语:換成繁体读者的说法;一词两用的不误伤;检索新旧说法都认;人名与古籍不动。
import { toHant, toHantUi, toHantClassic, matchFormsOf } from '../hantConverter';
import { HANT_UI_WORDS } from '../hantUiWords';
import { matchAcrossScripts, queryVariantsAcrossScripts } from '../scriptMatch';
import * as hc from '../hantConverter';

test('界面用语', ()=>{
	[
		['全局设置', '全局設定'], ['默认按立春换年', '預設按立春換年'], ['界面语言', '介面語言'], ['起盘信息', '起盤資訊'], ['AI导出', 'AI匯出'], ['导入本地命盘备份', '匯入本地命盤備份'],
		['打开配置文件夹', '打開配置資料夾'], ['文件名', '檔案名'], ['保存失败', '儲存失敗'], ['搜索网络', '搜尋網路'], ['这台 Mac 的屏幕', '這台 Mac 的螢幕'], ['后台服务', '後台服務'],
		['应用程序', '應用程式'], ['添加到列表', '新增到清單'], ['本地计算服务在线', '本地計算服務線上'], ['人工智能', '人工智慧'], ['打印窗口', '列印視窗'], ['最小字段', '最小欄位'], ['运行', '執行'], ['窗口窄时', '視窗窄時'], ['默认预设', '預設組合'], ['接口文档', '接口文件'], ['还没有可用的接口', '還沒有可用的接口'],
	].forEach(([hans, hant])=>expect(toHantUi(hans)).toBe(hant));
});
test('🔴 一词两用的不误伤', ()=>{
	[
		['由此推导出四化', '推導出'], ['按真实时辰排', '真實時辰'], ['由数组成的盘', '數組成'], ['八字段', '八字段'], ['女性能力强', '女性能力'], ['离为文件，合同，证书', '文件'],
		['法律程序', '法律程序'], ['正好压在线上', '壓在線上'], ['吉凶窗口', '吉凶窗口'], ['六列表头', '列表頭'], ['文字体系', '文字體系'], ['分界面', '分界面'], ['被后世保存了下来', '保存了'], ['改变量', '改變量'], ['天体运行，四时', '天體運行'], ['行星的运行', '行星的運行'],
		['离为文件，表示以文件形式出台的命令', '以文件形式'], ['表示军事文件，信件', '軍事文件'], ['转引自出生文件，同样是文件一级', '出生文件，同樣是文件一級'], ['其吉：主信息、婚姻、求望', '主信息'], ['朱雀主信息文书', '主信息文書'], ['表示影视频道电视台', '影視頻道'], ['在被正冲的门内设置屏风', '設置屏風'], ['核心不变量', '不變量'], ['缺少排盘之外的事实时', '事實時'], ['机械性能标准', '機械性能'], ['未来资本/网络/投机收割', '網絡'],
	].forEach(([hans, keep])=>expect(toHantUi(hans)).toContain(keep));
});
test('每条等长;古籍档与只换字形的档不换用语', ()=>{
	HANT_UI_WORDS.forEach(([a, b])=>expect([a, Array.from(a).length]).toEqual([a, Array.from(b).length]));
	expect(toHantClassic('陈列设置')).toBe('陳列設置');
	expect(toHant('软件默认设置')).toBe('軟件默認設置');
});
test('检索:照屏幕输、按旧说法输、直接输简体都命中;远端检索只发字形写法', ()=>{
	['預設設定', '默認設置', '默认设置', '設定'].forEach((q)=>expect([q, matchAcrossScripts('恢复默认设置', q, { ...hc, toHant: toHantUi })]).toEqual([q, true]));
	expect(matchAcrossScripts('恢复默认设置', '匯出', { ...hc, toHant: toHantUi })).toBe(false);
	expect(matchFormsOf('默认设置').shown).toBe('預設設定');
	expect(queryVariantsAcrossScripts('文件', { ...hc, toHant: toHantUi, toHantGlyph: toHant })).not.toContain('檔案');
});
