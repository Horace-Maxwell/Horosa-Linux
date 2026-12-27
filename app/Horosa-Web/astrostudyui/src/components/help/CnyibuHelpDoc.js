// 其他术数 · 操作手册(帮助页内容组件,「卜·其他」聚合页右上角「帮助」打开)。
// 手册格式见 HelpBook:HELP_BOOK 一份,帮助弹窗与给 AI 的纯文本共用;打开时停在当前子技法那一章。
// 章节键 = 运行时子页签键(CNYIBU_SUBTABS):suzhan / jinkou / tongshefa / huangji / wuzhao / taixuan / jingjue /
// shenyishu / geomancy / guice / xiaoliuren / xiaochengtu / feigong / lingqi / lingqian;另加首章「总览」。
// (塔罗已升「卜」一级入口,其章另成一份手册。)
// 各章正文按类分在 cnyibu/ 五个文件里:总览与宿盘 / 式占 / 卦数推演 / 揲筮掷具 / 地占;这里只组装目录。

import React, { Component } from 'react';
import HelpBook from './HelpBook';
import { chOverview, chSuzhan } from './cnyibu/chaptersStars';
import { chJinkou, chXiaoliuren, chFeigong } from './cnyibu/chaptersShi';
import { chHuangji, chGuice, chXiaochengtu, chTongshefa, chShenyishu } from './cnyibu/chaptersNumber';
import { chWuzhao, chTaixuan, chJingjue, chLingqi, chLingqian } from './cnyibu/chaptersCast';
import { chGeomancy } from './cnyibu/chaptersGeomancy';

export const HELP_BOOK = {
	title: '其他术数 · 操作手册',
	groups: [
		{
			key: 'overview',
			label: '总览',
			chapters: [
				{ key: 'overview', label: '总览与通则', render: chOverview },
			],
		},
		{
			key: 'xingzhan',
			label: '宿占星占',
			chapters: [
				{ key: 'suzhan', label: '宿盘', render: chSuzhan },
			],
		},
		{
			key: 'shizhan',
			label: '式占',
			chapters: [
				{ key: 'jinkou', label: '金口诀', render: chJinkou },
				{ key: 'xiaoliuren', label: '小六壬', render: chXiaoliuren },
				{ key: 'feigong', label: '飞宫小奇门', render: chFeigong },
			],
		},
		{
			key: 'shuzhan',
			label: '卦数推演',
			chapters: [
				{ key: 'huangji', label: '皇极经世', render: chHuangji },
				{ key: 'guice', label: '皇极轨策', render: chGuice },
				{ key: 'xiaochengtu', label: '小成图', render: chXiaochengtu },
				{ key: 'tongshefa', label: '统摄法', render: chTongshefa },
				{ key: 'shenyishu', label: '神易数', render: chShenyishu },
			],
		},
		{
			key: 'shizhu',
			label: '揲筮掷具',
			chapters: [
				{ key: 'wuzhao', label: '五兆', render: chWuzhao },
				{ key: 'taixuan', label: '太玄', render: chTaixuan },
				{ key: 'jingjue', label: '荆诀', render: chJingjue },
				{ key: 'lingqi', label: '灵棋经', render: chLingqi },
				{ key: 'lingqian', label: '灵签', render: chLingqian },
			],
		},
		{
			key: 'dizhan',
			label: '地占',
			chapters: [
				{ key: 'geomancy', label: '地占', render: chGeomancy },
			],
		},
	],
};

class CnyibuHelpDoc extends Component{
	static book = HELP_BOOK;

	render(){
		return <HelpBook book={HELP_BOOK} ctx={this.props.ctx} compact={this.props.compact} />;
	}
}

export default CnyibuHelpDoc;
