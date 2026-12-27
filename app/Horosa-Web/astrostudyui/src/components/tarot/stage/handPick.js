// 亲手挑牌:先把整副牌洗好(与随机抽牌同一条真随机、同一种逆位产生方式),再由人从里面点。
// 点第几张,拿到的就是洗好的那副牌里的第几张;挑完的牌面按「报牌」的格式存,载回一样。
import { getDeck } from '../engine/deckRegistry';
import { readingPool } from '../engine/pool';
import { resolveSettings } from '../engine/reading';
import { resolveSignificatorSid } from '../engine/significator';
import { shuffle } from '../engine/shuffle';

/** 洗好的整副牌:[{ id, reversed }](指示牌先拿出去;次序与正逆同 buildReading 用这个种子抽出来的一样) */
export function shuffledDeck(deckId, spreadType, seed, settings){
	const deck = getDeck(deckId);
	const eff = resolveSettings(deck, settings);
	const pool = readingPool(deck, spreadType, eff);
	const sid = deck.caps && deck.caps.significator ? resolveSignificatorSid(eff.sig) : null;
	const sig = sid ? pool.find((c)=>c.sid === sid) : null;
	const sh = shuffle(seed, { size: pool.length, usesReversals: eff.reversals, pReversed: deck.pReversed });
	let turned = null;
	if(eff.reversals && eff.reversalGen === 'fingers3'){
		turned = shuffle(`${seed}|fof`, { size: pool.length, usesReversals: false, take: 3 }).order.slice(0, 3);
	}
	return sh.order
		.map((id, i)=>({ id, reversed: turned ? turned.indexOf(id) >= 0 : (eff.reversals && eff.reversalGen === 'all' ? true : !!sh.reversed[i]) }))
		.filter((c)=>!sig || c.id !== sig.id);
}
