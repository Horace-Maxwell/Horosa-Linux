// 存储健康页「留档来自哪项数据」:英文 / 日文界面先换整名再截括号,短名不留中文
let mockMode = 'en';
jest.mock('../scriptMode', ()=>{
	const actual = jest.requireActual('../scriptMode');
	return { ...actual, toDisplayScript: (s)=>(mockMode === 'en' ? require('../scriptConvert/enConverter').toEn(s) : require('../scriptConvert/jaConverter').toJa(s)) };
});
import { corruptArchiveSourceShown } from '../../components/common/StorageHealthModal';
import { STORAGE_KEY_REGISTRY } from '../storageKeyRegistry';

test.each(['en', 'ja'])('%s:登记键的显示名都换了语言、不带括号说明', (m)=>{
	mockMode = m;
	const bad = STORAGE_KEY_REGISTRY.filter((e)=>e.label && e.key && !/\*$/.test(e.key)).map((e)=>[e.key, corruptArchiveSourceShown(e.key)])
		.filter(([, s])=>!s.trim() || (m === 'en' && /[\u3400-\u9fff]/.test(s)) || /[(（]/.test(s));
	expect(bad).toEqual([]);
	if(m === 'en'){ expect(corruptArchiveSourceShown('horosa.ui.script')).toBe('Interface language'); }
	if(m === 'ja'){ expect(corruptArchiveSourceShown('horosa.ui.script')).toBe('表示言語'); }
});
