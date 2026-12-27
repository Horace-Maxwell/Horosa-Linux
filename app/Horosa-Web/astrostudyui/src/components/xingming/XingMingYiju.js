// 依据:五格怎么算、笔画怎么数、吉凶从哪本书来,以及这一页有意不做的。
import React from 'react';
import { SHULI_SOURCE } from './data/shuli81';
import { SANCAI_SOURCE } from './data/sancai';
import { UNIHAN_VERSION } from './data/kangxiStrokes';

const PARTS = [
	['五格', [
		'天格 = 姓的笔画和；人格 = 姓的末字 + 名的首字；地格 = 名的笔画和；总格 = 姓名笔画和；外格 = 总格 − 人格。',
		'单姓在姓上、单名在名下各补「假数 1」：天格、地格、外格算进去，总格不算。单姓单名的外格因此恒为 2。',
	], `依据：熊崎健翁《${SHULI_SOURCE.book}》（${SHULI_SOURCE.year}）第 42–43 页。`],
	['笔画', [
		'按康熙字典的笔画：部首按本字计 —— 氵 = 水 4、扌 = 手 4、忄 = 心 4、犭 = 犬 4、艹 = 艸 6、王（玉部）= 玉 5、礻 = 示 5、衤 = 衣 6、月（肉部）= 肉 6、辶 = 辵 7、左阝 = 阜 8、右阝 = 邑 7；数字一至十按数值。',
		'简体先换成繁体再数。姓按《百家姓》的写法（叶 → 葉、后 → 后；复姓照原文，澹台 → 澹臺），名按本软件繁体界面同一套转换；一简对多繁的字可在左栏改，查不到或要按别的数法的可手填。',
	], `依据：同书第 46 页。字表由 Unicode 汉字数据库（Unihan ${UNIHAN_VERSION}）的部首与部首外笔画推出（一字记了几种归部的，按康熙字典里的位置取），收国标、大五码与日本标准字约一万六千字。`],
	['八十一数', [
		'超过 81 的数减去 80 再查（82 = 2，83 = 3 …）。21、23、33、39 是头领数：男命吉，女命大凶。',
	], '依据：同书第 44–45 页的吉凶数表、第 47–53 页简表、第 198–223 页逐数详解。表中释义是本软件的概括，不是原文。'],
	['三才', [
		'天、人、地三格之数按个位配五行（一二木、三四火、五六土、七八金、九十水），看人格对天格、人格对地格的生克，以及天地之间的关系。',
	], `依据：熊崎健翁《${SANCAI_SOURCE.book}》${SANCAI_SOURCE.volume}（${SANCAI_SOURCE.year}）第 ${SANCAI_SOURCE.pages} 页。原书以数理为主，三才为辅。`],
	['本页不做的', [
		'不按八字喜用神配名字五行，不做生肖姓名学，也不做日文假名名字的笔画：这些不在熊崎原书里。',
	], ''],
];

export default function XingMingYiju(){
	return (
		<div className="horosa-xingming-yiju">
			{PARTS.map(([title, lines, src])=>(
				<section key={title}>
					<h3>{title}</h3>
					{lines.map((l, i)=><p key={i}>{l}</p>)}
					{src ? <p className="horosa-xingming-quiet">{src}</p> : null}
				</section>
			))}
		</div>
	);
}
