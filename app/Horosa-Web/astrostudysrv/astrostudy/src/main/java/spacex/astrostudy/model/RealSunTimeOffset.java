package spacex.astrostudy.model;

import boundless.utility.ConvertUtility;
import boundless.utility.DateTimeUtility;
import boundless.utility.PositionUtility;
import boundless.utility.StringUtility;

/**
 * 真太阳时偏移(秒) = 经度时差 + 均时差。
 *
 * 均时差:太阳视黄经用行星级数算(系数表 SunSeries 由前端 scripts/gen-sun-series.js 从排历库抽出),加章动、光行差,
 * 化成赤经后与平太阳相减;与前端本地引擎 baziLunarLocal.equationOfTime、Python realsuntime.py 同式同值。
 * 与星历表逐点比:1700–2050 年差不到 0.06 秒,公元前 500 – 公元 2500 年差不到 0.4 秒,公元前 4000 – 公元 3000 年差不到 1.3 秒。
 * 输入取完整出生日时(含时区)。
 */
public class RealSunTimeOffset {

	private static final double RAD = Math.PI / 180.0;
	private static final double SEC_PER_RAD = 180.0 * 3600.0 / Math.PI;
	private static final double FROM = -54786.5;	// 1850 年
	private static final double TO = 18262.5;	// 2050 年
	private static final double SEAM_FROM = seam(FROM);
	private static final double SEAM_TO = seam(TO);

	private static double deltaTExt(double year) {
		double c = (year - 1820.0) / 100.0;
		return -20.0 + 31.0 * c * c;
	}

	/** 历书时 − 世界时(日);d = 自 2000 年正午起的日数。 */
	private static double deltaTDays(double d) {
		double[] tab = SunSeries.DELTA_T;
		double y = d / 365.2425 + 2000.0;
		double y0 = tab[tab.length - 2];
		double t0 = tab[tab.length - 1];
		if(y >= y0) {
			double sec = y > y0 + 100 ? deltaTExt(y) : deltaTExt(y) - (deltaTExt(y0) - t0) * (y0 + 100 - y) / 100.0;
			return sec / 86400.0;
		}
		int i = 0;
		while(y >= tab[i + 5]) {
			i += 5;
		}
		double t1 = (y - tab[i]) / (tab[i + 5] - tab[i]) * 10.0;
		return (tab[i + 1] + tab[i + 2] * t1 + tab[i + 3] * t1 * t1 + tab[i + 4] * t1 * t1 * t1) / 86400.0;
	}

	/** 地球日心黄经(弧度);tc = 历书时儒略世纪。 */
	private static double earthLon(double tc) {
		double t = tc / 10.0;
		double v = 0;
		double tn = 1;
		for(double[] row : SunSeries.LON) {
			double c = 0;
			for(int j = 0; j < row.length; j += 3) {
				c += row[j] * Math.cos(row[j + 1] + t * row[j + 2]);
			}
			v += c * tn;
			tn *= t;
		}
		return v / SunSeries.SCALE + (-0.0728 - 2.7702 * t - 1.1019 * t * t - 0.0996 * t * t * t) / SEC_PER_RAD;
	}

	/** 平太阳赤经(度),按世界时走(恒星时的定义式):近两百年用。 */
	private static double meanSunNear(double ut) {
		return 280.46061837 + 36000.770053608 * ut + 0.000387933 * ut * ut - ut * ut * ut / 38710000.0;
	}

	/** 平太阳赤经(度),按历书时走:更早更晚用 —— 平太阳时要一直跟着太阳,不能把地球自转变慢的那几小时算进去。 */
	private static double meanSunFar(double t) {
		return 280.46073853 + 36000.76982779 * t + 0.0003032028 * t * t + t * t * t / 49931000.0
			- t * t * t * t / 153000000.0 - t * t * t * t * t / 200000000000.0;
	}

	private static double seam(double d) {
		return meanSunNear(d / 36525.0) - meanSunFar((d + deltaTDays(d)) / 36525.0);
	}

