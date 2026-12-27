import React from 'react';

// 书架这一组页面用的小图标(16 格线条,跟字同色)
const ICONS = {
	tick: <path d="M3.5 8.5l3 3 6-7" />,
	half: <React.Fragment><circle cx="8" cy="8" r="5.3" /><path d="M8 2.7a5.3 5.3 0 0 1 0 10.6z" fill="currentColor" stroke="none" /></React.Fragment>,
	frag: <path d="M3 5h10M3 8h5.5M3 11h8" />,
	scan: <React.Fragment><path d="M3 6V3h3M10 3h3v3M13 10v3h-3M6 13H3v-3" /><circle cx="8" cy="8" r="1.6" /></React.Fragment>,
	stack: <React.Fragment><rect x="2.8" y="5.2" width="8" height="8" rx="1" /><path d="M5.6 2.8h7.6v7.6" /></React.Fragment>,
	back: <path d="M9.8 3.5L5.3 8l4.5 4.5" />,
	close: <path d="M4.5 4.5l7 7M11.5 4.5l-7 7" />,
	copy: <React.Fragment><rect x="5.5" y="5.5" width="7.5" height="7.5" rx="1.2" /><path d="M3 10.5V4a1 1 0 0 1 1-1h6.5" /></React.Fragment>,
	ext: <path d="M9 3h4v4M13 3L7.5 8.5M11.5 9.5V13H3V4.5h3.5" />,
	search: <React.Fragment><circle cx="7" cy="7" r="4.2" /><path d="M10.2 10.2L13.5 13.5" /></React.Fragment>,
	enter: <path d="M12.5 3.5v5a1.5 1.5 0 0 1-1.5 1.5H4M6.5 7.5L4 10l2.5 2.5" />,
	filter: <path d="M2.5 4.5h11M4.5 8h7M6.5 11.5h3" />,
	sort: <path d="M5.5 6.5L8 4l2.5 2.5M5.5 9.5L8 12l2.5-2.5" />,
	sortAsc: <path d="M8 12.5V3.5M4.5 7L8 3.5 11.5 7" />,
	sortDesc: <path d="M8 3.5v9M4.5 9L8 12.5 11.5 9" />,
};
export default function Ic({ n, size = 14 }){
	return <svg className={`dianji-ic is-${n}`} width={size} height={size} viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">{ICONS[n]}</svg>;
}
