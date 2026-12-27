// 铁板神数 · 推演:流派与刻制、考刻六亲、八刻天干、九十六局、八卦滚、批断顺序、借用的各家零件。
// 只推卦象与次序;精确条文号由坤集密码表定。
import React from 'react';
import { TWIN_FEN_LABEL, tiebanKeBeyondEight } from '../../utils/tiebanFrameworkLocal';
import { Facts, GuaLines, Sec, has } from './StageParts';

const GAN = ['甲', '乙', '丙', '丁', '戊', '己', '庚', '辛', '壬', '癸'];
const ZHI = ['子', '丑', '寅', '卯', '辰', '巳', '午', '未', '申', '酉', '戌', '亥'];
const KE = ['初', '二', '三', '四', '五', '六', '七', '八'];

// 「东青龙 …/北玄武 …」「乾纳甲壬…;阳卦…」一句一行;括号里的英文分号换成全角
const structLines = (s)=>`${s.struct}`.split(s.key === 'ershiba' ? '/' : /[;；]/).map((x)=><span className="shus-line" key={x}>{x}</span>);

export default function TieBanFrame({ fw }){
	if(!fw){ return <p className="shus-quiet">还没起盘</p>; }
	const beyond = tiebanKeBeyondEight(fw);
	return (
		<>
			<Sec title="考刻六亲" note="年柱看父母，月柱看兄弟，日柱看夫妻，时柱看子女；太玄数取自各柱干支。">
				<Facts rows={fw.liuQin.map((q)=>[`${q.label} · ${q.liuqin}`, <><b>{q.ganzhi}</b>{q.shengxiao ? <> <span>{`属${q.shengxiao}`}</span></> : null} <span className="shus-quiet">太玄</span> <span className="shus-num">{`${q.taixuanGan} / ${q.taixuanZhi}`}</span></>])} />
				<div className="shus-kegan" role="list" aria-label="八刻天干">
					{fw.eightKe.map((k)=>(
						<div role="listitem" key={k.ke} className={k.active ? 'is-active' : ''}><span>{`${KE[k.ke - 1]}刻`}</span><strong>{k.gan}</strong></div>
					))}
				</div>
				{beyond ? <p className="shus-quiet">{beyond}</p> : null}
				<Facts rows={[
					['九十六局', fw.ju ? <><span>{`${fw.ju.hourZhi}时`}</span> <span>{`${KE[fw.ju.ke - 1]}刻`}</span> <span>{`＝ 全日第 ${fw.ju.quanRiKe} 刻`}</span></> : ''], ['刻制定局', fw.keSystemInfo.juStruct],
					['局的用处', '九十六局给大运流年粗分好坏，六亲细到三百八十四爻'],
					['双胞胎分', TWIN_FEN_LABEL[fw.twinFen] || ''], ['过房', fw.guofang ? '按过房、养子对条' : ''],
				]} />
			</Sec>
			<Sec title="八卦滚" note="从本卦起逐卦滚出去，每卦管一段条文。">
				<div className="shus-guaroll">
					{fw.roll.seq.map((g)=>(<div key={g.idx}><GuaLines lines={g.lines} /><span data-horosa-i18n="huangji">{g.name}</span></div>))}
				</div>
				<Facts rows={[
					['本卦', <span data-horosa-i18n="huangji">{fw.baseGua.name}</span>], ['卦数', fw.roll.seq.length], ['条文结构', `${fw.roll.verseCount}条`],
					['三元', fw.sanyuanLabel], ['权重', fw.roll.weight],
					['变爻', <span className="shus-num">{`${fw.roll.bianYao9.pos} · ${fw.roll.bianYao9.ying} / ${fw.roll.bianYao6.pos}`}</span>],
				]} />
			</Sec>
			<Sec title="批断顺序">
				<ol className="shus-order">{fw.piduan.map((p)=><li key={p.key}><b>{p.name}</b>{has(p.pillar) ? <span>{p.pillar}</span> : null}</li>)}</ol>
			</Sec>
			<Sec title="流派与刻制" >
				<Facts rows={[
					['流派', fw.schoolInfo.label], ['主算柱', fw.schoolInfo.zhuGan], ['卦数偏好', fw.schoolInfo.guaPref], ['取数', fw.schoolInfo.quShu],
					['条文', fw.schoolInfo.tiaowen], ['备注', fw.schoolInfo.note], ['刻制', fw.keSystemInfo.label], ['刻制说明', fw.keSystemInfo.note],
				]} />
			</Sec>
			<Sec title="太玄配数表" note="相合的干支同数。">
				<Facts rows={[
					['天干', GAN.map((g)=>`${g}${fw.taixuanTable.gan[g]}`).join('　')],
					['地支', ZHI.map((z)=>`${z}${fw.taixuanTable.zhi[z]}`).join('　')],
				]} />
			</Sec>
			<Sec title="借用的零件" >
				<Facts rows={fw.subsystems.map((s)=>[s.name, <>{structLines(s)}{has(s.use) ? <em>{s.use}</em> : null}{has(s.source) ? <em>{`来源 ${s.source}`}</em> : null}</>])} />
			</Sec>
		</>
	);
}
