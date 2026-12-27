// 遁甲盘按盘自己报上来的真实高定缩放:英文抬头与图例多折一行时整盘(连盘下那行图例)仍在一屏里;中文只差几像素,缩放不变。
import { boardMethods } from '../main/board';
import { DUNJIA_BOARD_BASE_HEIGHT } from '../main/options';

const page = ()=>{
	const p = { state: { leftBoardWidth: 1200, leftBoardHeight: 749, viewportHeight: 900 }, ...boardMethods };
	p.setState = jest.fn((patch)=>{ p.state = { ...p.state, ...patch }; });
	return p;
};

test('报上来的高超出设计高:整盘缩到放得下', ()=>{
	const p = page(); const before = p.calcBoardScale();
	expect(936 * before).toBeGreaterThan(749);
	p.noteBoardHeight(936);
	expect(936 * p.calcBoardScale()).toBeLessThanOrEqual(749);
	p.noteBoardHeight(936.4);
	expect(p.setState).toHaveBeenCalledTimes(1);   // 高没变就不再重画
});

test('只差几像素:缩放一分不改;切回去也回到设计高', ()=>{
	const p = page(); const before = p.calcBoardScale();
	p.noteBoardHeight(DUNJIA_BOARD_BASE_HEIGHT + 8);
	expect(p.setState).not.toHaveBeenCalled();
	expect(p.calcBoardScale()).toBe(before);
	p.noteBoardHeight(936); p.noteBoardHeight(878);
	expect(p.calcBoardScale()).toBe(before);
});
