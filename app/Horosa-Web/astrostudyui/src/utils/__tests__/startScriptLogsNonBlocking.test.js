// 起停脚本的启动日志不拖住启动:记账本不等 perl、同一秒的诊断行只取一次时间;关掉(HOROSA_LEDGER_ASYNC=0)回逐行同步。
// 两种走法写出来的账本段 / 附加字段 / 诊断行必须相同。只数次数,不比快慢:假 perl 等到放行才干活,机器忙时也不会抢在前面。
const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawnSync } = require('child_process');

const SCRIPT = path.resolve(__dirname, '../../../../start_horosa_local.sh');
const src = fs.readFileSync(SCRIPT, 'utf8');
const between = (a, b)=>{ const i = src.indexOf(a); const j = src.indexOf(b, i); expect(i).toBeGreaterThan(0); expect(j).toBeGreaterThan(i); return src.slice(i, j); };

function runWith(asyncFlag){
	const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'horosa-startlog-'));
	// 假 perl / date:先记一笔「被叫到」;不等的走法里 perl 要等到放行文件出现才真的干活(最多等 5 秒,免得脚本真在等时死锁)
	// —— 脚本若在等它,回来时「做完」的笔数就对不上零。逐行同步的走法不设放行,perl 直接干活
	fs.writeFileSync(path.join(dir, 'perl'), `#!/bin/bash\necho x >> "${dir}/perl.begin"\nif [ -f "${dir}/slow" ]; then n=0; while [ ! -f "${dir}/go" ] && [ $n -lt 100 ]; do sleep 0.05; n=$((n+1)); done; fi\n/usr/bin/perl "$@"\necho x >> "${dir}/perl.done"\n`, { mode: 0o755 });
	fs.writeFileSync(path.join(dir, 'date'), `#!/bin/bash\necho x >> "${dir}/date.calls"\n/bin/date "$@"\n`, { mode: 0o755 });
	const body = `set -euo pipefail
PATH="${dir}:$PATH"; unset EPOCHREALTIME; LOG_DIR="${dir}"; RUN_TAG=run1; DIAG_FILE="${dir}/diag"
HOROSA_LEDGER_FILE="${dir}/ledger"; HOROSA_LEDGER_ASYNC=${asyncFlag}
${between('LEDGER_ASYNC="${HOROSA_LEDGER_ASYNC:-1}"', 'diag_tail() {')}
${between('STARTUP_LEDGER="${HOROSA_STARTUP_LEDGER:-1}"', 'ledger_log sh.begin')}
[ "\${HOROSA_LEDGER_ASYNC}" = "0" ] || touch "${dir}/slow"; : > "${dir}/perl.done"
SECONDS=0
for i in 1 2 3 4 5; do ledger_log "sh.seg$i"; diag_log "line $i"; done
ledger_log sh.extra '{"exploded":1,"note":"a b"}'
wc -l < "${dir}/perl.done" | tr -d ' ' > "${dir}/done_on_return"; echo "$SECONDS" > "${dir}/seconds"
touch "${dir}/go"
wait
`;
	const r = spawnSync('/bin/bash', ['-c', body], { encoding: 'utf8' });
	const read = (f)=>{ try{ return fs.readFileSync(path.join(dir, f), 'utf8'); }catch(e){ return ''; } };
	const out = {
		status: r.status, stderr: r.stderr,
		rows: read('ledger').trim().split('\n').map((l)=>JSON.parse(l)),
		diag: read('diag').trim().split('\n'),
		dateCalls: read('date.calls').split('\n').filter(Boolean).length,
		doneOnReturn: Number(read('done_on_return').trim()),
		seconds: Number(read('seconds').trim()),
	};
	fs.readdirSync(dir).forEach((f)=>fs.unlinkSync(path.join(dir, f)));
	fs.rmdirSync(dir);
	return out;
}
const shape = (o)=>({
	rows: o.rows.map(({ t_ms, pid, ...rest })=>{ expect(Number.isInteger(t_ms) && t_ms >= 0 && Number.isInteger(pid)).toBe(true); return JSON.stringify(rest); }).sort(),
	diag: o.diag.map((l)=>{ expect(l).toMatch(/^\[\d{4}-\d\d-\d\d \d\d:\d\d:\d\d\] \[start_horosa_local\] line \d$/); return l.replace(/^\[[^\]]+\]/, ''); }),
});

(process.platform === 'darwin' ? describe : describe.skip)('起停脚本的启动日志', ()=>{
	test('缺省:六条账本记完时一个 perl 都还没做完(脚本没在等);同一秒的诊断行只取一次时间', ()=>{
		const on = runWith('1');
		expect(on.stderr).toBe('');
		expect(on.status).toBe(0);
		expect(on.rows).toHaveLength(6);
		expect(on.doneOnReturn).toBe(0);
		expect(on.dateCalls).toBeLessThanOrEqual(on.seconds + 2);   // 同一秒只取一次;每跨一秒至多再取一次
		const off = runWith('0');
		expect(off.status).toBe(0);
		expect(off.doneOnReturn).toBe(6);              // 对照:逐行同步时每条都等到做完
		expect(off.dateCalls).toBe(5);
		expect(shape(on)).toEqual(shape(off));
	});
	test('账本仍能整体关掉', ()=>{
		expect(src).toMatch(/ledger_log\(\) \{[\s\S]{0,120}\[ "\$\{STARTUP_LEDGER\}" = "1" \] \|\| return 0/);
	});
});
