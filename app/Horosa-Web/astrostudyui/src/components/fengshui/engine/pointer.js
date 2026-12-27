// 风水纳气盘引擎 · 指针与键盘:命中标记、光标样式、按下 / 移动 / 抬起、滚轮缩放与平移、快捷键
// 从 fengshuiEngine.js 按职责拆出的 FengShuiEngine 方法:this 仍是 FengShuiEngine 实例,门面里 mixinMethods(FengShuiEngine, …) 原样挂回原型(与写在类里等价)。
// 读源码的检查读「子模块 + 门面」全集(scripts/source-sets.json)。
import { rotatePoint } from '../fengshuiGeom';
import { dialogOpen } from '../../../utils/openDialogs';

const SLOP = 4;        // 按下以后挪动不到这么多像素:还不算拖
const MIN_LINE = 12;   // 画方向的线至少这么长(像素);只点一下没有方向可言

const LINE_MODES = ['drawDoorLine', 'drawStoveFacing', 'drawBaguaNorth'];
const isLine = (mode) => LINE_MODES.indexOf(mode) >= 0;
// 图上的方向(上为 0,顺时针)
const angleOf = (from, to) => {
	const deg = (Math.atan2(to.y - from.y, to.x - from.x) * 180) / Math.PI + 90;
	return deg < 0 ? deg + 360 : deg;
};

