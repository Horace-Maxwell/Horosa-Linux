// 命盘 / 事盘导出成表格与档案时的栏目名:随界面语言写,四种写法导入时都认(interchangeFormats 的列名表从这里取)。
import { currentScriptMode } from './scriptMode';

// 列序 = 命盘表格的列序
export const CHART_COLUMN_KEYS = ['name', 'gender', 'birth', 'zone', 'lat', 'lon', 'pos', 'tags', 'memo', 'rodden', 'sourceNote'];
export const CASE_COLUMN_KEYS = ['event', 'caseType', 'divTime', 'zone', 'lat', 'lon', 'pos', 'tags', 'memo'];

export const EXPORT_WORDS = {
	hans: { name: '姓名', gender: '性别', birth: '生辰', zone: '时区', lat: '纬度', lon: '经度', pos: '地点', tags: '标签', memo: '备注', rodden: '可信度', sourceNote: '资料出处',
		event: '事件', caseType: '类型', divTime: '起课时间', male: '男', female: '女',
		charts: '命盘档案', cases: '事盘档案', count: '共 {0} 条 · 本文件为人类可读存档，不可回导；数据迁移请用全量备份（zip）或 NDJSON。', unnamed: '(未命名)', cast: '起课', birthRating: '生辰可信度', from: '出处', category: '问事类别', judgment: '当时的断语', judgedAt: '记于', outcome: '结果', when: '应期', journal: '断事日志', sep: '：' },
	hant: { name: '姓名', gender: '性別', birth: '生辰', zone: '時區', lat: '緯度', lon: '經度', pos: '地點', tags: '標籤', memo: '備註', rodden: '可信度', sourceNote: '資料出處',
		event: '事件', caseType: '類型', divTime: '起課時間', male: '男', female: '女',
		charts: '命盤檔案', cases: '事盤檔案', count: '共 {0} 條 · 本檔案為人類可讀存檔，不可匯回；資料遷移請用全量備份（zip）或 NDJSON。', unnamed: '(未命名)', cast: '起課', birthRating: '生辰可信度', from: '出處', category: '問事類別', judgment: '當時的斷語', judgedAt: '記於', outcome: '結果', when: '應期', journal: '斷事日誌', sep: '：' },
	en: { name: 'Name', gender: 'Gender', birth: 'Birth Time', zone: 'Time Zone', lat: 'Latitude', lon: 'Longitude', pos: 'Place', tags: 'Labels', memo: 'Notes', rodden: 'Reliability', sourceNote: 'Source',
		event: 'Event', caseType: 'Type', divTime: 'Casting Time', male: 'Male', female: 'Female',
		charts: 'Chart Records', cases: 'Case Records', count: '{0} records · For reading only; this file cannot be imported. To move your data, use the full backup (zip) or NDJSON.', unnamed: '(Untitled)', cast: 'Cast', birthRating: 'Birth Data Reliability', from: 'source', category: 'Question Category', judgment: 'Judgment at the Time', judgedAt: 'recorded', outcome: 'Outcome', when: 'Timing', journal: 'Judgment Journal', sep: ': ' },
	ja: { name: '氏名', gender: '性別', birth: '生年月日時', zone: 'タイムゾーン', lat: '緯度', lon: '経度', pos: '場所', tags: 'ラベル', memo: 'メモ', rodden: '信頼度', sourceNote: '資料の出典',
		event: '占的', caseType: '種類', divTime: '立課の日時', male: '男性', female: '女性',
		charts: '出生図の記録', cases: '占断の記録', count: '{0} 件 · 閲覧用です。読み込み直すことはできません。データの移行には全体バックアップ（zip）か NDJSON をお使いください。', unnamed: '(名称なし)', cast: '立課', birthRating: '出生データの信頼度', from: '出典', category: '占的の分類', judgment: '当時の判断', judgedAt: '記録', outcome: '結果', when: '応期', journal: '判断ログ', sep: '：' },
};

export const exportWords = (mode = currentScriptMode())=>EXPORT_WORDS[mode] || EXPORT_WORDS.hans;
// 某一栏在四种界面里的写法(去重)
export const exportWordForms = (key)=>Array.from(new Set(Object.keys(EXPORT_WORDS).map((m)=>EXPORT_WORDS[m][key])));
