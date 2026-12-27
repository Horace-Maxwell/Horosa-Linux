// 十家择日的派描述 + 编译器(测试共用)
import { BAZI_SCHOOL } from '../../BaziZeriWorkbench';
import { QIMEN_SCHOOL } from '../../QimenZeriWorkbench';
import { HUANGLI_SCHOOL } from '../../HuangliZeriWorkbench';
import { TAIYI_SCHOOL } from '../../TaiyiZeriWorkbench';
import { ZIWEI_SCHOOL } from '../../ZiweiZeriWorkbench';
import { LIURENG_SCHOOL } from '../../LiurengZeriWorkbench';
import { SANSHI_SCHOOL } from '../../SanshiZeriWorkbench';
import { QIZHENG_SCHOOL } from '../../QizhengZeriWorkbench';
import { INDIA_SCHOOL } from '../../IndiaZeriWorkbench';
import { TIANXING_SCHOOL } from '../../TianxingZeriWorkbench';
import { compileTree } from '../../../../divination/zeri/conditionTypes';
import { compileBaziTree } from '../../../../divination/zeri/baziZeriConditionTypes';
import { compileQimenTree } from '../../../../divination/zeri/qimenConditionTypes';
import { compileHuangliTree } from '../../../../divination/zeri/huangliZeriConditionTypes';
import { compileTaiyiTree } from '../../../../divination/zeri/taiyiZeriConditionTypes';
import { compileZiweiTree } from '../../../../divination/zeri/ziweiZeriConditionTypes';
import { compileLiurengTree } from '../../../../divination/zeri/liurengZeriConditionTypes';
import { compileSanshiTree } from '../../../../divination/zeri/sanshiZeriConditionTypes';
import { compileQizhengTree } from '../../../../divination/zeri/qizhengZeriConditionTypes';
import { compileIndiaTree } from '../../../../divination/zeri/indiaZeriConditionTypes';

export const SCHOOLS_FOR_TEST = [
	{ key: 'tianxing', school: TIANXING_SCHOOL, compile: compileTree },
	{ key: 'qimen', school: QIMEN_SCHOOL, compile: compileQimenTree },
	{ key: 'huangli', school: HUANGLI_SCHOOL, compile: compileHuangliTree },
	{ key: 'bazi', school: BAZI_SCHOOL, compile: compileBaziTree },
	{ key: 'taiyi', school: TAIYI_SCHOOL, compile: compileTaiyiTree },
	{ key: 'ziwei', school: ZIWEI_SCHOOL, compile: compileZiweiTree },
	{ key: 'liureng', school: LIURENG_SCHOOL, compile: compileLiurengTree },
	{ key: 'sanshi', school: SANSHI_SCHOOL, compile: compileSanshiTree },
	{ key: 'qizheng', school: QIZHENG_SCHOOL, compile: compileQizhengTree },
	{ key: 'india', school: INDIA_SCHOOL, compile: compileIndiaTree },
];
