// 天文馆 · 着色器(WebGL2)。整个天空都是「方向」:先转到地平坐标、加大气折射,再按立体投影落到屏幕。
// 立体投影:画面任何地方的圆仍是圆,视场从 0.005 度到 200 多度同一条公式。

// 投影公用段。u_proj = (1/横向比例, 1/纵向比例, 是否天球外观, 折射开关)
const PROJECT = `
uniform mat3 u_enu;
uniform mat3 u_view;
uniform vec4 u_proj;
const float DEG = 57.29577951308232;
float refraction(float h){
	float a = max(h, -1.0);
	float r = 1.02 / tan((a + 10.3 / (a + 5.11)) / DEG) / 60.0 * (283.0 / 288.0);
	return h < -1.0 ? r * clamp((h + 6.0) / 5.0, 0.0, 1.0) : max(0.0, r);
}
vec3 bend(vec3 v){
	if(u_proj.w < 0.5){ return v; }
	float up = clamp(v.z, -1.0, 1.0);
	float h = asin(up);
	float r = refraction(h * DEG) / DEG;
	float c = cos(h);
	float k = c > 1e-6 ? cos(h + r) / c : 1.0;
	return vec3(v.xy * k, sin(h + r));
}
vec4 project(vec3 dir){
	vec3 e = bend(u_enu * dir);
	vec3 v = u_view * e;
	if(u_proj.z > 0.5){ return vec4(-v.x * u_proj.x, v.y * u_proj.y, v.z, v.z > 0.0 ? 1.0 : 0.16); }
	float k = 1.0 / max(1.0 + v.z, 1e-4);
	return vec4(v.x * k * u_proj.x, v.y * k * u_proj.y, v.z, 1.0);
}
`;

// 屏幕点 → 视野方向 → 地平方向
const UNPROJECT = `
uniform mat3 u_view;
uniform vec4 u_proj;
vec3 toView(vec2 ndc){
	vec2 p = ndc / u_proj.xy;
	if(u_proj.z > 0.5){
		float r = dot(p, p);
		return r > 1.0 ? vec3(0.0) : vec3(-p.x, p.y, sqrt(1.0 - r));
	}
	float q = dot(p, p);
	return vec3(2.0 * p, 1.0 - q) / (1.0 + q);
}
vec3 toHorizon(vec3 v){ return v * u_view; }
`;

// 星点:位置 = J2000 方向 + 自行 × 年数 + 光行差;大气消光按每个大气质量约 0.2 等,贴近地平的星变暗
export const STAR_VS = `#version 300 es
precision highp float;
layout(location=0) in vec3 a_pos;
layout(location=1) in vec3 a_move;
layout(location=2) in float a_mag;
layout(location=3) in vec4 a_color;
uniform vec3 u_beta;
uniform float u_years, u_limit, u_dpr, u_gain, u_extinct;
out vec3 v_color;
out float v_alpha, v_core;
${PROJECT}
void main(){
	vec3 dir = normalize(a_pos + a_move * u_years + u_beta);
	vec4 p = project(dir);
	float mag = a_mag;
	if(u_extinct > 0.0){
		float s = max(0.03, bend(u_enu * dir).z);
		mag += u_extinct * (min(1.0 / s, 14.0) - 1.0);
	}
	float d = u_limit - mag;
	if(d <= 0.0 || p.z < -0.75 && u_proj.z < 0.5){ gl_Position = vec4(2.0, 2.0, 2.0, 1.0); gl_PointSize = 1.0; return; }
	float r = min(0.78 + 0.42 * pow(d, 1.03), 8.0) * u_gain;
	v_core = r;
	v_alpha = smoothstep(0.0, 0.35, d) * clamp(0.34 + d * 0.42, 0.0, 1.0) * p.w;
	v_color = a_color.rgb;
	gl_Position = vec4(p.xy, 0.0, 1.0);
	gl_PointSize = max(3.0, r * 6.4) * u_dpr;
}`;
export const STAR_FS = `#version 300 es
precision highp float;
in vec3 v_color;
in float v_alpha, v_core;
out vec4 o;
void main(){
	float d = length(gl_PointCoord - 0.5) * 2.0;
	if(d > 1.0){ discard; }
	float span = max(3.0, v_core * 6.4) * 0.5;
	float px = d * span;
	float core = 1.0 - smoothstep(v_core * 0.55, v_core * 1.05 + 0.35, px);
	float glow = exp(-pow(px / (v_core * 1.15 + 0.2), 1.25)) * 0.55 * smoothstep(1.0, 0.55, d);
	vec3 c = mix(v_color, vec3(1.0), core * 0.55);
	float a = (core + glow * (1.0 - core)) * v_alpha;
	o = vec4(c * a, 0.0);
}`;

