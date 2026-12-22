package spacex.astrostudy.helper;

import boundless.io.FileUtility;

/** 奇门年卦:表的第 n 行是公元 n 年的卦名。 */
public class QiMengHelper {
	private static final String[] YearGua = FileUtility.getStringFromClassPath("qimeng/year_gua.txt").split("\n");

	/** 表外的年份(含公元前)返回 null。 */
	public static String getGua(int year) {
		return year > 0 && year <= YearGua.length ? YearGua[year - 1] : null;
	}
}
