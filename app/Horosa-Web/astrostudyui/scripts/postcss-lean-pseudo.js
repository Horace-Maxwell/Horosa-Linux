// antd 重置样式里的「*::before, *::after { box-sizing: border-box }」让引擎给每个元素各算两份伪元素样式,
// 哪怕那里根本没有伪元素(整页重算样式约三分之一花在这)。
// 换成等价写法:通配那条去掉两个伪元素,真正画得出伪元素的规则(写了 content 的)各自带上 border-box。
const postcss = require('postcss');

const PSEUDO = /::?(before|after)$/;
const UNIVERSAL_PSEUDO = /(^|\s)\*?::?(before|after)$/;

module.exports = postcss.plugin('lean-pseudo', ()=>(root)=>{
	root.walkRules((rule)=>{
		const decls = rule.nodes.filter((n)=>n.type === 'decl');
		if(rule.selectors.some((s)=>UNIVERSAL_PSEUDO.test(s)) && decls.length === 1 && decls[0].prop === 'box-sizing' && decls[0].value === 'border-box'){
			const rest = rule.selectors.filter((s)=>!UNIVERSAL_PSEUDO.test(s));
			if(rest.length){ rule.selectors = rest; }else{ rule.remove(); }
			return;
		}
		if(rule.selectors.some((s)=>PSEUDO.test(s)) && decls.some((d)=>d.prop === 'content') && !decls.some((d)=>d.prop === 'box-sizing')){
			rule.prepend({ prop: 'box-sizing', value: 'border-box' });
		}
	});
});
