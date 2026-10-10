// Release each shared GPU resource once; also visit shader-only texture uniforms.
export function disposeObject(root){
  const geometries=new Set(),materials=new Set(),textures=new Set();
  root?.traverse(node=>{
    if(node.geometry)geometries.add(node.geometry);
    if(node.material)for(const m of Array.isArray(node.material)?node.material:[node.material])materials.add(m);
    node.shadow?.dispose();
    if(node.isInstancedMesh)node.dispose();
  });
  for(const material of materials){
    for(const value of Object.values(material))if(value?.isTexture)textures.add(value);
    for(const uniform of Object.values(material.uniforms||{}))if(uniform.value?.isTexture)textures.add(uniform.value);
    for(const texture of material.ownedTextures||[])textures.add(texture);
    material.dispose();
  }
  for(const texture of textures)texture.dispose();
  for(const geometry of geometries)geometry.dispose();
  root?.clear();
}
