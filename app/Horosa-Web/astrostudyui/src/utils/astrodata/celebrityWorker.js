// 名人库的后台线程:解压、开库、把列表要用的列整理成紧凑数组、按参数查询 —— 都不占界面线程。
// celebrityWorkerMain 会整段转成文字放进 Worker,所以它必须自给自足:不引用外面的名字,也不用会被编译器换成外部小函数的写法
// (typeof / 展开 / 解构 / for…of / class / async)。起不了 Worker 的环境(测试、限制脚本的页面)在界面线程里原样跑同一段。
/* eslint-disable no-var, prefer-arrow-callback */
export function celebrityWorkerMain(scope){
	var db = null;
	var send = function(id, body, transfer){ body.id = id; scope.postMessage(body, transfer || []); };
	var rowsOf = function(sql, params){
		var stmt = db.prepare(sql);
		var out = [];
		try{
			if(params && params.length){ stmt.bind(params); }
			while(stmt.step()){ out.push(stmt.getAsObject()); }
		}finally{ stmt.free(); }
		return out;
	};
	var each = function(sql, fn){
		var stmt = db.prepare(sql);
		try{ while(stmt.step()){ fn(stmt.get()); } }finally{ stmt.free(); }
	};
	// 简介第一句里「是一位……」那一段:职业从这里认(库里没有单独的职业栏)
	var SENTENCE = /\b(?:is|was|were|are|served|worked|serves|works)\s+(?:(?:an?|the|one of)\s+)?([\s\S]{3,260}?)(?:\.\s|$|\bwho\b|\bwhich\b|\bbest known\b)/;
	// 「某某的妻子 / 儿子……」以后说的是别人;「football player」在英美加以外的人身上是足球;几个容易认错的固定说法先换掉
	var KIN = /\b(?:wife|husband|son|daughter|mother|father|sister|brother|widow|widower|mistress|child|grandson|granddaughter|grandchild|niece|nephew|cousin|spouse|consort) (?:of|to)\b/i;
	var GRIDIRON = /\b(?:American|Canadian|Australian|NFL|National Football League|gridiron)\b/;
	var CLAUSE = /[()]|\b(?:who|that|which|whose|from|for|of|in|at|to)\b/i;
	var LIFE = /\b(\d{3,4})(?:\/\d+)?(?:\s*\([^)]*\))?\s*[\u2013\u2014-]\s*(?:[^()\d]|\d{1,2}(?!\d)){0,40}?(\d{3,4})\b/;
	var headOf = function(s){
		var h = SENTENCE.exec(s);
		if(!h){ return null; }
		var t = h[1].replace(/Luther King/g, 'Luther').replace(/\b(?:disc|disk|video) jockey\b/gi, 'dj');
		if(!GRIDIRON.test(t)){ t = t.replace(/\bfootball (?:player|coach|manager)\b/gi, 'footballer'); }
		var kin = t.search(KIN);
		return { all: t, own: kin < 0 ? t : t.slice(0, kin) };
	};
	// 库里没标逝世年的(爱因斯坦就没标),看简介开头的「生 – 卒」;头一个年份要与出生年对得上才算
	var diedIn = function(s, born){
		var h = LIFE.exec(s.slice(0, 420));
		if(!h || !born || Math.abs(h[1] - born) > 1 || /disappear|missing/i.test(h[0])){ return 0; }   // 失踪的人写的是失踪那天
		return h[2] - h[1] >= 0 && h[2] - h[1] <= 115 ? +h[2] : 0;
	};
	var ops = {};
	ops.open = function(m){
		var bytes = new Uint8Array(m.bytes);
		if(bytes[0] === 0x1f && bytes[1] === 0x8b){ bytes = scope.fflate.gunzipSync(bytes); }
		send(m.id, { progress: 0.6 });
		return scope.initSqlJs({ wasmBinary: m.wasm }).then(function(SQL){ db = new SQL.Database(bytes); return {}; });
	};
	ops.query = function(m){ return { rows: rowsOf(m.sql, m.params) }; };
	// 简介里提到这几个词之一的人(LIKE,大小写不分)→ 行号
	ops.mention = function(m){
		var where = [];
		var params = [];
		for(var i = 0; i < m.words.length; i += 1){
			for(var j = 0; j < m.cols.length; j += 1){ where.push(m.cols[j] + ' LIKE ?'); params.push(m.words[i]); }
		}
		var hit = rowsOf('SELECT id FROM person WHERE ' + where.join(' OR '), params);
		var out = new Int32Array(hit.length);
		for(var k = 0; k < hit.length; k += 1){ out[k] = hit[k].id; }
		return { ids: out };
	};
	// 列表先要的列:人名、生辰、地点、日月升、有没有简介(一遍扫完就能开始翻)
	ops.columns = function(m){
		var n = rowsOf('SELECT COUNT(*) n FROM person')[0].n;
		var signs = ['ari', 'tau', 'gem', 'can', 'leo', 'vir', 'lib', 'sco', 'sag', 'cap', 'aqu', 'pis'];
		var c = {
			id: new Int32Array(n), gender: new Int8Array(n), aa: new Uint8Array(n), time: new Uint8Array(n), bio: new Uint8Array(n),
			sun: new Float32Array(n), moon: new Float32Array(n), asc: new Float32Array(n),
			sunSign: new Uint8Array(n), moonSign: new Uint8Array(n), ascSign: new Uint8Array(n), score: new Float32Array(n),
		};
		var text = { title: [], name: [], zh: [], birth: [], zone: [], lat: [], lon: [], gpsLat: [], gpsLon: [], pos: [], posZh: [] };
		var marked = [];   // 原文标了历法(儒略 / 格里)的:[第几个人, 原文]
		var r = 0;
		each("SELECT id,title,name,name_zh,birth_chart,zone,lat,lon,pos,pos_zh,gender,rodden,has_time,sun_lon,moon_lon,asc_lon,sun,moon,asc,rel_count,evt_count,wiki_summary<>'',gpsLat,gpsLon,CASE WHEN born_display LIKE '%Jul.Cal%' OR born_display LIKE '%(greg.)%' THEN born_display END FROM person ORDER BY id", function(v){
			c.id[r] = v[0];
			text.title.push(v[1]); text.name.push(v[2]);
			var tail = ' (' + v[2] + ')';
			var zh = v[3] || '';
			if(zh.length > tail.length && zh.slice(-tail.length) === tail){ zh = zh.slice(0, -tail.length); }
			text.zh.push(zh === v[2] ? '' : zh);
			text.birth.push(v[4]); text.zone.push(v[5]); text.lat.push(v[6]); text.lon.push(v[7]); text.gpsLat.push(v[22]); text.gpsLon.push(v[23]);
			if(v[24]){ marked.push([r, v[24]]); }
			text.pos.push(v[8] || ''); text.posZh.push(v[9] || v[8] || '');
			c.gender[r] = v[10]; c.aa[r] = v[11] === 'AA' ? 1 : 0; c.time[r] = v[12] ? 1 : 0;
			c.sun[r] = v[13]; c.moon[r] = v[14]; c.asc[r] = v[15] === null || !v[12] ? NaN : v[15];
			c.sunSign[r] = signs.indexOf(v[16]); c.moonSign[r] = signs.indexOf(v[17]);
			var a = v[12] ? signs.indexOf(v[18]) : -1;
			c.ascSign[r] = a < 0 ? 255 : a;
			c.bio[r] = v[21] ? 1 : 0;
			// 资料多少:有没有简介、关系与事件各有多少(取对数,免得哪一样独大)
			c.score[r] = v[21] ? 1 + Math.log(1 + (v[19] || 0)) + Math.log(1 + (v[20] || 0)) : 0;
			r += 1;
			if(r % 8000 === 0){ send(m.id, { progress: r / n }); }
		});
		return { count: n, columns: c, text: text, marked: marked };
	};
	// 目录要的:职业、生平事件、逝世年。分小段跑,中间让别的查询插队
	ops.directory = function(m){
		var n = rowsOf('SELECT COUNT(*) n FROM person')[0].n;
		var occ = [];
		for(var i = 0; i < m.occupations.length; i += 1){ occ.push(new RegExp(m.occupations[i], 'i')); }
		var c = { occA: new Uint32Array(n), occB: new Uint32Array(n), evtStart: new Uint32Array(n + 1), death: new Int16Array(n), lead: new Uint8Array(n).fill(255), leadWord: new Uint16Array(n) };
		var words = [];
		var wordAt = Object.create(null);
		var types = [];
		var typeAt = Object.create(null);
		var evtIds = [];
		var at = Object.create(null);
		var r = 0;
		var last = -1;
		var part = function(){
			var rows = rowsOf('SELECT id,title,birth_year,substr(wiki_summary,1,700) s,evt_json FROM person WHERE id>? ORDER BY id LIMIT 1500', [last]);
			for(var k = 0; k < rows.length; k += 1){
				var v = rows[k];
				last = v.id;
				at[v.title] = r;
				var head = v.s ? headOf(v.s) : null;
				if(head){
					var first = 1e9;
					for(var o = 0; o < occ.length; o += 1){
						var got = occ[o].exec(m.kin && m.kin[o] ? head.all : head.own);
						if(!got){ continue; }
						if(o < 32){ c.occA[r] |= 1 << o; }else{ c.occB[r] |= 1 << (o - 32); }
						if(got.index < first){   // 第一句里最先说到的,当他的本行
							first = got.index;
							var word = got[0].toLowerCase();
							if(wordAt[word] === undefined){ wordAt[word] = words.length; words.push(word); }
							c.lead[r] = o;
							c.leadWord[r] = wordAt[word];
						}
					}
					// 「律师、政治人物」这样并提的,以后一样为本行(见 OCCUPATION_YIELDS)
					var to = m.yields ? m.yields[c.lead[r]] : undefined;
					var later = to === undefined ? null : occ[to].exec(head.own);
					if(later && later.index > first && !CLAUSE.test(head.own.slice(first, later.index))){
						word = later[0].toLowerCase();
						if(wordAt[word] === undefined){ wordAt[word] = words.length; words.push(word); }
						c.lead[r] = to;
						c.leadWord[r] = wordAt[word];
					}
				}
				c.death[r] = v.s ? diedIn(v.s, v.birth_year) : 0;
				c.evtStart[r] = evtIds.length;
				if(v.evt_json && v.evt_json.length > 2){
					var list = JSON.parse(v.evt_json);
					var seen = [];
					for(var e = 0; e < list.length; e += 1){
						var t = list[e].type;
						if(typeAt[t] === undefined){ typeAt[t] = types.length; types.push(t); }
						if(seen.indexOf(typeAt[t]) < 0){ seen.push(typeAt[t]); evtIds.push(typeAt[t]); }
					}
				}
				r += 1;
			}
			return rows.length;
		};
		return new Promise(function(resolve, reject){
			var next = function(){
				try{
					if(part()){ scope.setTimeout(next, 0); return; }
					c.evtStart[n] = evtIds.length;
					c.evtIds = Uint8Array.from(evtIds);
					each("SELECT person_title, category FROM category WHERE category LIKE '% deaths'", function(v){
						var i2 = at[v[0]];
						if(i2 !== undefined){ c.death[i2] = parseInt(v[1], 10) || c.death[i2]; }
					});
					resolve({ columns: c, eventTypes: types, words: words });
				}catch(e){ reject(e); }
			};
			next();
		});
	};
	scope.onmessage = function(ev){
		var m = ev.data;
		var fail = function(e){ send(m.id, { error: String((e && e.message) || e) }); };
		try{
			var out = ops[m.op](m);
			if(out && out.then){ out.then(function(v){ v.done = true; send(m.id, v); }, fail); }
			else { out.done = true; send(m.id, out); }
		}catch(e){ fail(e); }
	};
}
/* eslint-enable no-var, prefer-arrow-callback */
export default celebrityWorkerMain;
