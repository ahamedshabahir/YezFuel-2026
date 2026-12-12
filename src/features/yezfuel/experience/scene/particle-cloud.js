import * as THREE from 'three';
import {random,glslNoise} from './math.js';

// Shared renderer only: exhaust and tire dust each own a material, geometry,
// emitter set, particle samples and density envelope.
export function createParticleCloud(scene,{count,seed,color,order=3}){
  const rng=random(seed),positions=new Float32Array(count*3),sizes=new Float32Array(count),alphas=new Float32Array(count),seeds=new Float32Array(count);
  const geometry=new THREE.BufferGeometry();
  for(let i=0;i<count;i++)seeds[i]=rng();
  geometry.setAttribute('position',new THREE.BufferAttribute(positions,3).setUsage(THREE.DynamicDrawUsage));
  geometry.setAttribute('aSize',new THREE.BufferAttribute(sizes,1).setUsage(THREE.DynamicDrawUsage));
  geometry.setAttribute('aAlpha',new THREE.BufferAttribute(alphas,1).setUsage(THREE.DynamicDrawUsage));
  geometry.setAttribute('aSeed',new THREE.BufferAttribute(seeds,1));
  const material=new THREE.ShaderMaterial({transparent:true,depthWrite:false,uniforms:{uProgress:{value:0},uPixelScale:{value:10},uColor:{value:new THREE.Color(color)}},vertexShader:`
    attribute float aSize,aAlpha,aSeed;uniform float uPixelScale;varying float vAlpha,vSeed;
    void main(){gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);gl_PointSize=min(170.,aSize*uPixelScale);vAlpha=aAlpha;vSeed=aSeed;}
  `,fragmentShader:`
    uniform float uProgress;uniform vec3 uColor;varying float vAlpha,vSeed;
    ${glslNoise}
    void main(){
      vec2 uv=gl_PointCoord-.5;
      float n=fbm(uv*5.8+vec2(vSeed*21.,uProgress*8.));
      float edge=length(uv*2.)+(n-.5)*.50;
      float mask=1.-smoothstep(.12,.92,edge);
      float a=mask*smoothstep(.12,.82,n)*vAlpha;
      if(a<.0005)discard;
      gl_FragColor=vec4(uColor*(.94+n*.12),a);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }
  `});
  const points=new THREE.Points(geometry,material);points.frustumCulled=false;points.renderOrder=order;scene.add(points);
  const world=new THREE.Vector3();
  return {
    count,seeds,points,
    resize(height,dpr,viewHeight){material.uniforms.uPixelScale.value=height*dpr/viewHeight},
    setParticle(i,sample,emitter,intensity){
      // The emitter transform is always the same rear marker, regardless of scroll sign.
      world.set(sample.x,sample.y,sample.z).applyMatrix4(emitter.matrixWorld);
      positions[i*3]=world.x;positions[i*3+1]=world.y;positions[i*3+2]=world.z;
      sizes[i]=sample.size;alphas[i]=sample.alpha*intensity;
    },
    commit(progress,intensity){
      material.uniforms.uProgress.value=progress;points.visible=intensity>.0005;
      geometry.attributes.position.needsUpdate=true;geometry.attributes.aSize.needsUpdate=true;geometry.attributes.aAlpha.needsUpdate=true;
    }
  };
}
