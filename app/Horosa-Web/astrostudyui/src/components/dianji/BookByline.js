import React from 'react';

// 作者栏里写的不是人名,是「没有署名 / 署名不一 / 待考」这句话:照界面语言显示
const NOT_A_NAME = /^佚名$|^不著.者$|题署|題署|待考|作者不詳|舊題汇编|舊題撰者|责任各异|^传统著录/;
// 「舊題某某」「某某（舊題）」:「舊題」是说明(照界面语言),后面 / 前面的才是人名
const BY_REPUTE = /^(舊題)(.+)$|^(.+)(（舊題）)$/;

// 「朝代 · 作者」:作者姓名照原书写法(不随界面语言变),朝代与「佚名」一类的话是界面文字,照界面语言显示
// children:检索时标出命中字的那一份(整栏照原文,不拆)
export function AuthorName({ name, children }){
	if(NOT_A_NAME.test(name)){ return <span>{name === '佚名' ? name : children || name}</span>; }
	const m = children ? null : BY_REPUTE.exec(name);
	if(!m){ return <span className="horosa-script-keep">{children || name}</span>; }
	const said = <span className={`dianji-by-repute${m[1] ? '' : ' is-after'}`} data-horosa-i18n="djby">{m[1] || m[4]}</span>;
	const who = <span className="horosa-script-keep">{m[2] || m[3]}</span>;
	return m[1] ? <React.Fragment>{said}{who}</React.Fragment> : <React.Fragment>{who}{said}</React.Fragment>;
}

export default function BookByline({ book }){
	const { dynasty, author } = book || {};
	if(!dynasty && !author){ return <span>佚名</span>; }
	return <React.Fragment>{dynasty ? <span>{dynasty}</span> : null}{dynasty && author ? ' · ' : null}{author ? <AuthorName name={author} /> : null}</React.Fragment>;
}