export const pointerMethods = {
	getMarkerAtPos(pos) {
		const c = this.getCombinedScale();
		const list = this.currentModeMarkers();
		for (let i = list.length - 1; i >= 0; i -= 1) {
			const m = list[i];
			const box = this.hits && this.hits[m.id];   // 画的时候记下的外形(字多的扣子更宽)
			const dx = Math.abs(m.x * c + this.viewOffset.x - pos.x);
			const dy = Math.abs(m.y * c + this.viewOffset.y - pos.y);
			if (box ? dx <= box.w && dy <= box.h : Math.hypot(dx, dy) <= 14) return m;
		}
		return null;
	},

	// 指针在房屋框的哪里:四角、里面、外面
	rectPartAt(pos) {
		if (!this.rect.active) return '';
		const imgPos = this.screenToImage(pos);
		const center = this.getRectCenter();
		const local = rotatePoint(imgPos, center, -this.rect.rotation);
		const hw = this.rect.w / 2;
		const hh = this.rect.h / 2;
		const dx = local.x - center.x;
		const dy = local.y - center.y;
		const hs = 12 / this.getCombinedScale();
		const near = (a, b) => Math.abs(a - b) < hs;
		if (near(dx, -hw) && near(dy, -hh)) return 'tl';
		if (near(dx, hw) && near(dy, -hh)) return 'tr';
		if (near(dx, hw) && near(dy, hh)) return 'br';
		if (near(dx, -hw) && near(dy, hh)) return 'bl';
		return Math.abs(dx) < hw && Math.abs(dy) < hh ? 'in' : '';
	},

	updateCursorStyle(pos) {
		if (this.mode === 'drawRect' || this.mode === 'placeMarker' || isLine(this.mode)) { this.canvas.style.cursor = 'crosshair'; return; }
		if (this.panMode) { this.canvas.style.cursor = 'grab'; return; }
		if (this.getMarkerAtPos(pos)) { this.canvas.style.cursor = 'grab'; return; }
		this.canvas.style.cursor = { tl: 'nwse-resize', br: 'nwse-resize', tr: 'nesw-resize', bl: 'nesw-resize', in: 'move' }[this.rectPartAt(pos)] || 'grab';
	},

	startPanning(pos) {
		this.stopGlide();
		this.mode = 'panning';
		this.panStart = { x: pos.x, y: pos.y, offsetX: this.viewOffset.x, offsetY: this.viewOffset.y };
		this.canvas.style.cursor = 'grabbing';
	},

	// ── 鼠标事件 ───────────────────────────────────────────────
	_onMouseDown(e) {
		if (!this.imgLoaded || (e.button !== undefined && e.button !== 0)) return;
		const pos = this.getMousePos(e);
		const imgPos = this.screenToImage(pos);
		this.startPoint = pos;
		this.isDragging = true;
		this.dragMoved = false;
		this.draft = null;
		if (this.panMode) { this.startPanning(pos); return; }
		if (this.mode === 'placeMarker') {
			this.addMarkerAt(imgPos);
			this.isDragging = false;
			const placed = this.markers.find((m) => m.id === this.selectedMarkerId);
			// 放灶台后自动进入「画灶口朝向」，免去再点按钮。
			if (placed && this.techMode === 'naqi' && placed.type === 'stove') {
				this.startStoveFacing(placed.id);
				return;
			}
			this.mode = 'none';
			this.canvas.style.cursor = 'default';
			this.setStatus('放好了。拖动它，或按方向键，都能再挪。');
			this.emit();
			return;
		}
		if (this.diskCenterMode === 'custom' && e.shiftKey) {
			this.customCenter = imgPos;
			this.setStatus('盘心换到这里了。');
			this.isDragging = false;
			this.mode = 'none';
			this.refit(true);
			this.pushHistory();
			this.emit();
			return;
		}
		if (this.mode === 'drawRect') {
			this.rect = { x: imgPos.x, y: imgPos.y, w: 0, h: 0, rotation: 0, active: false };
			return;
		}
		if (isLine(this.mode)) return;
		const hit = this.getMarkerAtPos(pos);
		if (hit) {
			this.selectedMarkerId = hit.id;
			this.dragMarkerId = hit.id;
			this.dragFrom = { x: hit.x, y: hit.y };
			this.mode = 'dragMarker';
			this.canvas.style.cursor = 'grabbing';
			this.drawAll();
			this.emit();
			return;
		}
		const part = this.rectPartAt(pos);
		if (part) {
			this.mode = part === 'in' ? 'movingRect' : 'resizingRect';
			this.activeHandle = part === 'in' ? null : part;
			if (part === 'in') this.canvas.style.cursor = 'move';
			this.initialRectState = { ...this.rect };
			return;
		}
		this.startPanning(pos);   // 框外面空着的地方:拖着看图
	},

	_onMouseMove(e) {
		if (!this.imgLoaded) return;
		const pos = this.getMousePos(e);
		if (!this.isDragging) { this.updateCursorStyle(pos); return; }
		if (!this.dragMoved && Math.hypot(pos.x - this.startPoint.x, pos.y - this.startPoint.y) < SLOP) return;
		this.dragMoved = true;
		const c = this.getCombinedScale();
		const deltaX = (pos.x - this.startPoint.x) / c;
		const deltaY = (pos.y - this.startPoint.y) / c;
		if (this.mode === 'panning' && this.panStart) {
			this.moved = true;
			this.viewOffset.x = this.panStart.offsetX + (pos.x - this.panStart.x);
			this.viewOffset.y = this.panStart.offsetY + (pos.y - this.panStart.y);
			this.drawAll();
			return;
		}
		if (this.mode === 'drawRect') { this.rect.w = deltaX; this.rect.h = deltaY; this.drawAll(); return; }
		if (isLine(this.mode)) { this.draft = { from: this.startPoint, to: pos }; this.drawAll(); return; }
		if (this.mode === 'movingRect') {
			this.rect.x = this.initialRectState.x + deltaX;
			this.rect.y = this.initialRectState.y + deltaY;
			this.drawAll();
			return;
		}
		if (this.mode === 'resizingRect') {
			const rad = (-this.initialRectState.rotation * Math.PI) / 180;
			const ldx = deltaX * Math.cos(rad) - deltaY * Math.sin(rad);
			const ldy = deltaX * Math.sin(rad) + deltaY * Math.cos(rad);
			let nx = this.initialRectState.x;
			let ny = this.initialRectState.y;
			let nw = this.initialRectState.w;
			let nh = this.initialRectState.h;
			if (this.activeHandle === 'br') { nw += ldx; nh += ldy; }
			else if (this.activeHandle === 'bl') { nx += ldx; nw -= ldx; nh += ldy; }
			else if (this.activeHandle === 'tr') { ny += ldy; nh -= ldy; nw += ldx; }
			else if (this.activeHandle === 'tl') { nx += ldx; ny += ldy; nw -= ldx; nh -= ldy; }
			// 转过角度的框:对角要钉在原处,框的中心随之移动
			const before = this.initialRectState, o = { x: before.x + before.w / 2, y: before.y + before.h / 2 }, n = { x: nx + nw / 2, y: ny + nh / 2 };
			const at = rotatePoint(n, o, before.rotation || 0);
			this.rect.w = nw; this.rect.h = nh; this.rect.x = at.x - nw / 2; this.rect.y = at.y - nh / 2;
			this.drawAll();
			return;
		}
		if (this.mode === 'dragMarker') {
			const m = this.markers.find((x) => x.id === this.dragMarkerId);
			if (m) {
				// 抓在扣子的边上也不跳:按挪动的距离走,不把中心吸到指针下
				const sp = this.snapPointToRect({ x: this.dragFrom.x + deltaX, y: this.dragFrom.y + deltaY });
				m.x = sp.x; m.y = sp.y;
				this.drawAll();
			}
		}
	},

	_onMouseUp(e) {
		if (!this.imgLoaded || !this.isDragging) return;
		this.isDragging = false;
		const pos = this.getMousePos(e);
		const straighten = () => {
			if (this.rect.w < 0) { this.rect.x += this.rect.w; this.rect.w = Math.abs(this.rect.w); }
			if (this.rect.h < 0) { this.rect.y += this.rect.h; this.rect.h = Math.abs(this.rect.h); }
		};
		if (this.mode === 'panning') { this.mode = 'none'; this.updateCursorStyle(pos); this.drawAll(); return; }
		if (this.mode === 'drawRect') {
			straighten();
			const c = this.getCombinedScale();
			if (this.rect.w < 24 / c || this.rect.h < 24 / c) {   // 只点了一下或画得太小:不算,旧框还在,接着画
				this.rect = this.rectBefore ? { ...this.rectBefore } : { x: 0, y: 0, w: 0, h: 0, rotation: 0, active: false };
				this.setStatus('框太小了，按住往斜对角拖。');
				this.drawAll();
				this.emit();
				return;
			}
			this.rect.active = true;
			this.rectBefore = null;
			this.snapRectToImage();
			this.setStatus('房屋框好了。拖四角改大小，拖中间整个挪。');
			this.mode = 'none';
			this.canvas.style.cursor = 'default';
			this.refit(true);
			this.pushHistory();
			this.emit();
			return;
		}
		if (isLine(this.mode)) {
			this.draft = null;
			if (Math.hypot(pos.x - this.startPoint.x, pos.y - this.startPoint.y) < MIN_LINE) {   // 没拖出方向:不记,工具还在手里
				this.setStatus('要按住拖出一段，才看得出朝哪。');
				this.drawAll();
				this.emit();
				return;
			}
			const deg = angleOf(this.startPoint, pos);
			if (this.mode === 'drawDoorLine') { this.doorImageAngle = deg; this.setStatus('入户门的方向定了。'); }
			else if (this.mode === 'drawBaguaNorth') { this.baguaOrient = deg; this.setStatus('正北定了。'); }
			else {
				const m = this.markers.find((x) => x.id === this.facingMarkerId);
				if (m) m.facingAngle = deg;
				this.facingMarkerId = null;
				this.setStatus('灶口的朝向定了。');
			}
			this.mode = 'none';
			this.canvas.style.cursor = 'default';
			this.refit(true);
			this.pushHistory();
			this.emit();
			return;
		}
		if (this.mode === 'movingRect' || this.mode === 'resizingRect') {
			this.mode = 'none';
			if (this.dragMoved) {
				straighten();
				this.snapRectToImage();
				this.pushHistory();
			} else if (this.selectedMarkerId !== null) { this.selectedMarkerId = null; }   // 点空白处 = 放开选中的标记
		} else if (this.mode === 'dragMarker') {
			this.mode = 'none';
			if (this.dragMoved) this.pushHistory();
		}
		this.drawAll();
		this.updateCursorStyle(pos);
		this.emit();
	},

	// 双指捏合 / Ctrl + 滚轮 = 以指针处为准缩放;图比画面大时双指滑动 = 挪动
	_onWheel(e) {
		if (!this.imgLoaded) return;
		if (e.ctrlKey || e.metaKey) {
			e.preventDefault();
			this.setViewScale(this.viewScale * Math.exp(-Math.max(-60, Math.min(60, e.deltaY)) * 0.01), this.getMousePos(e));
			return;
		}
		if (!this.moved) return;
		e.preventDefault();
		this.stopGlide();
		this.viewOffset = { x: this.viewOffset.x - e.deltaX, y: this.viewOffset.y - e.deltaY };
		this.drawAll();
	},

	handleKey(e) {
		const key = (e.key || '').toLowerCase();
		const isMod = e.metaKey || e.ctrlKey;
		const editing = e.target && (['input', 'textarea'].includes((e.target.tagName || '').toLowerCase()) || e.target.isContentEditable);
		if (isMod && key === 'z' && !e.shiftKey) { if (!editing) { e.preventDefault(); this.undo(); } return; }
		if (isMod && (key === 'y' || (key === 'z' && e.shiftKey))) { if (!editing) { e.preventDefault(); this.redo(); } return; }
		const free = !isMod && !editing && this.selectedMarkerId != null && !dialogOpen() && (!e.target || !e.target.closest || !e.target.closest('.ant-select, .ant-slider, [role="tablist"], [role="radiogroup"], .ant-radio-group, .ant-modal, .ant-popover, .ant-dropdown'));
		// 选中了点位:方向键挪动(按住 Shift = 细调);焦点在别的控件上时不抢(那里的方向键有自己的用处)
		const DIR = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
		if (DIR && free) {
			e.preventDefault();
			this.nudgeMarker(this.selectedMarkerId, DIR[0], DIR[1], e.shiftKey);
			return;
		}
		if ((e.key === 'Delete' || e.key === 'Backspace') && free) { e.preventDefault(); this.deleteMarker(this.selectedMarkerId); return; }
		if (e.key === 'Escape' && !dialogOpen()) {
			if (this.mode !== 'none') { this.cancelTool(); } else if (this.selectedMarkerId != null) { this.selectMarker(null); }
		}
	},
};
