// 页面上一段后端直出 / 古法沿用的繁体字:简体界面折成简体,其余界面原样;换界面语言时自己重画。口径见 utils/hansDisplay。
import { useUiScriptMode } from '../../utils/uiEnglish';
import { hansShown } from '../../utils/hansDisplay';

export default function HansText({ children }){
	useUiScriptMode();
	return hansShown(children);
}
