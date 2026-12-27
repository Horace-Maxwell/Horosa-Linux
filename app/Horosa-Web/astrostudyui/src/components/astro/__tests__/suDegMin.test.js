// 宿度从宿头量起,可以超过三十度;座内度数仍在三十度以内。
import { signDegMin, suDegMin } from '../AstroHelper';

it('宿内度分不按三十度折回', ()=>{
	expect(suDegMin(30.775)).toEqual([30, 46]);
	expect(suDegMin(4.375)).toEqual([4, 22]);
	expect(suDegMin(5.2)).toEqual([5, 12]);
	expect(suDegMin(-1)).toEqual([359, 0]);
	expect(suDegMin('x')).toEqual([0, 0]);
	expect(signDegMin(30.775)).toEqual([0, 46]);
});
