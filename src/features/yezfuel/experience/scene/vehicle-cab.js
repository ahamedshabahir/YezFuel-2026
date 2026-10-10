import * as THREE from 'three';
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';

// Original, unbranded European forward-control cab. Metres, front toward +Z.
// The cab is shared by the side elevation, top-down sprite and live desert GLB.
export function buildCab(materials){
 const root=new THREE.Group();root.name='Cab';
 const m={...materials,
  paint:new THREE.MeshPhysicalMaterial({name:'Cab pearl silver',color:0xdde1df,metalness:.38,roughness:.29,clearcoat:.65,clearcoatRoughness:.19}),
  seal:new THREE.MeshStandardMaterial({name:'Window seals and mouldings',color:0x171b1d,roughness:.77}),
  seam:new THREE.MeshStandardMaterial({name:'Pressed panel recesses',color:0x697378,metalness:.35,roughness:.48}),
  glass:new THREE.MeshPhysicalMaterial({name:'Smoked reflective cab glazing',color:0x334349,metalness:.38,roughness:.21,clearcoat:1,clearcoatRoughness:.06}),
  glassLight:new THREE.MeshPhysicalMaterial({name:'Glazing sky reflection',color:0x72838a,metalness:.72,roughness:.17,clearcoat:1}),
  lens:new THREE.MeshPhysicalMaterial({name:'Headlamp lenses',color:0xdde4e5,metalness:.35,roughness:.12,clearcoat:1}),
 };
 const add=(g,mat,x=0,y=0,z=0)=>{const mesh=new THREE.Mesh(g,mat);mesh.position.set(x,y,z);mesh.castShadow=mesh.receiveShadow=true;root.add(mesh);return mesh};
 const box=(w,h,d,x,y,z,mat=m.paint,r=0)=>add(r?new RoundedBoxGeometry(w,h,d,3,r):new THREE.BoxGeometry(w,h,d),mat,x,y,z);
 function rod(a,b,r=.01,mat=m.seam){const va=new THREE.Vector3(...a),vb=new THREE.Vector3(...b),v=vb.clone().sub(va);const mesh=add(new THREE.CylinderGeometry(r,r,v.length(),10),mat,...va.clone().add(vb).multiplyScalar(.5).toArray());mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),v.normalize());return mesh}
 function path(points,r=.009,mat=m.seam){for(let i=1;i<points.length;i++)rod(points[i-1],points[i],r,mat)}
 function sideShape(points,x,mat,depth=.015){const s=new THREE.Shape();points.forEach(([z,y],i)=>i?s.lineTo(z,y):s.moveTo(z,y));s.closePath();const g=new THREE.ExtrudeGeometry(s,{depth,steps:1,bevelEnabled:false});if(mat===m.glass){const pos=g.attributes.position,uv=g.attributes.uv;for(let i=0;i<pos.count;i++)uv.setXY(i,(pos.getX(i)-4.963)/1.634,1-(pos.getY(i)-2.768)/.651)}const mesh=add(g,mat,x,0,0);mesh.rotation.y=-Math.PI/2;return mesh}
 function frontQuad(points,mat){const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(points.map(([x,y,z])=>[x,y,z+.05]).flat(),3));g.setAttribute('uv',new THREE.Float32BufferAttribute([0,0,1,0,1,1,0,1],2));g.setIndex([0,1,2,0,2,3]);g.computeVertexNormals();return add(g,mat)}
 // Pressed sheet-metal profile, curved roof, inclined A-pillar, integrated wheel opening.
 const shell=new THREE.Shape();shell.moveTo(4.10,1.02);shell.lineTo(4.10,3.48);
 shell.quadraticCurveTo(4.10,3.72,4.36,3.73);shell.lineTo(6.20,3.73);
 shell.quadraticCurveTo(6.42,3.72,6.50,3.50);shell.lineTo(6.82,2.69);
 shell.quadraticCurveTo(6.88,2.53,6.88,2.30);shell.lineTo(6.88,1.03);
 shell.lineTo(5.914,1.03);shell.absarc(5.38,.61,.68,Math.asin(.42/.68),Math.PI-Math.asin(.42/.68),false);
 shell.lineTo(4.10,1.03);shell.closePath();
 const skin=add(new THREE.ExtrudeGeometry(shell,{depth:2.26,steps:1,bevelEnabled:true,bevelSegments:4,bevelSize:.035,bevelThickness:.055,curveSegments:24}),m.paint,1.13);skin.rotation.y=-Math.PI/2;skin.name='Sculpted cab shell';
 // Subtle roof crown; no separate pill-shaped roof block.
 box(2.19,.075,1.68,0,3.746,5.22,m.paint,.035);
 for(const x of [-.79,-.4,0,.4,.79])box(.024,.019,1.37,x,3.793,5.18,m.paint,.009);
 box(2.07,.048,.11,0,3.724,6.19,m.seal,.016);
 for(const x of [-.85,-.43,.43,.85])box(.10,.032,.075,x,3.754,6.19,m.amber,.012);
 // Large inclined windscreen with rubber surround and a single continuous glass surface.
 frontQuad([[-1.055,2.73,6.837],[1.055,2.73,6.837],[1.018,3.50,6.524],[-1.018,3.50,6.524]],m.seal).name='Windscreen surround';
 frontQuad([[-.993,2.787,6.830],[.993,2.787,6.830],[.963,3.446,6.558],[-.963,3.446,6.558]],m.glass).name='Windscreen';
 for(const side of [-1,1]){
  const x=side*1.194;
  // Correct tapered side glazing with a narrow quarter-light, rather than two square windows.
  sideShape([[4.91,2.71],[6.68,2.71],[6.42,3.48],[4.91,3.48]],x,m.seal);
  sideShape([[4.963,2.768],[6.597,2.768],[6.374,3.419],[4.963,3.419]],x+side*.008,m.glass);
  path([[x+side*.026,2.762,6.20],[x+side*.026,3.42,6.20]],.018,m.seal);
  // Recessed door perimeter and shoulder crease, clear of the wheel opening.
  path([[x,3.55,4.81],[x,2.18,4.81],[x,1.54,4.84],[x,1.48,5.04],[x,1.48,5.89],[x,1.66,6.22],[x,2.64,6.70]],.0085);
  path([[x,2.61,4.24],[x,2.61,6.66]],.012,m.paint);
  path([[x,2.15,4.87],[x,2.15,6.71]],.008);
  box(.045,.115,.31,x+side*.011,2.37,5.06,m.seal,.026);
  box(.053,.034,.24,x+side*.019,2.391,5.075,m.chrome,.012);
  // Sleeper-panel pressed ribs and lower side vent.
  for(let y=2.85;y<3.45;y+=.14)box(.022,.023,.50,x,y,4.47,m.seam,.01);
  box(.036,.19,.29,x+side*.006,1.78,4.42,m.seal,.025);
  for(let y=1.72;y<1.86;y+=.04)box(.045,.011,.225,x+side*.015,y,4.42,m.seam);
  // Continuous wheel-arch moulding. The open shell exposes the tyre instead of covering it.
  const arch=[];for(let i=0;i<=40;i++){const a=.35+(Math.PI-.7)*i/40;arch.push([side*1.206,.61+.705*Math.sin(a),5.38+.705*Math.cos(a)])}path(arch,.047,m.seal);
  // Two deeply recessed, treaded access steps ahead of the front wheel.
  box(.12,.50,.57,side*1.18,1.28,6.49,m.seal,.03);
  for(const y of [1.06,1.35]){
   box(.27,.058,.53,side*1.25,y,6.49,m.chrome,.015);
   for(let z=6.29;z<6.74;z+=.058)box(.235,.012,.022,side*1.25,y+.036,z,m.seal);
  }
  // Two mirror heads, sturdy arms and silver reflective rear faces.
  rod([side*1.19,3.38,6.39],[side*1.48,3.30,6.59],.029,m.seal);
  rod([side*1.19,2.75,6.59],[side*1.48,2.79,6.59],.022,m.seal);
  box(.22,.48,.20,side*1.49,3.095,6.60,m.seal,.047);
  box(.16,.38,.022,side*1.49,3.095,6.49,m.chrome,.022);
  box(.20,.18,.19,side*1.49,2.755,6.60,m.seal,.032);
  box(.15,.12,.022,side*1.49,2.755,6.494,m.chrome,.016);
  box(.047,.065,.18,x+side*.02,2.18,6.70,m.amber,.015);
 }
 // Front access panel, black grille, layered louvers and sculpted bumper.
 box(1.99,.31,.055,0,2.49,6.902,m.paint,.035);
 box(.29,.047,.012,0,2.50,6.936,m.chrome,.013);
 box(1.48,.66,.09,0,1.97,6.895,m.seal,.045);
 for(let y=1.70;y<2.27;y+=.081){box(1.37,.028,.07,0,y,6.953,m.black,.012);box(1.31,.009,.012,0,y+.016,6.994,m.seam)}
 box(2.35,.34,.24,0,1.21,6.84,m.seal,.06);
 box(1.19,.135,.027,0,1.185,6.973,m.black,.015);
 box(2.29,.07,.14,0,1.016,6.87,m.seam,.025);
 box(2.30,.44,.24,0,.795,6.84,m.seal,.045);
 box(1.16,.19,.026,0,.805,6.974,m.black,.024);
 for(let y=.74;y<.90;y+=.052)box(1.06,.019,.035,0,y,6.99,m.seam,.008);
 for(const side of [-1,1]){
  box(.39,.36,.26,side*.942,.835,6.84,m.paint,.04);
  box(.22,.105,.028,side*.942,.82,6.982,m.lens,.032);
 }
 box(2.16,.065,.16,0,.572,6.87,m.seam,.023);
 for(const side of [-1,1]){
  box(.44,.49,.16,side*.947,1.59,6.88,m.seal,.045);
  box(.365,.165,.04,side*.947,1.70,6.976,m.chrome,.026);
  box(.35,.142,.025,side*.947,1.70,7.004,m.lens,.026);
  box(.32,.095,.023,side*.947,1.48,6.977,m.lens,.024);
  for(const x of [.87,1.015]){const lens=add(new THREE.SphereGeometry(.052,16,8),m.lamp,side*x,1.7,7.022);lens.scale.set(1,1,.3)}
  for(let x=.80;x<1.1;x+=.055)box(.005,.115,.008,side*x,1.70,7.023,m.chrome);
  box(.33,.027,.02,side*.947,1.824,6.988,m.lamp,.009);
  box(.047,.099,.15,side*1.19,1.75,6.77,m.amber,.014);
 }
 box(.49,.115,.02,0,1.28,6.981,m.white,.008);
 // Wiper pivots, separate arms and blade rubbers follow the windscreen rake.
 for(const side of [-1,1]){
  rod([side*.19,2.773,6.930],[side*.61,2.88,6.890],.013,m.seal);
  rod([side*.49,2.863,6.899],[side*.91,2.918,6.878],.018,m.seal);
 }
 root.userData={detail:'Profiled cab, recessed door seams, inclined glazing, louvers, dual mirrors and treaded steps'};
 return root;
}
