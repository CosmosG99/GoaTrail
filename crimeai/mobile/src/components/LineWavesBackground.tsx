import React, { useMemo } from 'react'
import { StyleSheet, View } from 'react-native'
import { WebView } from 'react-native-webview'

interface LineWavesBackgroundProps {
  color1?: string
  color2?: string
  color3?: string
  speed?: number
  lineCount?: number
  lineWidth?: number
  glow?: number
  brightness?: number
  highlight?: number
  highlightWidth?: number
  warpIntensity?: number
  warpScale?: number
  rotation?: number
  opacity?: number
}

/**
 * Full-screen React Bits LineWaves WebGL2 shader backdrop rendered inside a
 * non-interactive WebView so every screen shares the minimal monochrome wave field.
 */
export default function LineWavesBackground({
  color1 = '#ffffff',
  color2 = '#d4d4d4',
  color3 = '#8a8a8a',
  speed = 0.3,
  lineCount = 72,
  lineWidth = 1.3,
  glow = 0.55,
  brightness = 1,
  highlight = 1,
  highlightWidth = 1,
  warpIntensity = 1,
  warpScale = 1,
  rotation = -33,
  opacity = 0.42,
}: LineWavesBackgroundProps) {
  const html = useMemo(() => {
    const cfg = JSON.stringify({
      color1,
      color2,
      color3,
      speed,
      lineCount,
      lineWidth,
      glow,
      brightness,
      highlight,
      highlightWidth,
      warpIntensity,
      warpScale,
      rotation,
      opacity,
    })

    return `<!DOCTYPE html>
<html>
<head>
  <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no" />
  <style>
    * { box-sizing: border-box; margin: 0; padding: 0; }
    html, body {
      width: 100%;
      height: 100%;
      overflow: hidden;
      background: #000000;
      touch-action: none;
    }
    canvas {
      position: fixed;
      inset: 0;
      width: 100%;
      height: 100%;
      display: block;
    }
  </style>
</head>
<body>
  <canvas id="lw"></canvas>
  <script>
    (function () {
      const cfg = ${cfg};
      const canvas = document.getElementById('lw');
      const gl = canvas.getContext('webgl2', {
        alpha: true,
        premultipliedAlpha: true,
        antialias: false,
        depth: false,
        stencil: false,
        powerPreference: 'high-performance'
      });
      if (!gl) return;

      const MAX_RIPPLES = 4;
      const PIXEL_BUDGET = 1.6e6;

      const VERTEX = \`#version 300 es
      const vec2 corners[3] = vec2[3](vec2(-1.0, -1.0), vec2(3.0, -1.0), vec2(-1.0, 3.0));
      void main() {
        gl_Position = vec4(corners[gl_VertexID], 0.0, 1.0);
      }\`;

      const FRAGMENT = \`#version 300 es
      precision highp float;
      uniform vec2 uResolution;
      uniform float uPixel;
      uniform float uTime;
      uniform float uLines;
      uniform float uWidth;
      uniform float uGlow;
      uniform float uBrightness;
      uniform float uHighlight;
      uniform float uHighlightWidth;
      uniform float uWarp;
      uniform float uScale;
      uniform float uRotation;
      uniform vec3 uColor1;
      uniform vec3 uColor2;
      uniform vec3 uColor3;
      uniform float uCycle;
      uniform float uEdge;
      uniform vec4 uMouse;
      uniform vec4 uRipples[\${MAX_RIPPLES}];
      uniform float uReveal;
      uniform float uLight;
      uniform float uOpacity;
      out vec4 fragColor;

      vec2 rotate(vec2 p, float a) {
        float c = cos(a);
        float s = sin(a);
        return vec2(c * p.x - s * p.y, s * p.x + c * p.y);
      }

      float hash(vec2 p) {
        p = fract(p * vec2(123.34, 456.21));
        p += dot(p, p + 45.32);
        return fract(p.x * p.y);
      }

      float noise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = p - i;
        vec2 w = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
        return mix(
          mix(hash(i), hash(i + vec2(1.0, 0.0)), w.x),
          mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), w.x),
          w.y
        );
      }

      float bend(vec2 p, float t) {
        vec2 q = p * 2.0 / uScale;
        float w = 0.6 * sin(q.x * 0.55 + t * 0.4 + 0.6 * sin(q.y * 0.9 - t * 0.28));
        w += 0.21 * sin(q.x * 1.3 - t * 0.33 + q.y * 0.8 + 1.3);
        w += 0.12 * sin(q.y * 2.3 + q.x * 0.9 - t * 0.37 + 0.4);
        return w * uWarp * uScale * 0.46;
      }

      float river(vec2 p, float y, float t) {
        float drift = 0.7 * (0.18 * sin(p.x * 1.6 - t * 0.33 + 0.7) + 0.1 * sin(p.x * 3.1 + t * 0.21));
        float center = 0.5 * (0.2 * sin(t * 0.17) + 0.08 * sin(t * 0.29 + 1.3));
        float width = 0.13 * uHighlightWidth;
        float near = (y - center - drift) / width;
        float far = (y + 0.22 * sin(t * 0.13 + 2.0) - drift * 0.6 + 0.3) / (width * 0.55);
        return max(exp(-near * near), exp(-far * far) * 0.7);
      }

      vec3 palette(float x) {
        x = fract(x) * 3.0;
        if (x < 1.0) return mix(uColor1, uColor2, smoothstep(0.0, 1.0, x));
        if (x < 2.0) return mix(uColor2, uColor3, smoothstep(1.0, 2.0, x));
        return mix(uColor3, uColor1, smoothstep(2.0, 3.0, x));
      }

      void main() {
        float aspect = uResolution.x / uResolution.y;
        vec2 p = rotate((gl_FragCoord.xy - 0.5 * uResolution) / uResolution.y, uRotation);
        float t = uTime;

        float w = bend(p, t);
        float y = p.y + w;
        float phi = y * uLines;
        float fw = max(fwidth(phi), 1e-5);
        float crowd = smoothstep(0.18, 0.5, fw);

        float fold = smoothstep(1.3, 2.2, fw * uResolution.y / uLines);
        float shimmer = mix(1.0, smoothstep(0.15, 0.85, noise(vec2(y * 1.6 + t * 0.07, p.x * 0.55 - t * 0.22))), 0.5);
        float lit = max(river(p, y, t), fold * 0.9) * shimmer;
        float light = mix(1.0, 0.07 + 0.93 * lit, uHighlight);

        float dist = abs(fract(phi + 0.5) - 0.5) / fw;
        float width = uWidth * uPixel * (1.0 + 1.5 * lit * uHighlight);
        float cover = clamp(min(dist + width * 0.5, 0.5) - max(dist - width * 0.5, -0.5), 0.0, 1.0);
        cover = mix(cover, min(width * fw, 1.0), crowd);
        float halo = exp(-dist / (2.2 * uPixel)) * (1.0 - crowd) * uGlow;
        float thread = mix(1.0, 0.55 + 0.45 * hash(vec2(floor(phi + 0.5), 7.3)), 0.45 * (1.0 - crowd));

        float span = 0.5 * sqrt(aspect * aspect + 1.0);
        float sweep = -span + (2.0 * span + 0.6) * uReveal;
        float reveal = 1.0 - smoothstep(sweep - 0.6, sweep, p.x);

        vec3 tint = palette(y * 0.3 + p.x * 0.2 + uCycle);
        float grain = (fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) - 0.5) / 255.0;

        float strength = (cover + halo) * thread * light * uBrightness * reveal;
        vec3 color = clamp(tint * strength * uOpacity, 0.0, 1.0);
        float alpha = max(color.r, max(color.g, color.b));
        color = clamp(color + grain, 0.0, 1.0);
        fragColor = vec4(min(color, vec3(alpha)), alpha);
      }\`;

      function parseColor(value) {
        const text = String(value || '').trim();
        const hex = /^#?([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(text);
        if (hex) {
          const full = hex[1].length === 3 ? hex[1].replace(/./g, function (d) { return d + d; }) : hex[1];
          return [0, 2, 4].map(function (i) { return parseInt(full.slice(i, i + 2), 16) / 255; });
        }
        return [1, 1, 1];
      }

      function compile(type, source) {
        const shader = gl.createShader(type);
        if (!shader) return null;
        gl.shaderSource(shader, source);
        gl.compileShader(shader);
        if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
          gl.deleteShader(shader);
          return null;
        }
        return shader;
      }

      const vs = compile(gl.VERTEX_SHADER, VERTEX);
      const fs = compile(gl.FRAGMENT_SHADER, FRAGMENT);
      if (!vs || !fs) return;
      const program = gl.createProgram();
      gl.attachShader(program, vs);
      gl.attachShader(program, fs);
      gl.linkProgram(program);
      gl.deleteShader(vs);
      gl.deleteShader(fs);
      if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return;

      const u = {};
      const count = gl.getProgramParameter(program, gl.ACTIVE_UNIFORMS);
      for (let i = 0; i < count; i++) {
        const info = gl.getActiveUniform(program, i);
        if (info) u[info.name.replace(/\\[0\\]$/, '')] = gl.getUniformLocation(program, info.name);
      }

      const vao = gl.createVertexArray();
      const c1 = parseColor(cfg.color1);
      const c2 = parseColor(cfg.color2);
      const c3 = parseColor(cfg.color3);
      const rippleData = new Float32Array(MAX_RIPPLES * 4);
      let width = 1;
      let height = 1;
      let ratio = 1;
      let time = Math.random() * 60;
      let cycle = 0;
      let reveal = 0;
      let last = performance.now();

      function resize() {
        const cssW = Math.max(1, window.innerWidth);
        const cssH = Math.max(1, window.innerHeight);
        const r = Math.min(window.devicePixelRatio || 1, 1.5, Math.sqrt(PIXEL_BUDGET / (cssW * cssH)));
        width = Math.max(1, Math.round(cssW * r));
        height = Math.max(1, Math.round(cssH * r));
        canvas.width = width;
        canvas.height = height;
        ratio = width / cssW;
      }

      window.addEventListener('resize', resize);
      resize();

      function frame(now) {
        const dt = Math.min(0.05, Math.max(0, (now - last) / 1000));
        last = now;
        time += dt * cfg.speed * 2.5;
        cycle += dt * cfg.speed * 0.05;
        if (reveal < 1) reveal = Math.min(1, reveal + dt / 1.8);
        const eased = 1 - Math.pow(1 - reveal, 3);

        gl.viewport(0, 0, width, height);
        gl.useProgram(program);
        gl.bindVertexArray(vao);
        gl.uniform2f(u.uResolution, width, height);
        gl.uniform1f(u.uPixel, ratio);
        gl.uniform1f(u.uTime, time);
        gl.uniform1f(u.uLines, cfg.lineCount);
        gl.uniform1f(u.uWidth, cfg.lineWidth);
        gl.uniform1f(u.uGlow, cfg.glow);
        gl.uniform1f(u.uBrightness, cfg.brightness);
        gl.uniform1f(u.uHighlight, cfg.highlight);
        gl.uniform1f(u.uHighlightWidth, cfg.highlightWidth);
        gl.uniform1f(u.uWarp, cfg.warpIntensity * (0.25 + 0.75 * eased));
        gl.uniform1f(u.uScale, cfg.warpScale);
        gl.uniform1f(u.uRotation, (cfg.rotation * Math.PI) / 180);
        gl.uniform3f(u.uColor1, c1[0], c1[1], c1[2]);
        gl.uniform3f(u.uColor2, c2[0], c2[1], c2[2]);
        gl.uniform3f(u.uColor3, c3[0], c3[1], c3[2]);
        gl.uniform1f(u.uCycle, cycle);
        gl.uniform1f(u.uEdge, 0);
        gl.uniform4f(u.uMouse, 0, 0, 0, 0.2);
        gl.uniform4fv(u.uRipples, rippleData);
        gl.uniform1f(u.uReveal, eased);
        gl.uniform1f(u.uLight, 0);
        gl.uniform1f(u.uOpacity, cfg.opacity);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
        requestAnimationFrame(frame);
      }

      requestAnimationFrame(frame);
    })();
  </script>
</body>
</html>`
  }, [
    brightness,
    color1,
    color2,
    color3,
    glow,
    highlight,
    highlightWidth,
    lineCount,
    lineWidth,
    opacity,
    rotation,
    speed,
    warpIntensity,
    warpScale,
  ])

  return (
    <View pointerEvents="none" style={styles.container}>
      <WebView
        originWhitelist={['*']}
        source={{ html }}
        javaScriptEnabled
        scrollEnabled={false}
        bounces={false}
        overScrollMode="never"
        showsHorizontalScrollIndicator={false}
        showsVerticalScrollIndicator={false}
        style={styles.webview}
      />
    </View>
  )
}

const styles = StyleSheet.create({
  container: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    backgroundColor: '#000000',
  },
  webview: {
    flex: 1,
    backgroundColor: '#000000',
  },
})
