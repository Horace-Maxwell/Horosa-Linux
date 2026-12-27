package spacex.astrostudycn.model;

import org.junit.Assert;
import org.junit.Test;

import spacex.astrostudy.helper.BaZiHelper;

/** 八字反查:四柱倒推日期,起点前几天刚过去的那一轮也要找得到。 */
public class InverseBaziTest {
	@Test
	public void findsTheDayJustBeforeTheSearchStart() {
		String[] dates = BaZiHelper.getBirthes(1520, true, 2, "癸酉", "戊午", "癸亥", "丙辰");
		Assert.assertNotNull(dates[0]);
		Assert.assertTrue(dates[0], dates[0].startsWith("1513-05-29"));
		Assert.assertTrue(dates[1], dates[1].startsWith("1453-"));
	}

	@Test
	public void roundTripsOrdinaryDates() {
		String[] dates = BaZiHelper.getBirthes(2030, true, 1, "丙午", "庚子", "庚午", "丙戌");
		Assert.assertNotNull(dates[0]);
		Assert.assertTrue(dates[0], dates[0].startsWith("2026-12-22"));
	}
}
