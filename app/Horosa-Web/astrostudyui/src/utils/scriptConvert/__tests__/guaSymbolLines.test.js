// 六十四卦「取的象」每一条,英文、日文界面都要整句译出来(这些是现代白话说明,不是古籍原文)。
const fs = require('fs');
const path = require('path');
const { toEn } = require('../enConverter');
const { toJa } = require('../jaConverter');

const DIR = path.resolve(__dirname, '../../../../../astrostudysrv/astrostudycn/src/main/resources/gua');
const lines = Array.from(new Set(fs.readdirSync(DIR).filter((f)=>/^\d{6}\.json$/.test(f)).reduce((all, f)=>all.concat(JSON.parse(fs.readFileSync(path.join(DIR, f), 'utf8')).symbolize || []), [])));
const SCOPES = ['guasym cntradition', 'cnyibu', ''];

test('源数据在,条数没塌', ()=>{ expect(lines.length).toBeGreaterThan(2400); });
test.each(SCOPES)('英文整句译出(%s)', (sc)=>{
	expect(lines.filter((x)=>/[㐀-鿿]/.test(toEn(x, sc))).slice(0, 12)).toEqual([]);
});
test.each(SCOPES)('日文整句译出(%s)', (sc)=>{
	expect(lines.filter((x)=>/表示/.test(x) && !/を表す|こと|もの|から|を|が/.test(toJa(x, sc))).slice(0, 12)).toEqual([]);
	expect(lines.filter((x)=>/表示|，/.test(toJa(x, sc))).slice(0, 12)).toEqual([]);
});
