// 农历页右栏:选中那一天的历法细目。版式与老黄历的日课卡同一套(共用 DaySection / DayKV)。
import React from 'react';
import { jieqiDeltaText } from '../../utils/jieqiDelta';
import { Tag } from 'antd';
import { leapPrefix } from '../../utils/lunarText';
import { datePartOf } from '../../utils/dateStrSafe';
import { Week } from '../../msg/types';
import { DaySection, DayKV } from './HuangLiDayCard';
import GuaChartDiv from '../gua/GuaChartDiv';
import ExternalLink from '../common/ExternalLink';
import Hint from '../common/Hint';

const jdnText = (v)=>(v ? Number(v).toFixed(5) : '');

/** date:历法服务给的那一天;phase:{ name, time } 当天的上弦 / 望 / 下弦;yearGua:奇门年卦的释文(guaName 与当天对得上才画) */
export default function NongLiDayCard({ date, phase, yearGua }){
	if(!date){ return <div className='horosa-empty-hint'>还没选日子</div>; }
	const gua = yearGua && yearGua.guaName === date.qimengYearGua ? yearGua : null;
	return (
		<div className='horosa-huangli-card' data-horosa-i18n='calendar'>
			<div className='horosa-huangli-head'>
				<div className='horosa-huangli-head-solar'>{datePartOf(date.birth)}　{Week[`${date.dayOfWeek}`]}</div>
				<div className='horosa-huangli-head-lunar'>{`${date.year}年${leapPrefix(date)}${date.month}${date.day}`}</div>
				<div className='horosa-huangli-head-gz'>
					<Tag className='horosa-huangli-gz'>{`${date.yearJieqi}年`}</Tag>
					<Tag className='horosa-huangli-gz'>{`${date.monthGanZi}月`}</Tag>
					<Tag className='horosa-huangli-gz'>{`${date.dayGanZi}日`}</Tag>
					<Tag className='horosa-huangli-gz'>{`${date.time}时`}</Tag>
					<Hint>四柱按当天正午 12 点取，交节那天以正午是否已过节气定月柱。</Hint>
				</div>
			</div>

			<DaySection title='节候'>
				<DayKV label='节气' value={jieqiDeltaText(date)} />
				<DayKV label='司令' value={`${date.chef || ''}`.replace(/用事$/, '')} />
				{date.jieqi ? <DayKV label='交节' value={<><span>{date.jieqi}</span> <span>{date.jieqiTime}</span></>} cls='is-mark' /> : null}
				{date.jieqi && date.jieqiJdn ? <DayKV label='儒略日' value={jdnText(date.jieqiJdn)} /> : null}
			</DaySection>

			{date.moonTime || phase ? (
				<DaySection title='月相'>
					{date.moonTime ? <DayKV label='朔' value={date.moonTime} cls='is-mark' /> : null}
					{date.moonTime && date.moonJdn ? <DayKV label='儒略日' value={jdnText(date.moonJdn)} /> : null}
					{phase ? <DayKV label={phase.name} value={phase.time} cls='is-mark' /> : null}
				</DaySection>
			) : null}

			<DaySection title='这一年'>
				<DayKV label='年纳音' value={date.yearNaying} />
				{date.qimengYearGua ? <DayKV label='奇门年卦' value={<span data-horosa-i18n='guazhan calendar'>{date.qimengYearGua}</span>} /> : null}
				{gua ? (
					<div className='horosa-nongli-gua'>
						<GuaChartDiv value={gua} height={30} width={40} />
						<ExternalLink href={gua.url}>{gua.desc}</ExternalLink>
					</div>
				) : null}
			</DaySection>
		</div>
	);
}
