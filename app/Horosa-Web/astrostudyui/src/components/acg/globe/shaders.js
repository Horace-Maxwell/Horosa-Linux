// 地球仪 · 着色器(WebGL2)。place() 与 EarthView.place 逐字同式:t = 1 是球,t = 0 是平面图。
const HEAD = `#version 300 es
precision highp float;
const float PI = 3.141592653589793;
`;
// u_cam = 视线中心经度、纬度(弧度)、t、墨卡托成分;u_frame = 每弧度像素、中心 x、中心 y;u_res = 画布(CSS 像素)
const PLACE = `
uniform vec4 u_cam;
uniform vec3 u_frame;
uniform vec2 u_res;
float around(float l){ return mod(l + PI, 2.0 * PI) - PI; }
// ll.x 从视线中心量起。返回屏幕像素 xy 与「朝着人的分量」
vec3 place(vec2 ll){
	float t = u_cam.z, l = ll.x, p = ll.y, b = t * (2.0 - t), cp = cos(p), r = 1.0 - b * (1.0 - cp), sx, cx;
	if(t < 0.02){ sx = l * (1.0 - t * t * l * l / 6.0); cx = -t * l * l / 2.0; } else { sx = sin(t * l) / t; cx = (cos(t * l) - 1.0) / t; }
	float cl = cos(u_cam.y), sl = sin(u_cam.y), y = cl * (p - b * (p - sin(p))) - sl * (1.0 - (2.0 - t) * (1.0 - cp) + r * cx);
	vec2 n = vec2(r, (2.0 - t) * sin(p));
	if(u_cam.w > 0.0){ float q = clamp(p, -1.4844222297, 1.4844222297); y = mix(y, log(tan(PI / 4.0 + q / 2.0)), u_cam.w); }
	return vec3(u_frame.y + r * sx * u_frame.x, u_frame.z - y * u_frame.x, (sl * n.y + cl * cos(t * l) * n.x) / max(length(n), 1e-6));
}
vec4 clip(vec2 px){ return vec4(px.x / u_res.x * 2.0 - 1.0, 1.0 - px.y / u_res.y * 2.0, 0.0, 1.0); }
`;

export const QUAD_VS = `${HEAD}
out vec2 v_ndc;
void main(){ v_ndc = vec2(float((gl_VertexID << 1) & 2), float(gl_VertexID & 2)) * 2.0 - 1.0; gl_Position = vec4(v_ndc, 0.0, 1.0); }`;

// 地面:海、陆、海岸、国界、经纬网、影响带、寻宝热力、昼夜,都在这一段里按经纬度取
const GROUND = `
uniform sampler2D u_shore, u_zone, u_heat;
uniform vec3 u_ocean, u_deep, u_land, u_coast, u_frontier, u_grid, u_sun, u_night;
uniform vec4 u_ink;     // 海岸、国界、经纬网的浓度;昼夜的深浅
uniform vec4 u_view;    // 每像素多少度、经纬网间隔(度)、影响带浓度、热力浓度
uniform float u_dpr;
// 离线 d(度)的地方有多浓:线宽 wide(CSS 像素),px = 一个 CSS 像素合多少度;比一个物理像素还细的线按比例变淡,不变粗
float inkLine(float d, float px, float wide){ return clamp((wide * 0.5 * px - abs(d)) * u_dpr / px + 0.5, 0.0, 1.0) * min(1.0, wide * u_dpr); }
vec3 ground(vec2 geo, vec3 dir, float facing){
	vec2 uv = vec2(geo.x / (2.0 * PI) + 0.5, 0.5 - geo.y / PI), shore = textureLod(u_shore, uv, 0.0).rg;
	float px = u_view.x / max(facing, 0.16), fw = max(fwidth(shore.x), u_view.x / u_dpr);
	vec3 c = mix(u_deep, u_ocean, 0.35 + 0.65 * smoothstep(-0.7, 0.0, shore.x));
	c = mix(c, u_land, clamp(shore.x / fw + 0.5, 0.0, 1.0));
	if(u_ink.y > 0.0){ c = mix(c, u_frontier, inkLine(shore.y, max(px, fw * u_dpr), 0.8) * u_ink.y); }
	// 经纬网:近极处经线收成每 90° 一条,不挤成一团
	float lat = geo.y * 180.0 / PI, lon = geo.x * 180.0 / PI, step_ = u_view.y, cosl = max(cos(geo.y), 1e-3);
	float dLat = abs(fract(lat / step_ + 0.5) - 0.5) * step_, few = abs(lat) > 90.0 - step_ * 0.5 ? 90.0 : step_, dLon = abs(fract(lon / few + 0.5) - 0.5) * few * cosl;
	float net = max(inkLine(dLat, px, 0.7), inkLine(dLon, px, 0.7));
	c = mix(c, u_grid, net * u_ink.z);
	c = mix(c, u_coast, inkLine(shore.x, max(px, fw * u_dpr), 1.1) * u_ink.x);
	vec4 z = textureLod(u_zone, uv, 0.0) * u_view.z;
	c = c * (1.0 - z.a) + z.rgb;
	vec4 h = textureLod(u_heat, uv, 0.0);
	c = mix(c, h.rgb, h.a * u_view.w);
	// 夜:太阳高度 ±6° 之间渐变
	float dark = (1.0 - smoothstep(-0.1045, 0.1045, dot(dir, u_sun))) * u_ink.w;
	return mix(c, c * u_night, dark);
}`;

