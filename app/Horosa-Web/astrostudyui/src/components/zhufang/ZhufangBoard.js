// 诸方中栏:顶上四个名字换法,下面只放一幅主画面。没有可排的日子或结果还没到时,这里说明白为什么空着。
import React from 'react';
import { ZHUFANG_TABS } from '../../utils/zhufangArts';
import { XQTextAction } from '../xq-ui/XQRowAction';
import { StageTabs, dayText } from './stageParts';
import MayanStage from './MayanStage';
import DreamStage from './DreamStage';
import HumanDesignStage, { HumanDesignLegend } from './HumanDesignStage';
import SpiritStage from './SpiritStage';

function Blank({ title, note, action }){
	return <div className="zfx-blank"><div className="zfx-blank-title">{title}</div>{note ? <p>{note}</p> : null}{action}</div>;
}

export default function ZhufangBoard({ tab, onTab, local, remote, loading, error, onReload, correlation, jdn, birth, onGo, hdPick, onHdPick, letterPick, onLetterPick, dreamView }){
	const byDay = tab === 'mayan' || tab === 'dreamspell';
	const dated = byDay && !!local && !!local.mayan;
	const moved = dated && jdn !== birth;
	let scene;
	if(byDay){
		if(!local){ scene = <Blank title="还没有时间" />; }
		else if(!local.mayan){ scene = <Blank title={tab === 'mayan' ? '公元前日期不排玛雅历' : '公元前日期不排十三月亮历'} />; }
		else if(tab === 'mayan'){ scene = <MayanStage jdn={jdn} birth={birth} correlation={correlation} onGo={onGo} />; }
		else{ scene = <DreamStage jdn={jdn} birth={birth} onGo={onGo} view={dreamView} />; }
	}else{
		const data = remote && (tab === 'hd' ? remote.humanDesign : remote.spiritNames);
		if(!data){
			scene = loading ? <Blank title="正在排盘…" /> : <Blank title="没有排出来" note={error || '本机计算服务没有返回结果。'} action={<XQTextAction onClick={onReload}>再试一次</XQTextAction>} />;
		}else if(tab === 'hd'){ scene = <HumanDesignStage hd={data} pick={hdPick} onPick={onHdPick} />; }
		else{ scene = <SpiritStage sn={data} pick={letterPick} onPick={onLetterPick} />; }
	}
	return (
		<div className="zfx-stage">
			<StageTabs value={tab} items={ZHUFANG_TABS} onChange={onTab} label="诸方四法" />
			<div className={`zfx-scene is-${tab}`} data-horosa-i18n={tab === 'mayan' ? 'mayanday zhufang mingother' : undefined}>{scene}</div>
			{dated ? (
				<div className="zfx-moved">
					{moved ? <><span>{jdn > birth ? `往后第 ${jdn - birth} 天` : `往前第 ${birth - jdn} 天`}</span><XQTextAction onClick={()=>onGo(birth)}>{`回到 ${dayText(birth)}`}</XQTextAction></> : null}
				</div>
			) : null}
			{tab === 'hd' && remote && remote.humanDesign ? <HumanDesignLegend /> : null}
		</div>
	);
}
