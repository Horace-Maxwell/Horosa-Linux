// 自定义档:用户勾的是快照里的段名,报告里的每一节由哪几段来,记在这里。勾中其中任何一段,这一节就出。
// 别的技法:节里直接带 from(来自哪几段),或在自己文件里写 parts。
// 题头来自哪几段:info(写在 parts 或这一门的登记里)→ 文档自己写的 from → 「起盘信息」。勾中其中一段就留整个题头;
// 快照里根本没有这几段的(姓名、起课时刻另有来处),无从勾选,题头照出。head = 没勾时仍要留的行。
import { profileOf } from '../profileLookup';

const INFO = '起盘信息';
export const REPORT_PARTS = {
	liureng: {
		sections: {
			sanchuan: ['三传', '三传旺衰', '空亡真假'], sike: ['四课'], tiandipan: ['十二地盘/十二天盘/十二贵神对应', '旺衰', '陷空'],
			geju: ['大格', '小局', '概览', '课体结构', '旬空落点', '遁干特殊'], bifa: ['毕法（已命中）'], zhanduan: ['占断向导'],
			shensha: ['基础神煞', '干煞', '月煞', '支煞', '岁煞', '常用神煞', '年月神煞'], qizheng: ['七政'],
			quxiang: ['取象'], yuanwen: ['大格', '小局', '参考', '概览'], ciyi: [INFO],
		},
		head: { 本命: ['年命上神'], 行年: ['行年', '年命上神'], 课体: ['三传', '课体结构'], 旬首: ['旬日'], 旬尾: ['旬日'], 旬丁: ['旬日'], 日空: ['旬日'], 十二盘式: ['十二盘式'], 十二长生: ['十二长生'] },
	},
	bazi: {
		sections: {
			cike: ['大运', '流年行运概略'], sizhu: ['四柱与三元', '神煞（四柱与三元）', '卦释'], sanyuan: ['四柱与三元', '神煞（四柱与三元）', '卦释'], wuxing: ['五行力量'], geju: ['格局·用神'],
			guanxi: ['干支合冲'], guanxi2: ['干支合冲'], dayun: ['大运'], liunian: ['流年行运概略', '大运'], liunian2: ['流年行运概略', '大运'], duoyunxian: ['多运限·指定时段'],
			mangpai: ['盲派结构'], fenye: ['月令司令（分野）'], guashi: ['卦释'], nayin: ['四柱与三元'], koujing: [INFO], ciyi: [INFO],
		},
		head: {},
	},
	astrochart: {
		sections: {
			cike: [INFO], liangguang: ['信息', '古典'], xingyao: ['行星', '星与虚点'], gongwei: ['宫位宫头', '古典·派生宫转宫', '分宫制宫神星表'], zhuangtai: ['古典'], duzhu: ['古典'], liliang: ['古典格局'],
			jiena: ['信息', '古典格局'], weigong: ['信息', '古典'], youshi: ['相位'], xiangwei: ['相位'], gongzhu2: ['分宫制宫神星表'], gudiange: ['古典', '古典格局'], zhutizhu: ['古典格局'],
			shouming: ['寿命格局'], xianhe: ['古典·显赫计分'], qizhi: ['古典格局'], xiladian: ['希腊点'], fenyingdian: ['12分度', '主宰星链'], hengxing: ['行星', '古典格局'], xun: ['埃及历'],
			xingxingshi: ['古典格局', '古典·气候带'], xijie: ['盘面细节'], xijie2: ['盘面细节'], shenti: ['古典'], luozuo: ['可能性'], xudian: ['行星', '星与虚点'], zuobiao: ['行星'], sudu: ['行星'],
			dongchuxiru: ['行星'], xingzuoxiangwei: ['相位'], qihoudai: ['古典·气候带'], yingdian2: ['12分度'], alabodian: ['古典格局'], fanshi: ['古典·世界范式盘'], xingshibiao: ['古典格局'],
			dangan: ['行星', '古典', '12分度', '主宰星链'], waiwai: ['行星', '12分度', '星与虚点'],
			koujing: [INFO], ciyi: [INFO],
		},
		head: {},
	},
};

