// 停在「择日」的结果上导出:旁边那一格画的是哪一刻,就先按那一刻起盘,正文与盘图才是眼前这一张;页面留在结果上。
import { boardShows } from '../zeriHostUtils';
import { mountPage, pageProps } from './helpers/findPage';
import { MODULE_SNAPSHOT_PREPARE_EVENT } from '../../../utils/moduleSnapshotRefresh';

const rows = [
	{ start: '2026-01-01 01:00:00', end: '2026-01-01 03:00:00' },
	{ start: '2026-01-02 07:00:00', end: '2026-01-02 09:00:00' },
];
let pg = null;
beforeEach(()=>{ jest.useFakeTimers(); });
afterEach(()=>{ if(pg){ pg.unmount(); pg = null; } jest.useRealTimers(); });

const prepare = (module)=>{
	const detail = { module, pending: [] };
	window.dispatchEvent(new CustomEvent(MODULE_SNAPSHOT_PREPARE_EVENT, { detail }));
	return detail.pending.length;
};
const props = (over)=>pageProps({ results: rows, scanEpoch: 1, onPickInterval: jest.fn(), onOpenFind: jest.fn(), ...over });

it('导出前按旁边那一格的时刻起盘,起完仍在「择日」;已经是那一刻的不再排', ()=>{
	const p = props();
	pg = mountPage('BaziZeriWorkbench');
	pg.render(p);
	expect(prepare('bazizeri')).toBe(1);
	expect(p.onPickInterval).toHaveBeenCalledWith(rows[0], 'start');
	expect(p.onOpenFind).toHaveBeenCalledTimes(1);
	expect(prepare('bazizeri')).toBe(0);
	expect(p.onPickInterval).toHaveBeenCalledTimes(1);
});

it('别家的导出、在「看盘」上的导出、没有结果的导出都不动盘', ()=>{
	const p = props();
	pg = mountPage('BaziZeriWorkbench');
	pg.render(p);
	expect(prepare('qimenzeri')).toBe(0);
	pg.render({ ...p, open: false });
	expect(prepare('bazizeri')).toBe(0);
	pg.render({ ...p, results: null });
	expect(prepare('bazizeri')).toBe(0);
	expect(p.onPickInterval).not.toHaveBeenCalled();
});

it('认盘只看「起盘信息」那一段:命中清单里也列着这些时刻', ()=>{
	const text = (t)=>`[起盘信息]\n日期：${t}\n\n[命中时段]\n1. 2026-01-02 07:00:00 ~ 2026-01-02 09:00:00`;
	expect(boardShows(text('2026-01-01 01:00:00'), '2026-01-02 07:00:00')).toBe(false);
	expect(boardShows(text('2026-01-02 07:00'), '2026-01-02 07:00:00')).toBe(true);
	expect(boardShows(text('2026/01/02 07:00:00'), '2026-01-02 07:00:00')).toBe(true);
	expect(boardShows(text('2026-01-02 星期五'), '2026-01-02 12:00:00', true)).toBe(true);
	expect(boardShows('', '2026-01-02 12:00:00', true)).toBe(false);
});
