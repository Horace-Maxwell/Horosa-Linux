// 画布工具条的图标:一笔线条、同一粗细,跟全站图标一样用 currentColor。
import React from 'react';

const P = {
	image: <><rect x="3.5" y="4.5" width="17" height="15" rx="2" /><path d="M4 16l4.6-4.6 3.8 3.8 2.4-2.4 5.2 5.2" /><circle cx="15.6" cy="8.9" r="1.3" /></>,
	frame: <><path d="M4 8V5.5A1.5 1.5 0 0 1 5.5 4H8M16 4h2.5A1.5 1.5 0 0 1 20 5.5V8M20 16v2.5a1.5 1.5 0 0 1-1.5 1.5H16M8 20H5.5A1.5 1.5 0 0 1 4 18.5V16" /><rect x="8" y="8" width="8" height="8" /></>,
	door: <><path d="M4 20h16M7 20V4.5h8V20" /><path d="M15 20c3.2-1.4 5-4 5-7.6" strokeDasharray="1.5 2.4" /><path d="M12.4 12v1.4" /></>,
	north: <><circle cx="12" cy="13" r="7" /><path d="M12 9.2l2.4 6.4L12 14.4l-2.4 1.2z" /><path d="M10.4 4V1.6l3.2 2.4V1.6" /></>,
	marker: <><path d="M12 21c4-4.7 6-8.2 6-10.6a6 6 0 1 0-12 0C6 12.8 8 16.3 12 21z" /><circle cx="12" cy="10.4" r="2.1" /></>,
	undo: <path d="M8.5 5L4.5 9l4 4M5 9h9a5 5 0 0 1 0 10h-4" />,
	redo: <path d="M15.5 5l4 4-4 4M19 9h-9a5 5 0 0 0 0 10h4" />,
	minus: <path d="M6 12h12" />,
	plus: <path d="M6 12h12M12 6v12" />,
	fit: <path d="M9 4H5.5A1.5 1.5 0 0 0 4 5.5V9M15 4h3.5A1.5 1.5 0 0 1 20 5.5V9M20 15v3.5a1.5 1.5 0 0 1-1.5 1.5H15M9 20H5.5A1.5 1.5 0 0 1 4 18.5V15" />,
	hand: <path d="M7.5 12.5V6.8a1.4 1.4 0 0 1 2.8 0V11 4.9a1.4 1.4 0 0 1 2.8 0V11 6.2a1.4 1.4 0 0 1 2.8 0v5.6-3.1a1.4 1.4 0 0 1 2.8 0v5.3c0 3.9-2.3 6.5-5.9 6.5-2.7 0-4.2-1.1-5.6-3.3l-2.5-3.9a1.4 1.4 0 0 1 2.3-1.6z" />,
	snap: <><path d="M6 4v8a6 6 0 0 0 12 0V4h-3.6v8a2.4 2.4 0 0 1-4.8 0V4z" /><path d="M6 8h3.6M14.4 8H18" /></>,
};
export default function PlanIcon({ name }){
	return <svg className="fsd-ico" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{P[name]}</svg>;
}
