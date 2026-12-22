import * as T from 'three'

// One depth-aware pass for the model only. Leave DOM overlays at native resolution.
export function studioFX(renderer:T.WebGLRenderer){
 const gl=renderer.getContext() as WebGL2RenderingContext
 const debug=gl.getExtension('WEBGL_debug_renderer_info')
 const gpu=debug?gl.getParameter(debug.UNMASKED_RENDERER_WEBGL):''
 const capable=renderer.capabilities.maxSamples>=4 && navigator.hardwareConcurrency>=6 &&
   ((navigator as any).deviceMemory??8)>=6 && !/swiftshader|llvmpipe|software|basic render/i.test(gpu)
 const uniforms={
   image:{value:null},depthMap:{value:null},stepUV:{value:new T.Vector2()},
   nearZ:{value:0},farZ:{value:0},focusZ:{value:0},presentation:{value:false}
 }
 const quad=new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({
   uniforms,depthTest:false,depthWrite:false,blending:T.NoBlending,
   vertexShader:`varying vec2 vUv;
   void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}`,
   fragmentShader:`varying vec2 vUv;
   uniform sampler2D image,depthMap;
   uniform vec2 stepUV;
   uniform float nearZ,farZ,focusZ;
   uniform bool presentation;
   float distanceAt(vec2 p){
     float d=texture2D(depthMap,p).x;
     return nearZ*farZ/(farZ-d*(farZ-nearZ));
   }
   void main(){
     vec4 base=texture2D(image,vUv);
     if(base.a<.001){gl_FragColor=vec4(0.);return;}
     float z=distanceAt(vUv);
     float blur=presentation?smoothstep(.32,1.1,abs(z-focusZ)):0.;
     vec3 sum=base.rgb,light=vec3(0.);
     float weight=1.,occlusion=0.;
     for(int i=0;i<10;i++){
       float a=float(i)*2.39996;
       vec2 direction=vec2(cos(a),sin(a))*stepUV;
       vec2 p=vUv+direction*(2.+float(i)*.78);
       float dz=z-distanceAt(p);
       occlusion+=smoothstep(.014,.075,dz)*(1.-smoothstep(.10,.32,dz));
       vec3 sampleColor=texture2D(image,p).rgb;
       light+=sampleColor*smoothstep(.68,.98,dot(sampleColor,vec3(.2126,.7152,.0722)));
       if(blur>.01){
         vec4 b=texture2D(image,vUv+direction*blur*1.85);
         if(b.a>.99){sum+=b.rgb;weight+=1.;}
       }
     }
     vec3 color=mix(base.rgb,sum/weight,blur*base.a)*(1.-.016*occlusion)+light*.008*base.a;
     gl_FragColor=vec4(color/base.a,base.a);
     #include <colorspace_fragment>
     gl_FragColor.rgb*=base.a;
   }`
 }))
 const screen=new T.OrthographicCamera(-1,1,1,-1,0,1)
 let buffer:T.WebGLRenderTarget|undefined
 function release(){buffer?.dispose();buffer=undefined;uniforms.image.value=uniforms.depthMap.value=null}
 return {
   capable,
   draw(scene,camera,quality:number,present:boolean,distance:number){
     const {width,height}=renderer.domElement
     if(!capable||quality<=1||width*height>3200000){
       if(buffer)release()
       renderer.render(scene,camera)
       return
     }
     if(!buffer||buffer.width!==width||buffer.height!==height){
       release()
       buffer=new T.WebGLRenderTarget(width,height,{samples:4,depthTexture:new T.DepthTexture(width,height)})
       uniforms.image.value=buffer.texture
       uniforms.depthMap.value=buffer.depthTexture
       uniforms.stepUV.value.set(1/width,1/height)
     }
     uniforms.nearZ.value=camera.near
     uniforms.farZ.value=camera.far
     uniforms.focusZ.value=distance-.42
     uniforms.presentation.value=present
     renderer.setRenderTarget(buffer)
     renderer.render(scene,camera)
     renderer.setRenderTarget(null)
     renderer.render(quad,screen)
   },
   dispose(){release();quad.geometry.dispose();quad.material.dispose()}
 }
}
