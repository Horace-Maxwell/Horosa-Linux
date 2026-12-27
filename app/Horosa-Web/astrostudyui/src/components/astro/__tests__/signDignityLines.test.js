import * as AstroConst from '../../../constants/AstroConst';
import { buildMeaningTipByCategory, buildSignMeaningTip } from '../AstroMeaningData';

// 星座释义里「入陷 / 入落」与行星释义里「陷 / 落」说的是同一张表:两处对着查,谁也不许把两列写反
const SIGNS = { 白羊: AstroConst.ARIES, 金牛: AstroConst.TAURUS, 双子: AstroConst.GEMINI, 巨蟹: AstroConst.CANCER, 狮子: AstroConst.LEO, 处女: AstroConst.VIRGO, 天秤: AstroConst.LIBRA, 天蝎: AstroConst.SCORPIO, 射手: AstroConst.SAGITTARIUS, 摩羯: AstroConst.CAPRICORN, 水瓶: AstroConst.AQUARIUS, 双鱼: AstroConst.PISCES };
const PLANETS = { 太阳: AstroConst.SUN, 月亮: AstroConst.MOON, 水星: AstroConst.MERCURY, 金星: AstroConst.VENUS, 火星: AstroConst.MARS, 木星: AstroConst.JUPITER, 土星: AstroConst.SATURN };
const plain = (tip)=>JSON.stringify(tip).replace(/\*\*/g, '');
const pick = (text, label)=>{ const m = new RegExp(`(?:^|[^入])${label}：([^；"\\\\]*)`).exec(text); return m ? m[1] : ''; };

describe('星座的庙旺陷落与行星的庙旺陷落一致', ()=>{
	Object.keys(PLANETS).forEach((name)=>{
		it(name, ()=>{
			const own = plain(buildMeaningTipByCategory('planet', PLANETS[name]));
			[['庙/入垣', '入庙'], ['旺/擢升', '擢升'], ['陷', '入陷'], ['落', '入落']].forEach(([mine, theirs])=>{
				const signs = pick(own, mine);
				expect(signs).not.toBe('');
				Object.keys(SIGNS).forEach((sign)=>{
					const line = plain(buildSignMeaningTip(SIGNS[sign]));
					const cell = new RegExp(`${theirs}：([^；"\\\\]*)`).exec(line);
					expect(`${sign} ${theirs} ${name} ${!!cell && cell[1].indexOf(name) >= 0}`).toBe(`${sign} ${theirs} ${name} ${signs.indexOf(sign) >= 0}`);
				});
			});
		});
	});
});