// 线:每一段是一个屏幕上等宽的细长方块,边缘抗锯齿
export const LINE_VS = `#version 300 es
precision highp float;
layout(location=0) in vec3 a_a;
layout(location=1) in vec3 a_b;
layout(location=2) in vec4 a_style;
uniform vec2 u_res;
uniform float u_width;
uniform vec4 u_color;
out vec4 v_color;
out float v_side, v_half;
${PROJECT}
void main(){
	vec2 q = vec2(float(gl_VertexID & 1), float((gl_VertexID >> 1) & 1));
	vec4 A = project(a_a), B = project(a_b);
	float lim = u_proj.z > 0.5 ? -2.0 : -0.55;
	vec2 pa = A.xy * u_res * 0.5, pb = B.xy * u_res * 0.5, d = pb - pa;
	float L = length(d);
	if(A.z < lim || B.z < lim || L < 1e-4 || L > u_res.x * 3.0){ gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
	d /= L;
	vec2 n = vec2(-d.y, d.x);
	float w = u_width * a_style.a, h = w * 0.5 + 1.0;
	v_side = (q.y * 2.0 - 1.0) * h;
	v_half = w * 0.5;
	vec2 p = mix(pa, pb, q.x) + n * v_side;
	v_color = vec4(mix(u_color.rgb, a_style.rgb, step(0.004, dot(a_style.rgb, vec3(1.0)))), u_color.a * min(A.w, B.w));
	gl_Position = vec4(p / (u_res * 0.5), 0.0, 1.0);
}`;
export const LINE_FS = `#version 300 es
precision highp float;
in vec4 v_color;
in float v_side, v_half;
out vec4 o;
void main(){
	float a = clamp(v_half + 0.5 - abs(v_side), 0.0, 1.0) * v_color.a * min(1.0, v_half * 2.0 + 0.2);
	o = vec4(v_color.rgb * a, a * 0.35);
}`;

export const SCREEN_VS = `#version 300 es
precision highp float;
out vec2 v_ndc;
void main(){
	vec2 p = vec2(float((gl_VertexID << 1) & 2), float(gl_VertexID & 2)) * 2.0 - 1.0;
	v_ndc = p;
	gl_Position = vec4(p, 0.0, 1.0);
}`;

