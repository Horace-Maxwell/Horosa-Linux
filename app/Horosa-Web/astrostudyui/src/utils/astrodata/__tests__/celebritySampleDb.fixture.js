// 名人录测试用的小库:与随包名人库同样的表,十几个人,用随包的 sql.js 现建。
// 生辰、地点照随包库;简介是为测试写的一句话。
import fs from 'fs';
import path from 'path';
import zlib from 'zlib';

const DIR = path.resolve(__dirname, '../../../../public/astrodata/vendor');
const SIGNS = ['ari', 'tau', 'gem', 'can', 'leo', 'vir', 'lib', 'sco', 'sag', 'cap', 'aqu', 'pis'];
const signOf = (lon)=>SIGNS[Math.floor(lon / 30)];

// [索引名, 名字, 中文名, 生辰, 有时刻, 时区, 纬, 经, 纬度数, 经度数, 地点, 中文地点, 性别, 评级, 日, 月, 升, 简介, 其余]
export const ROWS = [
	['Einstein, Albert', 'Albert Einstein', '阿尔伯特·爱因斯坦', '1879-03-14 11:30:00', 1, '+00:40:00', '48n24', '10e00', 48.4, 10, 'Ulm, Germany', '乌尔姆, 德国', 1, 'AA', 353.5, 254.5, 101.6, 'Albert Einstein (14 March 1879 – 18 April 1955) was a German-born theoretical physicist who changed how we see time. He also played the violin.',
		{ zh: '阿尔伯特·爱因斯坦是物理学家，提出相对论。', src: 'wiki', born: '14 March 1879 at 11:30 (= 11:30 AM )',
			evt: [{ type: 'Relationship : Marriage', date: '6 January 1903', notes: 'Mileva Maric' }, { type: 'Work : Prize', date: '1921', notes: 'Nobel' }, { type: 'Death by Heart Attack', date: '18 April 1955', notes: '' }],
			rel: [{ rel: 'parent->child relationship with', name: 'Einstein, Hans Albert', title: 'Einstein, Hans Albert', date: '14 May 1904' }, { rel: 'friend relationship with', name: 'Nobody, Unlisted', title: 'Nobody, Unlisted', date: '1880' }] }],
	['Einstein, Hans Albert', 'Hans Albert Einstein', '', '1904-05-14 08:30:00', 1, '+01:00:00', '46n57', '7e26', 46.95, 7.433333, 'Bern, Switzerland', '伯尔尼, 瑞士', 1, 'A', 52.9, 25, 110, 'Hans Albert Einstein was a Swiss-American engineer, son of the physicist Albert Einstein.', { died: 1973 }],
	['Curie, Marie', 'Marie Curie', '玛丽·居里', '1867-11-07 12:00:00', 1, '+01:24:00', '52n15', '21e00', 52.25, 21, 'Warsaw, Poland', '华沙, 波兰', 0, 'AA', 224.8, 346.5, 282, 'Marie Curie was a Polish-French physicist and chemist.', { zh: '玛丽·居里是物理学家、化学家。', died: 1934, evt: [{ type: 'Work : Prize', date: 'December 1903', notes: '' }] }],
	['Kennedy, John F.', 'John F. Kennedy', '约翰·肯尼迪', '1917-05-29 15:00:00', 1, '-05:00:00', '42n20', '71w07', 42.333333, -71.116667, 'Brookline, Massachusetts', '布鲁克莱恩, 马萨诸塞州', 1, 'A', 67.8, 167, 200, 'John F. Kennedy was the 35th president of the United States.', { died: 1963, evt: [{ type: 'Death by Homicide', date: '22 November 1963', notes: '' }] }],
	['Verdi, Giuseppe', 'Giuseppe Verdi', '朱塞佩·威尔第', '1813-10-10 20:00:00', 1, '+00:40:12', '45n00', '10e03', 45, 10.05, 'Le Roncole, Italy', '勒龙科莱, 意大利', 1, 'AA', 197, 330, 64, 'Giuseppe Verdi was an Italian composer of operas.', { died: 1901 }],
	['Callas, Roma', 'Roma Callas', '', '1923-12-02 06:00:00', 1, '+01:00:00', '41n54', '12e29', 41.9, 12.483333, 'Rome, Italy', '罗马, 意大利', 0, 'AA', 249, 150, 240, 'Roma Callas was an Italian opera singer and actress.', {}],
	['Rossi, Anna', 'Anna Rossi', '', '1950-02-28 10:00:00', 1, '+01:00:00', '41n53', '12e30', 41.883333, 12.5, 'Roma, Italy', '罗马, 意大利', 0, 'AA', 339, 80, 70, 'Anna Rossi is an Italian swimmer.', {}],
	['Rossi, Paolo', 'Paolo Rossi', '', '1950-02-28 23:30:00', 1, '+01:00:00', '41n54', '12e29', 41.9, 12.483333, 'Rome, Italy', '罗马, 意大利', 1, 'A', 339.6, 87, 230, 'Paolo Rossi is the husband of the singer Anna Bianchi.', {}],
	['Rome, New Yorker', 'New Yorker Rome', '', '1960-07-01 05:00:00', 1, '-04:00:00', '43n13', '75w27', 43.216667, -75.45, 'Rome (Oneida County), New York', '罗马, 纽约州', 1, 'AA', 99, 190, 80, '', {}],
	['Deneuve, Catherine', 'Catherine Deneuve', '凯萨琳·丹妮芙', '1943-10-22 13:35:00', 1, '+02:00:00', '48n52', '2e20', 48.866667, 2.333333, 'Paris Arrondissement 17, France', '巴黎十七区, 法国', 0, 'AA', 208.4, 145, 285, 'Catherine Deneuve (active 1957–2020) is a French actress.', {}],
	['Zola, Emile', 'Émile Zola', '埃米尔·左拉', '1840-04-02 23:00:00', 1, '+00:09:21', '48n52', '2e20', 48.866667, 2.333333, 'Paris, France', '巴黎, 法国', 1, 'AA', 13.1, 18, 255, 'Émile Zola was a French novelist and journalist.', { zh: '埃米尔·左拉是法国作家。', src: 'mt', died: 1902 }],
	['Lawson, Nigella', 'Nigella Lawson', '奈洁拉·劳森', '1960-01-06 12:00:00', 0, '+00:00:00', '51n25', '0w12', 51.416667, -0.2, 'Wimbledon, England', '温布尔登, 英格兰', 0, 'A', 285.2, 23, null, 'Nigella Lawson is an English food writer.', {}],
	['Charles II, King of England', 'King of England Charles II', '', '1630-05-29 12:00:00', 1, '-00:00:36', '51n30', '0w10', 51.5, -0.166667, 'London, England (UK)', '伦敦, 英格兰', 1, 'A', 77.4, 60, 175, 'Charles II was King of England, Scotland and Ireland.', { born: '29 May 1630 Jul.Cal. (8 June 1630 greg.) at 12:00', died: 1685 }],
	['Hart, Philip', 'Philip Hart', '菲力普·哈特', '1912-12-10 23:20:00', 1, '-05:00:00', '40n02', '75w18', 40.033333, -75.3, 'Lower Merion, Pennsylvania', '下梅里昂, 宾夕法尼亚州', 1, 'AA', 258.783, 287.1, 163.417, 'Philip Aloysius Hart (December 10, 1912 – December 26, 1976) was an American lawyer and politician who sat in the Senate.', {}],
	['King, Billy', 'Billy King', '比利·金', '1944-03-14 23:50:00', 1, '+10:00:00', '33s52', '151e13', -33.866667, 151.216667, 'Sydney, Australia', '悉尼, 澳大利亚', 1, 'AA', 353.4, 220, 260, 'Billy King is an Australian football player.', {}],
];
export const COUNT = ROWS.length;