	/** 均时差(分钟,视−平,正=真太阳快);jd = UT 儒略日。 */
	public static double equationOfTimeMinutes(double jd) {
		double d = jd - 2451545.0;
		double t = (d + deltaTDays(d)) / 36525.0;
		double node = (125.04452 - 1934.136261 * t) * RAD;
		double sun = (280.4665 + 36000.7698 * t) * RAD;
		double moon = (218.3165 + 481267.8813 * t) * RAD;
		double dPsi = (-17.20 * Math.sin(node) - 1.32 * Math.sin(2 * sun) - 0.23 * Math.sin(2 * moon) + 0.21 * Math.sin(2 * node)) / 3600.0;
		double dEps = (9.20 * Math.cos(node) + 0.57 * Math.cos(2 * sun) + 0.10 * Math.cos(2 * moon) - 0.09 * Math.cos(2 * node)) / 3600.0;
		double eps = (23.4392911 - (46.8150 * t + 0.00059 * t * t - 0.001813 * t * t * t) / 3600.0 + dEps) * RAD;
		double e = 0.016708634 - 0.000042037 * t - 0.0000001267 * t * t;
		double aberration = -20.49552 * (1.0 + e * Math.cos(-0.043126 + 628.301955 * t - 0.000002732 * t * t)) / SEC_PER_RAD;
		double lon = earthLon(t) + Math.PI + dPsi * RAD + aberration;
		double ra = Math.atan2(Math.cos(eps) * Math.sin(lon), Math.cos(lon)) / RAD;
		double mean = d > FROM && d < TO ? meanSunNear(d / 36525.0) : meanSunFar(t) + (d < 0 ? SEAM_FROM : SEAM_TO);
		double deg = mean + dPsi * Math.cos(eps) - ra;
		return (((deg + 180.0) % 360.0 + 360.0) % 360.0 - 180.0) * 4.0;	// 度 → 分钟(1° = 4 min)
	}

	/** 时区 "±HH:MM" → 基准经度(度);分钟段一并折算(+05:30 → 82.5°,旧实现只取小时 → 印度真太阳时差半小时)。 */
	public static double getBaseLonByZone(String zone) {
		if(zone == null || zone.length() < 2) {
			return 0;
		}
		String sym = zone.substring(0, 1);
		String rest = zone.substring(1);
		String[] hm = StringUtility.splitString(rest, ':');
		int h = hm.length > 0 ? ConvertUtility.getValueAsInt(hm[0]) : 0;
		int m = hm.length > 1 ? ConvertUtility.getValueAsInt(hm[1]) : 0;
		double lon = (h + m / 60.0) * 15.0;
		if(sym.equals("-")) {
			return -lon;
		}
		return lon;
	}

	/** 经度时差(秒,仅经度,不含均时差)= 平太阳时偏移。 */
	public static int getMeanSolarOffset(String zone, String lon) {
		double baseLon = getBaseLonByZone(zone);
		double gpsLon = PositionUtility.convertLonStrToDegree(lon);
		return (int) Math.round((gpsLon - baseLon) * 240.0);
	}

	/** 真太阳时偏移(秒)= 经度时差 + 均时差;jdUt 为出生时刻的 UT 儒略日。 */
	public static int getOffset(double jdUt, double gpsLon, double baseLon) {
		double lonTmDelta = (gpsLon - baseLon) * 240.0;
		double eotSeconds = equationOfTimeMinutes(jdUt) * 60.0;
		return (int) Math.round(lonTmDelta + eotSeconds);
	}

	/** birth = "yyyy-MM-dd[ HH:mm[:ss]]"(负年份 "-0500-..." 允许),zone = "±HH:MM",lon = 经度串(119e19 / 120.5)。 */
	public static int getOffsetByDate(String birth, String zone, String lon) {
		double jdUt = DateTimeUtility.getDateNum(birth, zone);
		double baseLon = getBaseLonByZone(zone);
		double gpsLon = PositionUtility.convertLonStrToDegree(lon);
		return getOffset(jdUt, gpsLon, baseLon);
	}

}
