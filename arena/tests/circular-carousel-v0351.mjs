import {CAROUSEL_DURATION,wrapCarouselIndex,carouselOffset,orbitalPose,carouselPose,carouselTween,carouselEase} from '../lobby-policy.mjs';
let count=0;const check=(label,ok)=>{if(!ok)throw Error(label);count++},near=(a,b)=>Math.abs(a-b)<1e-6;
check('reference duration',CAROUSEL_DURATION===650);
check('empty wrap safe',wrapCarouselIndex(1,0)===0);check('wrap negative',wrapCarouselIndex(-1,50)===49);check('wrap positive',wrapCarouselIndex(50,50)===0);
const center=orbitalPose(0),above=orbitalPose(-1),below=orbitalPose(1),outer=orbitalPose(2);
check('center at origin',center.x===0&&center.y===0&&center.scale===1&&center.opacity===1);
check('vertical mirror',near(above.x,below.x)&&near(above.y,-below.y));check('curved horizontal recession',outer.x<below.x&&below.x<0);check('scale depth',center.scale>below.scale&&below.scale>outer.scale);check('opacity depth',center.opacity>below.opacity&&below.opacity>outer.opacity);check('z depth',center.z>below.z&&below.z>outer.z);
check('exact ref angles',near(below.y,Math.sin(Math.PI/5))&&near(below.x,Math.cos(Math.PI/5)-1));check('five at rest',[-3,-2,-1,0,1,2,3].filter(d=>orbitalPose(d).visible).length===5);
check('seam last to first',carouselOffset(49,0,50)===-1&&carouselOffset(0,49,50)===1);
check('two item tie follows direction',carouselOffset(1,0,2,1)===-1&&carouselOffset(1,0,2,-1)===1);
for(const total of [1,2,3,4,5,6,7,50]){for(const selected of [0,total-1]){const list=Array.from({length:total},(_,i)=>carouselPose(i,selected,total));check('visible count '+total+' '+selected,list.filter(p=>p.visible).length===Math.min(total,5));check('one active '+total+' '+selected,list.filter(p=>p.offset===0).length===1)}}
check('easing endpoints',carouselEase(0)===0&&carouselEase(1)===1);check('ease-out',carouselEase(.25)>.5&&carouselEase(.75)>.95);check('monotonic easing',Array.from({length:100},(_,i)=>carouselEase(i/100)<=carouselEase((i+1)/100)).every(Boolean));
const mid=carouselTween(above,center,.5, -1);check('true curved intermediate',near(mid.x,Math.cos(Math.PI/10)-1)&&near(mid.y,-Math.sin(Math.PI/10)));check('not a straight chord',!near(mid.x,(above.x+center.x)/2));
const wrap=carouselTween(above,below,.5,1);check('wrapped card invisible at seam',!wrap.visible&&wrap.opacity===0);check('wrapped card enters opposite side',carouselTween(above,below,.8,1).offset>0);check('wrapped card exits previous side',carouselTween(above,below,.2,1).offset<0);check('wrap target exact',carouselTween(above,below,1,1)===below);
const interrupted=carouselTween(below,center,.34,1);check('retarget begins same pose',carouselTween(interrupted,above,0,1)===interrupted);check('retarget no opacity discontinuity',near(carouselTween(interrupted,above,.000001,1).opacity,interrupted.opacity));
console.log(count+' circular carousel math checks passed');
