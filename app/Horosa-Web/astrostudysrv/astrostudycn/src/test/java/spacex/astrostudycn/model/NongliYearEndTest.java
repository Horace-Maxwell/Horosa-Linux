package spacex.astrostudycn.model;

import org.junit.Assert;
import org.junit.Test;

import spacex.astrostudy.constants.PhaseType;
import spacex.astrostudy.helper.NongliHelper;
import spacex.astrostudy.model.NongLi;
import spacex.astrostudycn.constants.TimeZiAlg;

/**
 * 月底、年底的农历。需本地 Python 计算服务(127.0.0.1:8899)在线。
 * ① 三十日深夜往后看一天时不能把真太阳时再换算一次:偏东的地方不到零点就被推成下月初一(除夕夜变成正月初一)。
 * ② 远古年份的一月上旬早于本年朔日表的第一格:接上一年的表,不许落空或数出三十以上的日。
 * ③ 远古年份的节气时刻逐节逼近:起运岁数不会是负数,也不会大过十一岁。
 */
public class NongliYearEndTest {

	@Test
	public void lateNightOfThirtiethEastOfTheMeridianStaysOnTheThirtieth() {
		NongLi a = NongliHelper.getNongLi(1, "1985-05-19 23:20:00", "+08:00", "126e32", false);
		Assert.assertEquals("三月", a.month);
		Assert.assertEquals(30, a.dayInt);
		NongLi b = NongliHelper.getNongLi(1, "2024-02-09 23:20:00", "+08:00", "130e00", false);
		Assert.assertEquals("腊月", b.month);
		Assert.assertEquals(30, b.dayInt);
		Assert.assertEquals("癸卯", b.year);
	}

	@Test
	public void earlyJanuaryOfRemoteYearsUsesThePreviousTable() {
		NongLi n = NongliHelper.getNongLi(-1, "-4000-01-10 12:00:00", "+08:00", "120e00", false, true);
		Assert.assertEquals(24, n.dayInt);
	}

	@Test
	public void firstLuckAgeInRemoteYearsIsPlausible() throws Exception {
		for(int day : new int[] {5, 12, 20, 28}) {
			BaZiDirect bz = new BaZiDirect(-1, String.format("-1500-12-%02d 10:23:00", day), "+08:00", "120e00", "31n14",
					TimeZiAlg.DirectTime, false, "日", false, false, true, true);
			bz.calculate(PhaseType.HuoTu);
			int age = bz.direction[0].age;
			Assert.assertTrue("12-" + day + " 起运 " + age, age >= 0 && age <= 11);
		}
	}
}
