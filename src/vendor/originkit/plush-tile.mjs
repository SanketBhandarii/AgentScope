"use client";import * as __okReact from "react";var c=new Proxy({},{get:(n,o)=>String(o).toLowerCase()});function jn(n,o){if(typeof n=="function")try{n.propertyControls=o}catch{}}var It={current:()=>"preview",hasRestrictions:()=>!1,canvas:"canvas",export:"export",preview:"preview",thumbnail:"thumbnail"};function $n(n){let o=Vt(n);return{__rgba:o,toValue(){return o?Lo(o):String(n)},toString(){return this.toValue()},toHexString(){return o?No(o):String(n)},toRgbString(){return this.toValue()}}}$n.toHsl=n=>{let o=Vt(n&&n.__rgba?n.__rgba:n)||{r:0,g:0,b:0,a:1};return Mo(o)};$n.toRgb=n=>{let o=Vt(n&&n.__rgba?n.__rgba:n)||{r:0,g:0,b:0,a:1};return{r:o.r,g:o.g,b:o.b,a:o.a}};function Vt(n){if(n==null)return null;if(typeof n=="object")return"__rgba"in n?n.__rgba:"r"in n?{r:+n.r,g:+n.g,b:+n.b,a:n.a==null?1:+n.a}:"h"in n?Yn(n):null;let o=String(n).trim(),s;if(s=o.match(/^#([0-9a-fA-F]{3,8})$/)){let i=s[1];return(i.length===3||i.length===4)&&(i=i.split("").map(l=>l+l).join("")),{r:parseInt(i.slice(0,2),16),g:parseInt(i.slice(2,4),16),b:parseInt(i.slice(4,6),16),a:i.length===8?parseInt(i.slice(6,8),16)/255:1}}if(s=o.match(/^rgba?\(([^)]+)\)$/i)){let i=s[1].split(/[,\/\s]+/).filter(Boolean).map(parseFloat);return{r:i[0],g:i[1],b:i[2],a:i[3]==null?1:i[3]}}if(s=o.match(/^hsla?\(([^)]+)\)$/i)){let i=s[1].split(/[,\/\s]+/).filter(Boolean).map(parseFloat);return Yn({h:i[0],s:i[1],l:i[2],a:i[3]==null?1:i[3]})}return null}function ae(n,o){return Math.max(0,Math.min(o,n))}function Lo(n){let o=n.a==null?1:n.a,s=Math.round(ae(n.r,255)),i=Math.round(ae(n.g,255)),l=Math.round(ae(n.b,255));return o>=1?"rgb("+s+", "+i+", "+l+")":"rgba("+s+", "+i+", "+l+", "+o+")"}function No(n){let o=s=>ae(Math.round(s),255).toString(16).padStart(2,"0");return"#"+o(n.r)+o(n.g)+o(n.b)+(n.a==null||n.a>=1?"":o(n.a*255))}function Mo(n){let o=ae(n.r,255)/255,s=ae(n.g,255)/255,i=ae(n.b,255)/255,l=Math.max(o,s,i),f=Math.min(o,s,i),r=0,m=0,C=(l+f)/2,u=l-f;return u!==0&&(m=C>.5?u/(2-l-f):u/(l+f),l===o?r=(s-i)/u+(s<i?6:0):l===s?r=(i-o)/u+2:r=(o-s)/u+4,r*=60),{h:r,s:m*100,l:C*100,a:n.a==null?1:n.a}}function Yn(n){let o=(n.h%360+360)%360/360,s=ae(n.s,100)/100,i=ae(n.l,100)/100,l=(C,u,x)=>(x<0&&(x+=1),x>1&&(x-=1),x<1/6?C+(u-C)*6*x:x<1/2?u:x<2/3?C+(u-C)*(2/3-x)*6:C),f,r,m;if(s===0)f=r=m=i;else{let C=i<.5?i*(1+s):i+s-i*s,u=2*i-C;f=l(u,C,o+1/3),r=l(u,C,o),m=l(u,C,o-1/3)}return{r:f*255,g:r*255,b:m*255,a:n.a==null?1:n.a}}var e=__okReact;if(!e)throw new Error("compify: host global not set for react");var tr=e.default!==void 0?e.default:e,nr=e.Children!==void 0?e.Children:e.default&&e.default.Children,or=e.Component!==void 0?e.Component:e.default&&e.default.Component,rr=e.Fragment!==void 0?e.Fragment:e.default&&e.default.Fragment,ar=e.Profiler!==void 0?e.Profiler:e.default&&e.default.Profiler,ir=e.PureComponent!==void 0?e.PureComponent:e.default&&e.default.PureComponent,sr=e.StrictMode!==void 0?e.StrictMode:e.default&&e.default.StrictMode,lr=e.Suspense!==void 0?e.Suspense:e.default&&e.default.Suspense,ur=e.cloneElement!==void 0?e.cloneElement:e.default&&e.default.cloneElement,cr=e.createContext!==void 0?e.createContext:e.default&&e.default.createContext,fr=e.createElement!==void 0?e.createElement:e.default&&e.default.createElement,dr=e.createFactory!==void 0?e.createFactory:e.default&&e.default.createFactory,hr=e.createRef!==void 0?e.createRef:e.default&&e.default.createRef,mr=e.forwardRef!==void 0?e.forwardRef:e.default&&e.default.forwardRef,pr=e.isValidElement!==void 0?e.isValidElement:e.default&&e.default.isValidElement,gr=e.lazy!==void 0?e.lazy:e.default&&e.default.lazy,vr=e.memo!==void 0?e.memo:e.default&&e.default.memo,br=e.startTransition!==void 0?e.startTransition:e.default&&e.default.startTransition,xr=e.useCallback!==void 0?e.useCallback:e.default&&e.default.useCallback,yr=e.useContext!==void 0?e.useContext:e.default&&e.default.useContext,wr=e.useDebugValue!==void 0?e.useDebugValue:e.default&&e.default.useDebugValue,Er=e.useDeferredValue!==void 0?e.useDeferredValue:e.default&&e.default.useDeferredValue,Ht=e.useEffect!==void 0?e.useEffect:e.default&&e.default.useEffect,Rr=e.useId!==void 0?e.useId:e.default&&e.default.useId,Tr=e.useImperativeHandle!==void 0?e.useImperativeHandle:e.default&&e.default.useImperativeHandle,_r=e.useInsertionEffect!==void 0?e.useInsertionEffect:e.default&&e.default.useInsertionEffect,Sr=e.useLayoutEffect!==void 0?e.useLayoutEffect:e.default&&e.default.useLayoutEffect,Cr=e.useMemo!==void 0?e.useMemo:e.default&&e.default.useMemo,Ar=e.useReducer!==void 0?e.useReducer:e.default&&e.default.useReducer,Me=e.useRef!==void 0?e.useRef:e.default&&e.default.useRef,Jn=e.useState!==void 0?e.useState:e.default&&e.default.useState,Fr=e.useSyncExternalStore!==void 0?e.useSyncExternalStore:e.default&&e.default.useSyncExternalStore,Lr=e.useTransition!==void 0?e.useTransition:e.default&&e.default.useTransition,Nr=e.version!==void 0?e.version:e.default&&e.default.version,Mr=e.__SECRET_INTERNALS_DO_NOT_USE_OR_YOU_WILL_BE_FIRED!==void 0?e.__SECRET_INTERNALS_DO_NOT_USE_OR_YOU_WILL_BE_FIRED:e.default&&e.default.__SECRET_INTERNALS_DO_NOT_USE_OR_YOU_WILL_BE_FIRED,Pr=e.__SECRET_SERVER_INTERNALS_DO_NOT_USE_OR_YOU_WILL_BE_FIRED!==void 0?e.__SECRET_SERVER_INTERNALS_DO_NOT_USE_OR_YOU_WILL_BE_FIRED:e.default&&e.default.__SECRET_SERVER_INTERNALS_DO_NOT_USE_OR_YOU_WILL_BE_FIRED,Dr=e.cache!==void 0?e.cache:e.default&&e.default.cache,kr=e.use!==void 0?e.use:e.default&&e.default.use;var W=globalThis.__compifyGlobals&&globalThis.__compifyGlobals["react/jsx-runtime"];if(!W)throw new Error("compify: host global not set for react/jsx-runtime");var Ir=W.default!==void 0?W.default:W,Vr=W.Fragment!==void 0?W.Fragment:W.default&&W.default.Fragment,Gt=W.jsx!==void 0?W.jsx:W.default&&W.default.jsx,Hr=W.jsxs!==void 0?W.jsxs:W.default&&W.default.jsxs,Gr=W.jsxDEV!==void 0?W.jsxDEV:W.default&&W.default.jsxDEV;var Zn=new Map;function et(n,o){if(typeof n!="string")return o;let s=Zn.get(n);return s===void 0&&(s=Po(n),Zn.set(n,s)),s??o}function Po(n){let o=n.trim(),s=/^var\(\s*--[^,]+,\s*(.+)\)$/.exec(o);if(s&&(o=s[1].trim()),o[0]==="#"){let u=o.slice(1),x=S=>parseInt(S,16),N,q,X,h=255;if(u.length===3||u.length===4)N=x(u[0]+u[0]),q=x(u[1]+u[1]),X=x(u[2]+u[2]),u.length===4&&(h=x(u[3]+u[3]));else if(u.length===6||u.length===8)N=x(u.slice(0,2)),q=x(u.slice(2,4)),X=x(u.slice(4,6)),u.length===8&&(h=x(u.slice(6,8)));else return null;let T=[N/255,q/255,X/255,h/255];return T.every(Number.isFinite)?T:null}let i=/^(rgba?|hsla?)\(([^)]*)\)$/i.exec(o);if(!i)return null;let l=i[2].split(/[\s,/]+/).filter(Boolean);if(l.length<3)return null;let f=(u,x)=>u.endsWith("%")?parseFloat(u)/100*x:parseFloat(u),r=l.length>3?f(l[3],1):1,m;if(i[1].toLowerCase().startsWith("rgb"))m=[f(l[0],255)/255,f(l[1],255)/255,f(l[2],255)/255];else{let u=(parseFloat(l[0])%360+360)%360/360,x=f(l[1],1),N=f(l[2],1),q=N<.5?N*(1+x):N+x-N*x,X=2*N-q,h=T=>(T=(T+1)%1,T<1/6?X+(q-X)*6*T:T<1/2?q:T<2/3?X+(q-X)*(2/3-T)*6:X);m=[h(u+1/3),h(u),h(u-1/3)]}let C=[m[0],m[1],m[2],r];return C.every(Number.isFinite)?C.map(u=>Math.min(1,Math.max(0,u))):null}function Do(n,o){return typeof n=="number"&&Number.isFinite(n)?n:o}var b=(n,o,s,i)=>Math.max(o,Math.min(s,Do(n,i))),ie=n=>Math.pow(n,2.2),ve=Math.PI/180,ko=[.18,.027,.024,1],Qn=[.953,.929,.894,1],Bo=[1,.957,.902,1],Io=n=>typeof n=="string"?n:n&&typeof n.src=="string"?n.src:"",j={background:"#000000",furColor:"#F3EDE4",scale:98,radius:48,puff:5,breeze:2},ro={fit:"contain",size:92,offsetY:0},Se={density:5,length:6,lift:5,frizz:6,flow:"art"},Vo={x:0,y:0,angle:0,tilt:0},zt={animate:!0,delay:.1,duration:1.6},tt={reach:5,strength:6,parallax:4},O={seed:0,edgeFlow:75,emboss:50,rimShare:26,clump:28,hairWidth:.85,tipFade:25,lens:20,lightAngle:100,lightHeight:40,lightColor:"#FFF4E6",keyFalloff:75,sheen:25,crimp:20,rootShade:60,depthShade:45,undercoat:22,rimLight:90,colorJitter:22,bounce:55,glow:60,shadow:50},nt={red:"#EB1C1A",blue:"#1F5FE6",green:"#1EA52A",yellow:"#F7B00C"},Ho=.7,Go=-.74,zo=.5,eo=26e4,ao=4,Ut=ao/2,Ot=48,io=512,be=64,Uo=26e5,ot=`
uniform vec2 uHalf;
uniform float uCorner, uBevel, uDome;
uniform mat3 uRot;
uniform float uCam;
uniform vec2 uFrame, uRollCS, uOff;

// Signed distance to the rounded-square footprint, and its gradient.
float sdTile(vec2 p, out vec2 g) {
    vec2 sp = vec2(p.x < 0.0 ? -1.0 : 1.0, p.y < 0.0 ? -1.0 : 1.0);
    vec2 q = abs(p) - uHalf + uCorner;
    if (q.x > 0.0 && q.y > 0.0) { float l = length(q); g = q / l * sp; return l - uCorner; }
    g = q.x > q.y ? vec2(sp.x, 0.0) : vec2(0.0, sp.y);
    return max(q.x, q.y) - uCorner;
}
// Cushion: round bevel off the footprint edge plus a shallow dome.
vec3 surf(vec2 p, out vec3 n) {
    vec2 g; float d = sdTile(p, g);
    float e = max(-d, 0.0);
    float q = clamp(e / uBevel, 0.02, 1.0);
    float r = 1.0 - q;
    float rr = sqrt(1.0 - r * r);
    float z = uBevel * rr;
    float dz = r / rr;
    float span = min(uHalf.x, uHalf.y);
    float c = clamp(e / span, 0.0, 1.0);
    z += uDome * (1.0 - (1.0 - c) * (1.0 - c));
    dz += uDome * 2.0 * (1.0 - c) / span;
    n = normalize(vec3(g * dz, 1.0));
    return vec3(p, z);
}
// Tile-local point \u2192 NDC: turn, perspective, roll about the content centre, then offset.
vec2 toNdc(vec3 local) {
    vec3 w = uRot * local;
    vec2 xy = w.xy * (uCam / (uCam - w.z));
    xy = vec2(uRollCS.x * xy.x + uRollCS.y * xy.y, -uRollCS.y * xy.x + uRollCS.x * xy.y);
    return xy / uFrame + uOff;
}
vec3 toSrgb(vec3 c) { return pow(max(c, 0.0), vec3(1.0 / 2.2)); }
`,Oo=`#version 300 es
void main() {
    vec2 p = vec2(gl_VertexID == 1 ? 3.0 : -1.0, gl_VertexID == 2 ? 3.0 : -1.0);
    gl_Position = vec4(p, 0.0, 1.0);
}`,Wo=`#version 300 es
precision highp float;
uniform vec2 uRes;
uniform vec3 uBg, uWash;
uniform vec4 uTileBox;  // centre px, half-size px
uniform vec4 uShadowP;  // centre px, radii px
uniform float uGlow, uShadowK, uHorizon, uFade;
out vec4 o;
vec3 toSrgb(vec3 c) { return pow(max(c, 0.0), vec3(1.0 / 2.2)); }
void main() {
    vec2 px = gl_FragCoord.xy;
    float m = 0.5 * min(uRes.x, uRes.y);
    vec2 c = (px - 0.5 * uRes) / m;
    // Wall: deep red, a warm key wash high up, red spill around the tile.
    vec3 col = uBg * 0.14;
    col += uWash * exp(-(c.x * c.x * 1.4 + (c.y - 1.05) * (c.y - 1.05) * 1.1));
    vec2 tq = (px - uTileBox.xy) / uTileBox.zw;
    float tr = max(max(abs(tq.x), abs(tq.y)) - 0.9, 0.0);
    col += uBg * uGlow * 0.6 * exp(-tr * tr * 9.0) * uFade;
    // Floor below the horizon, catching a little more light near the line.
    float fy = (uHorizon - px.y) / m;
    vec3 floorC = uBg * (1.45 + 0.5 * exp(-fy * fy * 600.0));
    col = mix(col, floorC, smoothstep(-0.03, 0.06, fy));
    // Red bounce right under the tile, then its soft shadow further out.
    vec2 sq = (px - uShadowP.xy) / uShadowP.zw;
    col *= 1.0 - uShadowK * 0.6 * exp(-dot(sq, sq) * 1.4) * uFade;
    vec2 bq = (px - uShadowP.xy - vec2(0.0, uShadowP.w * 0.9)) / (uShadowP.zw * vec2(0.5, 0.6));
    col += uBg * uGlow * 2.2 * exp(-dot(bq, bq)) * uFade;
    col *= 1.0 - 0.8 * smoothstep(0.6, 1.6, length(c * vec2(0.9, 1.0)));
    // A little static dither so the dark gradients never band.
    uvec2 ip = uvec2(px);
    uint hsh = ip.x * 1597334677u ^ ip.y * 3812015801u;
    hsh = (hsh ^ (hsh >> 16)) * 0x7feb352du;
    float n = float(hsh >> 8) / 16777216.0;
    o = vec4(toSrgb(col) + (n - 0.5) / 255.0, 1.0);
}`,so=`
uniform sampler2D uArt;  // sRGB texture: samples arrive linear
uniform vec3 uLight, uBounceC, uKeyC;
uniform vec2 uDown;
uniform float uKeyLow, uKey, uFade;
float keyGrad(vec3 P0) {
    // Softbox above the tile: brighter toward the light's side of the tile.
    vec2 ld = uLight.xy;
    float l = length(ld);
    float k = l > 1e-3 ? dot((uRot * P0).xy, ld / l) / max(uHalf.x, uHalf.y) : 0.0;
    // The cushion's lower roll sits in its own shadow above the floor.
    return mix(uKeyLow, 1.0, smoothstep(-1.15, 0.7, k)) * mix(0.5, 1.0, smoothstep(-1.1, -0.7, k));
}
vec2 artUv(vec2 p) { return vec2(p.x / uHalf.x, -p.y / uHalf.y) * 0.5 + 0.5; }
`,qo=`#version 300 es
precision highp float;
${ot}
${so}
uniform float uUnder;
out vec2 vP;
out vec3 vCol;
const int G = ${Ot};
void main() {
    int cell = gl_VertexID / 6;
    int k = gl_VertexID % 6;
    ivec2 off = k == 0 ? ivec2(0, 0) : k == 1 || k == 4 ? ivec2(1, 0) : k == 2 || k == 3 ? ivec2(0, 1) : ivec2(1, 1);
    vec2 g = vec2(ivec2(cell % G, cell / G) + off) / float(G);
    vec2 p = (g * 2.0 - 1.0) * uHalf;
    vec3 N;
    vec3 P = surf(p, N);
    vec3 Nw = normalize(uRot * N);
    vec3 alb = texture(uArt, artUv(p)).rgb;
    float lam = max(dot(Nw, uLight), 0.0) * 0.75 + 0.25;
    vCol = alb * uUnder * vec3(1.0, 0.85, 0.7) * (uKeyC * lam * keyGrad(P) * uKey + uBounceC * max(dot(Nw.xy, uDown), 0.0) * 0.5);
    vP = p;
    gl_Position = vec4(toNdc(P), 0.0, 1.0);
}`,Ko=`#version 300 es
precision highp float;
${ot}
uniform float uPx;
uniform float uFade;
in vec2 vP;
in vec3 vCol;
out vec4 o;
void main() {
    vec2 g;
    // Slightly inside the footprint, so the rim's hair halo covers its edge.
    float d = sdTile(vP, g) + 0.012 * min(uHalf.x, uHalf.y);
    float a = (1.0 - smoothstep(-uPx, uPx, d)) * uFade;
    o = vec4(toSrgb(vCol) * a, a);
}`,lo=`
uint hashu(uint x) { x ^= x >> 16; x *= 0x7feb352du; x ^= x >> 15; x *= 0x846ca68bu; x ^= x >> 16; return x; }
float h01(uint x) { return float(hashu(x) >> 8) * (1.0 / 16777216.0); }
`,Xo=`#version 300 es
precision highp float;
precision highp int;
${ot}
${lo}
uniform sampler2D uFlow;
uniform float uLift, uSpread, uClump, uCs, uRimFrac, uEmboss;
uniform uint uSeed;
out vec4 oA; // root, crimp phase
out vec4 oB; // normal, lift
out vec4 oC; // lie direction, tuft brightness
out vec4 oD; // tuft pull, length factor (0 = no hair)
void main() {
    uint id = uint(gl_VertexID);
    uint hb = hashu(id + uSeed * 7919u) * 16u;
    float h0 = h01(hb), h1 = h01(hb + 1u), h2 = h01(hb + 2u), h3 = h01(hb + 3u);
    float h4 = h01(hb + 4u), h5 = h01(hb + 5u), h7 = h01(hb + 7u);
    vec2 g;
    vec2 p;
    float alive = 1.0;
    bool rim = h0 < uRimFrac;
    if (rim) {
        // Rim roots: march from the centre out to the edge along a random heading,
        // then sink a little way in, so the halo rings the whole silhouette.
        float an = h1 * 6.2831853;
        vec2 dir = vec2(cos(an), sin(an));
        float t = 0.0;
        for (int i = 0; i < 6; i++) t -= sdTile(dir * t, g);
        p = dir * t;
        sdTile(p, g);
        p -= g * (h2 * h2 * 0.45 * uBevel);
    } else {
        // Interior roots on the R2 low-discrepancy sequence: even cover at any count,
        // and a lower Density is a prefix of a higher one.
        uint k = id + uSeed * 100003u;
        vec2 r2 = vec2(float(k * 3242174889u + 2147483648u), float(k * 2447445414u + 2147483648u)) * (1.0 / 4294967296.0);
        p = (r2 * 2.0 - 1.0) * uHalf;
        if (sdTile(p, g) > 0.0) alive = 0.0;
    }
    vec3 N;
    vec3 P0 = surf(p, N);
    vec2 uv = vec2(p.x / uHalf.x, -p.y / uHalf.y) * 0.5 + 0.5;

    // Appliqu\xE9: the artwork's pile stands proud of the base fur, so its upper
    // edges catch the softbox and its lower edges fall into shade.
    const float TX = 1.0 / float(${be});
    float hC = texture(uFlow, uv).b;
    float hx = (texture(uFlow, uv + vec2(TX, 0.0)).b - texture(uFlow, uv - vec2(TX, 0.0)).b) / (4.0 * TX * uHalf.x);
    float hy = -(texture(uFlow, uv + vec2(0.0, TX)).b - texture(uFlow, uv - vec2(0.0, TX)).b) / (4.0 * TX * uHalf.y);
    float inside = smoothstep(0.0, uBevel, -sdTile(p, g));
    P0.z += uEmboss * hC * inside;
    N = normalize(N - vec3(hx, hy, 0.0) * uEmboss * inside);

    // Lie direction from the flow field, projected onto the surface, fanned a little.
    vec2 fl = texture(uFlow, uv).rg * 2.0 - 1.0;
    vec3 t3 = vec3(fl.x, -fl.y, 0.0);
    vec3 T = t3 - N * dot(t3, N);
    float tl = length(T);
    T = tl > 0.05 ? T / tl : normalize(cross(N, vec3(0.0, 1.0, 0.0)) + vec3(1e-4, 0.0, 0.0));
    float fan = (h3 - 0.5) * uSpread;
    T = T * cos(fan) + cross(N, T) * sin(fan);

    // Tufts: hairs gather toward the nearest clump centre, so their tips meet and
    // dark partings open between clumps, as in real plush.
    vec2 ci = floor(p / uCs);
    vec2 best = p;
    float bd = 1e9;
    uint cid = 0u;
    for (int j = -1; j <= 1; j++)
        for (int i = -1; i <= 1; i++) {
            ivec2 cc = ivec2(ci) + ivec2(i, j);
            uint hh = hashu(uint(cc.x + 8192) * 73856093u ^ uint(cc.y + 8192) * 19349663u ^ (uSeed * 83492791u));
            vec2 pt = (vec2(cc) + vec2(h01(hh), h01(hh ^ 0x9e3779b9u))) * uCs;
            float d2 = dot(pt - p, pt - p);
            if (d2 < bd) { bd = d2; best = pt; cid = hh; }
        }
    vec3 pull = vec3(best - p, 0.0);
    pull = (pull - N * dot(pull, N)) * (rim ? 0.3 * uClump : uClump);
    float tuft = 1.0 + (h01(cid ^ 0x5bd1e995u) - 0.5) * 0.3;

    // At the whorl's source hair stands up in a crown instead of parting to the skin.
    float crown = mix(3.0, 1.0, texture(uFlow, uv).a);
    float lift = (rim ? max(uLift, 1.4) : uLift * crown) * (0.6 + 0.8 * h4);
    oA = vec4(P0, h7 * 6.2831853);
    oB = vec4(N, lift);
    oC = vec4(T, tuft);
    oD = vec4(pull, alive * (0.55 + 0.9 * h5));
    gl_Position = vec4(0.0);
}`,Yo=`#version 300 es
precision highp float;
out vec4 o;
void main() { o = vec4(0.0); }`,jo=`#version 300 es
precision highp float;
precision highp int;
${ot}
${so}
${lo}
layout(location = 0) in vec4 aA;
layout(location = 1) in vec4 aB;
layout(location = 2) in vec4 aC;
layout(location = 3) in vec4 aD;
uniform vec2 uRes;
uniform vec3 uGrav;
uniform vec4 uBrush;  // local xy, radius, strength
uniform float uLen, uFrizz, uGrow, uTime, uBreeze, uWidth;
uniform float uJitter, uTipFade, uRootShade, uSheen, uRim, uCount, uDepth;
uniform uint uSeed;
uniform int uSegBase;
out vec4 vCol;
out float vDist;
out float vHalf;
out vec2 vCrimp;  // position along the hair, glint phase
const int SEG = ${ao};

void main() {
    if (aD.w <= 0.0) { gl_Position = vec4(0.0, 0.0, 2.0, 1.0); vCol = vec4(0.0); vDist = 0.0; vHalf = 0.0; vCrimp = vec2(0.0); return; }
    int seg = (gl_VertexID >> 1) + uSegBase;
    float side = (gl_VertexID & 1) == 0 ? -1.0 : 1.0;
    float s = float(seg) / float(SEG);
    uint id = uint(gl_InstanceID);
    uint hb = hashu(id ^ (uSeed * 0x2545F491u) ^ 0xA511E9B3u);
    float hj = float(hb & 1023u) / 1023.0;
    float hw = float((hb >> 10) & 1023u) / 1023.0;
    float hc = float((hb >> 20) & 1023u) / 1023.0;

    float a = uHalf.x;
    vec3 P0 = aA.xyz * a;
    vec3 N = aB.xyz;
    vec3 T = aC.xyz;
    vec3 B = cross(N, T);
    float lift = aB.w;
    float ph0 = aA.w;
    float curlF = 2.0 + 4.0 * hc;
    vec3 pull = aD.xyz * a;
    // Halo hairs (lift > 1.2 marks the rim) are the short, fine fringe round the silhouette.
    bool rimHair = lift > 1.2;
    float L = uLen * aD.w * uGrow * (rimHair ? 0.75 : 1.0);

    // Finger through the fur: strands near the cursor lean away from it and flatten.
    vec2 dv = P0.xy - uBrush.xy;
    float dd = dot(dv, dv);
    float fb = uBrush.w * exp(-dd / (uBrush.z * uBrush.z));
    vec3 bp = vec3(dv * inversesqrt(dd + 1e-6), 0.0);
    bp -= N * dot(bp, N);
    vec3 D0 = normalize(N * lift * (1.0 - 0.7 * min(fb, 1.0)) + T + bp * fb * 1.5);
    vec3 bend = T * 0.6 + uGrav * (rimHair ? 0.2 : 0.35) - N * lift * 0.3 + bp * fb * 1.5;
    vec2 wv = vec2(sin(uTime * 1.7 + P0.x * 6.0 + P0.y * 2.5 + hc * 1.5), cos(uTime * 1.3 + P0.y * 5.0 - P0.x * 3.0 + hj * 2.0));
    bend += vec3(wv, 0.0) * uBreeze;

    // Position and tangent along the hair: rise, lie down along the flow, droop,
    // wander, a fine crimp, and the pull into its tuft toward the tip.
    float ph = ph0 + s * curlF;
    float k1 = uFrizz * 0.18, k2 = uFrizz * 0.08;
    vec3 cw = B * sin(ph) + N * 0.4 * cos(ph);
    float cr = ph0 * 3.0 + s * 9.0;
    vec3 curl = cw * (k1 * s) + B * (sin(cr) * k2);
    vec3 dcurl = (B * cos(ph) - N * 0.4 * sin(ph)) * (curlF * k1 * s) + cw * k1 + B * (cos(cr) * 9.0 * k2);
    float rs = sqrt(s);
    vec3 P = P0 + L * (D0 * s + bend * (0.5 * s * s) + curl) + pull * (s * rs);
    vec3 dP = L * (D0 + bend * s + dcurl) + pull * (1.5 * rs);

    vec2 ndc = toNdc(P);
    vec2 dpx = (toNdc(P + dP * 0.02) - ndc) * uRes;
    vec2 perp = normalize(vec2(-dpx.y, dpx.x) + 1e-6);
    float w = uWidth * (1.0 - 0.5 * s) * (0.8 + 0.4 * hw) * (rimHair ? 0.75 : 1.0);
    float cov = min(w, 1.0);
    w = max(w, 1.0);
    // Half a pixel past the edge is all the coverage ramp below reaches.
    float hwid = 0.5 * w + 0.6;
    vDist = side * hwid;
    vHalf = 0.5 * w;
    vCrimp = vec2(s, hc * 6.2831853);
    gl_Position = vec4(ndc + perp * (side * hwid * 2.0) / uRes, 0.0, 1.0);

    // Kajiya-Kay hair under a top softbox, floor bounce from below, backlit rim.
    // Hairs drawn later sit on top: the R2 order keeps every prefix even, so the
    // first-drawn (buried) hairs shade darker and the last-drawn catch the light.
    vec3 Nw = normalize(uRot * N);
    vec3 Tw = normalize(uRot * dP);
    float layer = mix(1.0 - uDepth, 1.0, sqrt(float(id) / uCount));
    vec3 alb = texture(uArt, artUv(P0.xy)).rgb * (1.0 + (hj - 0.5) * 2.0 * uJitter) * aC.w * layer;
    float kg = keyGrad(P0);
    float tl2 = dot(Tw, uLight);
    float kk = sqrt(max(1.0 - tl2 * tl2, 0.0));
    float lam = max(dot(Nw, uLight), 0.0) * 0.9 + 0.1;
    // Light that reaches deep into pale fur has scattered off other hairs: its roots stay
    // lighter and its shadows go amber, not grey. Dyed fur keeps its own hue.
    float pale = min(min(alb.r, alb.g), alb.b) / max(max(alb.r, alb.g), max(alb.b, 1e-4));
    float ao1 = mix(1.0 - uRootShade * (1.0 - 0.35 * pale), 1.0, smoothstep(0.0, 1.0, s));
    vec3 ao = ao1 * mix(vec3(1.0), vec3(1.12, 0.94, 0.78), (1.0 - ao1) * pale);
    vec3 H = normalize(uLight + vec3(0.0, 0.0, 1.0));
    float th = dot(Tw, H);
    float sh = max(1.0 - th * th, 0.0);
    float spec = pow(sh, 24.0) * uSheen * kg * smoothstep(0.15, 0.9, s);
    float rimL = pow(1.0 - abs(Nw.z), 2.0) * s * uRim * kg * kg;
    vec3 sheenC = mix(alb * 1.6, vec3(1.0), 0.15 + 0.85 * pale * pale);
    // Pale fur out of the key is lit by light that has passed through other hairs: amber.
    vec3 warm = mix(vec3(1.0, 0.8, 0.62), vec3(1.0), mix(1.0, smoothstep(0.08, 0.6, lam * kg), pale));
    vec3 col = alb * (uKeyC * warm * lam * (0.55 + 0.45 * kk) * kg * ao * uKey + uBounceC * max(dot(Nw.xy, uDown), 0.0) * ao + uKeyC * rimL)
             + uKeyC * (sheenC * spec + alb * pow(sh, 8.0) * uSheen * 0.35 * kg);
    float al = cov * uFade * (1.0 - uTipFade * smoothstep(0.55, 1.0, s));
    vCol = vec4(toSrgb(col) * al, al);
}`,$o=`#version 300 es
precision highp float;
uniform float uCrimpK;
in vec4 vCol;
in float vDist;
in float vHalf;
in vec2 vCrimp;
out vec4 o;
void main() {
    // Analytic coverage across the strand: smooth lines without MSAA.
    float cov = clamp(vHalf + 0.5 - abs(vDist), 0.0, 1.0);
    // A crimped fibre turns in and out of the light along its length: periodic glints,
    // far finer than the strand's own segments.
    float g = sin(vCrimp.x * 22.0 + vCrimp.y);
    float glint = 1.0 + uCrimpK * (g * g - 0.5);
    o = vec4(vCol.rgb * glint, vCol.a) * cov;
}`,to=new Map;function Jo(n,o){let s=to.get(n);if(!s){let i=new window.Image;i.crossOrigin="anonymous",i.decoding="async";let l={img:i,done:!1,ok:!1,listeners:new Set},f=r=>{l.done=!0,l.ok=r&&i.naturalWidth>0,l.listeners.forEach(m=>m()),l.listeners.clear()};i.onload=()=>f(!0),i.onerror=()=>f(!1),i.src=n,to.set(n,l),s=l}return s.done||s.listeners.add(o),s}function no(n,o,s,i,l,f){n.beginPath(),n.moveTo(o+f,s),n.arcTo(o+i,s,o+i,s+l,f),n.arcTo(o+i,s+l,o,s+l,f),n.arcTo(o,s+l,o,s,f),n.arcTo(o,s,o+i,s,f),n.closePath()}function Zo(n,o,s){let i=s/92*1.043,l=m=>o*(.5+(m-.5)*i),f=m=>o*m*i;n.fillStyle=nt.blue,no(n,l(.04),l(.3),f(.212),f(.575),f(.06)),n.fill(),n.fillStyle=nt.green,no(n,l(.748),l(.3),f(.212),f(.575),f(.06)),n.fill();let r=()=>{n.beginPath(),n.moveTo(l(.15),l(.245)),n.lineTo(l(.501),l(.505)),n.lineTo(l(.851),l(.245)),n.stroke()};n.lineWidth=f(.205),n.lineCap="round",n.lineJoin="round",n.strokeStyle=nt.red,r(),n.save(),n.beginPath(),n.rect(l(.745),0,o,o),n.clip(),n.strokeStyle=nt.yellow,r(),n.restore()}function oo(n,o,s,i,l){let f=io;n.setTransform(1,0,0,1,0,0),n.globalCompositeOperation="source-over",n.globalAlpha=1,n.fillStyle=`rgb(${Math.round(o[0]*255)},${Math.round(o[1]*255)},${Math.round(o[2]*255)})`,n.fillRect(0,0,f,f);let r=b(i.size,10,100,ro.size);if(!s){l&&Zo(n,f,r);return}let m=f*r/100,C=(f-m)/2,u=s.naturalWidth,x=s.naturalHeight;if(i.fit==="cover"){let N=Math.max(m/u,m/x),q=u*N,X=x*N,h=.5-b(i.offsetY,-250,250,0)/500;n.save(),n.beginPath(),n.rect(C,C,m,m),n.clip(),n.drawImage(s,C+(m-q)/2,C-(X-m)*h,q,X),n.restore()}else{let N=Math.min(m/u,m/x);n.drawImage(s,(f-u*N)/2,(f-x*N)/2,u*N,x*N)}}function Qo(n,o,s,i,l,f){let r=be,m=null;try{n.clearRect(0,0,r,r),n.drawImage(o,0,0,r,r),m=n.getImageData(0,0,r,r).data}catch{m=null}let C=new Float32Array(r*r);if(m){for(let T=0;T<r*r;T++){let S=m[T*4]/255-l[0],g=m[T*4+1]/255-l[1],_=m[T*4+2]/255-l[2];C[T]=Math.min(1,Math.sqrt(S*S+g*g+_*_)*2.5)}let h=new Float32Array(r*r);for(let T=0;T<3;T++){for(let S=0;S<r;S++)for(let g=0;g<r;g++){let _=0;for(let H=-2;H<=2;H++)_+=C[S*r+Math.min(r-1,Math.max(0,g+H))];h[S*r+g]=_/5}for(let S=0;S<r;S++)for(let g=0;g<r;g++){let _=0;for(let H=-2;H<=2;H++)_+=h[Math.min(r-1,Math.max(0,S+H))*r+g];C[S*r+g]=_/5}}}(s!=="art"||i<=0)&&(m=null);let u=new Float32Array(r*r),x=new Float32Array(r*r),N=new Float32Array(r*r);if(m){let h=(g,_,H)=>m[(Math.min(r-1,Math.max(0,_))*r+Math.min(r-1,Math.max(0,g))<<2)+H]/255;for(let g=0;g<r;g++)for(let _=0;_<r;_++){let H=0,B=0,I=0;for(let A=0;A<3;A++){let ne=h(_+1,g-1,A)+2*h(_+1,g,A)+h(_+1,g+1,A)-h(_-1,g-1,A)-2*h(_-1,g,A)-h(_-1,g+1,A),Q=h(_-1,g+1,A)+2*h(_,g+1,A)+h(_+1,g+1,A)-h(_-1,g-1,A)-2*h(_,g-1,A)-h(_+1,g-1,A);H+=ne*ne,B+=ne*Q,I+=Q*Q}let K=g*r+_;u[K]=H,x[K]=B,N[K]=I}let T=new Float32Array(r*r),S=g=>{for(let H=0;H<2;H++){for(let B=0;B<r;B++)for(let I=0;I<r;I++){let K=0;for(let A=-3;A<=3;A++)K+=g[B*r+Math.min(r-1,Math.max(0,I+A))];T[B*r+I]=K/7}for(let B=0;B<r;B++)for(let I=0;I<r;I++){let K=0;for(let A=-3;A<=3;A++)K+=T[Math.min(r-1,Math.max(0,B+A))*r+I];g[B*r+I]=K/7}}};S(u),S(x),S(N)}let q=0;for(let h=0;h<r*r;h++){let T=(u[h]+N[h])/2+Math.sqrt(((u[h]-N[h])/2)**2+x[h]*x[h]);q=Math.max(q,Math.sqrt(T))}let X=Math.max(.4*q,.05);for(let h=0;h<r;h++)for(let T=0;T<r;T++){let S=h*r+T,g=(T+.5)/r-.5,_=(h+.5)/r-.5,H=Math.hypot(g,_)+1e-6,B,I;if(s==="down")B=g*.4,I=1;else{let J=Math.min(1,H*5)/H;B=g*J,I=_*J+.1+.9*Math.max(0,1-H*4)}let K=Math.hypot(B,I)+1e-6;B/=K,I/=K;let A=Math.min(1,K/.6),ne=B,Q=I;if(m){let J=u[S],fe=x[S],P=N[S],L=Math.sqrt(((J-P)/2)**2+fe*fe),t=(J+P)/2+L,Ce=(J+P)/2-L,de=J>=P?t-P:fe,oe=J>=P?fe:t-J,he=Math.hypot(de,oe);if(he>1e-9){de/=he,oe/=he;let xe=(t-Ce)/(t+Ce+1e-9),me=Math.min(1,(Math.sqrt(t)/X)**2)*xe*i;A=Math.max(A,me);let pe=(B*de+I*oe)*Math.min(me,.92);ne=B-de*pe,Q=I-oe*pe;let ge=Math.hypot(ne,Q)+1e-9;ne/=ge,Q/=ge}}f[S*4]=Math.round((ne*.5+.5)*255),f[S*4+1]=Math.round((Q*.5+.5)*255),f[S*4+2]=Math.round(C[S]*255),f[S*4+3]=Math.round(A*255)}}function uo({image:n,artwork:o,background:s=j.background,furColor:i=j.furColor,fur:l,scale:f=j.scale,radius:r=j.radius,puff:m=j.puff,placement:C,entrance:u,response:x,breeze:N=j.breeze,advanced:q,style:X}){let h=Me(null),T=Me(null),S={...ro,...o},g={...Se,...l},_={...O,...q},H=Io(n),B={src:H,background:s,furColor:i,scale:f,radius:r,puff:m,breeze:N,art:S,fur:g,pl:{...Vo,...C},en:{...zt,...u},rs:{...tt,...x},adv:_,artKey:[H,S.fit,S.size,S.offsetY,i,g.flow,_.edgeFlow].join("|")},I=Me(B);I.current=B;let K=Me(()=>{}),[A,ne]=Jn(0);return Ht(()=>K.current()),Ht(()=>{let Q=h.current,J=T.current;if(!Q||!J)return;let fe=J.getContext("webgl2",{alpha:!1,antialias:!1,depth:!1,stencil:!1,premultipliedAlpha:!0,powerPreference:"low-power",preserveDrawingBuffer:!1});if(!fe)return;let P=Q,L=J,t=fe,Ce=[],de=[],oe=(a,y,d)=>{let z=(E,p)=>{let v=t.createShader(E);if(t.shaderSource(v,p),t.compileShader(v),!t.getShaderParameter(v,t.COMPILE_STATUS))throw new Error(t.getShaderInfoLog(v)||"shader");return Ce.push(v),v},V=t.createProgram();if(t.attachShader(V,z(t.VERTEX_SHADER,a)),t.attachShader(V,z(t.FRAGMENT_SHADER,y)),d&&t.transformFeedbackVaryings(V,d,t.INTERLEAVED_ATTRIBS),t.linkProgram(V),!t.getProgramParameter(V,t.LINK_STATUS))throw new Error(t.getProgramInfoLog(V)||"link");return de.push(V),V},he,xe,me,pe;try{he=oe(Oo,Wo),xe=oe(qo,Ko),me=oe(Xo,Yo,["oA","oB","oC","oD"]),pe=oe(jo,$o)}catch(a){console.error("PlushTile:",a);return}let ge=t.createVertexArray();t.bindVertexArray(ge);let Wt=64,Pe=t.createBuffer(),rt=t.createVertexArray(),qt=t.createTransformFeedback();t.bindVertexArray(rt),t.bindBuffer(t.ARRAY_BUFFER,Pe);for(let a=0;a<4;a++)t.enableVertexAttribArray(a),t.vertexAttribPointer(a,4,t.FLOAT,!1,Wt,a*16),t.vertexAttribDivisor(a,1);t.bindBuffer(t.ARRAY_BUFFER,null),t.bindVertexArray(ge);let at=0,co=new Float64Array(12).fill(NaN),it=0,De=a=>{let y=new Map,d=E=>{let p=y.get(E);return p||(p={loc:t.getUniformLocation(a,E),v:[NaN,NaN,NaN,NaN]},y.set(E,p)),p},z=(E,p,v,U,Y)=>E.v[0]===p&&E.v[1]===v&&E.v[2]===U&&E.v[3]===Y,V=(E,p,v,U,Y)=>{E.v[0]=p,E.v[1]=v,E.v[2]=U,E.v[3]=Y};return{f1(E,p){let v=d(E);z(v,p,0,0,0)||(V(v,p,0,0,0),t.uniform1f(v.loc,p))},u1(E,p){let v=d(E);z(v,p,0,0,0)||(V(v,p,0,0,0),t.uniform1ui(v.loc,p))},i1(E,p){let v=d(E);z(v,p,0,0,0)||(V(v,p,0,0,0),t.uniform1i(v.loc,p))},f2(E,p,v){let U=d(E);z(U,p,v,0,0)||(V(U,p,v,0,0),t.uniform2f(U.loc,p,v))},f3(E,p,v,U){let Y=d(E);z(Y,p,v,U,0)||(V(Y,p,v,U,0),t.uniform3f(Y.loc,p,v,U))},f4(E,p,v,U,Y){let ue=d(E);z(ue,p,v,U,Y)||(V(ue,p,v,U,Y),t.uniform4f(ue.loc,p,v,U,Y))},m3(E,p){t.uniformMatrix3fv(d(E).loc,!1,p)}}},re=De(he),ke=De(xe),G=De(pe),Z=De(me),st=t.createTexture(),lt=t.createTexture(),Kt=(a,y)=>{t.activeTexture(t.TEXTURE0+y),t.bindTexture(t.TEXTURE_2D,a),t.texParameteri(t.TEXTURE_2D,t.TEXTURE_MIN_FILTER,t.LINEAR),t.texParameteri(t.TEXTURE_2D,t.TEXTURE_MAG_FILTER,t.LINEAR),t.texParameteri(t.TEXTURE_2D,t.TEXTURE_WRAP_S,t.CLAMP_TO_EDGE),t.texParameteri(t.TEXTURE_2D,t.TEXTURE_WRAP_T,t.CLAMP_TO_EDGE)};Kt(st,0),Kt(lt,1),t.useProgram(xe),ke.i1("uArt",0),t.useProgram(pe),G.i1("uArt",0),t.useProgram(me),Z.i1("uFlow",1);let ye=document.createElement("canvas");ye.width=ye.height=io;let Xt=ye.getContext("2d"),ut=document.createElement("canvas");ut.width=ut.height=be;let fo=ut.getContext("2d",{willReadFrequently:!0}),Yt=new Uint8Array(be*be*4),jt="",$t="",Jt=new Set,ho=(a,y)=>{let d=et(a.furColor,Qn);oo(Xt,d,y,a.art,!a.src),t.activeTexture(t.TEXTURE0),t.bindTexture(t.TEXTURE_2D,st);try{t.texImage2D(t.TEXTURE_2D,0,t.SRGB8_ALPHA8,t.RGBA,t.UNSIGNED_BYTE,ye)}catch{y&&Jt.add(a.src),oo(Xt,d,null,a.art,!1),t.texImage2D(t.TEXTURE_2D,0,t.SRGB8_ALPHA8,t.RGBA,t.UNSIGNED_BYTE,ye)}let z=["art","radial","down"].includes(a.fur.flow)?a.fur.flow:Se.flow;Qo(fo,ye,z,b(a.adv.edgeFlow,0,100,O.edgeFlow)/100,d,Yt),t.activeTexture(t.TEXTURE1),t.bindTexture(t.TEXTURE_2D,lt),t.texImage2D(t.TEXTURE_2D,0,t.RGBA,be,be,0,t.RGBA,t.UNSIGNED_BYTE,Yt),it++},we=Math.max(1,P.offsetWidth),Ae=Math.max(1,P.offsetHeight),se=1,Be=()=>{let a=Math.min(window.devicePixelRatio||1,2),y=Math.min(1,Math.sqrt(Uo/Math.max(1,we*Ae*a*a))),d=a*y*se,z=Math.max(1,Math.round(we*d)),V=Math.max(1,Math.round(Ae*d));L.width!==z&&(L.width=z),L.height!==V&&(L.height=V)};Be();let Zt=new ResizeObserver(a=>{let y=a[0].contentRect;we=Math.max(1,y.width),Ae=Math.max(1,y.height),Be(),ee()});Zt.observe(P);let M={cx:0,cy:0,u:.5,v:.5,over:!1,moved:!1},Ee=a=>{M.over&&a.clientX===M.cx&&a.clientY===M.cy||(M.cx=a.clientX,M.cy=a.clientY,M.over=!0,M.moved=!0,ee())},Fe=()=>{M.over=!1,ee()},Qt=a=>{a.pointerType!=="mouse"&&Fe()},en=()=>{M.over&&(M.moved=!0)};P.addEventListener("pointerenter",Ee),P.addEventListener("pointermove",Ee),P.addEventListener("pointerdown",Ee),P.addEventListener("pointerleave",Fe),P.addEventListener("pointerup",Qt),P.addEventListener("pointercancel",Fe),window.addEventListener("scroll",en,{passive:!0,capture:!0});let Ie=typeof window.matchMedia=="function"?window.matchMedia("(prefers-reduced-motion: reduce)"):null,ct=!!Ie?.matches,tn=()=>{ct=!!Ie?.matches,ee()};Ie?.addEventListener?.("change",tn);let nn=!0,on=new IntersectionObserver(a=>{nn=a[a.length-1].isIntersecting,ee()});on.observe(P);let rn=()=>ee();document.addEventListener("visibilitychange",rn);let Ve=!1,ft=0,an=a=>{a.preventDefault(),Ve=!0,cancelAnimationFrame(ft)},sn=()=>ne(a=>a+1);L.addEventListener("webglcontextlost",an),L.addEventListener("webglcontextrestored",sn);let mo=It.current()===It.canvas,R=new Float32Array(9),dt=[0,0],ht=[0,0],D={cam:1,fx:1,fy:1,rcs:1,rsn:0,offX:0,offY:0},w={a:1,rc:0,bevel:0,dome:0,lx:0,ly:0,lz:1,dnx:0,dny:-1,b0:0,b1:0,b2:0,keyLow:0,k0:1,k1:1,k2:1,fade:1},ln=(a,y,d,z)=>{let V=R[0]*a+R[3]*y+R[6]*d,E=R[1]*a+R[4]*y+R[7]*d,p=R[2]*a+R[5]*y+R[8]*d,v=D.cam/(D.cam-p),U=V*v,Y=E*v,ue=(D.rcs*U+D.rsn*Y)/D.fx+D.offX,Ue=(-D.rsn*U+D.rcs*Y)/D.fy+D.offY;z[0]=(ue*.5+.5)*L.width,z[1]=(Ue*.5+.5)*L.height},un=a=>{a.f2("uHalf",w.a,w.a),a.f1("uCorner",Math.min(w.rc,w.a*.999)),a.f1("uBevel",Math.max(w.bevel,.001)),a.f1("uDome",w.dome),a.m3("uRot",R),a.f1("uCam",D.cam),a.f2("uFrame",D.fx,D.fy),a.f2("uRollCS",D.rcs,D.rsn),a.f2("uOff",D.offX,D.offY),a.f3("uLight",w.lx,w.ly,w.lz),a.f3("uBounceC",w.b0,w.b1,w.b2),a.f2("uDown",w.dnx,w.dny),a.f1("uKeyLow",w.keyLow),a.f1("uKey",1.9),a.f3("uKeyC",w.k0,w.k1,w.k2),a.f1("uFade",w.fade)},F={bx:0,by:0,bw:0,yaw:0,pitch:0},mt=0,pt=0,le=-1,He=16.7,Ge=0,ze=0,gt=!1;function ee(){Ve||gt||(gt=!0,ft=requestAnimationFrame(po))}K.current=ee;function po(a){if(gt=!1,Ve||!nn||document.hidden){le=-1;return}let y=I.current,d=y.adv,z=y.en,V=null,E="none";if(y.src&&!Jt.has(y.src)){let $=Jo(y.src,ee);E=$.done?$.ok?"ok":"err":"wait",$.done&&$.ok&&(V=$.img)}(y.artKey!==jt||E!==$t)&&(jt=y.artKey,$t=E,ho(y,V));let p=b(z.duration,.1,6,zt.duration),v=b(z.delay,0,5,zt.delay),U=z.animate!==!1&&!ct&&!mo,Y=!U||mt>=v+p,ue=ct?0:b(y.breeze,0,10,j.breeze)/10,Ue=b(y.rs.parallax,0,10,tt.parallax)/10,Oe=M.over?(M.u-.5)*2*Ue*16*ve:0,We=M.over?(.5-M.v)*2*Ue*16*ve:0,qe=M.over?b(y.rs.strength,0,10,tt.strength)/5:0,cn=M.moved||!Y||Math.abs(qe-F.bw)>.004||Math.abs(Oe-F.yaw)+Math.abs(We-F.pitch)>1e-4,fn=cn?15:31;if(le>=0&&a-le<fn){ee();return}let Re=le<0?0:Math.min((a-le)/1e3,1/20);if(le>=0){He+=(a-le-He)*.1;let $=fn+2;He>$*1.45?Ge++:Ge=0,He<$*1.1?ze++:ze=0,Ge>20&&se>.6?(se=Math.max(.6,se*.88),Ge=0,Be()):ze>180&&se<1&&(se=Math.min(1,se*1.08),ze=0,Be())}le=a,mt+=Re,pt=(pt+Re)%3600;let dn=!1;if(M.moved){M.moved=!1,dn=!0;let $=P.getBoundingClientRect();M.u=(M.cx-$.left)/Math.max(1,$.width),M.v=(M.cy-$.top)/Math.max(1,$.height)}let hn=U?Math.min(1,Math.max(0,(mt-v)/p)):1,mn=1-Math.pow(1-hn,3),pn=Math.min(1,hn/.35),gn=Ho*(b(y.scale,25,115,j.scale)/100),te=gn*(.94+.06*mn),vn=te*(b(y.radius,0,100,j.radius)/100),bn=b(y.puff,0,10,j.puff),vt=te*(.06+.032*bn),bt=te*.012*bn,go=b(d.lens,5,60,O.lens)*ve,Le=1/Math.tan(go/2),Ke=Math.min(we,Ae),xn=we/Ke,yn=Ae/Ke,Xe=y.pl,wn=b(Xe.angle,-180,180,0)*ve,Te=Math.cos(wn),_e=Math.sin(wn),En=b(Xe.x,-50,50,0)/100*2,Rn=-b(Xe.y,-50,50,0)/100*2,Tn=1-Math.exp(-Re*6);F.yaw+=(Oe-F.yaw)*Tn,F.pitch+=(We-F.pitch)*Tn,Math.abs(Oe-F.yaw)+Math.abs(We-F.pitch)<1e-4&&(F.yaw=Oe,F.pitch=We);let _n=b(Xe.tilt,-60,60,0)*ve+F.pitch,Sn=F.yaw,xt=Math.cos(-_n),yt=Math.sin(-_n),wt=Math.cos(Sn),Et=Math.sin(Sn);if(R[0]=wt,R[1]=yt*Et,R[2]=-xt*Et,R[3]=0,R[4]=xt,R[5]=yt,R[6]=Et,R[7]=-yt*wt,R[8]=xt*wt,D.cam=Le,D.fx=xn,D.fy=yn,D.rcs=Te,D.rsn=_e,D.offX=En,D.offY=Rn,M.over){let $=M.u*2-1-En,So=1-M.v*2-Rn,Bn=$*xn,In=So*yn,Vn=Te*Bn-_e*In,Hn=_e*Bn+Te*In,Co=vt+bt*.5,Ao=R[6],Fo=R[7],Gn=R[8],zn=Vn*Ao+Hn*Fo-Le*Gn;if(Math.abs(zn)>1e-6){let Bt=(Co-Le*Gn)/zn,Un=Vn*Bt,On=Hn*Bt,Wn=Le+-Le*Bt,qn=R[0]*Un+R[1]*On+R[2]*Wn,Kn=R[3]*Un+R[4]*On+R[5]*Wn;F.bw<.02&&(F.bx=qn,F.by=Kn);let Xn=dn||Re>0?1-Math.exp(-Re*18):0;F.bx+=(qn-F.bx)*Xn,F.by+=(Kn-F.by)*Xn}}F.bw+=(qe-F.bw)*(1-Math.exp(-Re*8)),Math.abs(qe-F.bw)<.004&&(F.bw=qe);let Cn=b(d.lightAngle,0,360,O.lightAngle)*ve,Rt=b(d.lightHeight,0,90,O.lightHeight)*ve,An=Math.cos(Cn)*Math.cos(Rt),Fn=Math.sin(Cn)*Math.cos(Rt),vo=Math.sin(Rt),bo=Te*An-_e*Fn,xo=_e*An+Te*Fn,Ye=_e,je=-Te,yo=R[0]*Ye+R[1]*je,wo=R[3]*Ye+R[4]*je,Eo=R[6]*Ye+R[7]*je,Tt=et(y.background,ko),_t=et(y.furColor,Qn),Ln=ie(Tt[0]),Nn=ie(Tt[1]),Mn=ie(Tt[2]),St=b(d.bounce,0,100,O.bounce)/100,$e=y.fur,Ro=b($e.density,.5,10,Se.density),To=b($e.length,0,10,Se.length),Je=b($e.frizz,0,10,Se.frizz)/10,Pn=L.width/we,Dn=gn*Ke,kn=Math.min(1,se/.75),ce=Math.min(eo,Math.round(Ro/5*Dn*Dn*zo*kn)),_o=b(y.rs.reach,0,10,tt.reach);t.viewport(0,0,L.width,L.height),t.disable(t.BLEND),ln(0,0,0,dt),ln(0,-te,0,ht);let Ne=te*.5*Math.min(L.width,L.height);t.useProgram(he),re.f2("uRes",L.width,L.height),re.f3("uBg",Ln,Nn,Mn);let Ct=.006;re.f3("uWash",ie(_t[0])*Ct,ie(_t[1])*Ct,ie(_t[2])*Ct),re.f4("uTileBox",dt[0],dt[1],Ne,Ne),re.f4("uShadowP",ht[0],ht[1]-Ne*.08,Ne*1,Ne*.16),re.f1("uGlow",b(d.glow,0,100,O.glow)/100),re.f1("uShadowK",b(d.shadow,0,100,O.shadow)/100),re.f1("uHorizon",(.5+Go*Math.min(L.width,L.height)/(2*L.height))*L.height),re.f1("uFade",pn),t.drawArrays(t.TRIANGLES,0,3),t.enable(t.BLEND),t.blendFunc(t.ONE,t.ONE_MINUS_SRC_ALPHA);let At=et(d.lightColor,Bo);w.a=te,w.rc=vn,w.bevel=vt,w.dome=bt,w.lx=bo,w.ly=xo,w.lz=vo,w.dnx=Ye,w.dny=je,w.b0=Ln*St*14,w.b1=Nn*St*14,w.b2=Mn*St*14,w.keyLow=1-b(d.keyFalloff,0,100,O.keyFalloff)/100,w.k0=ie(At[0]),w.k1=ie(At[1]),w.k2=ie(At[2]),w.fade=pn,t.useProgram(xe),un(ke),ke.f1("uUnder",b(d.undercoat,0,100,O.undercoat)/100),ke.f1("uPx",2/(Ke*Pn)),t.drawArrays(t.TRIANGLES,0,Ot*Ot*6);let Ze=.025+.01*To,Ft=.1+.15*b($e.lift,0,10,Se.lift),Qe=Math.round(b(d.seed,0,100,0)),Lt=b(d.clump,0,100,O.clump)/100,Nt=b(d.rimShare,0,50,O.rimShare)/100,Mt=Math.min(vn/te,.999),Pt=Math.max(vt/te,.001),Dt=bt/te,kt=b(d.emboss,0,100,O.emboss)/100*.1,k=co;(k[0]!==ce||k[1]!==Qe||k[2]!==Nt||k[3]!==Mt||k[4]!==Pt||k[5]!==Dt||k[6]!==Ft||k[7]!==Je||k[8]!==Lt||k[9]!==Ze||k[10]!==it||k[11]!==kt)&&(k[0]=ce,k[1]=Qe,k[2]=Nt,k[3]=Mt,k[4]=Pt,k[5]=Dt,k[6]=Ft,k[7]=Je,k[8]=Lt,k[9]=Ze,k[10]=it,k[11]=kt,ce>at&&(at=Math.min(eo,Math.ceil(ce*1.25)),t.bindBuffer(t.ARRAY_BUFFER,Pe),t.bufferData(t.ARRAY_BUFFER,at*Wt,t.DYNAMIC_COPY),t.bindBuffer(t.ARRAY_BUFFER,null)),t.useProgram(me),Z.f2("uHalf",1,1),Z.f1("uCorner",Mt),Z.f1("uBevel",Pt),Z.f1("uDome",Dt),Z.f1("uLift",Ft),Z.f1("uSpread",.5+Je*.6),Z.f1("uClump",Lt),Z.f1("uCs",Ze*.75),Z.f1("uRimFrac",Nt),Z.f1("uEmboss",kt),Z.u1("uSeed",Qe),t.enable(t.RASTERIZER_DISCARD),t.bindTransformFeedback(t.TRANSFORM_FEEDBACK,qt),t.bindBufferBase(t.TRANSFORM_FEEDBACK_BUFFER,0,Pe),t.beginTransformFeedback(t.POINTS),t.drawArrays(t.POINTS,0,ce),t.endTransformFeedback(),t.bindBufferBase(t.TRANSFORM_FEEDBACK_BUFFER,0,null),t.bindTransformFeedback(t.TRANSFORM_FEEDBACK,null),t.disable(t.RASTERIZER_DISCARD)),t.useProgram(pe),un(G),G.f2("uRes",L.width,L.height),G.f3("uGrav",yo,wo,Eo),G.f4("uBrush",F.bx,F.by,te*(.08+.035*_o),F.bw),G.f1("uLen",te*Ze),G.f1("uFrizz",Je),G.f1("uGrow",.15+.85*mn),G.f1("uTime",pt),G.f1("uBreeze",ue*.35),G.f1("uWidth",b(d.hairWidth,.2,4,O.hairWidth)*Pn/Math.sqrt(kn)),G.f1("uJitter",b(d.colorJitter,0,50,O.colorJitter)/100),G.f1("uTipFade",b(d.tipFade,0,100,O.tipFade)/100),G.f1("uRootShade",b(d.rootShade,0,100,O.rootShade)/100),G.f1("uSheen",b(d.sheen,0,100,O.sheen)/100),G.f1("uRim",b(d.rimLight,0,100,O.rimLight)/100),G.f1("uCount",Math.max(1,ce)),G.f1("uDepth",b(d.depthShade,0,100,O.depthShade)/100),G.u1("uSeed",Qe),G.f1("uCrimpK",b(d.crimp,0,100,O.crimp)/100),t.bindVertexArray(rt),G.i1("uSegBase",0),t.drawArraysInstanced(t.TRIANGLE_STRIP,0,(Ut+1)*2,ce),G.i1("uSegBase",Ut),t.drawArraysInstanced(t.TRIANGLE_STRIP,0,(Ut+1)*2,ce),t.bindVertexArray(ge),(cn||ue>0)&&ee()}return ee(),()=>{Ve=!0,K.current=()=>{},cancelAnimationFrame(ft),Zt.disconnect(),on.disconnect(),P.removeEventListener("pointerenter",Ee),P.removeEventListener("pointermove",Ee),P.removeEventListener("pointerdown",Ee),P.removeEventListener("pointerleave",Fe),P.removeEventListener("pointerup",Qt),P.removeEventListener("pointercancel",Fe),window.removeEventListener("scroll",en,{capture:!0}),document.removeEventListener("visibilitychange",rn),Ie?.removeEventListener?.("change",tn),L.removeEventListener("webglcontextlost",an),L.removeEventListener("webglcontextrestored",sn),!t.isContextLost()&&(t.deleteTexture(st),t.deleteTexture(lt),t.deleteVertexArray(ge),t.deleteVertexArray(rt),t.deleteBuffer(Pe),t.deleteTransformFeedback(qt),Ce.forEach(a=>t.deleteShader(a)),de.forEach(a=>t.deleteProgram(a)))}},[A]),Gt("div",{ref:h,style:{position:"relative",width:"100%",height:"100%",...X,overflow:"hidden",background:s,touchAction:"pan-y"},children:Gt("canvas",{ref:T,style:{position:"absolute",inset:0,width:"100%",height:"100%",display:"block"}})})}jn(uo,{background:{type:c.Color,title:"Background",defaultValue:j.background,description:"The studio floor; the wall, the spill round the tile and the bounce under it are shades of it."},furColor:{type:c.Color,title:"Fur Color",defaultValue:j.furColor,description:"Base fur wherever the picture is transparent or does not reach."},image:{defaultValue:{alt:"",src:"https://cdn.brandfetch.io/idGP0S1Jjj/theme/dark/symbol.svg?c=1dxbfHSJFAPEGdCLU4o5B"},type:c.ResponsiveImage,title:"Image",description:"Any picture or logo; the fur takes its colours and combs along its edges. Empty shows the reference envelope."},artwork:{type:c.Object,title:"Artwork",controls:{fit:{type:c.Enum,title:"Fit",options:["contain","cover"],optionTitles:["Contain","Cover"],displaySegmentedControl:!0,defaultValue:"contain",description:"Contain keeps the whole picture with Fur Color round it; Cover fills the box and crops."},size:{type:c.Number,title:"Size",unit:"%",min:10,max:100,step:1,defaultValue:72,description:"How much of the tile the picture spans."},offsetY:{type:c.Number,title:"Y Offset",min:-250,max:250,step:1,defaultValue:0,description:"Which band of a cropped picture shows. 250 shows its top, -250 its bottom. Cover only.",hidden:n=>n.fit!=="cover"}}},fur:{type:c.Object,title:"Fur",controls:{density:{type:c.Number,title:"Density",min:.5,max:10,step:.1,defaultValue:5,description:"How many hairs; higher hides the dark undercoat."},length:{type:c.Number,title:"Length",min:0,max:10,step:.1,defaultValue:6,description:"Hair length, and how far the halo stands off the silhouette."},lift:{type:c.Number,title:"Lift",min:0,max:10,step:.1,defaultValue:5,description:"0 lies flat and sleek; 10 stands up like fresh plush."},frizz:{type:c.Number,title:"Frizz",min:0,max:10,step:.1,defaultValue:6,description:"Curl and scatter in each hair; 0 is combed straight."},flow:{type:c.Enum,title:"Flow",options:["art","radial","down"],optionTitles:["Follow Art","Radial","Combed"],displaySegmentedControl:!0,defaultValue:"art",description:"Which way the hair lies: along the picture's edges, out from the centre, or brushed down."}}},scale:{type:c.Number,title:"Scale",unit:"%",min:25,max:115,step:1,defaultValue:j.scale,description:"How big the tile draws; 100% is the reference framing."},radius:{type:c.Number,title:"Radius",unit:"%",min:0,max:100,step:1,defaultValue:j.radius,description:"Corner rounding; 100% makes a round badge."},puff:{type:c.Number,title:"Puff",min:0,max:10,step:.1,defaultValue:j.puff,description:"Cushion thickness: how deep and round the edges swell."},placement:{type:c.Object,title:"Placement",controls:{x:{type:c.Number,title:"X Offset",unit:"%",min:-50,max:50,step:.5,defaultValue:0,description:"Moves the tile across the frame. Positive is right."},y:{type:c.Number,title:"Y Offset",unit:"%",min:-50,max:50,step:.5,defaultValue:0,description:"Moves the tile down the frame. Positive is down."},angle:{type:c.Number,title:"Angle",unit:"\xB0",min:-180,max:180,step:1,defaultValue:0,description:"Turns the tile in the picture plane. Positive is clockwise."},tilt:{type:c.Number,title:"Tilt",unit:"\xB0",min:-60,max:60,step:1,defaultValue:0,description:"Leans the tile back in perspective. Positive tips its top away."}}},entrance:{type:c.Object,title:"Entrance",controls:{animate:{type:c.Boolean,title:"Animate",enabledTitle:"On",disabledTitle:"Off",defaultValue:!0,description:"Fur grows in from the roots as the tile fades up."},delay:{type:c.Number,title:"Delay",unit:"s",min:0,max:5,step:.05,defaultValue:.1,description:"Wait before the growth starts.",hidden:n=>n.animate===!1},duration:{type:c.Number,title:"Duration",unit:"s",min:.1,max:6,step:.05,defaultValue:1.6,description:"How long the fur takes to grow in.",hidden:n=>n.animate===!1}}},response:{type:c.Object,title:"Response",controls:{reach:{type:c.Number,title:"Reach",min:0,max:10,step:.1,defaultValue:5,description:"Size of the parting the cursor runs through the fur."},strength:{type:c.Number,title:"Strength",min:0,max:10,step:.1,defaultValue:6,description:"How hard the hair is pushed aside; 0 turns it off."},parallax:{type:c.Number,title:"Parallax",min:0,max:10,step:.1,defaultValue:4,description:"How far the tile leans toward the cursor."}}},breeze:{type:c.Number,title:"Breeze",min:0,max:10,step:.1,defaultValue:j.breeze,description:"Idle stir of the hair tips; 0 lets the tile rest and stop drawing."},advanced:{type:c.Object,title:"Advanced",controls:{seed:{type:c.Number,title:"Seed",min:0,max:100,step:1,defaultValue:0,description:"Reshuffles every hair."},edgeFlow:{type:c.Number,title:"Edge Flow",unit:"%",min:0,max:100,step:1,defaultValue:75,description:"With Follow Art, how strictly hair lies along the picture's edges rather than the whorl."},emboss:{type:c.Number,title:"Emboss",unit:"%",min:0,max:100,step:1,defaultValue:50,description:"How far the picture's pile stands proud of the base fur, like an appliqu\xE9."},rimShare:{type:c.Number,title:"Rim Hairs",unit:"%",min:0,max:50,step:1,defaultValue:26,description:"Share of hairs rooted on the edge, standing out as the halo."},clump:{type:c.Number,title:"Clump",unit:"%",min:0,max:100,step:1,defaultValue:28,description:"How hard hairs gather into tufts with dark partings between them; 0 is evenly combed."},hairWidth:{type:c.Number,title:"Hair Width",unit:"px",min:.2,max:4,step:.05,defaultValue:.85,description:"Root thickness of each hair in screen pixels; tips taper from it."},tipFade:{type:c.Number,title:"Tip Fade",unit:"%",min:0,max:100,step:1,defaultValue:25,description:"How translucent the tips go."},lens:{type:c.Number,title:"Lens",unit:"\xB0",min:5,max:60,step:1,defaultValue:20,description:"Camera field of view: wider exaggerates the lean in perspective."},lightAngle:{type:c.Number,title:"Light Angle",unit:"\xB0",min:0,max:360,step:1,defaultValue:100,description:"Where the key light sits round the tile; 90 is straight above, 180 left."},lightHeight:{type:c.Number,title:"Light Height",unit:"\xB0",min:0,max:90,step:1,defaultValue:40,description:"Key light elevation off the picture plane; 90 is head-on."},lightColor:{type:c.Color,title:"Light Color",defaultValue:"#FFF4E6",description:"Tint of the key light; warm by default, as in the reference studio."},keyFalloff:{type:c.Number,title:"Key Falloff",unit:"%",min:0,max:100,step:1,defaultValue:75,description:"How much darker the far side of the tile is than the side nearest the light."},sheen:{type:c.Number,title:"Sheen",unit:"%",min:0,max:100,step:1,defaultValue:25,description:"Glossy highlight running along the hairs."},crimp:{type:c.Number,title:"Crimp Glint",unit:"%",min:0,max:100,step:1,defaultValue:20,description:"Light catching the waves along each hair: the fine woolly texture."},rootShade:{type:c.Number,title:"Root Shade",unit:"%",min:0,max:100,step:1,defaultValue:60,description:"How dark each hair is deep down at its root."},depthShade:{type:c.Number,title:"Depth Shade",unit:"%",min:0,max:100,step:1,defaultValue:45,description:"How much darker buried hairs are than the outermost ones; gives the coat its depth."},undercoat:{type:c.Number,title:"Undercoat",unit:"%",min:0,max:100,step:1,defaultValue:22,description:"Brightness of the skin showing between hairs."},rimLight:{type:c.Number,title:"Rim Light",unit:"%",min:0,max:100,step:1,defaultValue:90,description:"Backlight glowing through the halo hairs."},colorJitter:{type:c.Number,title:"Color Jitter",unit:"%",min:0,max:50,step:1,defaultValue:22,description:"Brightness spread from hair to hair."},bounce:{type:c.Number,title:"Bounce",unit:"%",min:0,max:100,step:1,defaultValue:55,description:"Floor colour reflected up into the underside."},glow:{type:c.Number,title:"Glow",unit:"%",min:0,max:100,step:1,defaultValue:60,description:"Red spill round the tile and under it."},shadow:{type:c.Number,title:"Shadow",unit:"%",min:0,max:100,step:1,defaultValue:50,description:"Soft shadow on the floor below the tile."}}}});export{uo as default};
