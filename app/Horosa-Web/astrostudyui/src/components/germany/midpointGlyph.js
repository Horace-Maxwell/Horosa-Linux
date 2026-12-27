import { buildMeaningTipByCategory } from '../astro/AstroMeaningData';
import { wrapWithMeaning } from '../astro/AstroMeaningPopover';
import { FactorGlyph } from './GermanyKit';

// 中点盘右栏的因子字形(黄经 / 赤经 / 赤纬各表共用):字形同 90° 盘那一套,开着「星盘释义」时悬停有释义
export function midpointGlyph(id, showMeaning){
	return wrapWithMeaning(<FactorGlyph id={id} />, showMeaning, buildMeaningTipByCategory('planet', id));
}
