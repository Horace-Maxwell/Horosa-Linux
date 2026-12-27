// 技法登记表的取用口。登记表引用各门的版式,各门的版式又用公共词表与中文写法;这两份要按技法取词时走这里,
// 不直接引登记表(那样首尾相接成环,先求值的一方会读到还没建好的东西)。登记表建好后把自己装进来。
let find = ()=>null;
export const installProfiles = (fn)=>{ find = fn; };
export const profileOf = (key)=>find(key);
