// 让出一次主线程:有消息通道就用它(定时器嵌套几层以后每次至少拖 4 毫秒,后台页更久);用完即关,不留通道
export function giveWay(){
	return new Promise((done)=>{
		if(typeof MessageChannel === 'undefined'){ setTimeout(done, 0); return; }
		const c = new MessageChannel();
		c.port1.onmessage = ()=>{ c.port1.close(); done(); };
		c.port2.postMessage(0);
	});
}
