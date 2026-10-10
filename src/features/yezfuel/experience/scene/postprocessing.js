import * as THREE from 'three';
import {EffectComposer} from 'three/addons/postprocessing/EffectComposer.js';
import {RenderPass} from 'three/addons/postprocessing/RenderPass.js';
import {ShaderPass} from 'three/addons/postprocessing/ShaderPass.js';
import {OutputPass} from 'three/addons/postprocessing/OutputPass.js';
import {CloudPass} from './clouds.js';
export function createPostprocessing(renderer,scene,camera,mobile,volume){
  const target=new THREE.WebGLRenderTarget(1,1,{type:THREE.HalfFloatType,samples:Math.min(4,renderer.capabilities.maxSamples)});
  const composer=new EffectComposer(renderer,target),renderPass=new RenderPass(scene,camera),clouds=new CloudPass(mobile,volume),output=new OutputPass();
  composer.addPass(renderPass);composer.addPass(clouds);composer.addPass(output);
  // Multisampling preserves truck and lane edges. Do not distort or blur the
  // entire scene with heat shimmer/FXAA: those make fixed road details crawl.
  const finish=new ShaderPass({uniforms:{tDiffuse:{value:null},uWhite:{value:0}},vertexShader:`varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,fragmentShader:`uniform sampler2D tDiffuse;uniform float uWhite;varying vec2 vUv;
    void main(){gl_FragColor=vec4(mix(texture2D(tDiffuse,vUv).rgb,vec3(1.),uWhite),1.);}
  `});composer.addPass(finish);
  return {dispose(){renderPass.dispose();clouds.dispose();output.dispose();finish.dispose();composer.dispose()},async prepare(){
    // Compile fullscreen programs asynchronously before the handoff, without
    // forcing a full-resolution raymarch or a synchronous shader-link query.
    const warmup=new THREE.Scene(),camera=new THREE.OrthographicCamera(-1,1,1,-1,0,1),geometry=new THREE.PlaneGeometry(2,2);
    try {for(const material of [clouds.marchQuad.material,clouds.composite,output.material,finish.material]){
      const mesh=new THREE.Mesh(geometry,material);warmup.add(mesh);
      await renderer.compileAsync(warmup,camera);warmup.remove(mesh);
    }} finally {geometry.dispose()}
  },render(time,progress,reduced,story){clouds.update(story,camera);renderPass.enabled=story.cloudCoverage<1;output.enabled=story.white<1;finish.uniforms.uWhite.value=story.white;composer.render()},resize(w,h,dpr){composer.setPixelRatio(dpr);composer.setSize(w,h)}};
}
