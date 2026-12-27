// 全站样式入口 layouts/app.less 是按「局部类名」处理的样式文件:写在 :global 里的类名与 animation 引用保持原样,
// 但 @keyframes 的名字仍会被加上哈希后缀 —— 两边对不上,动画在成品里一帧都不播(开发时不报错、肉眼不易察觉)。
// 正确写法 = @keyframes ~":global(名字)"。这里把写法、引用配对,以及随动画复活要一起守住的几处配套一并锁死。
import { SPREADS } from '../../components/tarot/engine/spreads';

const fs = require('fs');
const path = require('path');
const { readSource } = require('./helpers/sourceSet');

const SRC = path.resolve(__dirname, '../..');
const css = readSource(path.join(SRC, 'layouts/app.less'));
const tarotJs = readSource(path.join(SRC, 'components/tarot/TarotMain.js'));
const lingqiJs = fs.readFileSync(path.join(SRC, 'components/lingqi/LingQiMain.js'), 'utf8');

function walkLess(dir, out){
	fs.readdirSync(dir, { withFileTypes: true }).forEach((ent) => {
		const full = path.join(dir, ent.name);
		if(ent.isDirectory()){
			if(ent.name !== 'node_modules' && !ent.name.startsWith('.umi')){
				walkLess(full, out);
			}
		}else if(ent.name.endsWith('.less')){
			out.push(full);
		}
	});
	return out;
}

describe('全局动画关键帧:名字不被加哈希', () => {
	// 下限:样式里自家动画的个数
	let FLOOR = 6;
	const declared = [];
	css.replace(/@keyframes\s+([^\s{]+)/g, (all, name) => { declared.push(name); return all; });

	it('全站样式入口里的每个 @keyframes 都写成 ~":global(名字)"', () => {
		expect(declared.length).toBeGreaterThanOrEqual(FLOOR);
		declared.forEach((name) => {
			expect(name).toMatch(/^~":global\([A-Za-z][\w-]*\)"$/);
		});
	});

	it('每个 animation 引用到的自家动画都有全局声明(名字逐字相同)', () => {
		const names = new Set(declared.map((n) => (/global\(([\w-]+)\)/.exec(n) || [])[1]));
		const used = new Set();
		css.replace(/animation(?:-name)?:\s*([A-Za-z][\w-]*)/g, (all, name) => { used.add(name); return all; });
		used.delete('none');
		used.delete('inherit');
		used.delete('initial');
		expect(used.size).toBeGreaterThanOrEqual(FLOOR);
		used.forEach((name) => {
			expect([name, names.has(name)]).toEqual([name, true]);
		});
	});

	it('其它带 :global 的样式文件里,@keyframes 同样只许这一种写法', () => {
		const offenders = [];
		walkLess(SRC, []).forEach((file) => {
			const text = fs.readFileSync(file, 'utf8');
			if(!/:global/.test(text)){
				return;
			}
			text.split('\n').forEach((line, i) => {
				if(/@keyframes\s/.test(line) && !/@keyframes\s+~":global\(/.test(line)){
					offenders.push(`${path.relative(SRC, file)}:${i + 1}`);
				}
			});
		});
		expect(offenders).toEqual([]);
	});
});

describe('塔罗发牌动画与横压牌', () => {
	const tarotCss = fs.readFileSync(path.join(SRC, 'components/tarot/tarot.less'), 'utf8');
	const rule = (sel) => { const at = tarotCss.indexOf(`\n${sel} {`); return at < 0 ? '' : tarotCss.slice(at, tarotCss.indexOf('\n}', at)); };

	it('动画挂在槽内的牌上、不挂槽位(槽位只管定位;横压的牌自己转,关键帧会把同一层的 transform 整个盖掉)', () => {
		expect(rule('.trt-deal')).toMatch(/animation: trt-deal [^;]*\bbackwards;/);
		expect(tarotCss).not.toMatch(/\.trt-slot \{[^}]*animation:/);
		expect(tarotCss).toMatch(/\.trt-slot\.is-crossing \.trt-deal > \.trt-card \{ transform: rotate\(90deg\); \}/);
		// 落定后不许一直压着牌自己的 transform(悬停上浮)
		expect(rule('.trt-deal')).not.toMatch(/animation:[^;]*\b(both|forwards)\b/);
	});

	it('减少动态效果时不发牌、不翻牌、不洗牌', () => {
		const still = tarotCss.slice(tarotCss.indexOf('@media (prefers-reduced-motion: reduce)'));
		expect(still).toMatch(/\.trt-deal, \.trt-shuffle-card \{ animation: none; \}/);
		expect(still).toMatch(/\.trt-card-inner,[^{]*\{ transition: none; \}/);
	});

	it('横置认位置自己的标记,不认牌阵名', () => {
		const stage = fs.readFileSync(path.join(SRC, 'components/tarot/stage/CardStage.js'), 'utf8');
		expect(stage).toContain('const crossing = !!pos.crossFixed;');
		expect(`${stage}${tarotJs}`).not.toMatch(/spreadType === 'celtic' && idx === 1/);
	});

	it('牌阵里凡是两张牌落在同一点,后一张必带横置标记(否则整张盖住前一张)', () => {
		let pairs = 0;
		Object.keys(SPREADS).forEach((key) => {
			const positions = (SPREADS[key] && SPREADS[key].positions) || [];
			const seen = {};
			positions.forEach((pos) => {
				if(typeof pos.x !== 'number' || typeof pos.y !== 'number'){
					return;
				}
				const at = `${pos.x},${pos.y}`;
				if(seen[at]){
					pairs += 1;
					expect([key, pos.i, !!pos.crossFixed]).toEqual([key, pos.i, true]);
				}
				seen[at] = true;
			});
		});
		expect(pairs).toBeGreaterThanOrEqual(3);
	});
});

describe('灵棋掷棋动画节拍', () => {
	const num = (name) => {
		const m = new RegExp(`const ${name} = (\\d+);`).exec(lingqiJs);
		return m ? Number(m[1]) : NaN;
	};

	it('单枚时长与样式同值', () => {
		const m = /animation: horosa-lingqi-toss ([\d.]+)s/.exec(css);
		expect(m).not.toBeNull();
		expect(Math.round(Number(m[1]) * 1000)).toBe(num('TOSS_MS'));
	});

	it('收尾计时由节拍常量算出,等最后一枚落定才撤(不再写死毫秒数)', () => {
		expect(lingqiJs).toContain('const TOSS_TOTAL_MS = TOSS_MS + (TOSS_CHIPS - 1) * TOSS_STAGGER_MS + 80;');
		expect(lingqiJs).toContain('}, TOSS_TOTAL_MS);');
		expect(lingqiJs).toContain('* TOSS_STAGGER_MS}ms`');
		expect(lingqiJs).not.toMatch(/\b1150\b/);
		expect(num('TOSS_CHIPS')).toBe(12);
		expect(num('TOSS_STAGGER_MS')).toBeGreaterThan(0);
	});
});
