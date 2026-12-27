// 塔罗左栏与全站起课页一样左对齐:牌阵、牌组、怎么抽都是摊开的按钮,字靠左;本页样式不把下拉文字另排居中。
const fs = require('fs');
const path = require('path');

const css = fs.readFileSync(path.resolve(__dirname, '../tarot.less'), 'utf8');
const block = (sel) => { const at = css.indexOf(`\n${sel} {`); return at < 0 ? '' : css.slice(at, css.indexOf('\n}', at)); };

describe('塔罗左栏文字左对齐', () => {
	it('牌阵 / 牌组两个按钮的字靠左', () => {
		expect(block('.trt-choose')).toMatch(/text-align:\s*left/);
	});
	it('左栏里不另写下拉文字的对齐(跟着全站缺省靠左)', () => {
		expect(css).not.toMatch(/ant-select-selection-(item|placeholder|search-input)/);
	});
});