export async function sampleAssets(){
	const initSqlJs = require(path.join(DIR, 'sql-wasm.js'));
	const wasm = fs.readFileSync(path.join(DIR, 'sql-wasm.wasm'));
	const SQL = await initSqlJs({ wasmBinary: wasm });
	const db = new SQL.Database();
	db.run(`CREATE TABLE person (id INTEGER PRIMARY KEY, title TEXT UNIQUE, cid TEXT, name TEXT, born_display TEXT, birth_chart TEXT, birth_year INTEGER, has_time INTEGER,
		zone TEXT, lat TEXT, lon TEXT, gpsLat REAL, gpsLon REAL, pos TEXT, gender INTEGER, rodden TEXT, sun TEXT, moon TEXT, asc TEXT, sun_lon REAL, moon_lon REAL, asc_lon REAL,
		data_source TEXT, collector TEXT, time_accuracy TEXT, tz_abbr TEXT, time_type TEXT, adb_url TEXT, wiki_summary TEXT, wiki_url TEXT, wiki_qid TEXT, rel_json TEXT, evt_json TEXT,
		rel_count INTEGER, evt_count INTEGER, cat_preview TEXT, name_zh TEXT, pos_zh TEXT, born_zh TEXT, summary_zh TEXT, summary_src TEXT)`);
	db.run('CREATE TABLE category (person_title TEXT, category TEXT)');
	ROWS.forEach((r, k)=>{
		const [title, name, zh, birth, timed, zone, lat, lon, gpsLat, gpsLon, pos, posZh, gender, rodden, sun, moon, asc, bio, more] = r;
		const v = {
			id: k + 1, title, cid: `adb-${k + 1}`, name, born_display: more.born || birth, birth_chart: birth, birth_year: parseInt(birth, 10), has_time: timed, zone, lat, lon, gpsLat, gpsLon, pos, gender, rodden,
			sun: signOf(sun), moon: signOf(moon), asc: asc === null ? null : signOf(asc), sun_lon: sun, moon_lon: moon, asc_lon: asc,
			data_source: 'BC/BR in hand', collector: 'Tester', time_accuracy: 'Minute', tz_abbr: 'CET', time_type: 'standard time', adb_url: `https://www.astro.com/astro-databank/${k + 1}`,
			wiki_summary: bio, wiki_url: bio ? `https://en.wikipedia.org/wiki/${k + 1}` : '', rel_json: more.rel ? JSON.stringify(more.rel) : '[]', evt_json: more.evt ? JSON.stringify(more.evt) : '[]',
			rel_count: (more.rel || []).length, evt_count: (more.evt || []).length, name_zh: zh ? `${zh} (${name})` : name, pos_zh: posZh, summary_zh: more.zh || '', summary_src: more.src || '',
		};
		const keys = Object.keys(v);
		db.run(`INSERT INTO person (${keys.join(',')}) VALUES (${keys.map(()=>'?').join(',')})`, keys.map((x)=>v[x]));
		if(more.died){ db.run('INSERT INTO category VALUES (?,?)', [title, `${more.died} deaths`]); }
	});
	const bytes = zlib.gzipSync(Buffer.from(db.export()));
	db.close();
	return { libs: { initSqlJs, fflate: { gunzipSync: (b)=>new Uint8Array(zlib.gunzipSync(Buffer.from(b))) } }, bytes, wasm };
}
