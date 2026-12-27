// 存完整文件:找到的时刻一段不少、每段都附逐条核对;平时(AI 挂载、复制精选)仍按设置里的上限
import { appendZeriHitRows } from '../zeriExplainText';
import { indiaActualText, indiaMomentText } from '../indiaZeriSnapshot';
import { withFullZeriRows, zeriFullWanted, readGlobalZeriSnapshotMaxRows } from '../../../utils/zeriSnapshotPrefs';
import { prepareFullExplains, fullExplainAt } from '../../../components/zeri/zeriHostUtils';
import { prepareModuleSnapshot } from '../../../utils/moduleSnapshotRefresh';

const rows = Array.from({ length: 139 }, (_, i)=>({ start: `s${i}`, end: `e${i}` }));
const tree = { kind: 'group', children: [{ kind: 'leaf', type: 'a' }] };
const explain = ()=>({ tree: { kind: 'leaf', type: 'a', actual: 'x', pass: true } });
const list = ()=>appendZeriHitRows([], rows, { tail: (t, c)=>`共 ${t}(列前 ${c})`, uiTree: tree, leafSummary: ()=>'条件', explainAt: explain }).join('\n');
const count = (s, re)=>(s.match(re) || []).length;

test('完整档列全、逐条核对也全;用完即关', async ()=>{
	expect([count(list(), /^\d+\. /gm), count(list(), /判读/g)]).toEqual([60, 3]);
	const full = await withFullZeriRows(async ()=>list());
	expect([count(full, /^\d+\. /gm), count(full, /判读/g), full.includes('列前')]).toEqual([139, 139, false]);
	expect(zeriFullWanted()).toBe(false);
	await expect(withFullZeriRows(async ()=>{ throw new Error('x'); })).rejects.toThrow('x');
	expect(readGlobalZeriSnapshotMaxRows()).toBe(60);
});

test('要问后端的三家:导出前把每一段都取齐,换了结果就不再用旧的', async ()=>{
	const host = { state: { results: rows.slice(0, 20) } };
	const asked = [];
	const off = prepareFullExplains(host, 'indiazeri', async (r)=>{ asked.push(r.start); if(r.start === 's7'){ throw new Error('断'); } return { tree: r.start }; });
	await prepareModuleSnapshot('indiazeri');
	expect(asked).toEqual([]);   // 平时不多问
	await withFullZeriRows(()=>prepareModuleSnapshot('indiazeri'));
	expect(asked.length).toBe(20);
	expect(fullExplainAt(host, 19)).toEqual({ tree: 's19' });
	expect(fullExplainAt(host, 7)).toBe(null);
	host.state.results = rows.slice(20, 40);
	expect(fullExplainAt(host, 19)).toBe(null);
	off();
});

test('印度的读数写成话', ()=>{
	const raw = 'tithi16·vara4·月宿6·yoga25·lagna6';
	expect(indiaMomentText(raw)).toBe('Tithi 16（下弦第1日）·周四·月宿 Ardra·Yoga 25·上升 处女');
	expect(indiaMomentText('tithi3·vara—·月宿27·yoga1·lagna12·落第3宫')).toBe('Tithi 3（上弦第3日）·月宿 Revati·Yoga 1·上升 双鱼');
	expect(['tithi', 'vara', 'yoga', 'lagna', 'karana'].map((type)=>indiaActualText(raw, { type }))).toEqual(['Tithi 16（下弦第1日）', '周四', 'Yoga 25', '上升 处女', '']);
	expect(indiaActualText(raw, { type: 'nakshatra', params: { body: 'Moon' } })).toBe('月宿 Ardra');
	expect(indiaActualText(raw, { type: 'nakshatra', params: { body: 'Venus' } })).toBe('');
	expect(['Moon宿足2', 'Jupiter落第3宫', 'panchaka余3(火)'].map((x)=>indiaActualText(`${raw}·${x}`, { type: 'x' }))).toEqual(['月亮在第 2 足', '木星落第 3 宫', 'Panchaka 余 3（火）']);
	expect(indiaActualText('段内 12:00')).toBe('段内 12:00');
});
