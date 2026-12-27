// 设置分类「技能包」(A3):左边列出内置与自定义技能(带技能字段的组合:触发词/前提/技法/版本),右栏看或改选中的那一个;导出 .horosa-skill.json、导入(同名高版本才覆盖,旧版留档)。
// 技能包 = 组合记录 + skill 字段(零新 store);写库经 aiAnalysisStore.putStoreRecord;导入覆盖前调用方 ensureTemplateVersion 留档(此处按组合快照留一份 skillHistory)。
import React from 'react';
import { saveBlobSmart } from '../../../utils/fileSave';
import { Button, Input, Select, message, Upload } from 'antd';
import XQIcon from '../../xq-icons';
import { AI_ANALYSIS_STORES, putStoreRecord } from '../../../utils/aiAnalysisStore';
import { normalizeSkillPack, skillsOf, exportSkillPack, planSkillImport, bundleFromSkillPack, SKILL_REQUIRES, SKILL_FILE_EXT, BUILTIN_SKILLS } from '../../../utils/aiChat/skills';
import { triggerConflicts } from '../../../utils/aiChat/commands';
import { listAnalysisTechniqueOptions } from '../../../utils/aiAnalysisContext';
import { AdvBlock, AdvCard, AdvEditor, AdvField, AdvGroup, AdvItem, AdvStatus, ADV_SECTION_IDS, advStyles as styles } from './AdvCard';
import { scriptFilterBy } from '../../../utils/scriptMode';
import { announceSave } from '../../../utils/saveNotice';
import { userNameClass } from '../../../utils/uiEnglish';
import { readTextFile } from '../../../utils/decodeText';

const REQ_LABELS = { chart: '一张命盘', timepoint: '一个时间点', 'two-charts': '两张命盘', any: '任意案例' };

// 单源保存(桌面壳保存桥);存好 / 取消 / 没存成都有提示。
function downloadJson(name, obj){
	try{
		const blob = new Blob([JSON.stringify(obj, null, 2)], { type: 'application/json' });
		return announceSave(saveBlobSmart(name, blob), '已导出技能包');
	}catch(e){ message.error('导出失败'); return null; }
}

const argsToText = (list)=>(list || []).map((a)=>`${a.name}${a.label && a.label !== a.name ? `:${a.label}` : ''}${a.default ? `=${a.default}` : ''}`).join(' ');

