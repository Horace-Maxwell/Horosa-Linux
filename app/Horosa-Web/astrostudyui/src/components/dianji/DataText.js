import { cnPunct } from '../../utils/cnPunct';
import { useUiLongLabels } from '../../utils/uiEnglish';

// 书库资料里的说明文字(出处、版本说明、注意、句读情况)是数据,标点半角全角混着写。
// 中文界面按全角标点排;译成外文的界面照原串交出去(译文按原串对照)。古籍正文与书名不走这里。

export default function DataText({ text }){
	const asIs = useUiLongLabels();
	return asIs ? `${text || ''}` : cnPunct(text);
}

// 底本一栏:来源给的串里夹着内部代号(WYG / HFL)、来源库名(「数字文本」一栏已经写过)与重复的一段,只留读者认得的版本
export function tidyEdition(text){
	const out = [];
	`${text || ''}`.split(' · ').forEach((x)=>{
		const t = x.replace(/[【】]/g, '').replace(/・/g, ' · ').trim();
		if(t && !/^(WYG|HFL|SBCK|TLS|汉籍 Repository)$/.test(t) && out.indexOf(t) < 0){ out.push(t); }
	});
	return out.join(' · ') || `${text || ''}`;
}
export function EditionText({ text }){
	const asIs = useUiLongLabels();
	return asIs ? `${text || ''}` : cnPunct(tidyEdition(text));
}