// 天光表:横轴 = 与太阳的方位差 0..180 度,纵轴 = 高度(开方分布,地平附近密)。单次散射:瑞利 + 气溶胶 + 臭氧
export const ATMOSPHERE_FS = `#version 300 es
precision highp float;
in vec2 v_ndc;
uniform float u_sun;
out vec4 o;
const float RE = 6371.0, RA = 6471.0;
const vec3 BR = vec3(5.8e-3, 13.5e-3, 33.1e-3);
const float BM = 5.0e-3;
const vec3 BO = vec3(0.65e-3, 1.88e-3, 0.085e-3);
float exitDist(vec3 p, vec3 d, float r){ float b = dot(p, d), c = dot(p, p) - r * r, h = b * b - c; return h < 0.0 ? -1.0 : -b + sqrt(h); }
bool hitsGround(vec3 p, vec3 d){ float b = dot(p, d), c = dot(p, p) - RE * RE, h = b * b - c; return h > 0.0 && -b - sqrt(h) > 0.0; }
vec3 density(float h){ return vec3(exp(-h / 8.0), exp(-h / 1.2), max(0.0, 1.0 - abs(h - 25.0) / 15.0)); }
void main(){
	vec2 uv = v_ndc * 0.5 + 0.5;
	float az = uv.x * 3.14159265, alt = uv.y * uv.y * 1.5707963;
	vec3 d = vec3(cos(alt) * cos(az), cos(alt) * sin(az), sin(alt));
	vec3 s = vec3(cos(u_sun), 0.0, sin(u_sun));
	vec3 p0 = vec3(0.0, 0.0, RE + 0.2);
	float L = exitDist(p0, d, RA);
	vec3 od = vec3(0.0), sumR = vec3(0.0), sumM = vec3(0.0);
	const int N = 28, M = 8;
	float last = 0.0;
	for(int i = 0; i < N; i++){
		float t1 = pow(float(i + 1) / float(N), 1.8) * L, t = (last + t1) * 0.5, dt = t1 - last;
		last = t1;
		vec3 p = p0 + d * t;
		vec3 k = density(length(p) - RE) * dt;
		od += k * 0.5;
		if(!hitsGround(p, s)){
			float ls = exitDist(p, s, RA), ds = ls / float(M);
			vec3 os = vec3(0.0);
			for(int j = 0; j < M; j++){ os += density(length(p + s * (float(j) + 0.5) * ds) - RE) * ds; }
			vec3 tau = BR * (od.x + os.x) + vec3(BM * 1.1) * (od.y + os.y) + BO * (od.z + os.z);
			vec3 tr = exp(-tau);
			sumR += k.x * tr;
			sumM += k.y * tr;
		}
		od += k * 0.5;
	}
	float mu = dot(d, s);
	float pr = 0.0596831 * (1.0 + mu * mu);
	float g = 0.76, pm = 0.1193662 * ((1.0 - g * g) * (1.0 + mu * mu)) / ((2.0 + g * g) * pow(1.0 + g * g - 2.0 * g * mu, 1.5));
	vec3 c = 20.0 * (sumR * BR * pr + sumM * BM * pm);
	float h = u_sun * 57.29578;
	float e = h > 2.0 ? 1.0 : exp(min(0.62 * (2.0 - h), 6.2));
	e *= smoothstep(-18.5, -9.0, h);
	c = 1.0 - exp(-c * e * 0.9);
	o = vec4(sqrt(clamp(c, 0.0, 1.0)), 1.0);
}`;

// 天光表的取样(背景与日月盘共用)
const SKYLIGHT = `
uniform sampler2D u_air;
uniform vec4 u_sunDir;
vec3 skylight(vec3 h){
	float alt = asin(clamp(h.z, 0.0, 1.0));
	vec2 a = normalize(h.xy + vec2(1e-6, 0.0)), b = normalize(u_sunDir.xy + vec2(1e-6, 0.0));
	float az = acos(clamp(dot(a, b), -1.0, 1.0)) / 3.14159265;
	vec3 c = texture(u_air, vec2(az, sqrt(alt / 1.5707963))).rgb;
	return c * c * u_sunDir.w;
}
`;

