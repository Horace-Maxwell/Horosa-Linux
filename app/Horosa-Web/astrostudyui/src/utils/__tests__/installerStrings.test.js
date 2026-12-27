// macOS 安装器(.pkg)多语言文案(Horosa_Desktop_Installer/installer-resources/):
// 安装器按系统语言挑 en / zh-Hans / zh-Hant / ja 一套(scripts/render_installer_resources.py 生成),不做转换 ——
// 繁体一栏与繁体许可协议由表给出,必须与页面显示层转换器的结果逐字一致(安装器与应用繁体界面同一写法)。
// 改了简体文案或中文许可协议后跑一次 UPDATE_INSTALLER_STRINGS=1 重写繁体(要人看一眼),再提交。
import fs from 'fs';
import path from 'path';

const { toHant: toHantGlyph, toHantUi: toHant, isTradFormChar } = require('../scriptConvert/hantConverter');

const INSTALLER = path.resolve(__dirname, '../../../../../Horosa_Desktop_Installer');
const TABLE = path.join(INSTALLER, 'installer-resources/installer_strings.json');
const LICENSE_HANT = path.join(INSTALLER, 'installer-resources/license.zh-Hant.md');
const LICENSE_HANS = path.resolve(INSTALLER, '../docs/legal/最终用户许可协议与服务条款.md');
const LICENSE_JA = path.join(INSTALLER, 'installer-resources/license.ja.md');
const CONFIG = path.join(INSTALLER, 'config/release_config.json');
const CJK = /[㐀-鿿]/;
// 页面按段落转换(「信息 / 文件」整句里带着合同、文书这类字才保留原词);协议逐行转,别让一处保住整篇
const hantDoc = (t)=>t.split('\n').map((l)=>toHant(l)).join('\n');

