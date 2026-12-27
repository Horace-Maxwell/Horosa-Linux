// 没有图的人练手用的方格纸:一张画好的底,外墙已知。画在脱离页面的画布上,只有线、没有字。
import { withOriginalScript } from '../../../utils/scriptMode';

const W = 1200, H = 900, STEP = 50;
export const BLANK_FRAME = Object.freeze({ x: 150, y: 100, w: 900, h: 700 });

export function blankPlanSrc(){
	const cv = document.createElement('canvas');
	cv.width = W; cv.height = H;
	const c = cv.getContext('2d');
	if(!c){ return ''; }
	c.fillStyle = '#fbf8f1'; c.fillRect(0, 0, W, H);
	for(let x = STEP; x < W; x += STEP){ c.strokeStyle = x % 100 ? '#efe8d9' : '#e4dac5'; c.lineWidth = 1; c.beginPath(); c.moveTo(x + 0.5, 0); c.lineTo(x + 0.5, H); c.stroke(); }
	for(let y = STEP; y < H; y += STEP){ c.strokeStyle = y % 100 ? '#efe8d9' : '#e4dac5'; c.beginPath(); c.moveTo(0, y + 0.5); c.lineTo(W, y + 0.5); c.stroke(); }
	const f = BLANK_FRAME;
	c.fillStyle = 'rgba(255,255,255,.55)'; c.fillRect(f.x, f.y, f.w, f.h);
	c.strokeStyle = '#4a4238'; c.lineWidth = 8; c.strokeRect(f.x, f.y, f.w, f.h);
	let src = '';
	withOriginalScript(()=>{ src = cv.toDataURL('image/png'); });
	return src;
}
