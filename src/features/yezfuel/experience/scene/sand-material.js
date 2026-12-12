import * as THREE from 'three';
import {glslNoise} from './math.js';
export async function createSandMaterial(renderer,assets) {
  const [color,normal,rough,height,occlusion]=await Promise.all(['diff','nor_gl','rough','disp','occlusion'].map(n=>assets.texture(n)));
  for(const map of [color,normal,rough,height]){map.wrapS=map.wrapT=THREE.RepeatWrapping;map.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy())}
  color.colorSpace=THREE.SRGBColorSpace;

  const material=new THREE.MeshStandardMaterial({color:0xe9b78e,map:color,normalMap:normal,normalScale:new THREE.Vector2(.6,.6),roughnessMap:rough,roughness:.96});
  material.ownedTextures=[height,occlusion];
  material.onBeforeCompile=s=>{
    s.uniforms.sandColor={value:color};s.uniforms.sandNormal={value:normal};s.uniforms.sandRough={value:rough};s.uniforms.sandHeight={value:height};s.uniforms.sandOcclusion={value:occlusion};
    s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 vSandWorld;').replace('#include <worldpos_vertex>','#include <worldpos_vertex>\nvSandWorld=(modelMatrix*vec4(transformed,1.)).xyz;');
    s.fragmentShader=s.fragmentShader.replace('#include <common>',`#include <common>
      varying vec3 vSandWorld;
      uniform sampler2D sandColor,sandNormal,sandRough,sandHeight,sandOcclusion;
      ${glslNoise}
      // Both sample scales share the same domain warp across all four PBR maps.
      vec2 sandUV(vec2 p){return p/10.5+vec2(noise2(p*.023),noise2(p*.027+27.))*.24;}
      float sandBlend(vec2 p){return smoothstep(.25,.75,noise2(p*.075+10.));}
      vec4 sandSample(sampler2D tex,vec2 p){
        vec2 uv=sandUV(p);float k=sandBlend(p);
        return mix(texture2D(tex,uv),texture2D(tex,uv*.733+vec2(.413,.719)),k);
      }
    `).replace('#include <map_fragment>',`
      vec2 ground=vSandWorld.xz;
      vec3 scan=sandSample(sandColor,ground).rgb;
      float macro=fbm(ground*.072);
      float lum=dot(scan,vec3(.2126,.7152,.0722));
      vec3 mineralColor=mix(vec3(.94,.91,.89),vec3(1.04,1.01,.98),smoothstep(.26,.73,macro));
      vec3 cleanScan=mix(vec3(lum),scan,.24);
      // Retain scan contrast, without the previous large albedo/exposure boost.
      diffuseColor.rgb*=cleanScan*1.45*mineralColor*(.96+.22*(macro-.5));
    `).replace('#include <roughnessmap_fragment>',`
      float roughnessFactor=clamp(roughness*(.79+.23*sandSample(sandRough,vSandWorld.xz).g),.80,1.0);
    `).replace('#include <normal_fragment_maps>',`
      vec3 scanNormal=sandSample(sandNormal,vSandWorld.xz).xyz*2.0-1.0;
      vec3 groundT=normalize(mat3(viewMatrix)*vec3(1.,0.,0.));
      vec3 t=normalize(groundT-normal*dot(groundT,normal));
      vec3 b=normalize(cross(normal,t));
      normal=normalize(normal*max(.55,scanNormal.z)+.54*scanNormal.x*t+.54*scanNormal.y*b);
      // Height derivatives in the surface basis add shallow relief, not screen-space grain.
      float microHeight=sandSample(sandHeight,vSandWorld.xz).r*.075;
      vec3 sx=dFdx(-vViewPosition),sy=dFdy(-vViewPosition);
      vec3 r1=cross(sy,normal),r2=cross(normal,sx);
      float det=dot(sx,r1);
      vec3 gradient=sign(det)*(dFdx(microHeight)*r1+dFdy(microHeight)*r2);
      normal=normalize(abs(det)*normal-gradient);
      float ripplePhase=vSandWorld.x*12.6+vSandWorld.z*4.1+fbm(vSandWorld.xz*.25)*17.+sin(vSandWorld.z*.11)*5.;
      float rippleVisibility=(1.-smoothstep(1.2,3.1,fwidth(ripplePhase)))*mix(.12,1.,smoothstep(.30,.70,fbm(vSandWorld.xz*.19)));
      float windRidge=(cos(ripplePhase)+.22*cos(ripplePhase*2.))*rippleVisibility*(.55+.45*noise2(vSandWorld.xz*.13));
      normal=normalize(normal+t*windRidge*.09-b*windRidge*.029);
    `).replace('#include <aomap_fragment>',`#include <aomap_fragment>
      float skyVisibility=texture2D(sandOcclusion,vSandWorld.xz/264.+.5).r;
      float grainCavity=mix(.91,1.,smoothstep(.15,.66,sandSample(sandHeight,vSandWorld.xz).r));
      reflectedLight.indirectDiffuse*=skyVisibility*grainCavity;
    `);
  };
  return material;
}
