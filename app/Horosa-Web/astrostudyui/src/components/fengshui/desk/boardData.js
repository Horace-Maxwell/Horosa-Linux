// 各法交给九宫盘的数据:每宫一个主字(或山、向两颗星)、一行小注、吉凶;纯函数,不碰界面。
//   没有九宫的几法(三合、净阴净阳、大卦、形势、罗经、水龙)不在这里,各用各的图。

const starTone = (time)=>(time === '当令旺' ? 'wang' : (time === '未来生气' ? 'good' : ''));
const byGong = (list, f)=>list.reduce((o, p)=>{ if(p.gong !== 5){ o[p.gong] = f(p); } return o; }, {});
const neutral = (jx)=>(jx === 'good' || jx === 'bad' ? jx : '');
const WATER = { come: '来水', go: '去水' };
const ENV = { shan: '见山', gao: '高楼', shui: '见水', kong: '空地' };

function flyBoard(r, env){
	const cellOf = (p)=>({
		mains: [{ label: '山', t: p.shan, tone: starTone(p.shanTime) }, { label: '向', t: p.xiang, tone: starTone(p.xiangTime) }],
		sub: `运 ${p.yun}`,
		tone: neutral(p.combo.badge),
		lines: [
			r.yearPan || r.monthPan ? [r.yearPan ? `年 ${r.yearPan[p.gong]}` : '', r.monthPan ? `月 ${r.monthPan[p.gong]}` : ''].filter(Boolean).join('　') : '',
			env && env[p.gong] ? { t: ENV[env[p.gong]] || '' } : '',
		],
	});
	const c = r.palaces.find((p)=>p.gong === 5);
	return { cells: byGong(r.palaces, cellOf), center: { ...cellOf(c), pick: true }, legend: [{ t: '金字是当运的星', tone: 'wang' }, { t: '绿字是下一运的星', tone: 'good' }] };
}

const MAKE = {
	xuankong: (r, S)=>flyBoard(r, S.xkDeep.shousha),
	zibai: (r)=>{
		const at = (list, g)=>{ const p = (list || []).find((x)=>x.gong === g); return p ? p.star : null; };
		const cellOf = (p)=>({
			main: p.star, tone: p.star === 5 ? 'bad' : neutral(p.jx), sub: p.starName,
			lines: [[r.monthPalaces ? `月 ${at(r.monthPalaces, p.gong)}` : '', r.dayPalaces ? `日 ${at(r.dayPalaces, p.gong)}` : '', r.hourPalaces ? `时 ${at(r.hourPalaces, p.gong)}` : ''].filter(Boolean).join('　')],
		});
		return { cells: byGong(r.yearPalaces, cellOf), center: { ...cellOf(r.yearPalaces.find((p)=>p.gong === 5)), pick: true } };
	},
	bazhai: (r)=>({
		cells: byGong(r.palaces, (p)=>({ main: p.name, tone: neutral(p.jx), sub: p.rank, lines: [[['门', r.inputs.doorGua], ['主', r.inputs.mainGua], ['灶', r.inputs.stoveGua]].filter((x)=>x[1] === p.gua).map((x)=>x[0]).join('、')] })),
		center: { main: `${r.fuweiGua || r.zuoGua}宅`, sub: r.zhaiGroup, mainSize: 'small', lines: [r.mingGroup || ''] },
	}),
	mingli: (r)=>({
		cells: byGong(r.fangwei, (p)=>({ main: p.star, tone: neutral(p.jx), sub: p.rank })),
		center: { main: r.ming.gua, sub: '命卦', lines: [r.ming.group, `${r.ming.ganzhi}年`] },
	}),
	jinsuo: (r)=>({
		cells: byGong(r.palaces, (p)=>({
			...(p.actual === 'flat' ? { main: p.need === 'sand' ? '宜见砂' : '宜见水', mainSize: 'small', tone: 'dim' } : { main: p.actual === 'sand' ? '砂' : '水', tone: p.deWei ? 'good' : 'bad', sub: p.deWei ? '得位' : '失位' }),
			lines: [p.yearStar ? `年 ${p.yearStar}` : ''],
		})),
		center: { main: `${r.deCount}/8`, sub: '得位' },
	}),
	qiankun: (r)=>{
		const cells = {};
		r.positions.filter((p)=>p.pos && p.pos !== 5).forEach((p)=>{
			const c = cells[p.pos] || (cells[p.pos] = { names: [], sub: [], tone: '' });
			c.names.push(p.name);
			if(p.water){ c.sub.push(WATER[p.water]); }
			if(p.jx === 'bad' || (p.jx === 'good' && c.tone !== 'bad')){ c.tone = p.jx; }
			if(!p.water){ c.want = c.want || (p.want === 'come' ? '宜来水' : (p.want === 'go' ? '宜去水' : '宜无水')); }
		});
		Object.keys(cells).forEach((g)=>{ const c = cells[g]; cells[g] = { main: c.names[0], mainSize: 'small', tone: c.tone, sub: c.sub[0] || c.want, lines: c.names.slice(1) }; });
		[1, 2, 3, 4, 6, 7, 8, 9].forEach((g)=>{ if(!cells[g]){ cells[g] = { sub: '没有水位' }; } });
		return { cells, center: { main: `坐${r.zuoGua}`, mainSize: 'small', sub: r.heJu ? '合局' : '' } };
	},
	fuxing: (r)=>({
		cells: byGong(r.palaces, (p)=>({ main: p.star, mainSize: 'small', tone: p.water ? neutral(p.verdictJx) : neutral(p.jx), sub: p.youxing, lines: [p.water ? { t: WATER[p.water], tone: neutral(p.verdictJx) } : ''] })),
		center: { main: r.startGua || r.benGua, sub: '起卦本卦' },
	}),
	liufa: (r)=>{
		const lz = (r.items[0] || {}).extra || {};
		const list = ((r.items[3] || {}).extra || {}).list || [];
		return {
			cells: byGong(list, (a)=>({ main: `${a.stage}气`, tone: neutral(a.jx), sub: [a.star, a.gong === lz.zhengGong ? '正神' : (a.gong === lz.lingGong ? '零神' : '')].filter(Boolean).join(' · ') })),
			center: { main: r.yun, sub: '当运' },
		};
	},
	zeri: (r)=>{
		const yg = r.yg, cells = {};
		const put = (g, t, tone)=>{ if(!g || g === 5){ return; } const c = cells[g] || (cells[g] = { tags: [], tone: '' }); c.tags.push(t); if(tone){ c.tone = tone; } };
		put(yg.suipo.gong, '岁破', 'bad');
		if(yg.wuHuang){ put(yg.wuHuang.gong, '五黄', 'bad'); }
		(yg.sansha.list || []).forEach((s)=>put(s.gong, s.name, 'bad'));
		put(yg.taisui.gong, '太岁', '');
		Object.keys(cells).forEach((g)=>{ const c = cells[g]; const tone = yg.jiDongGongs.indexOf(Number(g)) >= 0 ? 'bad' : c.tone; cells[g] = { main: c.tags[0], mainSize: 'small', tone, sub: c.tags.slice(1).join(' · '), lines: [tone === 'bad' ? '忌动土' : ''] }; });
		[1, 2, 3, 4, 6, 7, 8, 9].forEach((g)=>{ if(!cells[g]){ cells[g] = { sub: '不犯' }; } });
		return { cells, center: { main: yg.yearGanZhi, sub: '年神', mainSize: 'small' } };
	},
};

export function boardOf(school, result, params){
	return MAKE[school] && result && result.available !== false ? MAKE[school](result, params) : null;
}
