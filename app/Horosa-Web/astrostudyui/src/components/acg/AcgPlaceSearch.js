// 占星地图 · 找地点:打城市名(简繁 / 拼音 / 英文)或经纬度,回车就飞过去看那里。
// 常用城市随页面走,全表(约五万条)第一次点进来才取;检索与「选地点」窗口同一套(amap/cityMatch)。
import { useEffect, useMemo, useRef, useState } from 'react';
import CITIES from '../../data/cities.json';
import CITY_TRAD_SIMP from '../../data/cityTradSimpMap.json';
import { searchCities } from '../amap/cityMatch';
import { placeNameEn } from '../amap/cityEnglish';
import { parseGeoDegree } from '../planetarium/sky/observer';
import { ensureScriptConverter, scriptMatchKey, toDisplayScript, UI_EN, UI_JA } from '../../utils/scriptMode';
import { useUiScriptMode } from '../../utils/uiEnglish';
import XQIcon from '../xq-icons';
import { formatPlace } from './acgFormat';

const KANA = /[\u3040-\u30ff]/;
// 城市在当前界面语言里的叫法:英文用英文名;日文有片假名的用片假名,没有的外国城市用英文名,不拿中文音译充数
export function cityShown(c, mode){
	if(mode === UI_EN){ return placeNameEn(c.name, c.en, c.py || c.p); }
	const said = toDisplayScript(c.name) || c.name;
	return mode === UI_JA && !KANA.test(said) && c.en && !/中国|日本|韩国|越南/.test(c.region || '') ? c.en : said;
}

// 同名的外国城市带上国家代码才分得开(York, GB / York, US);汉字地名不带
export const withLand = (name, region)=>(/^[A-Z]{2}$/.test(region || '') && !/[\u3040-\u30ff\u3400-\u9fff]/.test(name) ? `${name}, ${region}` : name);

// 「35.01, 135.77」「35n01 135e46」→ 经纬度;纬度在前。认不出 → null
export function readPlace(text){
	const parts = `${text || ''}`.trim().split(/[,，、\s]+/).filter(Boolean);
	if(parts.length !== 2 || !parts.every((p)=>/^[+-]?\d/.test(p))){ return null; }
	const swap = /[ew]/i.test(parts[0]) && /[ns]/i.test(parts[1]), lat = parseGeoDegree(parts[swap ? 1 : 0]), lon = parseGeoDegree(parts[swap ? 0 : 1]);
	return lat === null || lon === null || Math.abs(lat) > 90 || Math.abs(lon) > 180 ? null : { name: '', lat, lng: lon };
}

export default function AcgPlaceSearch({ onGo, inputRef }){
	const mode = useUiScriptMode();
	const [text, setText] = useState('');
	const [open, setOpen] = useState(false);
	const [at, setAt] = useState(0);
	const [all, setAll] = useState(null);
	const box = useRef(null), asked = useRef(false);
	useEffect(()=>()=>{ asked.current = null; }, []);
	const ready = ()=>{
		setOpen(true);
		if(asked.current !== false){ return; }
		asked.current = true;
		const stale = ()=>asked.current === null;                                  // 只取一次,控件没了才到的不用
		ensureScriptConverter();
		import(/* webpackChunkName: "cities-full" */ '../../data/citiesFull.json').then((m)=>{ if(stale()){ return; } setAll(m.default || m); }, ()=>{ if(stale()){ return; } asked.current = false; });
	};
	const hits = useMemo(()=>{
		const q = text.trim();
		if(!q){ return []; }
		const typed = readPlace(q);
		if(typed){ return [typed]; }
		const key = mode === UI_JA ? (scriptMatchKey(q) || q) : q, seen = new Set();
		return searchCities(key, all ? [CITIES, all] : [CITIES], CITY_TRAD_SIMP, 24).filter((c)=>{ const k = `${c.name}|${Math.round(c.lat)}|${Math.round(c.lng)}`; if(seen.has(k)){ return false; } seen.add(k); return true; }).slice(0, 8);
	}, [text, all, mode]);
	useEffect(()=>{
		if(!open){ return undefined; }
		const away = (e)=>{ if(box.current && !box.current.contains(e.target)){ setOpen(false); } };
		document.addEventListener('pointerdown', away, true);
		return ()=>document.removeEventListener('pointerdown', away, true);
	}, [open]);
	const take = (c)=>{
		if(!c){ return; }
		setOpen(false); setText('');
		if(inputRef.current){ inputRef.current.blur(); }
		onGo({ lat: Number(c.lat), lon: Number(c.lng), name: c.name ? cityShown(c, mode) : '' });
	};
	const key = (e)=>{
		if(e.nativeEvent && e.nativeEvent.isComposing){ return; }
		if(e.key === 'ArrowDown' || e.key === 'ArrowUp'){ e.preventDefault(); setAt((v)=>(hits.length ? (v + (e.key === 'ArrowDown' ? 1 : hits.length - 1)) % hits.length : 0)); }
		else if(e.key === 'Enter'){ e.preventDefault(); take(hits[at]); }
		else if(e.key === 'Escape'){ e.stopPropagation(); if(text){ setText(''); } else { setOpen(false); e.target.blur(); } }
	};
	const show = open && !!text.trim();
	return (
		<div className="acg-find" ref={box}>
			<XQIcon name="search" />
			<input
				ref={inputRef} type="search" value={text} placeholder="找地点" aria-label="找地点" role="combobox" aria-expanded={show} aria-controls="acg-find-list" aria-autocomplete="list" aria-activedescendant={show && hits[at] ? `acg-find-${at}` : undefined}
				title="城市名、拼音、英文名，或「35.01, 135.77」这样的纬度与经度" onChange={(e)=>{ setText(e.target.value); setAt(0); setOpen(true); }} onFocus={ready} onKeyDown={key} autoComplete="off" spellCheck={false}
			/>
			{show ? (
				<ul id="acg-find-list" role="listbox" aria-label="找地点">
					{hits.map((c, i)=>(
						<li key={`${c.name}|${c.lat}|${c.lng}`} id={`acg-find-${i}`} role="option" aria-selected={i === at} onPointerDown={(e)=>{ e.preventDefault(); take(c); }} onPointerEnter={()=>setAt(i)}>
							<span>{c.name ? withLand(cityShown(c, mode), c.region) : formatPlace(c.lat, c.lng, 2)}</span>
							{c.name && mode !== UI_EN && c.region && !/^[A-Z]{2}$/.test(c.region) ? <em>{c.region}</em> : null}
							{c.name ? <i>{formatPlace(c.lat, c.lng)}</i> : <i>按经纬度</i>}
						</li>
					))}
					{hits.length ? null : <li className="is-none" role="presentation">{all ? '没有找到。可以换英文名或拼音，也可以直接输入纬度与经度' : '正在取城市表…'}</li>}
				</ul>
			) : null}
		</div>
	);
}
