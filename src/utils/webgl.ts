let cachedSoftwareGl: boolean | null = null;

/**
 * Detect whether the browser is using a CPU software WebGL renderer (e.g., SwiftShader / llvmpipe).
 * Allows Noksha to run full 60fps on hardware GPUs while staying responsive on headless CPU renderers.
 */
export function isSoftwareWebGL(): boolean {
  if (cachedSoftwareGl !== null) return cachedSoftwareGl;
  if (typeof document === 'undefined') {
    cachedSoftwareGl = false;
    return false;
  }

  try {
    const canvas = document.createElement('canvas');
    const gl =
      canvas.getContext('webgl2') ||
      canvas.getContext('webgl') ||
      canvas.getContext('experimental-webgl');

    if (!gl || !('getParameter' in gl)) {
      cachedSoftwareGl = true;
      return true;
    }

    const webgl = gl as WebGLRenderingContext;
    const debugInfo = webgl.getExtension('WEBGL_debug_renderer_info');
    const renderer = debugInfo
      ? String(webgl.getParameter(debugInfo.UNMASKED_RENDERER_WEBGL) || '')
      : String(webgl.getParameter(webgl.RENDERER) || '');

    const lower = renderer.toLowerCase();
    cachedSoftwareGl =
      lower.includes('swiftshader') ||
      lower.includes('llvmpipe') ||
      lower.includes('software') ||
      lower.includes('mesa offscreen');

    return cachedSoftwareGl;
  } catch {
    cachedSoftwareGl = false;
    return false;
  }
}