describe('安装器多语言文案', ()=>{
	it('🔴 繁体一栏 = 页面转换器对简体的转换结果;简体一栏不混繁体写法(语言本名「日本語」除外)', ()=>{
		const table = JSON.parse(fs.readFileSync(TABLE, 'utf8'));
		const ids = Object.keys(table).filter((k)=>!k.startsWith('_'));
		if(process.env.UPDATE_INSTALLER_STRINGS === '1'){
			ids.forEach((k)=>{ table[k].hant = toHant(table[k].hans); });
			fs.writeFileSync(TABLE, `${JSON.stringify(table, null, '\t')}\n`);
		}
		expect(ids.length).toBeGreaterThan(15);
		expect(ids.filter((k)=>toHant(table[k].hans) !== table[k].hant).map((k)=>`${k}:${table[k].hant} ≠ ${toHant(table[k].hans)}`)).toEqual([]);
		expect(ids.filter((k)=>Array.from(table[k].hans.split('日本語').join('')).some((c)=>isTradFormChar(c)))).toEqual([]);
	});

	it('🔴 每条都有英文、英文里没有中文；占位符各栏相同', ()=>{
		const table = JSON.parse(fs.readFileSync(TABLE, 'utf8'));
		const ids = Object.keys(table).filter((k)=>!k.startsWith('_'));
		const holes = (t)=>(t.match(/\{[a-z]+\}/g) || []).sort().join();
		expect(ids.filter((k)=>!table[k].en || CJK.test(table[k].en))).toEqual([]);
		expect(ids.filter((k)=>holes(table[k].en) !== holes(table[k].hans) || holes(table[k].hant) !== holes(table[k].hans))).toEqual([]);
		// 日文一栏:每条都有、占位符相同、没有日本写不出的字
		const { toJaKanji, setKanjiBase } = require('../scriptConvert/jaConverter');
		setKanjiBase(toHantGlyph, require('../scriptConvert/hantConverter').toHantClassic);
		expect(ids.filter((k)=>!table[k].ja || holes(table[k].ja) !== holes(table[k].hans))).toEqual([]);
		expect(ids.filter((k)=>Array.from(table[k].ja).some((c)=>CJK.test(c) && toJaKanji(c) !== c)).map((k)=>`${k}:${table[k].ja}`)).toEqual([]);
		// 安装器「装不了」提示四条必须在(Distribution 的 installation-check 按键查)
		expect(['check.arch.title', 'check.arch.message', 'check.os.title', 'check.os.message'].filter((k)=>!table[k])).toEqual([]);
		// 「安装类型」一步的界面语言选项四条必须在;{lang}(语言本名,不翻译)只许用在选项标题里
		expect(['choice.ui.title', 'choice.ui.desc', 'choice.ui.keep.title', 'choice.ui.keep.desc'].filter((k)=>!table[k])).toEqual([]);
		expect(ids.filter((k)=>k !== 'choice.ui.title' && /\{lang\}/.test(table[k].hans))).toEqual([]);
		expect(/\{lang\}/.test(table['choice.ui.title'].hans)).toBe(true);
		// 安装器中途换不了语言:欢迎页与结束页各有一条四种语言都写出来的话;欢迎页那条要点名在哪一步选({step} = 那一步在安装器里的名字)
		['hans', 'hant', 'en', 'ja'].forEach((l)=>{ expect(table['welcome.lang'][l]).toContain('{step}'); expect(table['step.type'][l]).toBeTruthy(); expect(table['conclusion.lang'][l]).toContain('{app}'); });
		expect(ids.filter((k)=>k !== 'welcome.lang' && /\{step\}/.test(table[k].hans))).toEqual([]);
	});

	it('🔴 繁体许可协议 = 页面转换器对中文许可协议的转换结果(许可协议单源 docs/legal)', ()=>{
		const hans = fs.readFileSync(LICENSE_HANS, 'utf8');
		if(process.env.UPDATE_INSTALLER_STRINGS === '1'){
			fs.writeFileSync(LICENSE_HANT, hantDoc(hans));
		}
		const hant = fs.readFileSync(LICENSE_HANT, 'utf8');
		expect(hant.length).toBeGreaterThan(2000);
		expect(hant === hantDoc(hans)).toBe(true);
		expect(hant).not.toBe(hans);   // 判别力:真转换过
	});

	it('🔴 日文许可协议是参考译本:与中文原件逐行对应(标题级别、条号、列表、引用、链接),写明中文版为准', ()=>{
		const hans = fs.readFileSync(LICENSE_HANS, 'utf8').split('\n');
		const ja = fs.readFileSync(LICENSE_JA, 'utf8').split('\n');
		expect(ja.length).toBe(hans.length);
		const shape = (l)=>[(l.match(/^\s*(?:#{1,4} |> ?|-{3,}|- |\d+(?:\.\d+)+ )?/) || [''])[0], !l.trim(), (l.match(/https?:\/\/[\w./-]+|\d{4}-\d{2}-\d{2}/g) || []).join()].join('|');
		expect(hans.map((l, i)=>[i + 1, shape(l), shape(ja[i])]).filter(([, a, b])=>a !== b)).toEqual([]);
		expect(ja.join('\n')).toMatch(/17\.5 .*参考訳.*中国語版が優先/);
		expect(ja.filter((l)=>l.replace(/[^㐀-鿿]/g, '').length > 12 && !/[ぁ-んァ-ヶ]/.test(l))).toEqual([]);   // 没有整行漏译
	});

	it('🔴 安装器标题按语言取的应用名:繁体 = 转换结果,英文里没有中文', ()=>{
		const c = JSON.parse(fs.readFileSync(CONFIG, 'utf8'));
		expect(typeof c.appName).toBe('string');
		expect(c.appNameHant).toBe(toHant(c.appName));
		expect(typeof c.appNameEn).toBe('string');
		expect(c.appNameEn.length).toBeGreaterThan(0);
		expect(CJK.test(c.appNameEn)).toBe(false);
		expect(typeof c.appNameJa).toBe('string');
		expect(c.appNameJa.indexOf('星闕')).toBe(0);
	});
});
