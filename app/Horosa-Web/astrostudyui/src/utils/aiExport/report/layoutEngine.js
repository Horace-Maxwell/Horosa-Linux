// 拼版:量出每一块在各档栏宽下的实际高度,短表并排、长窄表折成几组、键值排几列都按实测选;
// 再按页往里填,页尾差一点就从后面提一块短的补上。整个函数会以源码形式送进排 PDF 的网页视图执行,
// 所以只用最老的写法,不引用外面的任何东西(测试会查)。
/* eslint-disable no-var, prefer-template, prefer-arrow-callback, vars-on-top */
// 一组块(每块在各档栏宽下的高 h、空得可惜的程度 slack)→ 横带与换页的次序,总高与空白最小
export function makePlanner(mods, H1, H, VGAP){
	var SPANS = [4, 5, 6, 7, 8, 12];
	var tallOf = function(p){ return p === 0 ? H1 : H; };
	// 提前换页留下的空白:零头不计较,空出小半页以上重罚(宁可换一种拼法,也不留一张白页)
	var gapCost = function(room, all){ return Math.max(0, room - 40) * 0.5 + Math.max(0, room / all - 0.22) * 2400; };
	// 盘面 → 关系与格局 → 细目 → 原文:盘面还剩好几块没排时,细目与原文不许插到前面,除非只有几行
	var RANK = { relation: 1, pattern: 1, timeline: 1, detail: 2, source: 3, glossary: 3 };
	var rank = function(m){ return RANK[m.part] || 0; };
	var TYPES = [[7, 5], [6, 6], [8, 4], [5, 7], [4, 8], [4, 4, 4]];
	var full = function(f, h){ return { t: [12], c: [[f.i]], h: h, use: [f.i], waste: (f.slack[12] || 0) * h * 0.8 + (f.kind === 'fig' ? 60 : 0) }; };
	// 从 first 起能拼成的一条横带:每列一摞
	function bands(left){
		var f = mods[left[0]];
		var res = [];
		if(f.h[12] !== undefined){ res.push(full(f, f.h[12])); }
		if(f.kind === 'title' || f.kind === 'head' || f.kind === 'flow'){ return res; }
		var pool = [];
		var ahead = left.filter(function(i){ return !rank(mods[i]); }).length;
		for(var a = 1; a < left.length && pool.length < 6; a += 1){
			var g = mods[left[a]];
			if(g.kind === 'head' || g.kind === 'flow' || g.kind === 'title'){ break; }
			if(ahead > 2 && rank(g) > 1 && Math.min.apply(null, Object.keys(g.h).map(function(k){ return g.h[k]; })) > 90){ continue; }
			pool.push(g);
		}
		TYPES.forEach(function(t){
			if(f.h[t[0]] === undefined){ return; }
			var n = t.length;
			var cols = t.map(function(){ return { h: 0, l: [] }; });
			var put = function(c, m){ var x = { h: cols[c].h, l: cols[c].l }; cols[c] = { h: x.h + (x.l.length ? VGAP : 0) + m.h[t[c]], l: x.l.concat([m.i]) }; return x; };
			put(0, f);
			(function walk(at, jump, stretch){
				if(cols.every(function(c){ return c.l.length; })){
					var hs = cols.map(function(c){ return c.h; });
					var top = Math.max.apply(null, hs);
					var lost = 0;
					for(var i = 0; i < n; i += 1){ lost += (top - hs[i]) * t[i] / 12; }
					if(lost < top * 0.34 && top <= Math.max(H1, H)){   // 并排的一带断不开,不许高过一页
						res.push({ t: t, c: cols.map(function(c){ return c.l; }), h: top, use: [].concat.apply([], cols.map(function(c){ return c.l; })), waste: lost + jump * 16 + stretch });
					}
				}
				for(var k = at; k < pool.length; k += 1){
					for(var c = 0; c < n; c += 1){
						var m = pool[k];
						if(m.h[t[c]] === undefined || cols[c].l.length >= 5 || m.kind === 'fig'){ continue; }
						if(c > 0 && !cols[c].l.length && c > 1 && !cols[c - 1].l.length){ continue; }
						var old = put(c, m);
						walk(k + 1, jump + (k - at) * (1 + (k - at) * 0.4), stretch + m.slack[t[c]] * m.h[t[c]] * t[c] / 12 * 0.8);
						cols[c] = old;
					}
				}
			})(0, 0, f.slack[t[0]] * f.h[t[0]] * t[0] / 12 * 0.8);
		});
		if(!res.length){ res.push(full(f, f.wide || f.h[12] || 0)); }   // 指定的窄栏找不到同伴:排通栏
		res.sort(function(x, y){ return x.waste / x.h - y.waste / y.h; });
		// 该放首页的那几节,含它们的排法不按空白多少剪掉
		return res.slice(0, 60).concat(res.slice(60).filter(function(b){ return b.use.some(function(i){ return mods[i].lead; }); }).slice(0, 20));
	}
	var memo = {};
	// 记到整串余下的块为止:只记前几块,会把排过的块从旧结果里再排一次
	function bandsOf(left){ var key = left.join(','); if(!memo[key]){ memo[key] = bands(left); } return memo[key]; }
	var areaOf = function(m){ return m.area || (m.area = Math.min.apply(null, SPANS.filter(function(k){ return m.h[k] !== undefined; }).map(function(k){ return m.h[k] * k / 12; }))); };
	var leads = function(l){ return l.filter(function(i){ return mods[i].lead; }).length; };
	// 从某一页的某个高度起,把余下的块排出一份代价最小的次序。候选只记「上一步 + 加了什么」,留下来的才展开
	function planFrom(rest, atPage, atY){
	var beam = [{ left: rest, p: atPage, y: atY, cost: 0, got: 0 }];
	var done = null;
	while(beam.length){
		var next = [];
		beam.forEach(function(s){
			if(!s.left.length){ if(!done || s.cost < done.cost){ done = s; } return; }
			var ahead = s.p === 0 ? leads(s.left) : 0;
			var top = tallOf(s.p);
			var y = s.y ? s.y + VGAP : 0;
			// 标了「放首页」的那几节,第一页翻过去还没排到就重罚
			var add = function(b, p, y2, at, bad, steps){
				if(ahead && p > 0){ bad += 20000 * (ahead - (b ? leads(b.use.filter(function(i){ return s.left.indexOf(i) >= 0; })) : 0)); }
				var cost = at + bad;
				var got = b ? s.got + b.use.reduce(function(z, i){ return z + areaOf(mods[i]); }, 0) : s.got;
				next.push({ from: s, b: b, steps: steps, p: p, y: y2, bad: bad, cost: cost, got: got, rate: cost - got });
			};
			bandsOf(s.left).forEach(function(b){
				var one = mods[b.c[0][0]];
				var push = function(p, y2, extra){ add(b, p, y2, p * H + y2, (s.bad || 0) + b.waste * 0.55 + extra, [{ b: b }]); };
				if(y + b.h <= top + 0.5){
					if(one.kind === 'head' && y + b.h > top - 90){ add(null, s.p + 1, 0, (s.p + 1) * H, (s.bad || 0) + (top - s.y) * 0.4, [{ brk: true }]); return; }
					push(s.p, y + b.h, 0); return;
				}
				if(b.t.length === 1 && one.split && top - y > 92){
					var left2 = b.h - (top - y) + (one.kind === 'flow' ? 8 : 34);
					if(one.rows){ left2 = Math.max(left2, 34 + 3 * b.h / (one.rows + 2)); }   // 带到下页的至少三行
					var p2 = s.p + 1;
					while(left2 > H){ left2 -= H - 20; p2 += 1; }
					// 短表断开难看,页尾空一块也难看:剩得越多越该断开接着排
					push(p2, left2, one.kind === 'flow' ? 0 : (one.rows <= 16 ? Math.max(20, 100 - (top - y) * 0.5) : 20));
				}
				if(s.y > 0){
					if(b.h <= tallOf(s.p + 1) || !one.split || top - y <= 92){ add(b, s.p + 1 + Math.floor(b.h / H), b.h % H, (s.p + 1) * H + b.h, (s.bad || 0) + b.waste * 0.55 + gapCost(top - s.y, top), [{ brk: true }, { b: b }]); }
				}else{ push(s.p + Math.floor(b.h / top), b.h % top, 30); }
			});
		});
		next.sort(function(a, b){ return a.rate - b.rate; });
		var seen = {};
		beam = [];
		for(var i = 0; i < next.length && beam.length < 60; i += 1){
			var s = next[i];
			s.left = s.b ? s.from.left.filter(function(x){ return s.b.use.indexOf(x) < 0; }) : s.from.left;
			var k = s.left.join(',') + '|' + s.p + '|' + Math.round(s.y / 12);
			if(!seen[k]){ seen[k] = 1; beam.push(s); }
		}
	}
	var steps = [];
	for(var at = done; at && at.from; at = at.from){ steps = at.steps.concat(steps); }
	// 一份排法都凑不出也不许出白页:余下的按原来的次序逐块通栏
	var got = done ? steps : rest.map(function(i){ return { b: full(mods[i], mods[i].wide || mods[i].h[12] || 0) }; });
	got.pages = done ? done.p + 1 : 0;
	got.y = done ? done.y : 0;
	return got;
	}
	return { plan: planFrom };
}
export function layoutReport(doc, makePlanner){
	var src = doc.getElementById('src');
	var out = doc.getElementById('out');
	var arr = function(l){ return Array.prototype.slice.call(l); };
	// 盘面图的框有写定的宽高,试排时先空着(一张图排一遍要一两百毫秒),定稿才挂上;趁还没量任何东西就取下。图里带表的照旧跟着走:页尾匀行距要数它的行
	var art = arr(src.children).map(function(m){
		var f = m.getAttribute('data-kind') === 'fig' && !m.querySelector('table,.kvs') ? m.firstElementChild : null;
		return f && f.firstElementChild ? f.removeChild(f.firstElementChild) : null;
	});
	var W = src.clientWidth;
	var GAP = 18;
	var VGAP = 13;
	var tight = false;
	var colW = (W - GAP * 11) / 12;
	var spanW = function(s){ return Math.floor(colW * s + GAP * (s - 1)); };
	var SPANS = [4, 5, 6, 7, 8, 12];
	var lab = doc.createElement('div');
	lab.className = 'lab';
	src.parentNode.appendChild(lab);
	var has = function(e, c){ return (' ' + e.className + ' ').indexOf(' ' + c + ' ') >= 0; };
	var high = function(e){ return e.getBoundingClientRect().height; };

	// ── 一块内部:表折几组、键值排几列 ──
	// 每次「改一处就量一次」都要当场排版一遍;一份报告有几万次。所以候选一次全摆进量尺区,同一步里先统一读、再统一改
	function shelf(list){
		var hold = doc.createDocumentFragment();
		list.forEach(function(e){ hold.appendChild(e); });
		lab.appendChild(hold);
	}
	function natural(list){
		var boxes = list.map(function(e){ var w = doc.createElement('div'); w.style.cssText = 'position:absolute;width:max-content'; w.appendChild(e); return w; });
		shelf(boxes);
		var r = boxes.map(function(w){ return Math.ceil(w.getBoundingClientRect().width); });
		lab.textContent = '';
		return r;
	}
	function splitTable(t, k){
		var rows = arr(t.tBodies[0].rows);
		var per = Math.ceil(rows.length / k);
		var box = doc.createElement('div');
		box.className = 'nup';
		box.style.gridTemplateColumns = 'repeat(' + k + ',minmax(0,1fr))';
		for(var i = 0; i < k; i += 1){
			var part = t.cloneNode(true);
			var body = part.tBodies[0];
			arr(body.rows).forEach(function(r, n){ if(n < i * per || n >= (i + 1) * per){ body.removeChild(r); } });
			if(body.rows.length){ box.appendChild(part); }
		}
		return box;
	}
	// 把一块摆成某一档栏宽。表与键值都直接放在块里、块没有内边距(测试会查),宽度就是栏宽,不必先排一遍版去读。
	// 压到自然宽的一半以下的,这一档不要
	function shape(m, s){
		var w = spanW(s);
		var x = { m: m, s: s, used: 0, kv: [], e: m.el.cloneNode(true) };
		var tabs = arr(x.e.querySelectorAll('table[data-nw]'));
		if(s !== 12 && tabs.some(function(t){ return Number(t.getAttribute('data-nw')) > w * 2.1; })){ return null; }
		x.e.style.width = w + 'px';
		x.e.style.display = 'flow-root';   // 与落到页上时一样,末行的外边距算在块内
		tabs.forEach(function(t){
			var n = t.tBodies[0].rows.length;
			var nw = Number(t.getAttribute('data-nw'));
			x.used = Math.max(x.used, Math.min(1, nw / w));
			if(t.hasAttribute('data-one') || n < 6){ return; }
			var k = Math.min(5, Math.floor((w + 20) / (nw + 20)), Math.floor(n / 3));
			if(k > 1){ t.parentNode.replaceChild(splitTable(t, k), t); }
		});
		x.tabs = arr(x.e.querySelectorAll('table'));
		x.keys = arr(x.e.querySelectorAll('td.k1'));
		arr(x.e.querySelectorAll('.kvs')).forEach(function(b){
			var room = w - Number(b.getAttribute('data-pad'));
			x.kv.push({ b: b, room: room, items: arr(b.children).map(function(c){ return { e: c, need: Number(c.getAttribute('data-nw')) + 2 }; }), most: Math.min(6, b.children.length, Math.floor((room + 14) / 96)) });
		});
		return x;
	}
	// 量尺区里的全部候选:键值试出最矮的列数,再量各块的高与放不放得下
	function gauge(list){
		var kv = [].concat.apply([], list.map(function(x){ return x.kv; }));
		kv.forEach(function(v){ v.best = 1; v.low = Infinity; });
		for(var k = 1; k <= 6; k += 1){
			var now = kv.filter(function(v){ return k <= v.most; });
			now.forEach(function(v){ setKv(v, k); });
			now.forEach(function(v){ var h = high(v.b); if(h < v.low - 1){ v.low = h; v.best = k; } });
		}
		kv.forEach(function(v){ if(v.best !== v.most){ setKv(v, v.best); } });
		list.forEach(function(x){
			x.h = high(x.e);
			x.bad = x.s !== 12 && (x.e.scrollWidth > x.e.clientWidth + 1
				|| x.tabs.some(function(t){ return t.scrollWidth > t.parentNode.clientWidth + 1; })
				|| x.keys.some(function(td){ return high(td) > 34 * Z; }));
		});
	}
	// 落到页上的是副本:原件留在量尺区,下一轮换行距只重排、不重建
	function take(m, s){
		var e = m.made[s].cloneNode(true);
		e.style.width = '';
		e.style.display = '';
		return e;
	}
	// 键值排 k 列:一项放不下就跨列,跨满还放不下才折行
	function setKv(v, k){
		var one = (v.room - 14 * (k - 1)) / k;
		v.b.style.gridTemplateColumns = 'repeat(' + k + ',minmax(0,1fr))';
		v.items.forEach(function(c){
			var span = Math.min(k, Math.max(1, Math.ceil((c.need + 14) / (one + 14))));
			if(span !== c.span){ c.span = span; c.e.style.gridColumn = 'span ' + span; }
		});
	}


	var foot = [];
	var bd = null;
	var pages = [];
	var Z = 1;
	var sized = {};   // 各档字号的全部块与候选
	var kept = {};    // 各次排出来的页:同样的行距与字号再要一次,原样放回去
	var worded = art.some(function(a){ return a && a.querySelector('p,td,th,h2,h3,span,i'); });   // 图里有要查出界的字
	function hang(){
		arr(out.querySelectorAll('[data-art]')).forEach(function(f){
			var pic = art[Number(f.getAttribute('data-art'))].cloneNode(true);
			pic.style.transform = 'scale(' + f.getAttribute('data-q') + ')';
			f.insertBefore(pic, f.firstChild);
			f.removeAttribute('data-art');
			f.removeAttribute('data-q');
		});
	}
	// 某一档字号下的全部候选:每块在各档栏宽下各摆一份,放进量尺区备量
	function prepare(){
		var all = src.cloneNode(true);
		var tables = arr(all.querySelectorAll('table'));
		natural(tables.map(function(t){ var c = t.cloneNode(true); c.style.width = 'auto'; return c; })).forEach(function(w, n){ tables[n].setAttribute('data-nw', w); });
		var pads = {};
		arr(all.querySelectorAll('.kvs')).forEach(function(b){
			var c = b.className;
			if(pads[c] === undefined){
				var probe = doc.createElement('div');
				probe.className = c;
				lab.appendChild(probe);
				var s = doc.defaultView.getComputedStyle(probe);
				pads[c] = (parseFloat(s.paddingLeft) || 0) + (parseFloat(s.paddingRight) || 0);
				lab.removeChild(probe);
			}
			b.setAttribute('data-pad', pads[c]);
		});
		var pairs = arr(all.querySelectorAll('.kvs>*'));
		natural(pairs.map(function(c){ var b = doc.createElement('div'); b.className = c.parentNode.className; b.style.display = 'block'; b.style.padding = '0'; b.style.setProperty('--kw', c.parentNode.style.getPropertyValue('--kw')); b.appendChild(c.cloneNode(true)); return b; })).forEach(function(w, n){ pairs[n].setAttribute('data-nw', w); });
		var got = { box: doc.createElement('div'), mods: [], list: [], figs: [] };
		arr(all.children).forEach(function(el, i){
			var m = { i: i, el: el, kind: el.getAttribute('data-kind') || 'block', part: el.getAttribute('data-part') || '', lead: el.hasAttribute('data-lead'), only: (el.getAttribute('data-span') || '').split(',').filter(Boolean).map(Number) };
			var alone = m.kind === 'title' || m.kind === 'head' || m.kind === 'flow';
			m.free = !m.only.length || m.only.indexOf(12) >= 0;
			m.rows = 0;
			got.mods.push(m);
			SPANS.forEach(function(s){
				// 通栏那一份总要量好:指定的几档都放不下、或放得下却找不到同伴时用它
				if(s !== 12 && (alone || m.only.length && m.only.indexOf(s) < 0)){ return; }
				var x = m.kind === 'fig' ? figure(m, s) : shape(m, s);
				if(!x){ return; }
				(m.kind === 'fig' ? got.figs : got.list).push(x);
				if(s === 12){ arr(x.e.querySelectorAll('table')).forEach(function(t){ m.rows = Math.max(m.rows, t.tBodies[0].rows.length); }); }
			});
			m.long = m.rows > 5;
		});
		got.list.forEach(function(x){ var b = doc.createElement('div'); b.style.display = 'flow-root'; b.appendChild(x.e); got.box.appendChild(b); });
		return got;
	}
	function figure(m, s){
		var wide = m.el.hasAttribute('data-wide');
		var w = spanW(s);
		var fw = Number(m.el.getAttribute('data-w'));
		var fh = Number(m.el.getAttribute('data-h'));
		var across = wide || fw > fh * 1.9;      // 很宽的图(世界地图、长曲线)缩进半栏就看不清了,只放通栏
		if(s < 6 || s === 8 || across && s !== 12 || s === 7 && fh > fw * 1.6){ return null; }
		var e = m.el.cloneNode(true);
		var f = e.firstElementChild;
		var q = Math.min(w / fw, (wide ? 600 : 470) * Z / fh);
		if(s === 12){ q = Math.min(q, Z); }
		f.style.width = fw * q + 'px';
		f.style.height = fh * q + 'px';
		if(art[m.i]){ f.setAttribute('data-art', m.i); f.setAttribute('data-q', q); }else{ f.firstElementChild.style.transform = 'scale(' + q + ')'; }
		e.style.width = w + 'px';
		return { m: m, s: s, e: e, h: fh * q + 4, slack: (w - fw * q) / w };
	}
	function attempt(base, z){
	Z = z || Z;
	var key = base + '|' + Z;
	lab.style.setProperty('--z', Z);
	out.style.setProperty('--z', Z);
	tight = base < 0;
	VGAP = tight ? 10 : 13;
	out.style.setProperty('--vg', VGAP + 'px');
	lab.style.setProperty('--rp', base + 'px');
	out.style.setProperty('--rp', base + 'px');
	if(kept[key]){
		out.textContent = '';
		pages = kept[key].pages; foot = kept[key].foot;
		pages.forEach(function(p){ out.appendChild(p); });
		return kept[key].got;
	}
	// 大标题一行放不下就收字号(不从词中间折行)
	arr(src.querySelectorAll('.ttl h1')).forEach(function(h){
		if(h.getAttribute('data-fit')){ return; }
		h.setAttribute('data-fit', '1');
		h.style.whiteSpace = 'nowrap';
		for(var z1 = 25; z1 > 16 && (h.parentNode.scrollWidth > h.parentNode.clientWidth + 1 || arr(h.parentNode.children).some(function(c){ return c !== h && c.getClientRects().length > 0 && c.className === 'one' && c.getBoundingClientRect().height > 34; })); z1 -= 1){ h.style.fontSize = (z1 - 1) + 'px'; }
		if(h.parentNode.scrollWidth > h.parentNode.clientWidth + 1){ h.style.whiteSpace = ''; }
	});
	// ── 量 ──
	if(!sized[Z]){ sized[Z] = prepare(); }
	var mods = sized[Z].mods;
	lab.textContent = '';
	lab.appendChild(sized[Z].box);
	gauge(sized[Z].list);
	mods.forEach(function(m){ m.h = {}; m.slack = {}; m.made = {}; m.area = 0; });
	sized[Z].figs.concat(sized[Z].list).forEach(function(x){
		if(x.bad){ return; }
		x.m.made[x.s] = x.e; x.m.h[x.s] = x.h; x.m.slack[x.s] = x.slack !== undefined ? x.slack : (x.used ? Math.max(0, 0.86 - x.used) : 0);
	});
	mods.forEach(function(m){
		m.wide = m.h[12];
		if(!m.free && Object.keys(m.h).length > 1){ delete m.h[12]; }
		m.split = m.kind === 'flow' || m.long || (m.h[12] > 420 && !!m.made[12].querySelector('.kvs,.ls'));
	});

	// ── 排 ──
	var H = 0;
	foot = [];
	bd = null;
	function el(c, p){ var e = doc.createElement('div'); e.className = c; if(p){ p.appendChild(e); } return e; }
	function text(t, p){ var e = doc.createElement('span'); e.textContent = t; p.appendChild(e); return e; }
	function page(){
		var s = el('pg', out);
		var first = out.children.length === 1;
		if(!first){ var r = el('run', s); text(src.getAttribute('data-run') || '', r); text(src.getAttribute('data-tech') || '', r); }
		bd = el(first ? 'bd one' : 'bd', s);
		var f = el('ft', s);
		text(src.getAttribute('data-foot') || '', f);
		foot.push(text('', f));
		return bd.getBoundingClientRect().height;
	}
	out.textContent = '';
	var H1 = page();
	out.textContent = ''; foot = [];
	el('pg', out); H = page();
	out.textContent = ''; foot = [];
	var planner = makePlanner(mods, H1, H, VGAP);
	var planFrom = planner.plan;

	// ── 落到页上 ──
	var rowsBox = function(t){ return t.tBodies[0]; };
	var limit = 0;
	var newPage = function(){ page(); limit = bd.getBoundingClientRect().bottom; };
	var under = function(e){ return e.getBoundingClientRect().bottom <= limit + 0.5; };
	// 一段文字在第 n 个字处取前半截(tail = 后半截)
	function partOf(e, n, tail){
		var c = e.cloneNode(true), w = doc.createTreeWalker(c, 4, null, false), r = doc.createRange(), left = n, k = w.nextNode();
		while(k && left > k.data.length){ left -= k.data.length; k = w.nextNode(); }
		if(!k){ return c; }
		if(tail){ r.setStart(c, 0); r.setEnd(k, left); }else{ r.setStart(k, left); r.setEnd(c, c.childNodes.length); }
		r.deleteContents();
		return c;
	}
	function cutFlow(band, m){
		// 成段文字分两栏:一页放多少取多少,剩下的换页接着排
		var kids = arr(m.el.querySelector('.fl').cloneNode(true).children);
		var headEl = m.el.querySelector('.fl').previousElementSibling;
		var first = true;
		while(kids.length){
			var box = el('band flow', bd);
			if(first && headEl){ box.appendChild(headEl.cloneNode(true)); }
			var f = el('fl', box);
			f.className = m.el.querySelector('.fl').className;
			f.style.setProperty('--rp', base + 'px');   // 栏高在这里定死,页尾匀行距时不跟着变
			var room = Math.floor(limit - f.getBoundingClientRect().top);
			if(room < 60){ bd.removeChild(box); newPage(); continue; }
			f.style.columnFill = 'auto'; f.style.height = room + 'px';
			var n = 0;
			var over = function(){ return f.scrollWidth > f.clientWidth + 2; };
			while(n < kids.length){ f.appendChild(kids[n]); if(over()){ break; } n += 1; }
			if(n >= kids.length){
				// 两栏等高收尾:找最矮的一个高度,正好还放得下
				var a = 20, z = room;
				while(z - a > 2){ var h = (a + z) >> 1; f.style.height = h + 'px'; if(over()){ a = h; }else{ z = h; } }
				f.style.height = z + 'px';
				return;
			}
			var last = kids[n];
			var t = last.textContent;
			var plain = !last.children.length;
			var lo = 0;
			if(!plain && !last.querySelector('table,img,svg,math') && t.length > 60){
				// 夹着粗体等记号的段落:同样断开,记号各留各的
				var whole = last, now = last, top = t.length;
				while(lo < top){ var half = (lo + top + 1) >> 1; var bit = partOf(whole, half, false); f.replaceChild(bit, now); now = bit; if(over()){ top = half - 1; }else{ lo = half; } }
				for(var j = lo; j > lo - 40 && j > 0; j -= 1){ if(/[。；，、.;, ]/.test(t.charAt(j - 1))){ lo = j; break; } }
				if(lo > 24 && t.length - lo > 12){ f.replaceChild(partOf(whole, lo, false), now); var rest1 = partOf(whole, lo, true); rest1.className += ' go'; kids = [rest1].concat(kids.slice(n + 1)); first = false; newPage(); continue; }
				f.replaceChild(whole, now); lo = 0;
			}
			if(plain){
				var hi = t.length;
				while(lo < hi){ var mid = (lo + hi + 1) >> 1; last.textContent = t.slice(0, mid); if(over()){ hi = mid - 1; }else{ lo = mid; } }
				for(var i = lo; i > lo - 40 && i > 0; i -= 1){ if(/[。；，、.;, ]/.test(t.charAt(i - 1))){ lo = i; break; } }
			}
			if(plain && lo > 12){ last.textContent = t.slice(0, lo); var q = last.cloneNode(false); q.textContent = t.slice(lo); q.className += ' go'; kids = [q].concat(kids.slice(n + 1)); }
			else{
				f.removeChild(last); if(plain){ last.textContent = t; } kids = kids.slice(n);
				if(!f.children.length){ bd.removeChild(box); if(room > H * 0.8){ f.appendChild(kids.shift()); bd.appendChild(box); } }
			}
			first = false;
			newPage();
		}
	}
	function cutBlock(e){
		// 一整块比剩下的地方高:表按行断开,表头重复;折成几组的表先还原成一条再折
		var parts = arr(e.children);
		var cur = null;
		var fresh = function(){ var b = el('band', bd); b.style.gridTemplateColumns = '1fr'; cur = el('m', b); cur.className = e.className; };
		fresh();
		parts.forEach(function(x, i){
			cur.appendChild(x);
			if(under(x)){ return; }
			var tabs = x.tagName === 'TABLE' ? [x] : (has(x, 'nup') ? arr(x.children) : null);
			if(has(x, 'kvs') || has(x, 'ls')){
				// 很长的键值、条目:一页放几条是几条,剩下的换页接着排
				var items = arr(x.children);
				cur.removeChild(x);
				while(items.length){
					var part = x.cloneNode(false);
					var took = 0;
					cur.appendChild(part);
					while(items.length){ part.appendChild(items[0]); if(!under(part)){ part.removeChild(items[0]); break; } items.shift(); took += 1; }
					if(!took){
						cur.removeChild(part);
						if(cur.children.length > 1 || bd.children.length > 1){ var hd3 = cur.lastElementChild && /^H[23]$/.test(cur.lastElementChild.tagName) ? cur.removeChild(cur.lastElementChild) : null; if(!cur.children.length){ bd.removeChild(cur.parentNode); } newPage(); fresh(); if(hd3){ cur.appendChild(hd3); } continue; }
						part.appendChild(items.shift()); cur.appendChild(part);
					}
					if(items.length){ newPage(); fresh(); }
				}
				return;
			}
			if(!tabs){
				if(cur.children.length > 1 || bd.children.length > 1){ cur.removeChild(x); var hd = cur.lastElementChild && /^H[23]$/.test(cur.lastElementChild.tagName) ? cur.removeChild(cur.lastElementChild) : null; if(!cur.children.length){ bd.removeChild(cur.parentNode); } newPage(); fresh(); if(hd){ cur.appendChild(hd); } cur.appendChild(x); }
				return;
			}
			var k = tabs.length;
			var all = [];
			var tall = [];   // 与 all 同序:各行断开前的高
			tabs.forEach(function(t){ arr(rowsBox(t).rows).forEach(function(r){ all.push(r); tall.push(r.getBoundingClientRect().height); }); });
			var shell = tabs[0].cloneNode(true);
			rowsBox(shell).textContent = '';
			if(k > 1 && !shell.querySelector('colgroup') && tabs[0].tHead){
				// 列宽照断开前的写定:行一批批放进来,网页引擎只按头一次量的分宽,后面的列会被挤窄
				var cg = doc.createElement('colgroup'), tw = tabs[0].getBoundingClientRect().width;
				arr(tabs[0].tHead.rows[tabs[0].tHead.rows.length - 1].cells).forEach(function(h){ var q = doc.createElement('col'); q.style.width = h.getBoundingClientRect().width / tw * 100 + '%'; cg.appendChild(q); });
				shell.insertBefore(cg, shell.firstChild);
			}
			cur.removeChild(x);
			for(var guard = 0; all.length && guard < 200; guard += 1){
				var holder = k > 1 ? el('nup', cur) : cur;
				if(k > 1){ holder.style.gridTemplateColumns = 'repeat(' + k + ',minmax(0,1fr))'; }
				var ts = [];
				for(var c = 0; c < k; c += 1){ var t = shell.cloneNode(true); holder.appendChild(t); ts.push(t); }
				var tail = all.length;
				var used = [];
				for(c = 0; c < k; c += 1){
					var body = rowsBox(ts[c]);
					while(all.length){
						body.appendChild(all[0]);
						if(!under(ts[c])){ body.removeChild(all[0]); break; }
						used.push(all.shift());
					}
					// 放不下的那行取走后表重新分宽,别的行可能多折一行:再量,仍出界就继续退
					while(all.length && body.rows.length > 1 && !under(ts[c])){ all.unshift(used.pop()); body.removeChild(all[0]); }
				}
				// 剩一两行就多带几行过去,不让下一页只挂着一行
				var rest = tall.slice(tall.length - all.length).reduce(function(p, q){ return p + q; }, 0);
				while(k === 1 && all.length && all.length < 3 && rest < 44 * Z && used.length > 5){ var back = used.pop(); rowsBox(ts[0]).removeChild(back); all.unshift(back); }
				if(!all.length && k > 1){
					// 最后一截:各组重新匀一下
					var per = Math.ceil(used.length / k);
					used.forEach(function(r, n){ rowsBox(ts[Math.floor(n / per)]).appendChild(r); });
				}
				var need = Math.min(3, tail);
				if(used.length < need && (bd.children.length > 1 || cur.children.length > (k > 1 ? 1 : 1) + 0) && all.length){
					all = used.concat(all);
					if(k > 1){ cur.removeChild(holder); }else{ cur.removeChild(ts[0]); }
					var hd2 = cur.lastElementChild && /^H[23]$/.test(cur.lastElementChild.tagName) ? cur.removeChild(cur.lastElementChild) : null;
					if(!cur.children.length){ bd.removeChild(cur.parentNode); }
					newPage(); fresh(); if(hd2){ cur.appendChild(hd2); }
					continue;
				}
				ts.forEach(function(tt){ if(!rowsBox(tt).rows.length){ holder.removeChild(tt); } });
				if(!used.length){ rowsBox(ts[0]).appendChild(all.shift()); if(!ts[0].parentNode){ holder.appendChild(ts[0]); } }
				if(all.length){ newPage(); fresh(); }
			}
		});
	}
	newPage();
	var left = mods.map(function(m){ return m.i; });
	var plan = planFrom(left, 0, 0);
	var used = function(){ var z = bd.lastElementChild; return z ? z.getBoundingClientRect().bottom - bd.getBoundingClientRect().top : 0; };
	for(var step = 0; plan.length && step < 400; step += 1){
		var q = plan.shift();
		if(q.brk){ newPage(); continue; }
		var b = q.b;
		var m0 = mods[b.c[0][0]];
		var again = false;
		left = left.filter(function(i){ return b.use.indexOf(i) < 0; });
		if(m0.kind === 'flow'){ cutFlow(b, m0); again = true; }
		else{
			var g = el('band', bd);
			g.style.gridTemplateColumns = b.t.map(function(s){ return spanW(s) + 'px'; }).join(' ');
			b.c.forEach(function(l, c){ var k = el('col', g); l.forEach(function(i){ k.appendChild(take(mods[i], b.t[c])); }); });
			if(!under(g)){
				again = true;
				bd.removeChild(g);
				if(b.t.length === 1 && m0.split){ cutBlock(take(m0, 12)); }
				else{
					if(bd.children.length){ newPage(); }
					bd.appendChild(g);
					if(!under(g) && b.t.length === 1){ bd.removeChild(g); cutBlock(take(m0, 12)); }
					else if(!under(g)){
						// 并排的一带占满一页还差一点:先把行距收紧;仍放不下就拆成一块一块往下排,不让末几行掉到页脚里
						g.style.setProperty('--rp', Math.max(0.4, base * 0.45) + 'px');
						if(!under(g)){
							bd.removeChild(g);
							b.use.forEach(function(i){
								var e = take(mods[i], 12);
								var one = el('band', bd);
								one.style.gridTemplateColumns = '1fr';
								el('col', one).appendChild(e);
								if(under(one)){ return; }
								bd.removeChild(one);
								if(mods[i].kind === 'fig'){ newPage(); bd.appendChild(one); }else{ cutBlock(e); }
							});
						}
					}
				}
			}
		}
		// 拆过页的块实际落点与预想有出入:从真实位置重排余下的
		if(again && left.length){ plan = planFrom(left, out.children.length - 1, used()); }
	}

	// ── 收边:同一横带各列底边对齐,页尾余量匀到行高与间距里 ──
	pages = arr(out.children);
	pages.forEach(function(pg, n){
		var body = pg.querySelector('.bd');
		var list = arr(body.children);
		if(!list.length){ return; }
		var free = body.getBoundingClientRect().bottom - list[list.length - 1].getBoundingClientRect().bottom;
		var last = n === pages.length - 1;
		var rowsIn = function(c){
			var sum = 0;
			arr(c.children).forEach(function(m){ var most = 0; arr(m.querySelectorAll('table')).forEach(function(t){ most = Math.max(most, t.rows.length); }); sum += most || arr(m.querySelectorAll('.kvs>*')).length * 0.4; });
			return sum;
		};
		var lines = 0;
		list.forEach(function(b){ var cs = arr(b.children).filter(function(c){ return has(c, 'col') || has(c, 'm'); }); lines += Math.max.apply(null, cs.map(rowsIn).concat([0])); });
		if(!last && free > 2 && lines){
			var add = Math.min(2.4, free * 0.8 / lines);
			body.style.setProperty('--rp', base + add / 2 + 'px');
			var now = body.getBoundingClientRect().bottom - list[list.length - 1].getBoundingClientRect().bottom;
			for(var tries = 0; now < 0 && tries < 6; tries += 1){ add *= 0.8; body.style.setProperty('--rp', base + add / 2 + 'px'); now = body.getBoundingClientRect().bottom - list[list.length - 1].getBoundingClientRect().bottom; }
			// 网页引擎把表的行高取整到像素:行距只加一点,几十行可能各多 1 像素。怎么减都放不下就退回原来的行距
			if(now < 0){ body.style.setProperty('--rp', base + 'px'); now = body.getBoundingClientRect().bottom - list[list.length - 1].getBoundingClientRect().bottom; }
			if(now > 0 && list.length > 1){ body.style.rowGap = VGAP + Math.min(14, now / (list.length - 1)) + 'px'; }
		}
		list.forEach(function(b){
			var cs = arr(b.children).filter(function(c){ return has(c, 'col'); });
			if(cs.length < 2){ return; }
			var hs = cs.map(function(c){ var k = c.lastElementChild; return k ? k.getBoundingClientRect().bottom - c.getBoundingClientRect().top : 0; });
			var top = Math.max.apply(null, hs);
			cs.forEach(function(c, i){
				var gap = top - hs[i];
				var r = rowsIn(c);
				if(gap < 1 || !c.lastElementChild){ return; }
				var own = parseFloat(body.style.getPropertyValue('--rp')) || base;
				if(r){ var more = Math.min(3, gap * 0.96 / r); c.style.setProperty('--rp', own + more / 2 + 'px'); }
				var rest = top - (c.lastElementChild.getBoundingClientRect().bottom - c.getBoundingClientRect().top);
				if(rest < -0.5 && r){ c.style.setProperty('--rp', own + 'px'); rest = gap; }
				if(rest > 0 && c.children.length > 1){ c.style.rowGap = VGAP + Math.min(16, rest / (c.children.length - 1)) + 'px'; }
			});
		});
	});
	var tail = pages.length ? pages[pages.length - 1].querySelector('.bd') : null;
	var z = tail && tail.lastElementChild;
	var got = { n: pages.length, fill: z ? (z.getBoundingClientRect().bottom - tail.getBoundingClientRect().top) / tail.getBoundingClientRect().height : 1 };
	kept[key] = { pages: pages, foot: foot, got: got };
	return got;
	}

	// 有没有字落到版心外面(应当一直是 0;测试与出样时也查)
	function spilled(){
		if(worded){ hang(); }
		var n = 0;
		pages.forEach(function(pg){
			var lim = pg.querySelector('.bd').getBoundingClientRect();
			arr(pg.querySelectorAll('.bd p,.bd td,.bd th,.bd h2,.bd h3,.bd span,.bd i')).forEach(function(e){ var r = e.getBoundingClientRect(); if(r.width > 0 && e.textContent && (r.right > lim.right + 3 || r.bottom > lim.bottom + 6)){ n += 1; } });
		});
		return n;
	}
	// 最后一页排不满:页数不变的前提下把行距匀开,越满越好
	var first = attempt(0);
	// 一页都不到的短报告:字放大一档,能放多大放多大(不许多出一页,也不许有字出版心)
	if(first.n === 1 && first.fill < 0.84){
		var sizes = [1.28, 1.2, 1.13, 1.07].filter(function(z){ return z * z * first.fill < 1.12; });
		for(var si = 0; si < sizes.length; si += 1){ var big = attempt(0, sizes[si]); if(big.n === 1 && !spilled()){ first = big; break; } }
		if(si === sizes.length){ first = attempt(0, 1); }
	}
	// 末页只剩几行:收紧一点,省得掉一整页就省
	if(first.n > 1 && first.fill < 0.34){ var less = attempt(-0.75); if(less.n < first.n){ first = less; } else{ first = attempt(0); } }
	if(first.fill < 0.93){
		var from = tight ? -0.75 : 0;
		var lo = from;
		var hi = from + Math.min(2.3, (1 - first.fill) / Math.max(1, first.n) * 11);
		var best = from;
		for(var turn = 0; turn < 4; turn += 1){
			var mid = turn === 0 ? hi : (lo + hi) / 2;
			var r = attempt(mid);
			if(r.n <= first.n){ best = mid; lo = mid; if(turn === 0 || r.fill > 0.95){ break; } }else{ hi = mid; }
		}
		if(best !== mid){ attempt(best); }
	}
	var want = arr(src.querySelectorAll('h2')).map(function(h){ return h.textContent; });
	src.parentNode.removeChild(src);
	lab.parentNode.removeChild(lab);
	var marks = [];
	pages.forEach(function(pg, i){ foot[i].textContent = (i + 1) + ' / ' + pages.length; arr(pg.querySelectorAll('h2')).forEach(function(h){ marks.push({ t: h.textContent, p: i }); }); });
	// 目录里的页码
	arr(doc.querySelectorAll('[data-toc]')).forEach(function(e){ var hit = marks.filter(function(x){ return x.t === e.getAttribute('data-toc'); })[0]; if(hit){ e.textContent = hit.p + 1; } });
	var info = JSON.stringify({ pages: pages.length, marks: marks, lost: want.filter(function(t){ return !marks.some(function(x){ return x.t === t; }); }), spill: spilled(), size: Z, fill: pages.map(function(pg){ var b = pg.querySelector('.bd'); var r = b.getBoundingClientRect(); var z = b.lastElementChild; return z ? Math.round((z.getBoundingClientRect().bottom - r.top) / r.height * 100) : 0; }) });
	hang();
	return info;
}
export const PAGINATOR = `(${layoutReport.toString()})(document,${makePlanner.toString()})`;
