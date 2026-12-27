// 六爻页中栏 · 还没起卦时:空的装卦表(梅花是空的本互变三卦)、一个主按钮、三条去左栏换起法的文字链。
import { XQButton as Button } from '../xq-ui';
import CastBoard from '../common/CastBoard';
import '../common/castStart.less';

const LINKS = {
	liuyao: [['time', '按时间起'], ['toss', '自己摇的钱'], ['baoshu', '报数']],
	meihua: [['baoshu', '报数'], ['zizhan', '写几个字'], ['duanfa', '看见了什么']],
};

export default function GuaZhanEmpty({ board, onCast, onPickFa }){
	const mh = board === 'meihua';
	return (
		<CastBoard board={mh ? 'meihua' : 'liuyao'} title={mh ? '梅花易数' : '六爻'}>
			<Button type="primary" className="horosa-cast-act" onClick={onCast}>{mh ? '按此刻起一卦' : '摇一卦'}</Button>
			<div className="xq-hall-links">
				{(LINKS[mh ? 'meihua' : 'liuyao']).map(([k, label])=><button key={k} type="button" className="xq-hall-link" onClick={()=>onPickFa(k)}>{label}</button>)}
			</div>
		</CastBoard>
	);
}
