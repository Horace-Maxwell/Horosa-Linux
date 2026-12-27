// 聚合页里的子页(命令面板与 AI 按名字直达用):键取自 SubTabRegistry,名字与页签上的同一个(测试逐页核对源码里的页签名)。
import { SUBTAB_GROUPS } from '../../constants/SubTabRegistry';

export const SUB_PAGE_TITLES = Object.freeze({
	cnyibu: { suzhan: '宿盘', jinkou: '金口诀', tongshefa: '统摄法', huangji: '皇极经世', wuzhao: '五兆', taixuan: '太玄', guice: '皇极轨策', xiaoliuren: '小六壬', xiaochengtu: '小成图', feigong: '飞宫小奇门', jingjue: '荆诀', shenyishu: '神易数', geomancy: '地占', lingqi: '灵棋经', lingqian: '灵签' },
	auxchart: { germanytech: '量化盘', hellenastro: '十三分盘', dwadasamsa: '十二分盘', locastro: '占星地图', relocation: '重置盘', harmonic: '调波盘', draconic: '龙盘', otherbu: '骰子', horary: '卜卦盘', election: '择日盘', mundane: '世俗盘', babylon: '巴比伦', transformchart: '变换盘', zodiacsystems: '黄道制' },
	zeri: { tianxing: '天星择日', qimenzeri: '奇门择日', huanglizeri: '黄历择日', bazizeri: '八字择日', taiyizeri: '太乙择日', ziweizeri: '紫微择日', liurengzeri: '六壬择日', sanshizeri: '三式择日', qizhengzeri: '七政择日', indiazeri: '印度择日' },
	cntradition: { guasym: '八卦类象', cuangong12: '十二串宫', pithy: '八字规则' },
	mingother: { cetian: '策天飞星', xianqin: '演禽', yizhangjing: '一掌经', dongya: '东亚', zhufang: '诸方', xingming: '姓名' },
	shusuan: { shaozi: '邵子神数', tieban: '铁板神数', fendjing: '鬼谷分定经', beiji: '北极神数', nanji: '南极神数', chunzi: '蠢子数', canping: '邵子参评数', heluo: '河洛理数', zhengchuan: '神数正传' },
	relativechart: { Comp: '比较盘', Composite: '组合盘', Synastry: '影响盘', TimeSpace: '时空中点盘', Marks: '马克斯盘', Score: '关系量化', Ashtakoota: '八重合' },
	direction: { jaynesprog: '赤纬推运', vedicprog: '恒星推运', progressions: '推运', primarydirect: '主限法', distributions: '界推运', agepoint: '年龄推进点', ephemeris: '星历', returntimeline: '回归轴', primarydirchart: '主限法盘', primarydirsphere: '主限天球', neroman: '演进推运', bezzafigure: 'Bezza 推运图', persiandirected: '波斯向运', planetaryarc: '行星弧', profection: '小限法', jayprofection: '周日小限', solararc: '太阳弧', solarreturn: '太阳返照', lunarreturn: '月亮返照', givenyear: '流年法', firdaria: '法达星限', decennials: '十年大运', zodialrelease: '黄道星释', planetaryages: '行星年龄', yearsystem129: '129年系统', balbillus: 'Balbillus', triplicityrulers: '三分主星', keypoints: '数字相位', lunationphase: '月相推运', prenatalsyzygy: '产前朔望', extrareturns: '多重回归', michon: '双黄道', timelords: '时主轮转' },
	calendar: { nongli: '农历', huangli: '老黄历', tongshu: '通书择日', rizi: '日子馆' },
});
const KEYS = {
	...SUBTAB_GROUPS,
};

// 某一组的子页 [{ key, label }];没有子页的主页签回空表
export const subPagesOf = (tab)=>(KEYS[tab] || []).map((key)=>({ key, label: (SUB_PAGE_TITLES[tab] || {})[key] || key }));

export function listSubPages(){
	const out = [];
	Object.keys(KEYS).forEach((tab)=>KEYS[tab].forEach((sub)=>{ const title = SUB_PAGE_TITLES[tab][sub]; if(title){ out.push({ tab, sub, title }); } }));
	return out;
}
