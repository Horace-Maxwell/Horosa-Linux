// 3D 星盘 · 两种画法的切换只记在本机存档里:两边的开关各记各的。浑天仪由 skyball 自己画,三维引擎只画「简洁」。
import { ChartOptKey, migrateChartOpt, switchStyle } from '../astro3dMain/sceneConst';
import { safeLocalStorageSet } from '../../../utils/safeStorage';

export function rememberLook(look){
	let saved = null;
	try{ saved = JSON.parse(localStorage.getItem(ChartOptKey) || 'null'); }catch(e){ saved = null; }
	const next = switchStyle(migrateChartOpt(saved), look);
	safeLocalStorageSet(ChartOptKey, JSON.stringify(next));
	return next;
}
