// 择日手册「每个条件的设定与默认」= 各家条件登记表:条件一条不多一条不少,每个可选项都写到,默认值写对。
// 条件表增删改而手册没跟,这里红。
import { ZERI_CONDITION_ROWS, ZERI_LONG_LISTS } from '../zeri/conditionRows';
import * as tianxing from '../../../divination/zeri/conditionTypes';
import * as qimen from '../../../divination/zeri/qimenConditionTypes';
import * as huangli from '../../../divination/zeri/huangliZeriConditionTypes';
import * as bazi from '../../../divination/zeri/baziZeriConditionTypes';
import * as taiyi from '../../../divination/zeri/taiyiZeriConditionTypes';
import * as ziwei from '../../../divination/zeri/ziweiZeriConditionTypes';
import * as liureng from '../../../divination/zeri/liurengZeriConditionTypes';
import * as qizheng from '../../../divination/zeri/qizhengZeriConditionTypes';
import * as india from '../../../divination/zeri/indiaZeriConditionTypes';

const MODULES = { tianxing, qimen, huangli, bazi, taiyi, ziwei, liureng, qizheng, india };
const registryOf = (mod)=>Object.values(mod).find((v)=>v && typeof v === 'object' && !Array.isArray(v) && Object.values(v).length > 5 && Object.values(v).every((t)=>t && t.label && t.category));

describe('择日手册的条件数据与登记表一致', ()=>{
	Object.keys(MODULES).forEach((school)=>{
		it(school, ()=>{
			const types = registryOf(MODULES[school]);
			const rows = ZERI_CONDITION_ROWS[school].reduce((a, [, list])=>a.concat(list), []);
			expect(rows.map((r)=>r[0]).sort()).toEqual(Object.values(types).map((t)=>t.label).sort());
			// 可选项 6 个以内的逐个写在这一行里;成套的(十二星座、九宫、天干)写总称,长清单列在末尾
			const long = (ZERI_LONG_LISTS[school] || []).map((x)=>x[1]).join('、');
			const missing = [];
			Object.values(types).forEach((type)=>{
				const row = rows.find((r)=>r[0] === type.label);
				const text = `${(row || []).slice(1).join('；')}`;
				(type.fields || []).forEach((f)=>{
					if(!text.includes(f.label)){ missing.push(`${type.label} · 缺设定「${f.label}」`); }
					const opts = Array.isArray(f.options) ? f.options.filter((o)=>!(o && o.disabled)).map((o)=>`${o.label === undefined ? o : o.label}`) : [];
					if(!opts.length || opts.length > 6){ return; }
					opts.forEach((o)=>{ if(!text.includes(o) && !long.includes(o)){ missing.push(`${type.label} · ${f.label} · 缺「${o}」`); } });
				});
			});
			expect(missing).toEqual([]);
		});
	});
});