// 右栏编辑面板:新建 / 编辑一个技能。换一个技能、或开着的这个被导入的新版覆盖 = 换 key 重建,初值只在建立时取一次
function SkillEditor({ bundle, bundles, kept, onClose, onSaved }){
	const slot = bundle ? bundle.id : 'new';
	const was = kept.current.get(slot) || {};   // 写到一半去看过别的:接着上次的写
	const base = React.useMemo(()=>normalizeSkillPack(bundle) || { version: 1, triggers: [], requires: 'chart', techniqueKeys: [], promptTemplate: '', argsSpec: [], outputFormat: '', schoolNote: '', description: '' }, [bundle]);
	const [name, setName] = React.useState('name' in was ? was.name : (bundle ? bundle.name : ''));
	const [triggers, setTriggers] = React.useState('triggers' in was ? was.triggers : base.triggers.join(' '));
	const [requires, setRequires] = React.useState(was.requires || base.requires);
	const [techniqueKeys, setTechniqueKeys] = React.useState(was.techniqueKeys || base.techniqueKeys);
	const [promptTemplate, setPromptTemplate] = React.useState('promptTemplate' in was ? was.promptTemplate : base.promptTemplate);
	const [argsSpecText, setArgsSpecText] = React.useState(()=>('argsSpecText' in was ? was.argsSpecText : argsToText(base.argsSpec)));
	const [outputFormat, setOutputFormat] = React.useState('outputFormat' in was ? was.outputFormat : base.outputFormat);
	const [schoolNote, setSchoolNote] = React.useState('schoolNote' in was ? was.schoolNote : base.schoolNote);
	const [description, setDescription] = React.useState('description' in was ? was.description : base.description);
	const [busy, setBusy] = React.useState(false);
	// 改过的才留;改回原样 = 不留
	React.useEffect(()=>{
		const now = { name, triggers, requires, techniqueKeys, promptTemplate, argsSpecText, outputFormat, schoolNote, description };
		const first = { name: bundle ? bundle.name : '', triggers: base.triggers.join(' '), requires: base.requires, techniqueKeys: base.techniqueKeys, promptTemplate: base.promptTemplate, argsSpecText: argsToText(base.argsSpec), outputFormat: base.outputFormat, schoolNote: base.schoolNote, description: base.description };
		if(JSON.stringify(now) === JSON.stringify(first)){ kept.current.delete(slot); }else{ kept.current.set(slot, now); }
	}, [kept, slot, bundle, base, name, triggers, requires, techniqueKeys, promptTemplate, argsSpecText, outputFormat, schoolNote, description]);
	const leave = ()=>{ kept.current.delete(slot); onClose(); };
	// 技法候选随「前提」过滤:命盘 / 两张命盘 → 命盘类技法;时间点 → 起课类技法;任意 → 两类并集(去重)。此前恒只列命盘类。
	const techOptions = React.useMemo(()=>{
		const pick = (st)=>{ try{ return (listAnalysisTechniqueOptions({ sourceType: st }) || []).map((o)=>({ value: o.value, label: o.label || o.value })); }catch(e){ return []; } };
		if(requires === 'timepoint'){ return pick('timepoint'); }
		if(requires === 'any'){ const seen = new Set(); return pick('chart').concat(pick('timepoint')).filter((o)=>{ if(seen.has(o.value)){ return false; } seen.add(o.value); return true; }); }
		return pick('chart');
	}, [requires]);
	async function save(){
		const trig = triggers.split(/[\s,，]+/).map((t)=>t.replace(/^\//, '').trim()).filter(Boolean);
		if(!name.trim()){ message.warning('技能包需要名字'); return; }
		if(!trig.length){ message.warning('至少一个触发词，例：事业'); return; }
		const conflicts = triggerConflicts(trig);
		if(conflicts.length){ message.warning(`触发词与内置命令冲突：${conflicts.join('、')}`); return; }
		const dup = (bundles || []).find((b)=>b && b.id !== (bundle && bundle.id) && b.skill && (b.skill.triggers || []).some((t)=>trig.indexOf(`${t}`.replace(/^\//, '')) >= 0));
		if(dup){ message.warning(`触发词已被技能「${dup.name}」使用`); return; }
		if(!promptTemplate.trim()){ message.warning('提示词模板不能为空(可用 {{参数名}}、{{source}})'); return; }
		const argsSpec = argsSpecText.split(/\s+/).filter(Boolean).map((tok)=>{ const m = /^([^:：=＝]+)(?:[:：]([^=＝]+))?(?:[=＝](.*))?$/.exec(tok); if(!m){ return null; } const old = base.argsSpec.find((a)=>a.name === m[1]); return { name: m[1], label: m[2] || m[1], default: m[3] || '', ...(old && old.type ? { type: old.type } : {}) }; }).filter(Boolean);   // 一行文字写不下「年份」这种类型:原来有的照样带着
		const prevSkill = normalizeSkillPack(bundle);
		const skill = normalizeSkillPack({ skill: { version: prevSkill ? prevSkill.version + 1 : 1, triggers: trig, requires, techniqueKeys, promptTemplate, argsSpec, outputFormat, schoolNote, description } });
		const rec = { ...(bundle || {}), name: name.trim(), skill, defaultTechniqueKeys: techniqueKeys, skillHistory: (bundle && Array.isArray(bundle.skillHistory) ? bundle.skillHistory : []).concat(prevSkill ? [{ at: new Date().toISOString(), skill: prevSkill }] : []).slice(-5) };
		setBusy(true);
		try{ await putStoreRecord(AI_ANALYSIS_STORES.bundles, rec, 'bundle'); message.success(`技能「${rec.name}」已保存(v${skill.version})`); if(typeof onSaved === 'function'){ onSaved(); } leave(); }
		catch(e){ message.error(`保存失败：${e && e.message ? e.message : e}`); setBusy(false); }
	}
	return (
		<AdvEditor data-skill-editor="1" title={bundle ? `编辑技能：${bundle.name}` : '新建技能包'} onClose={leave}
			foot={(
				<>
					<Button size="small" type="primary" loading={busy} data-skill-save="1" title="保存即版本 +1(旧版留档 5 份)" onClick={save}>保存</Button>
					<Button size="small" onClick={leave}>取消</Button>
				</>
			)}>
			<AdvField label="名字"><Input size="small" placeholder="名字(如：事业)" value={name} onChange={(e)=>setName(e.target.value)} data-skill-name="1" /></AdvField>
			<AdvField label="触发词"><Input size="small" placeholder="触发词(空格分隔；打 /事业 即用)" value={triggers} onChange={(e)=>setTriggers(e.target.value)} data-skill-triggers="1" /></AdvField>
			<AdvField label="需要"><Select size="small" value={requires} onChange={setRequires} data-skill-requires="1" options={SKILL_REQUIRES.map((r)=>({ value: r, label: REQ_LABELS[r] }))} /></AdvField>
			<AdvField label="技法"><Select filterOption={scriptFilterBy()} size="small" mode="multiple" placeholder="技法(用技能时只改本次对话的挂载技法)" data-skill-techniques="1" value={techniqueKeys} onChange={(v)=>setTechniqueKeys((v || []).slice(0, 12))} options={techOptions} maxTagCount={4} /></AdvField>
			<AdvField label="提示词模板"><Input.TextArea rows={5} placeholder="提示词模板：可用 {{year}} 这类参数、{{source}} 命盘名；例：分析{{source}}在 {{year}} 年的事业…" value={promptTemplate} onChange={(e)=>setPromptTemplate(e.target.value)} data-skill-template="1" /></AdvField>
			<AdvField label="参数"><Input size="small" placeholder="参数(空格分隔)：year:年份=今年 target:目标" data-skill-args="1" value={argsSpecText} onChange={(e)=>setArgsSpecText(e.target.value)} /></AdvField>
			<AdvField label="输出格式"><Input size="small" placeholder="输出格式(可选，只随触发技能的那一条消息发送)" data-skill-output="1" value={outputFormat} onChange={(e)=>setOutputFormat(e.target.value)} /></AdvField>
			<AdvField label="口径备注"><Input size="small" placeholder="口径备注(可选，只随触发的那一条发送；流派/术语约定)" data-skill-note="1" value={schoolNote} onChange={(e)=>setSchoolNote(e.target.value)} /></AdvField>
			<AdvField label="说明"><Input size="small" placeholder="一句话说明(菜单里显示)" data-skill-description="1" value={description} onChange={(e)=>setDescription(e.target.value)} /></AdvField>
		</AdvEditor>
	);
}

// 右栏查看一个技能(内置技能只读)
function SkillView({ skill, labelOf }){
	const sk = skill.skill;
	const rows = [
		['触发词', sk.triggers.map((t)=>`/${t}`).join(' ')],
		['需要', REQ_LABELS[sk.requires] || sk.requires],
		['技法', sk.techniqueKeys.length ? sk.techniqueKeys.map(labelOf).join('、') : '跟随当前'],
		['参数', sk.argsSpec.map((a)=>(a.default ? `${a.label} = ${a.default}` : a.label)).join('、')],
		['提示词模板', sk.promptTemplate],
		['输出格式', sk.outputFormat],
	].filter((r)=>r[1]);
	return (
		<AdvEditor title={skill.name} extra={<AdvStatus>内置</AdvStatus>}>
			{rows.map(([k, v])=>(<AdvField key={k} label={k}><div className={styles.preText}>{v}</div></AdvField>))}
		</AdvEditor>
	);
}

export default function SkillPackPanel({ bundles, materials, reloadBundles }){
	const [open, setOpen] = React.useState(BUILTIN_SKILLS[0].id);   // 右栏开着哪一个:内置 / 自定义的 id,'new' = 新建
	const kept = React.useRef(new Map());   // 没存的改动按条目留着:在清单上点别的看一眼,写到一半的不丢
	const skills = React.useMemo(()=>skillsOf(bundles), [bundles]);
	const materialsById = React.useMemo(()=>{ const m = {}; (materials || []).forEach((x)=>{ if(x && x.id){ m[x.id] = x; } }); return m; }, [materials]);
	async function onImportText(text){
		const plan = planSkillImport(text, bundles);
		if(!plan.ok){ message.error(`导入失败：${plan.reason}`); return; }
		if(plan.conflicts && plan.conflicts.length){ message.error(`导入被拒：触发词「${plan.conflicts.join('、')}」与内置命令冲突，请改名后再导入`); return; }
		if(plan.action === 'skip'){ message.info(plan.reason); return; }
		const base = plan.action === 'replace' ? { ...plan.existing, skillHistory: (plan.existing.skillHistory || []).concat([{ at: new Date().toISOString(), skill: normalizeSkillPack(plan.existing) }]).slice(-5) } : {};
		const rec = bundleFromSkillPack(plan.pack, base);
		try{ await putStoreRecord(AI_ANALYSIS_STORES.bundles, rec, 'bundle'); message.success(plan.action === 'replace' ? `已覆盖技能「${rec.name}」(旧版已留档)` : `已导入技能「${rec.name}」`); if(typeof reloadBundles === 'function'){ reloadBundles(); } }
		catch(e){ message.error(`导入失败：${e && e.message ? e.message : e}`); }
	}
	const editing = skills.find((b)=>b.id === open) || null;
	const viewing = BUILTIN_SKILLS.find((b)=>b.id === open) || null;
	const labels = React.useMemo(()=>{ const m = {}; try{ (listAnalysisTechniqueOptions({ sourceType: 'chart' }) || []).forEach((o)=>{ m[o.value] = o.label || o.value; }); }catch(e){ /* 名单取不到就显键名 */ } return m; }, []);
	const close = ()=>setOpen(BUILTIN_SKILLS[0].id);
	const aside = open === 'new' || editing
		? <SkillEditor key={`${open}:${editing ? `${editing.name}:${editing.skill.version}` : ''}`} bundle={editing} bundles={bundles} kept={kept} onClose={close} onSaved={()=>{ if(typeof reloadBundles === 'function'){ reloadBundles(); } }} />
		: <SkillView skill={viewing || BUILTIN_SKILLS[0]} labelOf={(k)=>labels[k] || k} />;
	const triggersOf = (b)=>b.skill.triggers.map((t)=>`/${t}`).join(' ');
	return (
		<AdvCard id={ADV_SECTION_IDS.skills} title="技能包" status={skills.length ? <AdvStatus on>{skills.length} 个自定义</AdvStatus> : <AdvStatus>内置 {BUILTIN_SKILLS.length}</AdvStatus>}
			desc="在输入框打 / 加触发词来用"
			tip="把「技法 + 口径 + 输出格式 + 提示词模板 + 参数」打成一个包：输入框打 / 触发词一键使用；可导出分享、导入(同名高版本才覆盖)。"
			aside={aside} asideKey={open}
			data-skill-pack-panel="1">
			<AdvGroup title="自定义">
				{skills.map((b)=>{
					const conf = triggerConflicts(b.skill.triggers);
					return (
						<AdvItem key={b.id} data-skill-row={b.id} name={<span className={userNameClass(b.name)}>{b.name}</span>} search={[b.name, triggersOf(b), b.skill.description]}
							tags={(
								<>
									<span className={styles.mono}>{triggersOf(b)}</span>
									{conf.length ? <AdvStatus tone="warn" title="内置命令后来占用了同名触发词；菜单里内置优先，这个触发词已让位——改个触发词即可">触发词 {conf.map((x)=>`/${x}`).join(' ')} 与内置冲突</AdvStatus> : null}
								</>
							)}
							meta={<>需要：{REQ_LABELS[b.skill.requires] || b.skill.requires} · {b.skill.techniqueKeys.length ? `技法 ${b.skill.techniqueKeys.length}` : '技法跟随当前'} · v{b.skill.version}</>}
							selected={open === b.id} onSelect={()=>setOpen(b.id)}
							ops={(
								<>
									<Button size="small" data-skill-export={b.id} onClick={()=>{ const pack = exportSkillPack(b, materialsById); if(pack){ downloadJson(`${b.name}${SKILL_FILE_EXT}`, pack); } }}>导出</Button>
									<Button size="small" data-skill-edit={b.id} onClick={()=>setOpen(b.id)}>编辑</Button>
								</>
							)} />
					);
				})}
				<AdvBlock k="skills.new" search={['新建技能', '导入', '还没有自定义技能']} className={styles.addRow} data-skill-empty={skills.length ? undefined : '1'}>
					<Button size="small" type={skills.length ? 'default' : 'primary'} icon={<XQIcon name="plus" />} data-skill-new="1" onClick={()=>setOpen('new')}>新建技能</Button>
					<Upload accept=".json" showUploadList={false} beforeUpload={(file)=>{ readTextFile(file, onImportText); return false; }}>
						<Button size="small" icon={<XQIcon name="import" />} data-skill-import="1">导入</Button>
					</Upload>
				</AdvBlock>
			</AdvGroup>
			<AdvGroup title="内置">
				{BUILTIN_SKILLS.map((b)=>(
					<AdvItem key={b.id} data-skill-builtin={b.id} name={b.name} search={[triggersOf(b), b.skill.description]} tags={<span className={styles.mono}>{triggersOf(b)}</span>} meta={b.skill.description} selected={!editing && open !== 'new' && (viewing || BUILTIN_SKILLS[0]).id === b.id} onSelect={()=>setOpen(b.id)} />
				))}
			</AdvGroup>
		</AdvCard>
	);
}
