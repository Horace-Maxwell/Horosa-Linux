//! 恢复窗口位置。窗口第一次排版之前,tao 在 Linux 上报的「外框尺寸」其实是坐标,`center()` 也拿它去算,
//! 贴着屏幕左边或上边的窗口会被当成在屏幕外、「居中」到右下角。所以只用内框尺寸,并且先判断再摆,窗口不来回跳。

use crate::*;
use tauri::{PhysicalPosition, PhysicalSize};

type Area = (PhysicalPosition<i32>, PhysicalSize<u32>);

/// 记住的坐标可能属于已经拔掉的显示器:与现有的哪一块都不相交就居中
pub(crate) fn place_window(window: &WebviewWindow, x: f64, y: f64, scale_factor: f64) {
    let wanted = LogicalPosition::new(x, y);
    let areas = |work: bool| -> Vec<Area> {
        let current = window.current_monitor().ok().flatten();
        let all = window.available_monitors().unwrap_or_default();
        let area = |m: &tauri::Monitor| match work {
            true => (m.work_area().position, m.work_area().size),
            false => (*m.position(), *m.size()),
        };
        current.iter().chain(&all).map(area).collect()
    };
    let position = match window.inner_size() {
        Ok(size) if !on_any(wanted.to_physical(scale_factor), size, &areas(false)) => areas(true)
            .first()
            .map(|area| Position::Physical(centered(*area, size))),
        _ => None,
    };
    let _ = window.set_position(position.unwrap_or(Position::Logical(wanted)));
}

/// 一块显示器也查不到时不算在屏幕外
pub(crate) fn on_any(at: PhysicalPosition<i32>, size: PhysicalSize<u32>, areas: &[Area]) -> bool {
    let meets = |at: i32, length: u32, from: i32, span: u32| {
        at < from.saturating_add(span as i32) && at.saturating_add(length as i32) > from
    };
    areas.is_empty()
        || areas.iter().any(|(origin, area)| {
            meets(at.x, size.width, origin.x, area.width)
                && meets(at.y, size.height, origin.y, area.height)
        })
}

/// 比工作区还大的窗口对齐左上角,标题栏才够得着
pub(crate) fn centered((origin, area): Area, size: PhysicalSize<u32>) -> PhysicalPosition<i32> {
    let spare = |area: u32, size: u32| (area.saturating_sub(size) / 2) as i32;
    PhysicalPosition::new(
        origin.x + spare(area.width, size.width),
        origin.y + spare(area.height, size.height),
    )
}