// 题头里不出自「起盘信息」的行:勾中写着它的那一段,就算没勾「起盘信息」也留着。值 = 段名(也可写成式子,段名随设置变的用)
const SEARCH = ['择时搜索配置', '择日搜索配置', '择吉搜索配置', '征象搜索配置'];
const COMMON_ROWS = { 周岁: ['当前时点'], 搜索范围: SEARCH, 出生: ['本命盘配置'], 地点: ['本命盘配置'], 宫制: ['本命盘配置'], 昼夜: ['本命盘配置'], 黄道: ['本命盘配置'], 真太阳时: ['本命盘配置'] };
const JK = ['金口诀速览', '金口诀四位'];
const HEAD_ROWS = {
	lingqi: { 所得之卦: ['卦象'], 棋数: ['卦象'] },
	lingqian: { 得签: ['签题'], 签谱: ['求签'], 求签: ['求签'] },
	qimen: { 局: ['盘型'], 空亡: ['盘型'], 节气: ['盘型'], 性别: ['盘型'], 值符: ['盘型', '全局速览'], 值使: ['盘型', '全局速览'], 盘类: ['全局速览'], 成格: ['全局速览'], 六害: ['全局速览', '六害总览'], 伏吟反吟: ['六害总览'],
		日马: ['盘面要素', '全局速览'], 时马: ['盘面要素', '全局速览'], 符使演卦: ['奇门演卦'] },
	taiyi: { 局: ['太乙盘', '起盘'], 纪元: ['太乙盘'], 积数: ['太乙盘', '起盘'], 五子元局: ['起盘', '太乙盘'], 太乙: ['太乙盘'], 主客胜负: ['太乙盘'], 值使门: ['太乙盘'] },
	sixyao: { 本卦: ['断卦结构', '卦象'], 变卦: ['断卦结构', '卦象'], 流派: ['断卦结构'] },
	guolao: { 命主: ['三主与化曜'], 度主: ['三主与化曜'], 身主: ['三主与化曜'], 命宫: ['三主与化曜'], 身宫: ['三主与化曜'], 生年化曜: ['本命化曜'] },
	sanshiunited: { 旬空: ['概览'], 旬首: ['概览'], 日马: ['概览'], 时马: ['概览'], 奇门局: ['概览'], 值符: ['概览'], 值使: ['概览'], 六壬课体: ['概览', '课体结构'], 六壬盘式: ['十二盘式'], 本命: ['年命上神'], 行年: ['行年', '年命上神'],
		伏吟反吟: ['奇门六害总览'], 太乙局: ['太乙'], 太乙: ['太乙'], 主客胜负: ['太乙'] },
	jinkou: { 旬空: JK, 月将: JK, 用爻: JK, 行年: ['行年'] },
	indiachart: { 上升主星: ['星曜状态', '行星'] },
	calendar: ['公历', '农历', '干支', '节候', '节气', '朔', '上弦', '望', '下弦', '年纳音', '奇门年卦'].reduce((o, k)=>({ ...o, [k]: ['选中日详情'] }), {}),
	draconic: { 本命北交: ['龙盘'] },
	relocation: { 重置地点: ['重置盘'] },
	transformchart: { 变换: ['变换盘'], 口径: ['变换盘'], 命主星: ['变换盘'], 日主星: ['变换盘'], 时主星: ['变换盘'] },
	timelords: { 方法: ['时主轮转', '方法说明'] },
	zodialrelease: { 起算点: [/^基于.+推运$/] },
};

export function pickParts(key, doc, picked, titles = []){
	const own = profileOf(key);
	if(!doc || (!own && !REPORT_PARTS[key])){ return doc; }
	const map = { sections: {}, ...(REPORT_PARTS[key] || own.parts || {}) };
	const has = (l)=>(l || []).some((t)=>(t instanceof RegExp ? picked.some((x)=>t.test(x)) : picked.indexOf(t) >= 0));
	const info = [].concat(map.info || (own && own.info) || doc.from || INFO);
	const whole = has(info) || (titles.length > 0 && !info.some((t)=>titles.indexOf(t) >= 0));
	const rows = { ...COMMON_ROWS, ...HEAD_ROWS[key], ...map.head };
	return {
		...doc,
		head: whole ? doc.head : (doc.head || []).filter((it)=>has(rows[it.k])),
		sections: doc.sections.filter((s)=>has(map.sections[s.id] || s.from)),
	};
}