// 背景:夜空底色 + 银河 + 天光
// 银河全景按赤道坐标铺:赤经向左增加,图的左边 = 赤经 90 度
export const SKY_FS = `#version 300 es
precision highp float;
in vec2 v_ndc;
uniform mat3 u_toJ2000;
uniform sampler2D u_milky;
uniform vec4 u_night;
uniform float u_milkyGain;
out vec4 o;
${UNPROJECT}
${SKYLIGHT}
float hash(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
void main(){
	vec3 v = toView(v_ndc);
	float globe = u_proj.z;
	float rim = 0.0;
	if(globe > 0.5 && dot(v, v) < 0.5){
		float r = length(v_ndc / u_proj.xy);
		o = vec4(u_night.rgb * 0.5 + vec3(0.09, 0.075, 0.05) * exp(-(r - 1.0) * 26.0), 1.0);
		return;
	}
	vec3 h = toHorizon(v);
	vec3 c = u_night.rgb;
	if(globe > 0.5){ rim = pow(1.0 - v.z, 5.0) * 0.12; }
	else { c += vec3(0.020, 0.016, 0.011) * exp(-max(h.z, 0.0) * 7.0) * u_night.w; }
	if(u_milkyGain > 0.001){
		vec3 j = u_toJ2000 * h;
		vec2 uv = vec2(fract(0.25 - atan(j.y, j.x) / 6.2831853), 0.5 - asin(clamp(j.z, -1.0, 1.0)) / 3.14159265);
		vec3 m = textureLod(u_milky, uv, 0.0).rgb;
		float l = dot(m, vec3(0.35, 0.4, 0.25));
		m = mix(vec3(l), m, 0.45) * vec3(1.06, 1.0, 0.92);
		c += m * u_milkyGain;
	}
	if(globe < 0.5){ c += skylight(h); }
	c += rim * vec3(0.85, 0.68, 0.39);
	c += (hash(gl_FragCoord.xy) - 0.5) / 255.0;
	o = vec4(c, 1.0);
}`;

