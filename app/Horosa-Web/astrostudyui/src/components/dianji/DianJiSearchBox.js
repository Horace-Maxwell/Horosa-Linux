import React from 'react';
import { XQInput } from '../xq-ui';
import { containsNeutral } from '../../utils/scriptNeutralMatch';
import { AuthorName } from './BookByline';
import Ic from './shelf/icons';

// 典籍页的搜索框(书架 / 检索 / 藏书 / 笔记 / 出处五处同一个,都在舞台顶上正中):
//   打字 = 书架上原地筛书名与作者;在别的页上则在框下列出对得上的书,点了直达;回车(或框里的「搜正文」)= 去全文检索。
//   Ctrl+F 与「/」聚焦(键位在主页面上接),Esc 清空。

const SUGGEST_MAX = 6;
export default function DianJiSearchBox({ value, onChange, onSubmit, books, onShelf, onPickBook, autoFocus }){
	const ref = React.useRef(null);
	const [focused, setFocused] = React.useState(false);
	// 从书架回车进检索页:输入框换了地方,焦点跟过来(接着改词不用再点)
	React.useEffect(()=>{ if(autoFocus && ref.current){ ref.current.focus({ preventScroll: true }); } }, []);   // eslint-disable-line react-hooks/exhaustive-deps
	const word = value.trim();
	const hits = React.useMemo(()=>{
		if(onShelf || !word || word.length > 20){ return []; }   // 书架上不弹直达列表:书架本身原地筛
		return (books || []).filter((b)=>containsNeutral(`${b.title} ${b.author || ''}`, word)).slice(0, SUGGEST_MAX);
	}, [books, word, onShelf]);
	const composing = (e)=>(e.nativeEvent && e.nativeEvent.isComposing) || e.keyCode === 229;
	return (
		<div className="dianji-searchbox" role="search">
			<XQInput ref={ref} allowClear placeholder="搜书名、作者或正文" value={value} aria-label="搜书名、作者或正文（Ctrl+F）"
				prefix={<Ic n="search" size={16} />}
				suffix={word ? <button type="button" className="dianji-searchbox-go" onMouseDown={(e)=>e.preventDefault()} onClick={()=>onSubmit(value)}>搜正文<kbd aria-hidden="true">↵</kbd></button> : <kbd aria-hidden="true">Ctrl+F</kbd>}
				onFocus={()=>setFocused(true)} onBlur={()=>setFocused(false)}
				onChange={(e)=>{ onChange(e.target.value); if(e.type === 'click'){ onSubmit(e.target.value); } }}
				onPressEnter={(e)=>{ if(!composing(e)){ onSubmit(value); } }}
				onKeyDown={(e)=>{ if(composing(e)){ return; } if(e.key === 'Escape' && value){ e.preventDefault(); e.stopPropagation(); onChange(''); } }} />
			{hits.length ? (
				<ul className={`dianji-suggest${focused ? '' : ' is-idle'}`} aria-label="书名匹配">
					{hits.map((b)=><li key={b.id}><button type="button" onClick={()=>onPickBook(b.id)}><b className="horosa-script-keep">{b.title}</b><AuthorName name={b.author || '佚名'} /></button></li>)}
				</ul>
			) : null}
		</div>
	);
}
