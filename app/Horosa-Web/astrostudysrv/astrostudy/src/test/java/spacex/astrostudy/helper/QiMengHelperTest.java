package spacex.astrostudy.helper;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertNull;

import org.junit.Test;

/** 奇门年卦的循环表:样本取自原表的首尾与常用年份;一循环内 64 卦各六次。 */
public class QiMengHelperTest {
	@Test
	public void samples() {
		assertEquals("噬嗑", QiMengHelper.getGua(1));
		assertEquals("井", QiMengHelper.getGua(2));
		assertEquals("巽", QiMengHelper.getGua(384));
		assertEquals("噬嗑", QiMengHelper.getGua(385));
		assertEquals("巽", QiMengHelper.getGua(1024));
		assertEquals("震", QiMengHelper.getGua(1600));
		assertEquals("震", QiMengHelper.getGua(1984));
		assertEquals("丰", QiMengHelper.getGua(2000));
		assertEquals("大畜", QiMengHelper.getGua(2026));
		assertEquals("乾", QiMengHelper.getGua(10230));
		assertNull(QiMengHelper.getGua(0));
		assertNull(QiMengHelper.getGua(-1));
	}

	@Test
	public void everyGuaSixTimesInOneCycle() {
		java.util.Map<String, Integer> count = new java.util.HashMap<String, Integer>();
		for(int y = 1; y <= 384; y++) {
			count.merge(QiMengHelper.getGua(y), 1, Integer::sum);
		}
		assertEquals(64, count.size());
		count.values().forEach((n)->assertEquals(6, n.intValue()));
	}
}
