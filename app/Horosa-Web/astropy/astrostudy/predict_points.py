# -*- coding: utf-8 -*-
"""同一张本命盘、一串目标时刻的推运点(画曲线取数用)。

逐点端点一次只答一个时刻,每次都把本命盘重排一遍,还附上整张派生盘与本命盘的全部表格;画一条曲线要几十到几百个时刻,
真正随时刻变的只有那一张派生盘的星位与相位。这里:
  · 本命盘只排一次,逐个时刻调用与逐点端点同一个计算函数(PerPredict 的各 *ByDate),数值由同一处算出、逐位相同;
  · 只回曲线用得到的几项:星体的 id / 黄经(带落宫、所主宫、得时的一并带)与有内容的相位行。

请求写法:目标时刻一栏(datetime / targetDate)给一个列表,或 {'at': [...], 'houses': true}(另要返照盘的落宫)。
回包:{'points': [...]},与列表同序;某个时刻算不出 → 该位为 None,不影响其余时刻。
对拍:tests/test_predict_points.py。
"""
import copy

from flatlib import const
from flatlib.datetime import Datetime
from flatlib.geopos import GeoPos

from astrostudy.astroextra_parts.common import DEFAULT_EVENT_PLANETS, base_params, chart_params_from_jd, chart_points, dt_from_data, safe_float
from astrostudy.astroextra_parts.progressions import aspects_between, decl_parallels, progression_date, _decls_at
from astrostudy.perchart import PerChart
from astrostudy.perchart_parts.chart_tables import getHSys, objectsForJD, custHouse_Equal_MC_Middle, custHouse_Fortuna_Whole

MAX_POINTS = 4000

_OBJECT_KEYS = ('house', 'ruleHouses', 'ofSect')


def moment_list(value):
    """目标时刻一栏是不是一串时刻:是 → (时刻列表, 选项 dict);不是(单个时刻 / 空)→ None。"""
    opts = {}
    if isinstance(value, dict):
        opts = {k: v for k, v in value.items() if k != 'at'}
        value = value.get('at')
    if not isinstance(value, (list, tuple)):
        return None
    if len(value) > MAX_POINTS:
        raise ValueError('too many moments')
    return [str(v) for v in value], opts


def _objects(objs):
    out = []
    for o in objs:
        row = {'id': o.id, 'lon': o.lon}
        d = o.__dict__
        for k in _OBJECT_KEYS:
            if k in d:
                row[k] = d[k]
        out.append(row)
    return out


def _aspects(rows):
    return [r for r in rows if r['objects']]


def _place(data, params):
    params['zone'] = data['dirZone'] if 'dirZone' in data else data['zone']
    if 'zodiacal' in data:
        params['zodiacal'] = data['zodiacal']
    return params


def _return_params(data, directed):
    """返照 / 行运给派生盘的入参,与逐点端点同一份键;directed = 用「所在地」。"""
    params = {'date': data['date'], 'time': data['time'], 'hsys': data['hsys'],
              'lat': data['dirLat'] if directed else data['lat'], 'lon': data['dirLon'] if directed else data['lon']}
    return _place(data, params)


def _angles_in_houses(chart):
    """四轴是否都落得进宫。恒星黄道配不等宫制时,减去岁差的末位误差会在宫头前留下约 1e-14° 的缝,天底偶尔正好落在缝里 ——
    逐点端点这时整张派生盘建不成、该时刻没有结果。这里照同一判据给空,两条路给出的点一个不多、一个不少。"""
    return all(chart.houses.getHouseByLon(chart.get(a).lon) is not None for a in const.LIST_ANGLES)


def _check_derived(params):
    if getHSys(params.get('hsys', 0)) == const.HOUSES_WHOLE_SIGN:
        return
    p = dict(params)
    if _can_use_positions(p):
        p['objlists'] = [const.SUN]
        p['needpars'] = False
        if not _angles_in_houses(_PositionsChart(p).chart):
            raise ValueError('derived chart')
    else:
        PerChart(p)


def _return_slim(res, opts):
    slim = {'chart': {'aspects': _aspects(res['chart']['aspects'])}}
    if not opts.get('houses'):
        _check_derived(res['dirParams'])
        return slim
    chart = PerChart(res['dirParams'])
    slim['dirChart'] = {'chart': {'objects': [
        {'id': o.id, 'house': getattr(o, 'house', None)} for o in chart.chart.objects]}}
    return slim


def _solarreturn(predict, data, at, opts):
    directed = 'dirLat' in data and 'dirLon' in data
    params = _return_params(data, directed)
    orb = data.get('asporb', -1)
    if directed:
        res = predict.getSolarReturnByDatePos(params, at, GeoPos(data['dirLat'], data['dirLon']), orb)
    else:
        res = predict.getSolarReturnByDate(params, at, orb)
    return _return_slim(res, opts)


def _lunarreturn(predict, data, at, opts):
    res = predict.getLunarReturn(_return_params(data, True), at, GeoPos(data['dirLat'], data['dirLon']), data.get('asporb', -1))
    return _return_slim(res, opts)


def _givenyear(predict, data, at, opts):
    res = predict.getGivenYear(_return_params(data, True), at, GeoPos(data['dirLat'], data['dirLon']), data.get('asporb', -1))
    _check_derived(res['dirParams'])
    return {'chart': {'objects': _objects(res['chart']['objects'])}}


def _profection(predict, data, at, opts):
    zone = data['dirZone'] if 'dirZone' in data else predict.perchart.zone
    res = predict.getProfectionByDate(at, zone, data.get('nodeRetrograde', False), data.get('asporb', -1))
    return {'chart': {'aspects': _aspects(res['chart']['aspects'])}}