// 地面:湖边的四层山林(轮廓见 horizon.js),一层比一层近、比一层暗;远的融在那一方天边的光里,山脚浮一层薄雾。
// 岸线以下是一面静水:越平看越像镜子(菲涅耳),映着山影与那一方天光,往脚下渐渐沉成深色;日月在水上拖一道光。夜里只剩剪影
export const GROUND_FS = `#version 300 es
precision highp float;
precision highp sampler2D;
in vec2 v_ndc;
uniform float u_alpha;
uniform vec4 u_night, u_moonDir;
uniform sampler2D u_ridge;
out vec4 o;
${UNPROJECT}
${SKYLIGHT}
const float SHORE = -0.0165;
vec4 at(float s, int row){
	float f = floor(s);
	int i = int(mod(f, 16384.0)), j = int(mod(f + 1.0, 16384.0));
	return mix(texelFetch(u_ridge, ivec2(i & 4095, (i >> 12) + row), 0), texelFetch(u_ridge, ivec2(j & 4095, (j >> 12) + row), 0), s - f);
}
float h2(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float soft(vec2 p){
	vec2 i = floor(p), f = fract(p);
	f = f * f * (3.0 - 2.0 * f);
	return mix(mix(h2(i), h2(i + vec2(1.0, 0.0)), f.x), mix(h2(i + vec2(0.0, 1.0)), h2(i + vec2(1.0, 1.0)), f.x), f.y);
}
// 水上的一道光:正对着日月的那一条,越近脚下越散
float glint(vec3 h, float up, vec3 d, float rough){
	float side = acos(clamp(dot(normalize(h.xy + 1e-6), normalize(d.xy + 1e-6)), -1.0, 1.0)), gap = up - asin(clamp(d.z, -1.0, 1.0));
	return exp(-pow(side / (0.012 + 0.10 * abs(gap) + 0.05 * up), 2.0)) * exp(-abs(gap) * 2.6) * rough * smoothstep(-0.01, 0.03, d.z);
}
void main(){
	if(u_proj.z > 0.5){ o = vec4(0.0); return; }
	vec3 h = toHorizon(toView(v_ndc));
	float alt = asin(clamp(h.z, -1.0, 1.0));
	float px = fwidth(alt) + 1e-6;
	if(alt > 0.105){ o = vec4(0.0); return; }
	float az = atan(h.x, h.y); az += step(az, 0.0) * 6.2831853;
	float wet = clamp((SHORE - alt) / px + 0.5, 0.0, 1.0);
	// 水面的细浪:按水面上的真实远近铺,远处细到看不清就收平
	vec2 q = h.xy / max(-h.z, 0.004), foot = fwidth(q);
	float calm1 = 1.0 - smoothstep(0.15, 0.7, max(foot.x, foot.y) * 2.4), calm2 = 1.0 - smoothstep(0.15, 0.7, max(foot.x, foot.y) * 7.0);
	float wave = (soft(q * 2.4 + 3.0) - 0.5) * calm1 + (soft(q * vec2(7.0, 6.2) + 9.0) - 0.5) * 0.6 * calm2;
	float up = mix(alt, -alt + wave * 0.055 * clamp(-alt * 7.0, 0.0, 1.0), step(alt, SHORE));    // 岸线以下:看见的是水里的倒影
	float s = az * 2607.5945876 + wet * wave * 9.0, w = max(px * 2607.5945876 * 0.36, wet * 1.6);
	int row = wet > 0.5 ? 4 : 0;                                              // 水里照的是抹匀了的那一圈
	vec4 top = (at(s - w, row) + at(s, row) + at(s + w, row)) / 3.0;
	vec4 d = top - up, soften = mix(clamp(fwidth(top) + px, vec4(px), vec4(px * 5.0)), vec4(0.004 + 0.22 * max(up, 0.0)), step(alt, SHORE)), cover = clamp(d / soften + 0.5, 0.0, 1.0);
	vec2 dir = normalize(h.xy + 1e-6);
	vec3 haze = skylight(vec3(dir * 0.998, 0.045));
	float lum = dot(haze, vec3(0.3, 0.5, 0.2)), day = smoothstep(0.02, 0.42, lum), moon = u_moonDir.w;
	vec3 dark = u_night.rgb * (0.86 + 0.9 * moon * vec3(0.92, 1.0, 1.14));
	vec3 veil = haze + dark;
	// 白天各层自己的颜色(远处偏青灰,近处是深绿的林子),按天光亮度收放
	vec3 sun = vec3(0.10 + lum);
	vec3 t0 = mix(dark * 0.72, mix(vec3(0.34, 0.41, 0.49) * sun, veil, 0.42), day);
	vec3 t1 = mix(dark * 0.50, mix(vec3(0.22, 0.29, 0.31) * sun, veil, 0.20), day);
	vec3 t2 = mix(dark * 0.31, mix(vec3(0.135, 0.195, 0.165) * sun, veil, 0.07), day);
	vec3 t3 = mix(dark * 0.13, vec3(0.066, 0.100, 0.078) * sun, day);
	// 黄昏时山影先暗下去,天边还亮着
	float dusk = smoothstep(0.0, 0.10, lum) * (1.0 - day);
	t0 = mix(t0, veil * 0.34, dusk * 0.7); t1 = mix(t1, veil * 0.20, dusk * 0.7);
	vec4 deep = clamp(d * vec4(17.0, 26.0, 60.0, 20.0), 0.0, 1.0);
	t0 = mix(t0, mix(t0, veil, 0.42), deep.x);
	t1 = mix(t1, mix(t1, veil, 0.30), deep.y);
	t2 = mix(t2, mix(t2, veil, 0.10), deep.z);
	vec3 c = mix(mix(mix(t0, t1, cover.y), t2, cover.z), t3, cover.w);
	float a = max(max(cover.x, cover.y), max(cover.z, cover.w));
	if(wet > 0.0){
		float lift = clamp(up, 0.0, 1.2);
		vec3 sky = skylight(vec3(dir * cos(lift), sin(lift))) + dark;
		float land = max(max(cover.x, cover.y), max(cover.z, cover.w)), mirror = 0.03 + 0.94 * pow(1.0 - clamp(-h.z, 0.0, 1.0), 5.0), rough = 0.55 + 0.9 * clamp(wave + 0.35, 0.0, 1.0);
		vec3 seen = mix(sky, c, land);
		seen += vec3(1.0, 0.86, 0.62) * u_sunDir.w * glint(h, up, u_sunDir.xyz, rough) * 0.9 * (1.0 - land * 0.8);
		seen += vec3(0.80, 0.85, 0.92) * moon * (1.0 - day) * glint(h, up, u_moonDir.xyz, rough) * 0.34 * (1.0 - land * 0.8);
		vec3 bed = mix(dark * 0.20, vec3(0.045, 0.085, 0.10) * (0.12 + lum), day);
		vec3 lake = mix(bed, seen, mirror * mix(0.86, 0.94, day));
		c = mix(c, lake, wet); a = max(a, wet);
	}
	c += (h2(gl_FragCoord.xy * 0.017) - 0.5) / 255.0;
	o = vec4(max(c, 0.0) * a * u_alpha, a * u_alpha);
}`;

