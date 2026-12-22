package spacex.astrostudy.helper;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertNull;

import java.util.HashSet;
import java.util.Set;

import org.junit.Test;

public class QiMengHelperTest {

	@Test
	public void coversEveryYearOfTheTable() {
		Set<String> names = new HashSet<String>();
		for(int year = 1; year <= 10230; year++) {
			names.add(QiMengHelper.getGua(year));
		}
		assertEquals(64, names.size());
		assertEquals("噬嗑", QiMengHelper.getGua(1));
		assertEquals("震", QiMengHelper.getGua(1984));
		assertEquals("大畜", QiMengHelper.getGua(2026));
	}

	@Test
	public void hasNothingOutsideTheTable() {
		assertNull(QiMengHelper.getGua(0));
		assertNull(QiMengHelper.getGua(-1));
		assertNull(QiMengHelper.getGua(10231));
	}
}
