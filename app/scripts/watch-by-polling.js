// 开发服务器的预加载件:让文件监视改成定时查,并把写到一半的文件压住。
// 只设 CHOKIDAR_USEPOLLING 不够 —— chokidar 3 先按「能不能用 fsevents」定了走系统通知,之后才读这个环境变量,
// 结果仍旧等 fseventsd;它忙不过来就漏报,页面停在新样式配旧代码的一份。这里让 fsevents 取不到,它便改走定时查。
const Module = require('module');
const load = Module._load;
Module._load = function(id, ...rest){
  if (id === 'fsevents') { throw new Error('fsevents 停用:改走定时查'); }
  const out = load.call(this, id, ...rest);
  if (/chokidar/.test(id)) { try { holdHalfWritten(out); } catch (e) { /* 压不住就照旧立刻报 */ } }
  return out;
};

// 写到一半的文件先不报给编译器:页面停在上一份能用的样子,等文件写完整了再换。
// 「写到一半」= 语法没配平,或引的同目录文件还没落盘(拆文件时先写引用、后写被引的那份)。最多压三分钟,之后照报,编译器自己说哪里错。
const fs = require('fs');
const path = require('path');
const HOLD_MS = 180000;
const RECHECK_MS = 700;
let parser;
function parserOf() {
  if (parser === undefined) {
    try { parser = require(require.resolve('@babel/parser', { paths: [process.cwd()] })); } catch (e) { parser = null; }
  }
  return parser;
}
const PLUGINS = ['jsx', 'classProperties', 'optionalChaining', 'nullishCoalescingOperator', 'dynamicImport', 'exportDefaultFrom', 'decorators-legacy'];
const isFile = (p) => { try { return fs.statSync(p).isFile(); } catch (e) { return false; } };
const ENDS = ['', '.js', '.jsx', '.json', '.less', '.css', '/index.js'];
function whole(file, held) {
  let text;
  try { text = fs.readFileSync(file, 'utf8'); } catch (e) { return true; }   // 已删掉:照报
  if (/\.less$/.test(file)) {
    const bare = text.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:])\/\/[^\n]*/g, '$1').replace(/"[^"\n]*"|'[^'\n]*'/g, '');
    return bare.split('{').length === bare.split('}').length;
  }
  const p = parserOf();
  if (!p) { return true; }
  try { p.parse(text, { sourceType: 'module', plugins: PLUGINS }); } catch (e) { return false; }
  const dir = path.dirname(file);
  return (text.match(/^(?:import|export)\b[^'"\n]*?['"](\.{1,2}\/[^'"]+)['"]/gm) || []).every((line) => {
    const to = path.resolve(dir, line.match(/['"]([^'"]+)['"]$/)[1]);
    const hit = ENDS.map((x) => to + x).find(isFile);
    return !!hit && !held.has(hit);
  });
}
function holdHalfWritten(chokidar) {
  const proto = chokidar && chokidar.FSWatcher && chokidar.FSWatcher.prototype;
  if (!proto || !proto.emitWithAll || proto.__holdsHalfWritten) { return; }
  proto.__holdsHalfWritten = true;
  const emit = proto.emitWithAll;
  proto.emitWithAll = function(event, args) {
    const file = args && args[1];
    if ((event !== 'change' && event !== 'add') || !this._readyEmitted || !/[\\/]src[\\/].*\.(?:js|jsx|less)$/.test(`${file}`)) { return emit.call(this, event, args); }
    const held = this.__held || (this.__held = new Map());
    if (held.has(file)) { return undefined; }   // 已在等:写完时报的就是最新的一份
    if (whole(file, held)) { return emit.call(this, event, args); }
    const since = Date.now();
    held.set(file, true);
    const again = () => {
      if (this.closed) { held.delete(file); return; }
      const late = Date.now() - since > HOLD_MS;
      held.delete(file);
      if (!late && !whole(file, held)) { held.set(file, true); setTimeout(again, RECHECK_MS); return; }
      let stats;
      try { stats = fs.statSync(file); } catch (e) { return; }   // 等的时候删掉了:删除另有一报
      emit.call(this, event, [event, file, stats]);
    };
    setTimeout(again, RECHECK_MS);
    return undefined;
  };
}
