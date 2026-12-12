import {terrainHeight} from './terrain.js';

export function shapeTerrainTile(positions, ox, oz) {
  const normals=new Float32Array(positions.length);
  for(let i=0;i<positions.length;i+=3){
    const x=positions[i]+ox,z=positions[i+2]+oz;
    positions[i+1]=terrainHeight(x,z);
    const nx=terrainHeight(x-.18,z)-terrainHeight(x+.18,z);
    const nz=terrainHeight(x,z-.18)-terrainHeight(x,z+.18);
    const length=Math.hypot(nx,.36,nz);
    normals[i]=nx/length;normals[i+1]=.36/length;normals[i+2]=nz/length;
  }
  return {positions,normals};
}
