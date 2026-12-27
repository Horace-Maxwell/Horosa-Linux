// 日文里漏换的简体字:不在日文字集(JIS X 0208)里、换字形后会变成另一个字的,就是没换过来的简体(离 → 離、东 → 東)。
// 诗文原句里的生僻正体字(貐、睽)换字形不变,不算。
import { TextDecoder } from 'util';
import { toJaKanji } from '../../scriptConvert/jaConverter';

let JIS = null;
function jis(){
	if(JIS){ return JIS; }
	const td = new TextDecoder('shift_jis');
	JIS = new Set();
	for(let a = 0x81; a <= 0xEA; a += a === 0x9F ? 0x41 : 1){ for(let b = 0x40; b <= 0xFC; b += 1){ const c = td.decode(Uint8Array.of(a, b)); if(c.length === 1 && c !== '\uFFFD'){ JIS.add(c); } } }
	return JIS;
}
export function strayHans(text){
	const set = jis();
	return Array.from(new Set(`${text}`.match(/[\u3400-\u9fff]/g) || [])).filter((c)=>!set.has(c) && toJaKanji(c) !== c);
}