def _arc_slim(res):
    return {'chart': {'objects': _objects(res['chart']['objects']), 'aspects': _aspects(res['chart']['aspects'])}}


def _solararc(predict, data, at, opts):
    return _arc_slim(predict.getSolarArcByDate(at, data.get('asporb', 1), data.get('nodeRetrograde', False), zone=(data.get('dirZone') or None)))


def _planetaryarc(predict, data, at, opts):
    return _arc_slim(predict.getPlanetaryArcByDate(at, data.get('asporb', 1), data.get('nodeRetrograde', False),
                                                   data.get('arcSource', const.MOON), zone=(data.get('dirZone') or None)))


def _persianchart(predict, data, at, opts):
    res = predict.getPersianDirectedByDate(at, data.get('rateKey', 'persian'), data.get('asporb', 1), data.get('nodeRetrograde', False),
                                           data.get('direction', 'direct'), zone=(data.get('dirZone') or None),
                                           persianYear=data.get('persianYear', 'solar'))
    return {'chart': {'aspects': _aspects(res['chart']['aspects'])}}


KINDS = {
    'solarreturn': _solarreturn, 'lunarreturn': _lunarreturn, 'givenyear': _givenyear, 'profection': _profection,
    'solararc': _solararc, 'planetaryarc': _planetaryarc, 'persianchart': _persianchart,
}


def _each(fn, dates):
    out = []
    bad = 0
    for at in dates:
        try:
            out.append(fn(at))
        except Exception:
            bad += 1
            out.append(None)
    if dates and bad == len(dates):
        raise ValueError('no moment could be computed')
    return out


def predict_points(kind, data):
    """/predict/<kind> 的一串时刻版;古典口径的请求级临界区由端点的装饰器负责(与逐点端点同一处)。"""
    dates, opts = moment_list(data.get('datetime'))
    body = dict(data)
    body['tradition'] = False
    body['datetime'] = None
    predict = PerChart(body).getPredict()
    fn = KINDS[kind]
    return {'points': _each(lambda at: fn(predict, body, at, opts), dates)}


# ── 次限 / 三限 / 次要推运、赤纬推运 ─────────────────────────────────────
_METHODS = ('secondary', 'tertiary', 'minor')


class _PositionsChart(PerChart):
    """只要星位与四轴的盘:起盘部分照 PerChart 原样走(历元 / 岁差 / 测站 / 真交点),其后逐星打标签(尊贵、恒星、围攻、
    度数性质…)那一整段不做 —— 那些只加属性,不动黄经。唯一会动星位的站心月照做。"""

    def reinit(self):
        self._applyTopoMoon()


def _event_points(points):
    keep = set(DEFAULT_EVENT_PLANETS) | {const.ASC, const.MC}
    return [p for p in points if p['id'] in keep]


def _can_use_positions(params):
    # 南半球盘式会整张搬动、两种自定义宫制要用到福点:这几种照整张盘算
    return not params.get('southchart') and getHSys(params.get('hsys', 0)) not in (custHouse_Equal_MC_Middle, custHouse_Fortuna_Whole)


def _progressed_points(params, jd):
    p = chart_params_from_jd(params, jd)
    if _can_use_positions(p):
        dt = Datetime(p['date'], p['time'], p.get('zone', '+00:00'))
        keep = set(DEFAULT_EVENT_PLANETS)
        p['objlists'] = [o for o in objectsForJD(dt.jd) if o in keep]
        p['needpars'] = False
        chart = _PositionsChart(p)
        if not _angles_in_houses(chart.chart):
            raise ValueError('derived chart')
    else:
        chart = PerChart(p)
    return _event_points(chart_points(chart, include_angles=True))


def _target_dt(data, params, at):
    date, _, time = at.partition(' ')
    return Datetime(date, time or data.get('targetTime') or '12:00:00', params.get('zone', '+00:00'))


def progression_points(data):
    """/astroextra/progressions 的一串时刻版:给了 method 就只算那一种。"""
    dates, _ = moment_list(data.get('targetDate'))
    params = base_params(data)
    params.pop('targetDate', None)
    natal_dt = dt_from_data(params)
    natal = _event_points(chart_points(PerChart(copy.deepcopy(params)), include_angles=True))
    minor = data.get('minorVariant') or 'synodic'
    aspects = data.get('aspects') or [0, 60, 90, 120, 180]
    orb = safe_float(data.get('orb', 1.5), 1.5)
    methods = [m for m in _METHODS if m == data.get('method')] or list(_METHODS)
    # 逐点端点三法一起算、任何一法的盘建不成就整点没有结果:不等宫制时照样三法都排一遍,给空的时刻才对得上
    cast = methods if getHSys(params.get('hsys', 0)) == const.HOUSES_WHOLE_SIGN else _METHODS

    def one(at):
        target = _target_dt(data, params, at)
        points = {m: _progressed_points(params, progression_date(natal_dt, target, m, minor)) for m in cast}
        return {'methods': [{'method': m, 'aspectsToNatal': aspects_between(points[m], natal, aspects, orb)} for m in methods]}
    return {'points': _each(one, dates)}


def declination_points(data):
    """/astroextra/jaynesprog 的一串时刻版。"""
    dates, _ = moment_list(data.get('targetDate'))
    params = base_params(data)
    natal_dt = dt_from_data(params)
    natal = _decls_at(natal_dt.jd)
    orb = safe_float(data.get('orb', 1.0), 1.0)
    minor = data.get('minorVariant') or 'synodic'

    def one(at):
        target = _target_dt(data, params, at)
        return {'methods': [{'method': m, 'parallels': decl_parallels(_decls_at(progression_date(natal_dt, target, m, minor)), natal, orb)} for m in _METHODS]}
    return {'points': _each(one, dates)}
