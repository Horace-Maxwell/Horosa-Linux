// 十三月亮历的两件小文字 / 色:方阵与圆盘共用。
// 图腾四色轮着来:红白蓝黄
export const sealTone = (seal)=>`is-c${(seal - 1) % 4}`;
export function dreamDate(ds){ return ds.moonDate.special || `第 ${ds.moonDate.moon} 个月第 ${ds.moonDate.day} 天`; }