// 一个球体(太阳、月亮、行星、大卫星):平行光线打到椭球上,贴真实表面图,按真实太阳方向打光
// u_place = 中心(屏幕)+ 半径(横、纵);v_p 以天体赤道半径为 1
export const BODY_VS = `#version 300 es
precision highp float;
uniform vec4 u_place;
uniform float u_ext;
out vec2 v_p;
void main(){
	vec2 q = vec2(float(gl_VertexID & 1), float((gl_VertexID >> 1) & 1)) * 2.0 - 1.0;
	v_p = q * u_ext;
	gl_Position = vec4(u_place.xy + v_p * u_place.zw, 0.0, 1.0);
}`;
// u_kind = (类型 0 普通 1 太阳 2 月亮, 1/(1-扁率), 有没有法线图, 圆面半径像素);视野坐标 z 朝前,光线往里走。
// 依次:月壤的反照律(满月时整个圆面一样亮,明暗交界处渐暗)、环投在球面上的影子、地照、月食(这一点离地影轴多远,单位 = 月球半径;本影与半影的截面半径)、
// 球投在环上的影子、环只有朝着太阳的一面是亮的。圆面小的时候地形只留大轮廓。u_limb = 有厚大气的天体,越靠圆面边缘越暗(0 = 不另外变暗)
export const BODY_FS = `#version 300 es
precision highp float;
in vec2 v_p;
uniform mat3 u_body;
uniform vec3 u_light;
uniform vec4 u_kind;
uniform vec4 u_shadow;
uniform vec3 u_shadowAxis;
uniform vec2 u_ring;
uniform vec3 u_here, u_tint;
uniform sampler2D u_map, u_bump, u_ringMap, u_fine;
uniform float u_clear, u_limb;
out vec4 o;
uniform vec4 u_proj;
uniform mat3 u_view;
${SKYLIGHT}
// 放得比图还大时用三次曲线插值:边缘平滑又不糊,看不出一格一格的方块
vec3 grab(sampler2D m, vec2 uv, vec2 gx, vec2 gy){
	vec2 size = vec2(textureSize(m, 0));
	float dense = max(gx.x * size.x, gy.y * size.y);
	if(dense > 0.8){ return textureGrad(m, uv, gx, gy).rgb; }
	vec2 p = uv * size, c = floor(p - 0.5) + 0.5, f = p - c;
	vec2 w0 = f * (-0.5 + f * (1.0 - 0.5 * f)), w1 = 1.0 + f * f * (-2.5 + 1.5 * f), w2 = f * (0.5 + f * (2.0 - 1.5 * f)), w3 = f * f * (-0.5 + 0.5 * f);
	vec2 w12 = w1 + w2, a = (c - 1.0) / size, b = (c + w2 / w12) / size, d = (c + 2.0) / size;
	vec3 s = textureLod(m, vec2(b.x, a.y), 0.0).rgb * w12.x * w0.y + textureLod(m, vec2(a.x, b.y), 0.0).rgb * w0.x * w12.y + textureLod(m, b, 0.0).rgb * w12.x * w12.y
		+ textureLod(m, vec2(d.x, b.y), 0.0).rgb * w3.x * w12.y + textureLod(m, vec2(b.x, d.y), 0.0).rgb * w12.x * w3.y;
	return clamp(s / (w12.x * w0.y + w0.x * w12.y + w12.x * w12.y + w3.x * w12.y + w12.x * w3.y), 0.0, 1.0);
}
vec2 lonlat(vec3 b){ return vec2(0.5 + atan(b.y, b.x) / 6.2831853, 0.5 - asin(clamp(b.z, -1.0, 1.0)) / 3.14159265); }
void main(){
	vec3 O = u_body * vec3(v_p, 0.0), D = u_body * vec3(0.0, 0.0, 1.0);
	vec3 S = vec3(1.0, 1.0, u_kind.y);
	vec3 oo = O * S, dd = D * S;
	float a = dot(dd, dd), b = dot(oo, dd), c = dot(oo, oo) - 1.0, h = b * b - a * c;
	float edge = clamp(h / max(fwidth(h), 1e-6) + 0.5, 0.0, 1.0);
	vec3 col = vec3(0.0);
	float alpha = 0.0, front = 1e9;
	vec3 L = u_body * u_light;
	if(edge > 0.0){
		float t = (-b - sqrt(max(h, 0.0))) / a;
		front = t;
		vec3 P = O + D * t, n = normalize(P * S * S);
		vec2 uv = lonlat(normalize(P * S));
		vec2 gx = vec2(abs(dFdx(v_p.x)) * 0.16, 0.0), gy = vec2(0.0, abs(dFdy(v_p.y)) * 0.32);
		vec3 tex = u_clear < 1.0 ? grab(u_map, uv, gx, gy) : vec3(0.0);
		if(u_clear > 0.0){ tex = mix(tex, grab(u_fine, uv, gx, gy), u_clear); }
		tex = tex * tex;
		if(u_kind.x > 0.5 && u_kind.x < 1.5){
			float mu = -dot(n, normalize(D));
			vec3 dark = 1.0 - vec3(0.45, 0.58, 0.75) * (1.0 - max(mu, 0.0));
			col = (0.24 + 0.80 * dot(tex, vec3(0.333))) * vec3(1.12, 1.0, 0.80) * dark * 1.12;
		}else{
			if(u_kind.z > 0.0){
				vec3 e = normalize(vec3(-n.y, n.x, 1e-5)), nn = cross(n, e), m = grab(u_bump, uv, gx * 2.6, gy * 2.6) * 2.0 - 1.0;
				float rough = mix(0.35, 1.4, smoothstep(110.0, 520.0, u_kind.w)) * u_kind.z;
				n = normalize(e * m.x * rough + nn * m.y * rough + n * m.z);
			}
			float lam = dot(n, L);
			float lit = clamp(lam, 0.0, 1.0);
			if(u_kind.x > 1.5){ lit = 1.55 * lit / (lit + max(-dot(n, normalize(D)), 0.0) + 0.03); }
			else { lit = smoothstep(-0.04, 0.22, lam) * (0.35 + 0.65 * sqrt(max(lit, 0.0))) * pow(max(-dot(n, normalize(D)), 0.02), u_limb); }
			if(u_ring.y > 0.0 && lam > 0.0){
				float tr = -P.z / L.z; vec3 q = P + L * tr; float rr = length(q.xy);
				if(tr > 0.0 && rr > u_ring.x && rr < u_ring.y){ lit *= 1.0 - 0.75 * texture(u_ringMap, vec2((rr - u_ring.x) / (u_ring.y - u_ring.x), 0.5)).a; }
			}
			vec3 light = vec3(lit) * 1.35;
			if(u_kind.x > 1.5){
				light += vec3(0.012, 0.014, 0.017) * u_shadow.w;
				if(u_shadow.z > 0.0){
					vec3 q = vec3(v_p + u_shadow.xy, t);
					vec3 ax = u_shadowAxis;
					float dist = length(q - ax * dot(q, ax));
					float um = u_shadow.z, pn = u_ring.x;
					float pen = 1.0 - smoothstep(um, pn, dist);
					float inside = 1.0 - smoothstep(um - 0.10, um + 0.03, dist);
					vec3 blood = mix(vec3(0.17, 0.030, 0.008), vec3(0.40, 0.115, 0.045), smoothstep(0.0, um, dist));
					light = mix(light * mix(1.0, 0.30, pen), light * blood * 0.9, inside);
				}
			}
			col = tex * light;
		}
		alpha = edge;
		col = sqrt(max(col, 0.0)) * edge;
	}
	if(u_ring.y > 0.0 && abs(D.z) > 1e-4){
		float t = -O.z / D.z; vec3 q = O + D * t; float rr = length(q.xy);
		if(rr > u_ring.x && rr < u_ring.y && (t < front || edge < 0.5)){
			vec4 g = texture(u_ringMap, vec2((rr - u_ring.x) / (u_ring.y - u_ring.x), 0.5));
			float sh = 1.0;
			vec3 q2 = q * S; vec3 l2 = L * S;
			float A = dot(l2, l2), B = dot(q2, l2), C = dot(q2, q2) - 1.0, H = B * B - A * C;
			if(H > 0.0 && -B > 0.0){ sh = 0.10; }
			float side = sign(L.z) == sign(-D.z) ? 1.0 : 0.35;
			vec3 rc = g.rgb * sh * side * 1.05;
			float ra = g.a * 0.96;
			col = col * (1.0 - ra) + rc * ra;
			alpha = alpha + ra * (1.0 - alpha);
		}
	}
	if(alpha <= 0.0){ discard; }
	o = vec4(col * u_tint + skylight(u_here) * alpha, alpha);
}`;

