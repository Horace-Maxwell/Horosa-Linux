package spacex.astrostudycn.helper;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertNotNull;

import java.util.Map;

import org.junit.Test;

import spacex.astrostudy.helper.QiMengHelper;

/** 奇门年卦的 64 个卦名都查得到卦画与卦义(农历页按卦名取)。 */
public class YearGuaDescTest {
	@Test
	public void everyYearGuaHasDescription() {
		for(int y = 1; y <= 384; y++) {
			String name = QiMengHelper.getGua(y);
			Map<String, Object> gua = GuaHelper.getGua(name);
			assertNotNull(name, gua);
			assertEquals(name, gua.get("name"));
			assertNotNull(name, gua.get("desc"));
			assertNotNull(name, gua.get("yao"));
		}
		assertEquals("离", GuaHelper.getGua("离离").get("name"));
	}
}
