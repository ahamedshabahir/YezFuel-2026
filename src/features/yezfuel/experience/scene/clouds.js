import * as THREE from 'three';
import {Pass,FullScreenQuad} from 'three/addons/postprocessing/Pass.js';

export async function loadCloudVolume(assets){
  const data=new Uint8Array(await assets.binary('volume'));
  if(data.length!==96**3*4)throw new Error('Invalid cloud volume');
  const texture=new THREE.Data3DTexture(data,96,96,96);
  texture.format=THREE.RGBAFormat;texture.type=THREE.UnsignedByteType;
  texture.minFilter=texture.magFilter=THREE.LinearFilter;
  texture.wrapS=texture.wrapT=texture.wrapR=THREE.RepeatWrapping;
  texture.unpackAlignment=1;texture.needsUpdate=true;
  return texture;
}

// Finite, genuinely three-dimensional cumulus volumes. Perlin–Worley billows,
// cellular edge erosion, directional sun samples and approximate multiple scattering.
// All advection and weather are a function of the same scroll clock as the rig.
export class CloudPass extends Pass {
  constructor(mobile,volume){
    super();this.enabled=false;this.mobile=mobile;this.noise=volume;
    this.target=new THREE.WebGLRenderTarget(1,1,{type:THREE.HalfFloatType,depthBuffer:false});
    this.uniforms={uNoise:{value:volume},uView:{value:new THREE.Vector2(100,82)},uCenter:{value:new THREE.Vector2()},uCoverage:{value:0},uProgress:{value:0},uAtmosphere:{value:0},uDensity:{value:0},uSoftness:{value:0}};
    this.marchQuad=new FullScreenQuad(new THREE.ShaderMaterial({glslVersion:THREE.GLSL3,depthTest:false,depthWrite:false,uniforms:this.uniforms,
      vertexShader:`out vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}`,
      fragmentShader:`precision highp sampler3D;
      in vec2 vUv;out vec4 outColor;
      uniform sampler3D uNoise;uniform vec2 uView,uCenter;
      uniform float uCoverage,uProgress,uAtmosphere,uDensity;
      const vec3 SUN=vec3(-.619,.722,-.309);
      vec3 advect(vec3 p){return p-vec3(.94,0.,.34)*(uProgress-.65)*140.;}
      float cloudTop(vec2 p){
        vec4 broad=texture(uNoise,vec3(p.x/440.,.37,p.y/440.));
        vec2 warped=p+(broad.gb-.5)*37.;
        vec4 fine=texture(uNoise,vec3((warped.x*.8-warped.y*.6)/177.,.62,(warped.x*.6+warped.y*.8)/177.));
        return 73.+broad.g*48.+broad.r*31.+broad.b*15.+fine.g*11.+fine.b*4.;
      }
      float density(vec3 p){
        vec3 q=advect(p);
        vec3 warp=texture(uNoise,q/530.+vec3(.37,.13,.51)).gba-.5;
        vec4 shape=texture(uNoise,(q+warp*28.)*vec3(1.,1.35,1.)/640.);
        // Fractal inverse-Worley swells the broad Perlin mass into rounded lobes.
        float billow=shape.g*.625+shape.b*.25+shape.a*.125;
        float mass=shape.r*.72+billow*.28;
        vec2 screen=(p.xz-uCenter)/uView;
        float edge=smoothstep(.10,.56,length(screen*vec2(1.,1.15)));
        float weather=.65-uCoverage*.31-edge*(1.-uCoverage)*.12;
        float detail=texture(uNoise,q/125.+vec3(.18,.7,.31)).g;
        float ceiling=cloudTop(q.xz);
        float height=(p.y-48.)/(ceiling-48.);
        float profile=smoothstep(0.,.17,height)*(1.-smoothstep(.60,1.,height));
        float edgeMass=mass-weather-(1.-detail)*.055;
        float wisps=smoothstep(-.065,.015,edgeMass)*.018*(.45+.55*detail);
        float cloud=max(0.,edgeMass)*3.7+wisps;
        // A continuous overcast layer only closes the final tiny sky holes.
        cloud=max(cloud,smoothstep(.78,1.,uCoverage)*.60);
        // Footprint and extinction evolve independently: early banks are translucent.
        return cloud*profile*uDensity;
      }
      float lightDepth(vec3 p){
        float optical=0.,distance=3.;
        for(int j=0;j<${mobile?2:3};j++){
          float segment=4.*pow(1.8,float(j));
          optical+=density(p+SUN*distance)*segment;
          distance+=segment;
        }
        return optical;
      }
      void main(){
        if(uCoverage<=0.){outColor=vec4(0.);return;}
        vec2 world=uCenter+vec2(vUv.x-.5,.5-vUv.y)*uView;
        // Stable subpixel stratification: no elapsed-time shimmer or reverse lag.
        float jitter=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
        const int STEPS=${mobile?28:36};
        float stepSize=90./float(STEPS),transmittance=1.;vec3 scattered=vec3(0.);
        vec2 crown=advect(vec3(world.x,0.,world.y)).xz;
        vec3 normal=normalize(vec3(cloudTop(crown-vec2(1.5,0.))-cloudTop(crown+vec2(1.5,0.)),3.,cloudTop(crown-vec2(0.,1.5))-cloudTop(crown+vec2(0.,1.5))));
        float diffuse=.46+.54*max(0.,dot(normal,SUN));
        float cachedDepth=0.;bool haveLight=false;
        for(int i=0;i<STEPS;i++){
          vec3 p=vec3(world.x,145.-(float(i)+jitter)*stepSize,world.y);
          float d=density(p);
          if(d>.0005){
            if(!haveLight||i%2==0){cachedDepth=lightDepth(p);haveLight=true;}
            float depth=cachedDepth;
            float direct=exp(-depth*.38);
            float multiple=exp(-depth*.085)*.28;
            float sky=.24+.13*smoothstep(55.,145.,p.y);
            vec3 radiance=vec3(.96,.87,.75)*sky+vec3(1.,.86,.67)*(direct*1.65*diffuse+multiple);
            float alpha=1.-exp(-d*stepSize*.47);
            scattered+=transmittance*alpha*radiance;
            transmittance*=1.-alpha;
            if(transmittance<.002)break;
          }
        }
        // Fractional bank coverage keeps early billows translucent even where
        // a long ray crosses a dense lobe. This weights the actual scattered
        // volume (including its internal shadows), never a flat white overlay.
        float bankCoverage=smoothstep(0.,1.,uCoverage);
        float alpha=(1.-transmittance)*bankCoverage;
        scattered*=bankCoverage;
        // No visibility snap: the volume is optically opaque before this clamp.
        if(uCoverage>.9999){scattered/=max(alpha,.001);alpha=1.;}
        outColor=vec4(scattered,alpha);
      }`
    }));
    this.composite=new THREE.ShaderMaterial({depthTest:false,depthWrite:false,
      uniforms:{tScene:{value:null},tCloud:{value:this.target.texture},uAtmosphere:this.uniforms.uAtmosphere,uSoftness:this.uniforms.uSoftness,uTexel:{value:new THREE.Vector2()}},
      vertexShader:`varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}`,
      fragmentShader:`uniform sampler2D tScene,tCloud;uniform float uAtmosphere,uSoftness;uniform vec2 uTexel;varying vec2 vUv;
        void main(){
          vec4 cloud=texture2D(tCloud,vUv);
          // Only after opaque coverage: soften volume detail, then brighten its
          // warm scattering. The separate final pass reaches exact display white.
          if(uSoftness>0.){
            vec2 r=uTexel*(1.+uSoftness*5.);
            vec4 diffuse=cloud*.4;
            diffuse+=(texture2D(tCloud,vUv+vec2(r.x,0.))+texture2D(tCloud,vUv-vec2(r.x,0.))+texture2D(tCloud,vUv+vec2(0.,r.y))+texture2D(tCloud,vUv-vec2(0.,r.y)))*.15;
            cloud=mix(cloud,diffuse,uSoftness);
            cloud.rgb=mix(cloud.rgb,vec3(1.78,1.65,1.43)*cloud.a,uSoftness*.76);
          }
          vec3 ground=texture2D(tScene,vUv).rgb;
          ground=mix(ground,vec3(.98,.93,.83),uAtmosphere*.035);
          gl_FragColor=vec4(ground*(1.-cloud.a)+cloud.rgb,1.);
        }`});
    this.compositeQuad=new FullScreenQuad(this.composite);
  }
  update(story,camera){
    this.enabled=story.atmosphere>.0001&&story.white<1;
    this.uniforms.uDensity.value=story.cloudDensity;this.uniforms.uSoftness.value=story.cloudSoftness;
    this.uniforms.uCoverage.value=story.cloudCoverage;this.uniforms.uProgress.value=story.progress;this.uniforms.uAtmosphere.value=story.atmosphere;
    this.uniforms.uCenter.value.set(camera.position.x,camera.position.z);
    this.uniforms.uView.value.set((camera.right-camera.left)/camera.zoom,(camera.top-camera.bottom)/camera.zoom);
  }
  setSize(width,height){
    const scale=Math.min(.75,(this.mobile?480:720)/Math.max(width,height));
    this.target.setSize(Math.max(1,Math.round(width*scale)),Math.max(1,Math.round(height*scale)));
    this.composite.uniforms.uTexel.value.set(1/this.target.width,1/this.target.height);
  }
  render(renderer,writeBuffer,readBuffer){
    renderer.setRenderTarget(this.target);this.marchQuad.render(renderer);
    this.composite.uniforms.tScene.value=readBuffer.texture;
    renderer.setRenderTarget(this.renderToScreen?null:writeBuffer);this.compositeQuad.render(renderer);
  }
  dispose(){this.noise.dispose();this.target.dispose();this.marchQuad.material.dispose();this.marchQuad.dispose();this.composite.dispose();this.compositeQuad.dispose()}
}
