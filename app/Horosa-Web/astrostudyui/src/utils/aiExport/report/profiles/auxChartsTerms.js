// 由本命派生的几张盘的译法。
export const AUXCHART_TERMS = {
	十三分盘: ['13-Part Chart', '十三分割図'], 十二分盘: ['12-Part Chart (Dodecatemoria)', '十二分割図（ドデカテモリア）'], 调波盘: ['Harmonic Chart', 'ハーモニック・チャート'], 龙盘: ['Draconic Chart', 'ドラコニック・チャート'], 变换盘: ['Transform Chart', '変換チャート'], 重置盘: ['Relocation Chart', 'リロケーション・チャート'],
	时间: ['Birth', '出生'], 真太阳时: ['True Solar Time', '真太陽時'], 地点: ['Place', '出生地'], 姓名: ['Name', '氏名'], 昼夜: ['Sect', '昼夜'],
	变换: ['Transformation', '変換'], 基准星: ['Reference Planet', '基準の天体'], 宫位: ['Houses', 'ハウス'], 对应宫头: ['Natal Cusp Used', '対応するカスプ'], 口径: ['Version', '方式'], 起盘时刻: ['Cast For', '作成日時'], 改进: ['Improved', '改良'], 随之旋转: ['rotate with the chart', 'ともに回転'], 不动: ['kept', '動かさない'],
	'经典(四轴留在本命；现代宫主表白羊主冥王、天蝎主火星)': ['Classic (angles stay natal; modern rulers table gives Aries to Pluto and Scorpio to Mars)', '従来（四つの角はネイタルのまま。現代の支配星は牡羊座が冥王星、蠍座が火星）'],
	调波数: ['Harmonic', 'ハーモニック数'], 本命北交: ['Natal North Node', 'ネイタルのドラゴンヘッド'], 平交点: ['mean node', '平均ノード'], 真交点: ['true node', '真ノード'], 重置地点: ['Relocated To', '移転先'],
	'#本命与本盘位置': ['Natal and Derived Positions', 'ネイタルと本図の位置'], 本命: ['Natal', 'ネイタル'], 本命位置: ['Natal Position', 'ネイタルの位置'], 本盘位置: ['Position Here', '本図の位置'], 与本命: ['To Natal', '対ネイタル'], 与本命位置的星座关系: ['Sign Relation to Natal', 'ネイタルとのサイン関係'], 不相照: ['Averse', 'アバース'], 同座: ['Same sign', '同じサイン'],
	十三分: ['13th-Part', '十三分'], 十二分: ['Twelfth-Part', '十二分'], 调波: ['Harmonic', 'ハーモニック'], 变换后: ['Transformed', '変換後'],
	'#落在本命星上（一度半以内）': ['On Natal Points (within 1°30′)', 'ネイタルの点に重なる天体（1°30′以内）'], 本盘星: ['Here', '本図の天体'], 本命星: ['Natal', 'ネイタルの天体'],
	'#同频（盘上合相，二度以内）': ['Conjunctions in This Chart (within 2°)', 'この図での合（2°以内）'],
	'#本质尊贵与主宰宫': ['Essential Dignity and Rulership', '品位と支配ハウス'],
	'#本命各宫的现代宫主': ['Modern Rulers of the Natal Houses', 'ネイタル各ハウスの現代支配星'], 共主: ['Co-Ruler', '副支配星'], 次共主: ['Second Co-Ruler', '第二副支配星'],
	赤纬相同的两个黄经: ['Two Longitudes of Equal Declination', '同じ赤緯をもつ二つの黄経'], 一解: ['First', '一つ目'], 二解: ['Second', '二つ目'], 出黄道带: ['Beyond the Ecliptic', '黄道帯の外'],
	'#落宫与近轴': ['Houses and Nearest Angle', 'ハウスと近い軸'], 最近的轴: ['Nearest Angle', '最も近い軸'], 相距: ['Distance', '距離'], 重置后落宫: ['Relocated House', '移転後のハウス'], '#四轴': ['The Four Angles', '四つの軸'], 轴: ['Angle', '軸'], 重置后: ['Relocated', '移転後'], 移动: ['Shift', '移動'],
	下降: ['Descendant', 'ディセンダント'], 天底: ['Imum Coeli', 'IC'],
	'把每座三十度按月亮与太阳当日行速之比等分（约十三份），落在第几份就从本座起数到第几座，份内的度数放大回三十度。上升同样折算，自它所在的星座起整宫。': ['Each 30° sign is divided by the ratio of the Moon’s to the Sun’s motion that day (about 13 parts); the part gives the sign counted from the natal sign, and the remainder is stretched back to 30°. The Ascendant is treated the same way, with whole-sign houses from its sign.', '各サイン30°を、その日の月と太陽の速度比（約13）で等分し、何番目の区分かを元のサインから数えて新しいサインとし、区分内の度数を30°に引き伸ばす。上昇点も同じく換算し、そのサインからホールサインとする。'],
	'把每座三十度分成十二份，每份二度半，自本座起逐份顺数一座，份内的度数放大十二倍。上升同样折算，自它所在的星座起整宫。': ['Each sign is divided into twelve parts of 2°30′, counted sign by sign from the natal sign, with the remainder multiplied by twelve. The Ascendant is treated the same way, with whole-sign houses from its sign.', '各サインを2°30′ずつ十二に分け、元のサインから順に一サインずつ当て、区分内の度数を12倍する。上昇点も同じく換算し、そのサインからホールサインとする。'],
	'各点黄经乘以调波数，取三百六十度内的余数。本命相隔三百六十度除以调波数的整倍数的星，在这张盘上合到一处。': ['Each longitude is multiplied by the harmonic number and reduced to 360°. Planets separated in the natal chart by a multiple of 360° ÷ harmonic come together here.', '各点の黄経にハーモニック数を掛け、360°で割った余りをとる。ネイタルで360°÷ハーモニック数の整数倍だけ離れた天体が、この図では重なる。'],
	'以本命北交点为白羊零度重量各点黄经；各点之间的相位与本命相同，变的是星座与宫位。': ['Longitudes are measured from the natal North Node as 0° Aries. Aspects between planets are the same as in the natal chart; signs and houses change.', 'ネイタルのドラゴンヘッドを牡羊座0°として黄経を測り直す。天体どうしのアスペクトはネイタルと同じで、サインとハウスが変わる。'],
	'出生时刻不变，换一处地点重算四轴与十二宫；行星黄经不动。': ['Same birth moment, new place: the angles and houses are recalculated; planetary longitudes do not change.', '出生時刻はそのままに、場所だけを変えて四つの軸とハウスを計算し直す。天体の黄経は変わらない。'],
	'整宫（变换后上升）': ['Whole sign (from the derived Ascendant)', 'ホールサイン（変換後の上昇点から）'], '整宫(变换后上升)': ['Whole sign (from the derived Ascendant)', 'ホールサイン（変換後の上昇点から）'], '整宫(随龙盘上升)': ['Whole sign (from the draconic Ascendant)', 'ホールサイン（ドラコニックの上昇点から）'],
	'这张盘的黄经是换算出来的量，赤经赤纬、方位高度、出界和赤纬平行仍按星体本来的位置。': ['Longitudes here are derived; right ascension, declination, altitude, out-of-bounds status and parallels keep each body’s real position.', 'この図の黄経は換算値。赤経・赤緯・高度・方位・アウト・オブ・バウンズ・パラレルは天体本来の位置による。'],
	'地平上下和得时失时取出生时的值，不随变换改。': ['Above/below the horizon and sect are taken from birth and do not change.', '地平線の上下とセクトは出生時の値で、変換しても変わらない。'],
	...KIND_TERMS(),
};
// 变换的名目与一句说明
function KIND_TERMS(){
	return {
		倒置盘: ['Inverted Chart', '反転図'], 日升盘: ['Sunrise Chart', '日の出図'], 叠置盘: ['Superimposed Chart', '重ね図'], 映点盘: ['Antiscia Chart', 'アンティシア図'], 反映点盘: ['Contra-Antiscia Chart', 'コントラアンティシア図'], 旬盘: ['Decanate Chart', 'デカン図'], 九分盘: ['Novien (Ninth-Part) Chart', '九分割図'], 北交宫盘: ['Node-House Chart', 'ノード・ハウス図'], 垂直黄道盘: ['Vertical Ecliptic Chart', '垂直黄道図'],
		'地理盘 · 经度作中天赤经': ['Geodetic Chart (longitude as MC right ascension)', 'ジオデティック図（経度をMCの赤経とする）'], '地理盘 · 经度作中天黄经': ['Geodetic Chart (longitude as MC longitude)', 'ジオデティック図（経度をMCの黄経とする）'], '地方盘 · 中天赤经(经典)': ['Locality Chart (MC right ascension, classic)', 'ロカリティ図（MCの赤経・従来）'], '地方盘 · 中天黄经(经典)': ['Locality Chart (MC longitude, classic)', 'ロカリティ図（MCの黄経・従来）'],
		行星中心盘: ['Planet-Centered Chart', '惑星中心図'], 人格盘: ['Persona Chart', 'ペルソナ図'], 受孕盘: ['Epoch (Conception) Chart', '受胎図'], 行星升交点: ['Planetary Ascending Nodes', '惑星の昇交点'], 行星降交点: ['Planetary Descending Nodes', '惑星の降交点'], 近日点: ['Perihelia', '近日点'], 远日点: ['Aphelia', '遠日点'], 第二焦点: ['Second Foci', '第二焦点'],
		黄纬类比: ['Latitude Analogue', '黄緯の対応図'], 赤经类比: ['Right Ascension Analogue', '赤経の対応図'], 赤纬类比: ['Declination Analogue', '赤緯の対応図'], 赤纬折叠: ['Folded Declination', '赤緯の折り畳み図'], 赤纬反折: ['Reversed Declination', '赤緯の逆折り図'], 方位角类比: ['Azimuth Analogue', '方位角の対応図'], 本地地平类比: ['Local Horizon Analogue', '地平座標の対応図'], 高度类比: ['Altitude Analogue', '高度の対応図'],
		'宫位类比 · Placidus': ['House Analogue · Placidus', 'ハウス対応図・プラシーダス'], '宫位类比 · Regiomontanus': ['House Analogue · Regiomontanus', 'ハウス対応図・レギオモンタナス'], '宫位类比 · Campanus': ['House Analogue · Campanus', 'ハウス対応図・キャンパナス'], '宫位类比 · Topocentric': ['House Analogue · Topocentric', 'ハウス対応図・トポセントリック'],
		'星和宫头转 180°。改进档四轴一起转；经典档四轴留在本命。': ['Planets and cusps are turned 180°. In the improved version the angles turn too; in the classic version they stay natal.', '天体とカスプを180°回す。改良版では四つの軸も回し、従来版では軸をネイタルのまま残す。'],
		'星和宫头一起旋转「上升 − 太阳」的度数，太阳落到本命上升的黄经上。改进档四轴也转，星与四轴的相对位置不变；经典档四轴留在本命。': ['Planets and cusps turn by “Ascendant − Sun”, bringing the Sun to the natal Ascendant. In the improved version the angles turn too; in the classic version they stay natal.', '天体とカスプを「上昇点 − 太陽」の度数だけ回し、太陽をネイタルの上昇点に合わせる。改良版では軸も回し、従来版では軸をネイタルのまま残す。'],
		'全盘旋转，让所选星落到上升点；缺省宫位与四轴不动，可选宫位同转。': ['The planets turn until the chosen one reaches the Ascendant; houses and angles stay put unless set to turn as well.', '選んだ天体が上昇点に来るまで天体を回す。ハウスと軸は動かさず、設定すればともに回す。'],
		'各星取 180° − 黄经(至点轴的镜像)，四轴不动。': ['Each planet is placed at 180° − longitude (mirrored across the solstice axis); the angles stay put.', '各天体を180°−黄経（至点軸の鏡像）に置く。軸は動かさない。'], '各星取 360° − 黄经(分点轴的镜像)，四轴不动。': ['Each planet is placed at 360° − longitude (mirrored across the equinox axis); the angles stay put.', '各天体を360°−黄経（分点軸の鏡像）に置く。軸は動かさない。'],
		'每座分三旬，第 k 旬取本座后第 4k 座为头，旬内度放大三倍。四轴同样变换，宫头不动，所以上升可能不在一宫头上。': ['Each sign has three decans; decan k starts at the 4k-th sign after it, with degrees tripled. The angles are transformed too, but the cusps are not, so the Ascendant may leave the first cusp.', '各サインを三つのデカンに分け、k番目は元のサインから4kサイン先に始まり、度数を3倍する。軸も変換するがカスプは動かさないため、上昇点が第1カスプから離れることがある。'],
		'黄经 × 9 − 90°；一宫头取月亮的九分位置，等宫。改进档四轴落在新宫头上；经典档四轴留在本命。': ['Longitude × 9 − 90°; the first cusp is the Moon’s ninth-part position, with equal houses. In the improved version the angles follow the new cusps; in the classic version they stay natal.', '黄経×9−90°。第1カスプは月の九分割の位置で、イコールハウス。改良版では軸を新しいカスプに置き、従来版ではネイタルのまま残す。'],
		'星不动，一宫从北交点起逆着黄经走 30°，以下逐宫同向。改进档上升落北交点；经典档四轴留在本命。': ['Planets stay put; House 1 runs 30° backwards in longitude from the North Node, and so on. In the improved version the Ascendant is the North Node; in the classic version the angles stay natal.', '天体は動かさず、第1ハウスはドラゴンヘッドから黄経を逆に30°とり、以下同じ向きに続ける。改良版では上昇点をドラゴンヘッドに置き、従来版では軸をネイタルのまま残す。'],
		'由赤纬反推黄经：赤纬相同的两个黄经按赤纬增减取其一；赤纬超过黄赤交角的星出黄道带。南交对冲北交，福点、小行星不动。': ['Longitude is found back from declination: of the two longitudes with the same declination, one is chosen by whether declination is rising or falling. Planets beyond the obliquity fall outside. The South Node opposes the North; Fortune and asteroids stay put.', '赤緯から黄経を求め直す。同じ赤緯の二つの黄経のうち、赤緯の増減で一方を選ぶ。黄道傾斜角を超える天体は黄道帯の外。テイルはヘッドの反対側、PoFと小惑星は動かさない。'],
		'星不动。地理经度直接当中天赤经，由此算四轴与宫位。': ['Planets stay put; geographic longitude is taken as the MC’s right ascension, giving angles and houses.', '天体は動かさず、地理経度をMCの赤経として軸とハウスを求める。'], '星不动。地理经度直接当中天黄经，由此反算四轴与宫位。': ['Planets stay put; geographic longitude is taken as the MC’s longitude, giving angles and houses.', '天体は動かさず、地理経度をMCの黄経として軸とハウスを求める。'],
		'以所选星为中心取十星的黄经；选太阳即日心盘。位置表不列中心星；盘上中心星、交点和小行星留在地心位置作参照。': ['Longitudes of the ten bodies as seen from the chosen planet; choosing the Sun gives a heliocentric chart. The nodes, asteroids and the center itself stay at geocentric positions for reference.', '選んだ天体を中心にして見た十天体の黄経。太陽を選べばヘリオセントリック図。中心の天体・ノード・小惑星は参考として地心の位置に残す。'],
		'出生后太阳首次走到所选星本命黄经的时刻，在出生地起盘。选太阳就是出生那一刻，与本命盘相同。': ['Cast for the birthplace at the first moment after birth when the Sun reaches the natal longitude of the chosen planet.', '出生後、太陽が選んだ天体のネイタル黄経に初めて達した瞬間に、出生地で立てた図。'],
		'出生前约 270 日，找上升点等于本命月亮的时刻，月亮尽量靠近所选本命宫头。': ['About 270 days before birth, when the Ascendant equalled the natal Moon and the Moon was nearest the chosen natal cusp.', '出生の約270日前、上昇点がネイタルの月に等しく、月が選んだカスプに最も近い時刻。'],
	};
}
export const AUXCHART_PATTERNS = [
	[/^(.星)（逆）$/, (m, t)=>`${t(m[1])} (retrograde)`, (m, t)=>`${t(m[1])}（逆行）`],
	[/^(..星)（逆）$/, (m, t)=>`${t(m[1])} (retrograde)`, (m, t)=>`${t(m[1])}（逆行）`],
	[/^本命第 (\d+) 宫头$/, (m)=>`cusp of natal House ${m[1]}`, (m)=>`ネイタルの第${m[1]}ハウス・カスプ`],
];
