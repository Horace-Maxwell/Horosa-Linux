package spacex.astrostudycn.helper;

import java.util.ArrayList;
import java.util.Arrays;
import java.util.List;
import java.util.Map;

import org.junit.Assert;
import org.junit.Test;

/**
 * 六十四卦经文(gua/*.json):引号成对、句尾没有混进来的字、爻题与卦画一致。
 * 只看经文几栏(卦辞 / 爻辞 / 爻象 / 彖 / 象 / 文言);几处改过的字按通行本各锁一条。
 */
public class GuaTextTest {

	private static final String[] FIELDS = { "卦辞", "爻辞", "爻象", "彖", "象", "文言" };

	private static List<String> textsOf(Map<String, Object> gua, String field) {
		Object v = gua.get(field);
		List<String> res = new ArrayList<>();
		if (v instanceof List) {
			for (Object x : (List<?>) v) {
				res.add(String.valueOf(x));
			}
		} else if (v != null) {
			res.add(v.toString());
		}
		return res;
	}

	private static Map<String, Object> gua(String name) {
		Map<String, Object> g = GuaHelper.getGua(name);
		Assert.assertNotNull(name, g);
		return g;
	}

	private static List<Map<String, Object>> all() {
		List<Map<String, Object>> res = new ArrayList<>();
		for (int n = 0; n < 64; n++) {
			res.add(gua(String.format("%6s", Integer.toBinaryString(n)).replace(' ', '0')));
		}
		return res;
	}

	@Test
	public void quotesArePairedAndSentencesEndCleanly() {
		for (Map<String, Object> g : all()) {
			for (String field : FIELDS) {
				for (String t : textsOf(g, field)) {
					String at = g.get("name") + " " + field + ": " + t;
					int depth = 0;
					for (char c : t.toCharArray()) {
						depth += c == '“' ? 1 : c == '”' ? -1 : 0;
						Assert.assertTrue("引号次序 " + at, depth == 0 || depth == 1);
					}
					Assert.assertEquals("引号成对 " + at, 0, depth);
					Assert.assertTrue("句尾 " + at, t.isEmpty() || "。！？”；".indexOf(t.charAt(t.length() - 1)) >= 0);
					Assert.assertTrue("拼字记号 " + at, t.indexOf('<') < 0 && t.indexOf('従') < 0);
				}
			}
		}
	}

	@Test
	public void lineTitlesMatchTheFigure() {
		String[] order = { "初", "二", "三", "四", "五", "上" };
		for (Map<String, Object> g : all()) {
			List<?> yao = (List<?>) g.get("yao");
			List<String> lines = textsOf(g, "爻辞");
			for (int i = 0; i < 6; i++) {
				String num = ((Number) yao.get(i)).intValue() == 1 ? "九" : "六";
				String title = i == 0 || i == 5 ? order[i] + num : num + order[i];
				Assert.assertTrue(g.get("name") + " 第" + (i + 1) + "爻应以「" + title + "」起头: " + lines.get(i), lines.get(i).startsWith(title));
			}
		}
	}

	@Test
	public void correctedReadings() {
		String[][] cases = {
			{ "乾", "彖", "万国咸宁" }, { "蒙", "爻象", "刚柔接也" }, { "讼", "爻辞", "复即命" }, { "豫", "爻象", "盱豫有悔" },
			{ "无妄", "爻辞", "则利有攸往" }, { "大畜", "象", "前言往行" }, { "大过", "爻象", "老妇士夫" }, { "离", "彖", "故亨" },
			{ "家人", "爻辞", "六四，富家" }, { "困", "彖", "困而不失其所" }, { "困", "爻辞", "于臲卼" }, { "井", "爻象", "旧井无禽" },
			{ "归妹", "爻辞", "月几望，吉" }, { "坤", "爻象", "其道穷也" },
		};
		for (String[] c : cases) {
			String joined = String.join("\n", textsOf(gua(c[0]), c[1]));
			Assert.assertTrue(Arrays.toString(c) + " ← " + joined, joined.contains(c[2]));
		}
	}
}
