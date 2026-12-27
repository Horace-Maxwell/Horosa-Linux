// 看盘时盘面上方的一条:这是第几个、起止、上一个 / 下一个、回到结果、存进日历、存为事盘。
import React from 'react';
import { XQButton } from '../xq-ui';
import { rowFullText, durationText, rowOpen } from './zeriResultModel';

export default function ZeriBoardStrip({ vocab, dayGrain, rows, picked, moved, onStep, onReplot, onBack, onSave, onCalendar, stale, spans }){
	const total = (rows || []).length;
	const row = picked && rows ? rows[picked.i] : null;
	return (
		<div className="zr-strip" role="group" aria-label="这张盘是哪一个结果">
			{row ? (
				<>
					<span className="zr-strip-no">{spans ? `第 ${picked.i + 1} 段 / 共 ${total} 段` : `第 ${picked.i + 1} 个 / 共 ${total} 个`}</span>
					<span className="zr-strip-time">{rowFullText(row, dayGrain)}</span>
					<span className="zr-strip-dim">{rowOpen(row) && !dayGrain ? <em>至少 </em> : null}{durationText(row, dayGrain)}</span>
					{picked.which === 'end' ? <span className="zr-strip-dim">正看这一段的末尾</span> : null}
					{moved ? (
						<button type="button" className="zr-link" onClick={onReplot}>盘已改到别的时刻，回到这一刻</button>
					) : null}
					<span className="zr-strip-gap" />
					<XQButton size="small" disabled={picked.i <= 0} onClick={()=>onStep(-1)}>上一个</XQButton>
					<XQButton size="small" disabled={picked.i >= total - 1} onClick={()=>onStep(1)}>下一个</XQButton>
					<XQButton size="small" onClick={onBack}>回到结果</XQButton>
					<XQButton size="small" disabled={!!stale} title={stale ? '条件改过了，先重新搜一次再存' : undefined} onClick={()=>onCalendar(row)}>存进日历</XQButton>
				</>
			) : (
				<>
					<span className="zr-strip-gap" />
					{total ? <XQButton size="small" onClick={onBack}>回到结果</XQButton> : null}
				</>
			)}
			{onSave ? <XQButton size="small" data-zeri-save="1" onClick={onSave}>存为事盘</XQButton> : null}
		</div>
	);
}