export const GLOBE_FS = `${HEAD}
in vec2 v_ndc;
out vec4 o;
uniform vec3 u_frame, u_glow;
uniform vec2 u_res;
uniform mat3 u_rot;
uniform vec3 u_shade;   // 光晕浓度、球体明暗、只画光晕(1 = 不画球)
uniform float u_halo;   // 球外那圈光晕露出多少:摊平时先淡掉
${GROUND}
void main(){
	vec2 px = vec2((v_ndc.x + 1.0) * 0.5 * u_res.x, (1.0 - v_ndc.y) * 0.5 * u_res.y), p = vec2(px.x - u_frame.y, u_frame.z - px.y) / u_frame.x;
	float r = length(p), one = 1.0 / (u_frame.x * u_dpr), far = max(r - 1.0, 0.0);
	float halo = u_shade.x * (exp(-far * u_frame.x / 7.5) * 0.5 + exp(-far * u_frame.x / 23.0) * 0.1) * u_halo;
	// 光晕很淡,八位色只有几级,直接输出会显出一圈圈的边:加半级的细噪抹匀
	halo = max(0.0, halo + (fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) - 0.5) / 255.0 * step(0.002, halo));
	vec4 c = vec4(u_glow * halo, halo);
	float inside = clamp((1.0 - r) / one + 0.5, 0.0, 1.0) * (1.0 - u_shade.z);
	if(inside > 0.0){
		float z = sqrt(max(0.0, 1.0 - min(r * r, 1.0)));
		vec3 dir = vec3(p, z) * u_rot;
		vec3 g = ground(vec2(atan(dir.y, dir.x), asin(clamp(dir.z, -1.0, 1.0))), dir, z);
		g *= 1.0 - u_shade.y * pow(1.0 - z, 2.2);
		g = mix(g, u_glow, u_shade.x * 0.34 * pow(1.0 - z, 4.5));
		c = mix(c, vec4(g, 1.0), inside);
	}
	o = c;
}`;

