// 批注正文(HTML)进编辑器之前先洗一遍:批注会随命盘备份从别人那里导进来,编辑器把它直接写进页面,
// 里面带的 onerror / 脚本链接会当场执行。只洗掉能执行东西的部分,字与排版(标题、粗斜体、列表、链接、颜色)照旧。
import * as _dompurifyMod from 'dompurify';

const DOMPurify = _dompurifyMod.default || _dompurifyMod;
const CONFIG = Object.freeze({
	USE_PROFILES: { html: true },
	ADD_ATTR: ['target'],   // 编辑器自己生成的链接带 target="_blank"
	FORBID_TAGS: ['style', 'form', 'input', 'button', 'select', 'option', 'textarea', 'audio', 'video', 'source', 'picture', 'dialog', 'template'],
});
export function cleanNoteHtml(html){
	const s = html === undefined || html === null ? '' : `${html}`;
	return s.indexOf('<') < 0 && s.indexOf('&') < 0 ? s : DOMPurify.sanitize(s, CONFIG);
}
