// AI 分析页空态(还没有任何消息时)的问候语:随本机钟面的时辰变;纯函数,页面与测试同源。
export function landingGreetingPrefix(hour){
	const n = Number(hour);
	const h = Number.isFinite(n) ? ((Math.floor(n) % 24) + 24) % 24 : 12;
	if(h >= 23 || h < 5){ return '夜深了'; }
	if(h < 9){ return '早上好'; }
	if(h < 12){ return '上午好'; }
	if(h < 14){ return '中午好'; }
	if(h < 18){ return '下午好'; }
	return '晚上好';
}

// 标题:没挂案例问「看哪张盘」,挂了案例问「问些什么」
export function landingTitle(opts){
	const o = opts || {};
	return `${landingGreetingPrefix(o.hour)}，${o.hasSource ? '想问些什么？' : '想看哪张盘？'}`;
}

// 标题下的一行:有模型又挂了案例就报案例名,其余时候不出这一行(缺什么下面三张卡各自写着)
export function landingHint(opts){
	const o = opts || {};
	const title = `${o.sourceTitle || ''}`.trim();
	return o.hasModel && title ? `已挂上「${title}」` : '';
}