// 光晕:太阳的眩光、月晕、日全食的日冕
// 日冕:贴着月面最亮,向外成羽状
export const GLOW_FS = `#version 300 es
precision highp float;
in vec2 v_p;
uniform vec4 u_glow;
uniform vec4 u_glowColor;
out vec4 o;
float n1(float x){ return fract(sin(x * 127.1) * 43758.5453); }
float noise(float x){ float i = floor(x), f = fract(x); return mix(n1(i), n1(i + 1.0), f * f * (3.0 - 2.0 * f)); }
void main(){
	float r = length(v_p);
	if(u_glow.x > 0.5){
		if(r < 0.98){ discard; }
		float a = atan(v_p.y, v_p.x) * 9.0 / 3.14159265 + 9.0;
		float ray = 0.55 + 0.9 * noise(a * 1.0 + 3.0) + 0.35 * noise(a * 3.7);
		float c = exp(-(r - 1.0) * 5.2) * 0.95 + exp(-(r - 1.0) * (1.5 + 1.2 * ray)) * 0.42 * ray;
		c *= smoothstep(u_glow.y, u_glow.y * 0.45, r);
		o = vec4(u_glowColor.rgb * c * u_glowColor.a, 0.0);
		return;
	}
	float x = r / u_glow.y;
	if(x > 1.0){ discard; }
	float g = u_glow.z / (1.0 + pow(r * u_glow.w, 2.0)) * (1.0 - x) * (1.0 - x);
	o = vec4(u_glowColor.rgb * g * u_glowColor.a, 0.0);
}`;

