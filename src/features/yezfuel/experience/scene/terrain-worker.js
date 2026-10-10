import {shapeTerrainTile} from './terrain-tile.js';
self.onmessage=({data})=>{
 const result=shapeTerrainTile(data.positions,data.ox,data.oz);
 self.postMessage(result,[result.positions.buffer,result.normals.buffer]);
};
