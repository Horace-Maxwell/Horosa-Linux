// 塔罗页 · 显示常量:花色色、星座键、右栏页签序
// 从 TarotMain.js 按职责拆出(门面保留原导入路径与对外导出;读源码的检查读「子模块 + 门面」全集,见 scripts/source-sets.json)。
// 牌阵怎么摆在 stage/spreadLayouts.js。

export const SIGN_KEYS = ['Aries', 'Taurus', 'Gemini', 'Cancer', 'Leo', 'Virgo', 'Libra', 'Scorpio', 'Sagittarius', 'Capricorn', 'Aquarius', 'Pisces'];
export const RIGHT_TABS = ['overview', 'positions', 'meanings', 'synthesis', 'pairs', 'lenormand', 'verdict', 'ook', 'birthcards', 'daily'];

// 花色色:牌的边框、表里的牌名都用它,一律明暗成对的主题色
export const SUIT_COLOR = {
	major: 'var(--horosa-astro-gold)',
	wands: 'var(--horosa-hue-orange)', cups: 'var(--horosa-info)', swords: 'var(--horosa-hue-purple)', pentacles: 'var(--horosa-jx-ji)',
};
export const suitColorOf = (card)=>(card && (card.suitColor || SUIT_COLOR[card.suit])) || SUIT_COLOR.major;