// 天上的一张图(深空照片、星座古画):四角或网格贴在天球上
export const PICTURE_VS = `#version 300 es
precision highp float;
layout(location=0) in vec3 a_pos;
layout(location=1) in vec2 a_uv;
out vec2 v_uv;
out float v_front;
${PROJECT}
void main(){
	vec4 p = project(normalize(a_pos));
	v_uv = a_uv;
	v_front = u_proj.z > 0.5 ? p.w : step(-0.4, p.z);
	gl_Position = vec4(p.xy, 0.0, 1.0);
}`;
// u_edge > 0 = 照片:天空底色压到黑、四边渐隐,不留方框
export const PICTURE_FS = `#version 300 es
precision highp float;
in vec2 v_uv;
in float v_front;
uniform sampler2D u_map;
uniform vec4 u_tint;
uniform float u_edge;
out vec4 o;
void main(){
	vec3 c = texture(u_map, v_uv).rgb;
	if(u_edge > 0.0){ c = max(c - 0.055, 0.0) * 1.058; }
	vec2 e = smoothstep(vec2(0.0), vec2(u_edge), v_uv) * smoothstep(vec2(0.0), vec2(u_edge), 1.0 - v_uv);
	o = vec4(c * u_tint.rgb * u_tint.a * v_front * (u_edge > 0.0 ? e.x * e.y : 1.0), 0.0);
}`;
