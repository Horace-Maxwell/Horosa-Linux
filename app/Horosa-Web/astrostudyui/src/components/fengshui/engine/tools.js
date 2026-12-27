// 风水纳气盘引擎 · 操作与设置:载入户型图、画框 / 画门 / 放标记、清除与选择、各项角度 / 透明度 / 比例 / 模式 / 皮肤 / 朝向设置、平移与吸附开关、加标记
// 从 fengshuiEngine.js 按职责拆出的 FengShuiEngine 方法:this 仍是 FengShuiEngine 实例,门面里 mixinMethods(FengShuiEngine, …) 原样挂回原型(与写在类里等价)。
// 读源码的检查读「子模块 + 门面」全集(scripts/source-sets.json)。
import { normalizeDeg } from '../fengshuiGeom';
import { MARKER_TYPES, BAGUA_MARKER_TYPES, DISK_SKINS } from './constants';

export const toolMethods = {
	// ── 控件动作（React 调用）──────────────────────────────────
	// 回 Promise:'' = 放上了;否则是没成的原因('heic' / 'type' / 'broken' / 'stale' = 期间又换了一张)
	loadImageFile(file) {
		if (!file) return Promise.resolve('type');
		const name = `${file.name || ''}`, type = `${file.type || ''}`.toLowerCase();
		const heic = /hei[cf]/.test(type) || /\.hei[cf]$/i.test(name);   // 新系统能直接解,解不开再说换格式
		if (type && type.indexOf('image/') !== 0) return Promise.resolve('type');
		const seq = (this.loadSeq || 0) + 1;
		this.loadSeq = seq;
		const stale = () => seq !== this.loadSeq;
		return new Promise((resolve) => {
			const reader = new FileReader();
			reader.onerror = () => resolve(stale() ? 'stale' : 'broken');
			reader.onload = (event) => { this.useImage(event.target.result, { name, stale }).then((why) => resolve(why === 'broken' && heic ? 'heic' : why)); };
			reader.readAsDataURL(file);
		});
	},

	// 换上一张图。旧图一直画着,新图解出来再换;frame = 图上已知的房屋框(空白方格用),没有就进入「框房屋」
	useImage(src, { name = '', stale = () => false, frame = null } = {}) {
		return new Promise((resolve) => {
			const img = new Image();
			img.onerror = () => resolve(stale() ? 'stale' : 'broken');
			img.onload = () => {
				if (stale()) { resolve('stale'); return; }
				if (!(img.width > 0 && img.height > 0)) { resolve('broken'); return; }
				if (this.imgLoaded && this.markers.length) {   // 换图:标记按新图的大小带过去;练手方格上放的不带
					const kx = img.width / this.img.width, ky = img.height / this.img.height;
					this.markers = this.planBlank ? [] : this.markers.map((m) => ({ ...m, x: m.x * kx, y: m.y * ky }));
					if (!this.markers.length) this.selectedMarkerId = null;
				}
				this.img = img;
				this.imgLoaded = true;
				this.planName = name;
				this.planBlank = !!frame;
				this.rect = frame ? { rotation: 0, ...frame, active: true } : { x: 0, y: 0, w: 0, h: 0, rotation: 0, active: false };
				this.rectBefore = null;
				this.customCenter = null;
				this.moved = false;
				this.mode = 'none';
				this.resize();
				if (frame) this.setStatus('方格已经铺好，外墙也框好了。'); else this.startDrawRect();
				this.initHistory();
				this.emit();
				resolve('');
			};
			img.src = src;
		});
	},

	// 框房屋:旧框先留着,新框画成了才换;Esc 或画得太小就回到旧框
	startDrawRect() {
		if (!this.imgLoaded) return;
		if (this.mode !== 'drawRect') this.rectBefore = this.rect.active ? { ...this.rect } : null;
		this.mode = 'drawRect';
		this.draft = null;
		this.canvas.style.cursor = 'crosshair';
		this.setStatus('');
		this.drawAll();
		this.emit();
	},

	// 放下手里的工具
	cancelTool() {
		if (this.mode === 'drawRect' && this.rectBefore) this.rect = { ...this.rectBefore };
		else if (this.mode === 'drawRect' && !this.rect.active) this.rect = { x: 0, y: 0, w: 0, h: 0, rotation: 0, active: false };
		this.rectBefore = null;
		this.mode = 'none';
		this.isDragging = false;
		this.draft = null;
		this.facingMarkerId = null;
		this.canvas.style.cursor = this.panMode ? 'grab' : 'default';
		this.setStatus('');
		this.drawAll();
		this.emit();
	},

	// 换到别的工具:框房屋没画完就作罢,回到旧框
	leaveRect() {
		if (this.mode === 'drawRect') this.cancelTool();
		this.draft = null;
	},

	startDrawDoor() {
		if (!this.imgLoaded) return;
		this.leaveRect();
		this.mode = 'drawDoorLine';
		this.canvas.style.cursor = 'crosshair';
		this.setStatus('');
		this.emit();
	},

	startPlaceMarker() {
		if (!this.imgLoaded) return;
		this.leaveRect();
		this.mode = 'placeMarker';
		this.canvas.style.cursor = 'crosshair';
		this.setStatus('');
		this.emit();
	},

	resetRect() {
		this.rect = { x: 0, y: 0, w: 0, h: 0, rotation: 0, active: false };
		this.rectBefore = null;
		this.mode = 'none';
		this.canvas.style.cursor = 'default';
		this.setStatus('房屋框已去掉。');
		this.refit(true);
		this.pushHistory();
		this.emit();
	},

	clearMarkers() {
		this.markers = this.markers.filter((m) => (m.mode || 'naqi') !== this.techMode);
		this.selectedMarkerId = null;
		this.setStatus('标记都已去掉。');
		this.drawAll();
		this.pushHistory();
		this.emit();
	},

	// ── 不用在画布上拖的等价操作(键盘 / 按钮 / AI 都走这里)────────
	frameWholeImage() {
		if (!this.imgLoaded) return;
		this.rect = { x: 0, y: 0, w: this.img.width, h: this.img.height, rotation: 0, active: true };
		this.rectBefore = null;
		this.mode = 'none';
		this.canvas.style.cursor = 'default';
		this.setStatus('整张图都当作房屋。');
		this.refit(true);
		this.pushHistory();
		this.emit();
	},

	// 当前选的标记类型直接放在房屋框正中,再用方向键 / 按钮挪到位
	placeMarkerAtCenter() {
		if (!this.imgLoaded) return;
		const at = this.rect.active ? this.getRectCenter() : { x: this.img.width / 2, y: this.img.height / 2 };
		this.mode = 'none';
		this.canvas.style.cursor = 'default';
		this.addMarkerAt(at);
		this.setStatus('已放在正中，用方向键或右边的箭头挪到位。');
		this.emit();
	},

	// 从标记栏拖到图上:放在松手的地方
	dropMarker(type, evt) {
		if (!this.imgLoaded) return;
		this.leaveRect();
		this.markerType = type;
		this.mode = 'none';
		this.canvas.style.cursor = 'default';
		const at = this.screenToImage(this.getMousePos(evt));
		this.addMarkerAt({ x: Math.min(this.img.width, Math.max(0, at.x)), y: Math.min(this.img.height, Math.max(0, at.y)) });
		const placed = this.markers.find((m) => m.id === this.selectedMarkerId);
		if (placed && placed.type === 'stove') { this.startStoveFacing(placed.id); return; }
		this.setStatus('放好了。拖动它，或按方向键，都能再挪。');
		this.emit();
	},

	// dx / dy:往右、往下各几格;一格 = 房屋框(没框时整张图)宽高的 1/40,fine = 1/200
	nudgeMarker(id, dx, dy, fine) {
		const m = this.markers.find((x) => x.id === id);
		if (!m || !this.imgLoaded) return;
		const step = fine ? 1 / 200 : 1 / 40;
		const w = this.rect.active ? this.rect.w : this.img.width;
		const h = this.rect.active ? this.rect.h : this.img.height;
		m.x = Math.min(this.img.width, Math.max(0, m.x + dx * step * w));
		m.y = Math.min(this.img.height, Math.max(0, m.y + dy * step * h));
		this.drawAll();
		this.scheduleHistoryPush();
		this.emit();
	},

	deleteMarker(id) {
		this.markers = this.markers.filter((m) => m.id !== id);
		if (this.selectedMarkerId === id) this.selectedMarkerId = null;
		this.drawAll();
		this.pushHistory();
		this.emit();
	},

	selectMarker(id) {
		this.selectedMarkerId = id;
		this.drawAll();
		this.emit();
	},

	setFilter(f) { this.currentFilter = f; this.emit(); },

	setMarkerType(id) { this.markerType = id; this.emit(); },

	// 角度框无 0–360 限制:越界(如 -400)只补一次 360 后仍为负,落宫判据把负余角判为北。三处一律归一到 [0,360)。
	setUnitAngle(v) {
		this.unitAzimuth = v === '' || v === null || Number.isNaN(parseFloat(v)) ? null : normalizeDeg(parseFloat(v));
		this.refit(true);
		this.scheduleHistoryPush();
		this.emit();
	},

	setDoorAngle(v) {
		this.doorImageAngle = v === '' || v === null || Number.isNaN(parseFloat(v)) ? null : normalizeDeg(parseFloat(v));
		this.refit(true);
		this.scheduleHistoryPush();
		this.emit();
	},

	setOpacity(v) { this.globalAlpha = parseFloat(v); this.drawAll(); this.scheduleHistoryPush(); this.emit(); },

	setDiskScale(v) { this.diskScale = Math.max(1, parseFloat(v)); this.refit(false); this.scheduleHistoryPush(); this.emit(); },

	setRectRotation(v) { this.rect.rotation = parseFloat(v) || 0; this.refit(false); this.scheduleHistoryPush(); this.emit(); },

	setDiskCenterMode(m) {
		this.diskCenterMode = m;
		this.drawAll();
		this.pushHistory();
		this.emit();
	},

	setPeriodMode(m) { this.periodMode = m; this.drawAll(); this.pushHistory(); this.emit(); },

	// ── 模式 / 罗盘皮肤 / 灶口朝向 / 成员（P0 骨架 + 八卦）─────────
	setTechMode(m) {
		if (m !== 'naqi' && m !== 'bagua') return;
		this.techMode = m;
		this.markerType = (m === 'bagua' ? BAGUA_MARKER_TYPES : MARKER_TYPES)[0].id;
		if (this.mode === 'placeMarker' || this.mode === 'drawStoveFacing' || this.mode === 'drawBaguaNorth' || this.mode === 'drawDoorLine') { this.mode = 'none'; this.draft = null; this.canvas.style.cursor = 'default'; }
		this.selectedMarkerId = null;
		this.refit(false);
		this.pushHistory();
		this.emit();
	},

	setDiskSkin(key) {
		this.diskSkin = key;
		const skin = DISK_SKINS.find((s) => s.key === key);
		if (skin && skin.src && !this.skinImages[skin.src]) {
			const img = new Image();
			img.onload = () => { this.refit(true); this.emit(); };
			img.src = skin.src;
			this.skinImages[skin.src] = img;
		}
		this.refit(true);
		this.emit();
	},

	startStoveFacing(markerId) {
		if (!this.imgLoaded) return;
		const m = this.markers.find((x) => x.id === markerId && x.type === 'stove');
		if (!m) return;
		this.leaveRect();
		this.facingMarkerId = markerId;
		this.selectedMarkerId = markerId;
		this.mode = 'drawStoveFacing';
		this.canvas.style.cursor = 'crosshair';
		this.setStatus('');
		this.emit();
	},

	// 八卦阳宅：单一「正北方向(度)」。
	setBaguaOrient(v) {
		this.baguaOrient = v === '' || v === null || v === undefined || Number.isNaN(parseFloat(v)) ? null : normalizeDeg(parseFloat(v));
		this.refit(true);
		this.scheduleHistoryPush();
		this.emit();
	},

	startBaguaNorth() {
		if (!this.imgLoaded) return;
		this.leaveRect();
		this.mode = 'drawBaguaNorth';
		this.canvas.style.cursor = 'crosshair';
		this.setStatus('');
		this.emit();
	},

	togglePan() {
		this.panMode = !this.panMode;
		this.canvas.style.cursor = this.panMode ? 'grab' : 'default';
		this.emit();
	},

	toggleSnap() { this.snapEnabled = !this.snapEnabled; this.emit(); },

	addMarkerAt(pos) {
		const bagua = this.techMode === 'bagua';
		const pool = bagua ? BAGUA_MARKER_TYPES : MARKER_TYPES;
		const type = pool.find((t) => t.id === this.markerType) || pool[0];
		if (!type) return;
		const sp = this.snapPointToRect(pos);
		const marker = bagua
			? { id: this.markerIdSeed++, mode: 'bagua', type: type.id, label: type.label, short: type.short, kind: type.kind, role: type.role || null, benmingGua: type.benmingGua || null, feature: type.feature || null, color: type.color, x: sp.x, y: sp.y }
			: { id: this.markerIdSeed++, mode: 'naqi', type: type.id, label: type.label, short: type.short, category: type.category, color: type.color, x: sp.x, y: sp.y };
		this.markers.push(marker);
		this.selectedMarkerId = marker.id;
		this.drawAll();
		this.pushHistory();
		this.emit();
	},

	// 当前模式的标记（旧存档无 mode 视为 naqi，保后向兼容）。
	currentModeMarkers() {
		return this.markers.filter((m) => (m.mode || 'naqi') === this.techMode);
	},

	// 纳气标记(不随 techMode):纳气快照 / vm.summary 专用。
	naqiMarkers() {
		return this.markers.filter((m) => (m.mode || 'naqi') === 'naqi');
	},
};