// 摊平途中的地面:180 × 90 的网格,每格两个三角
export const SHEET_VS = `${HEAD}
out vec2 v_ll;
out float v_facing;
${PLACE}
void main(){
	int cell = gl_VertexID / 6, k = gl_VertexID % 6;
	vec2 q = vec2(float(k == 1 || k == 3 || k == 4), float(k == 2 || k == 4 || k == 5));
	vec2 g = vec2(float(cell % 180), float(cell / 180)) + q;
	v_ll = vec2(g.x / 180.0 * 2.0 * PI - PI, PI / 2.0 - g.y / 90.0 * PI);
	vec3 s = place(v_ll);
	v_facing = s.z;
	gl_Position = clip(s.xy);
}`;
export const SHEET_FS = `${HEAD}
in vec2 v_ll;
in float v_facing;
out vec4 o;
uniform vec4 u_cam;
uniform vec3 u_shade, u_glow;
${GROUND}
void main(){
	float edge = clamp(v_facing / max(fwidth(v_facing), 1e-5) + 0.5, 0.0, 1.0);
	if(edge <= 0.0 || (u_cam.w > 0.98 && abs(v_ll.y) > 1.4845)){ discard; }
	float lon = v_ll.x + u_cam.x, cp = cos(v_ll.y), z = clamp(v_facing, 0.0, 1.0);
	vec3 g = ground(vec2(mod(lon + PI, 2.0 * PI) - PI, v_ll.y), vec3(cp * cos(lon), cp * sin(lon), sin(v_ll.y)), max(z, mix(1.0, 0.0, u_cam.z)));
	g *= 1.0 - u_shade.y * pow(1.0 - z, 2.2);
	g = mix(g, u_glow, u_shade.x * 0.34 * pow(1.0 - z, 4.5));
	o = vec4(g * edge, edge);
}`;

// 线:每段一个实例。a_ends = 两端经纬(弧度,b 的经度接着 a 走,不绕圈);a_arc = 沿线弧长;a_style = 粗细 ×16、虚线序号、哪颗星、标志
export const LINE_VS = `${HEAD}
layout(location=0) in vec4 a_ends;
layout(location=1) in vec2 a_arc;
layout(location=2) in vec4 a_color;
layout(location=3) in vec4 a_style;
uniform vec4 u_pass;    // 0 背面 / 1 垫底 / 2 正面;加粗;虚线每弧度多少单位;背面浓度
uniform float u_pick;   // 选中的星(-1 = 没有)
uniform vec4 u_casing;
uniform float u_copy;   // 摊平途中,跨过背面接缝的线段要在另一头再画一次(1 = 画的是那一次)
out vec4 v_color;
out float v_side, v_half, v_s, v_l;
flat out float v_dash, v_far;
${PLACE}
void main(){
	vec4 st = floor(a_style * 255.0 + 0.5);
	float flags = st.w, casing = mod(flags, 2.0), pole = mod(floor(flags / 2.0), 2.0), calm = mod(floor(flags / 4.0), 2.0);
	v_far = mod(floor(flags / 8.0), 2.0) > 0.5 ? u_cam.z : 1.0;                 // 只在地球上才虚的线(落、天底):摊平时渐渐变实,与平面图对上
	vec2 q = vec2(float(gl_VertexID & 1), float((gl_VertexID >> 1) & 1));
	float la = around(a_ends.x - u_cam.x);
	vec2 A = vec2(la, a_ends.y), B = vec2(la + a_ends.z - a_ends.x, a_ends.w);
	float over = B.x > PI ? -2.0 * PI : (B.x < -PI ? 2.0 * PI : 0.0);
	if(u_copy > 0.5){ if(over == 0.0){ gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; } A.x += over; B.x += over; }
	v_l = mix(A.x, B.x, q.x);
	vec3 pa = place(A), pb = place(B);
	vec2 d = pb.xy - pa.xy;
	float L = length(d), end = mix(pa.z, pb.z, q.x), front = smoothstep(-0.10, 0.10, end);
	if(L < 1e-4 || (u_pass.x > 0.5 && max(pa.z, pb.z) < -0.10) || (u_pass.x < 0.5 && (min(pa.z, pb.z) > 0.10 || u_pass.w <= 0.0)) || (u_pass.x > 0.5 && u_pass.x < 1.5 && casing < 0.5)){ gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
	d /= L;
	float w = st.x / 16.0 + u_pass.y, a = a_color.a;
	if(u_pick >= 0.0 && calm < 0.5){ if(st.z == u_pick){ w += 1.0; a = max(a, 0.96); } else { a *= 0.24; } }
	if(pole > 0.5){ a *= 1.0 - 0.86 * smoothstep(1.43, 1.55, abs(mix(a_ends.y, a_ends.w, q.x))); }
	if(u_pass.x > 0.5 && u_pass.x < 1.5){ w += 1.8; }
	float h = w * 0.5 + 1.0;
	v_side = (q.y * 2.0 - 1.0) * h; v_half = w * 0.5;
	v_s = mix(a_arc.x, a_arc.y, q.x) * u_pass.z;
	v_dash = u_pass.x < 0.5 ? 15.0 : st.y;
	v_color = u_pass.x < 0.5 ? vec4(a_color.rgb, a * u_pass.w * (1.0 - front)) : (u_pass.x < 1.5 ? vec4(u_casing.rgb, u_casing.a * front * min(1.0, a * 1.2) * (calm > 0.5 ? 0.35 : 1.0)) : vec4(a_color.rgb, a * front));
	vec2 p = mix(pa.xy, pb.xy, q.x) + vec2(-d.y, d.x) * v_side;
	gl_Position = clip(p);
}`;
export const LINE_FS = `${HEAD}
in vec4 v_color;
in float v_side, v_half, v_s, v_l;
flat in float v_dash, v_far;
out vec4 o;
uniform vec4 u_cam;
uniform vec4 u_dashes[16];
uniform float u_dashPx, u_dpr;   // 虚线一个单位在屏幕上多少像素
float dash(){
	vec4 k = u_dashes[int(v_dash)];
	float T = k.x + k.y + k.z + k.w;
	if(T <= 0.0){ return 1.0; }
	float m = mod(v_s, T), a = k.x + k.y, d = min(max(-m, m - k.x), T - m);
	if(k.z > 0.0){ d = min(d, max(a - m, m - a - k.z)); }
	return clamp((0.75 * v_half - d * u_dashPx) * u_dpr + 0.5, 0.0, 1.0);
}
void main(){
	if(u_cam.z < 1.0 && abs(v_l) > PI){ discard; }                             // 摊开的图到接缝为止,线不伸出去
	float a = clamp((v_half - abs(v_side)) * u_dpr + 0.5, 0.0, 1.0) * min(1.0, v_half * 2.0 * u_dpr) * v_color.a * mix(1.0, dash(), v_far);
	o = vec4(v_color.rgb * a, a);
}`;

