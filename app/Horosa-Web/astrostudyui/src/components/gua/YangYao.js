import Yao from './Yao';

class YangYao extends Yao{
	constructor(option){
		super(option);
		this.value = 1;
	}

	draw(){
		super.draw();
		let w = this.yaoWidth;

		let picsvg = this.svg.append('g');	
		picsvg.append('rect')
			.attr('stroke', this.color).attr('fill', this.color)
			.attr('x', this.x).attr('y', this.y)
			.attr('width', w).attr('height', this.height);

	}

}

export default YangYao;