// 影响带:一次叠最多 40 条。到线的真地面距离在带宽以内 → 该星颜色,向外淡出
export const ZONE_MAX = 40;
export const ZONE_FS = `${HEAD}
in vec2 v_ndc;
out vec4 o;
uniform vec4 u_pole[${ZONE_MAX}], u_side[${ZONE_MAX}], u_hue[${ZONE_MAX}];
uniform float u_wide;
uniform int u_count;
void main(){
	float lon = v_ndc.x * PI, lat = -v_ndc.y * PI * 0.5, c = cos(lat);
	vec3 u = vec3(c * cos(lon), c * sin(lon), sin(lat));
	vec4 sum = vec4(0.0);
	for(int i = 0; i < u_count; i++){
		float s = dot(u, u_side[i].xyz), d;
		if(s >= 0.0){ d = abs(acos(clamp(dot(u, u_pole[i].xyz), -1.0, 1.0)) - u_pole[i].w); }
		else {
			// 落在另外半圈那一侧:量到两个端点(圆与过极点的子午面的交点)
			vec3 P = u_pole[i].xyz, N = cross(P, u_side[i].xyz);
			float cr = cos(u_pole[i].w), sr = sin(u_pole[i].w);
			d = min(acos(clamp(dot(u, P * cr + N * sr), -1.0, 1.0)), acos(clamp(dot(u, P * cr - N * sr), -1.0, 1.0)));
		}
		float a = u_hue[i].a * clamp(1.0 - d / u_wide, 0.0, 1.0);
		sum = sum * (1.0 - a) + vec4(u_hue[i].rgb * a, a);
	}
	o = sum;
}`;
