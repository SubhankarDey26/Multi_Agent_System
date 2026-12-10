/**
 * Determines whether an artifact contains web/UI files that can be visually previewed
 * (HTML, CSS, browser JS, React/JSX/TSX, Next.js, or Vue).
 * Non-web code (Python, C++, Java, Go, SQL, pure CLI/algorithm JS, etc.) returns false
 * so only the Code view is shown in the panel.
 */
export function isPreviewableArtifact(files) {
  if (!Array.isArray(files) || files.length === 0) return false;

  const names = files.map((f) => String(f?.name || '').toLowerCase());
  const hasHtml = names.some((n) => n.endsWith('.html') || n.endsWith('.htm'));
  const hasCss = names.some((n) => n.endsWith('.css') || n.endsWith('.scss'));
  const hasReactOrNext = names.some(
    (n) =>
      n.endsWith('.jsx') ||
      n.endsWith('.tsx') ||
      n.includes('next.config') ||
      n.startsWith('app/page.') ||
      n.startsWith('pages/')
  );
  const hasVue = names.some((n) => n.endsWith('.vue'));

  if (hasHtml || hasReactOrNext || hasVue) return true;

  const jsFiles = files.filter((f) => String(f?.name || '').toLowerCase().endsWith('.js'));
  if (hasCss && jsFiles.length > 0) return true;

  return jsFiles.some((f) => {
    const code = String(f?.content || '');
    return /\b(document\.|window\.|ReactDOM|createRoot|innerHTML|querySelector|getElementById)\b/.test(
      code
    );
  });
}

function buildReactPreviewHtml(files) {
  const cssFiles = files.filter((f) => String(f?.name || '').toLowerCase().endsWith('.css'));
  const componentFiles = files.filter((f) => /\.(jsx|tsx|js|ts)$/i.test(String(f?.name || '')));
  const combinedCss = cssFiles.map((f) => f.content || '').join('\n\n');

  let defaultComponentName = null;
  const transformedChunks = componentFiles.map((file) => {
    let src = String(file?.content || '');
    src = src.replace(/^\s*['"]use client['"];?\s*$/gm, '');
    src = src.replace(/^\s*import\s+[\s\S]*?from\s+['"][^'"]+['"];?\s*$/gm, '');
    src = src.replace(/^\s*import\s+['"][^'"]+['"];?\s*$/gm, '');

    const namedDefaultMatch = src.match(/export\s+default\s+function\s+([A-Za-z0-9_]+)/);
    if (namedDefaultMatch) {
      defaultComponentName = namedDefaultMatch[1];
      src = src.replace(/export\s+default\s+function\s+/, 'function ');
    } else {
      const refDefaultMatch = src.match(/export\s+default\s+([A-Za-z0-9_]+)\s*;?/);
      if (refDefaultMatch) {
        defaultComponentName = refDefaultMatch[1];
        src = src.replace(/export\s+default\s+[A-Za-z0-9_]+\s*;?/g, '');
      } else if (/export\s+default\s+/.test(src)) {
        defaultComponentName = 'GeneratedApp';
        src = src.replace(/export\s+default\s+/, 'const GeneratedApp = ');
      }
    }

    src = src.replace(/export\s+(const|let|var|function|class)\s+/g, '$1 ');
    return `// --- ${file.name} ---\n${src}`;
  });

  const targetComponent = defaultComponentName || 'App';
  const combinedCode = `${transformedChunks.join('\n\n')}
const __RootComponent = typeof ${targetComponent} !== 'undefined' ? ${targetComponent} : (typeof Page !== 'undefined' ? Page : (typeof Home !== 'undefined' ? Home : null));
if (__RootComponent) {
  const root = ReactDOM.createRoot(document.getElementById('root'));
  root.render(React.createElement(__RootComponent));
} else {
  document.getElementById('root').innerHTML = '<div style="padding:24px;color:#94a3b8;font-family:sans-serif">Preview loaded. Use the Code tab to inspect component files.</div>';
}`;

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <script src="https://cdn.tailwindcss.com"></script>
  <script crossorigin src="https://unpkg.com/react@18/umd/react.development.js"></script>
  <script crossorigin src="https://unpkg.com/react-dom@18/umd/react-dom.development.js"></script>
  <script src="https://unpkg.com/@babel/standalone/babel.min.js"></script>
  <style>
    body { margin: 0; font-family: system-ui, -apple-system, sans-serif; }
    ${combinedCss}
  </style>
</head>
<body>
  <div id="root"></div>
  <script type="text/babel" data-presets="react,typescript">
    const { useState, useEffect, useRef, useMemo, useCallback, useContext, createContext, Fragment } = React;
    try {
      ${combinedCode}
    } catch (err) {
      document.getElementById('root').innerHTML = '<pre style="padding:20px;color:#ef4444;background:#0b0d12;min-height:100vh;margin:0;white-space:pre-wrap;">Preview Error: ' + err.message + '</pre>';
    }
  </script>
</body>
</html>`;
}

function buildVuePreviewHtml(files) {
  const vueFile = files.find((f) => String(f?.name || '').toLowerCase().endsWith('.vue'));
  const cssFiles = files.filter((f) => String(f?.name || '').toLowerCase().endsWith('.css'));
  const raw = String(vueFile?.content || '');

  const templateMatch = raw.match(/<template[^>]*>([\s\S]*?)<\/template>/i);
  const styleMatch = raw.match(/<style[^>]*>([\s\S]*?)<\/style>/i);
  const scriptMatch = raw.match(/<script[^>]*>([\s\S]*?)<\/script>/i);

  const template = templateMatch ? templateMatch[1].trim() : '<div>Vue Component Preview</div>';
  const style = [
    ...cssFiles.map((f) => f.content || ''),
    styleMatch ? styleMatch[1] : '',
  ].join('\n');

  let scriptBody = scriptMatch ? scriptMatch[1].trim() : 'export default {}';
  scriptBody = scriptBody
    .replace(/^\s*import\s+[\s\S]*?from\s+['"][^'"]+['"];?\s*$/gm, '')
    .replace(/export\s+default\s+/, 'const __vueOptions = ');

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <script src="https://unpkg.com/vue@3/dist/vue.global.js"></script>
  <style>${style}</style>
</head>
<body>
  <div id="app">${template}</div>
  <script>
    try {
      ${scriptBody}
      if (typeof __vueOptions !== 'undefined') {
        Vue.createApp(__vueOptions).mount('#app');
      } else {
        Vue.createApp({}).mount('#app');
      }
    } catch (err) {
      document.getElementById('app').innerHTML = '<pre style="padding:20px;color:#ef4444;">Preview Error: ' + err.message + '</pre>';
    }
  </script>
</body>
</html>`;
}

export function buildPreviewHtml(files) {
  if (!Array.isArray(files) || files.length === 0) return '';

  const names = files.map((f) => String(f?.name || '').toLowerCase());
  const htmlFile =
    files.find((f) => f.name?.toLowerCase() === 'index.html') ||
    files.find((f) => f.name?.toLowerCase().endsWith('.html'));

  const hasReact = names.some((n) => n.endsWith('.jsx') || n.endsWith('.tsx'));
  const hasVue = names.some((n) => n.endsWith('.vue'));

  if (!htmlFile && hasReact) {
    return buildReactPreviewHtml(files);
  }
  if (!htmlFile && hasVue) {
    return buildVuePreviewHtml(files);
  }

  const cssFiles = files.filter((f) => f.name?.toLowerCase().endsWith('.css'));
  const jsFiles = files.filter((f) => f.name?.toLowerCase().endsWith('.js'));

  const combinedCss = cssFiles.map((f) => `/* ${f.name} */\n${f.content || ''}`).join('\n\n');
  const combinedJs = jsFiles.map((f) => `// ${f.name}\n${f.content || ''}`).join('\n\n');

  if (!htmlFile) {
    return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <style>
    body { margin: 0; font-family: system-ui, sans-serif; background: #0f172a; color: #f8fafc; padding: 24px; }
    ${combinedCss}
  </style>
</head>
<body>
  <div id="app"></div>
  <script>${combinedJs}</script>
</body>
</html>`;
  }

  let html = htmlFile.content || '';

  for (const css of cssFiles) {
    const escaped = css.name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const linkRegex = new RegExp(`<link[^>]*href=["']\\.?\\/?${escaped}["'][^>]*>`, 'gi');
    html = html.replace(linkRegex, '');
  }
  for (const js of jsFiles) {
    const escaped = js.name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const scriptRegex = new RegExp(`<script[^>]*src=["']\\.?\\/?${escaped}["'][^>]*><\\/script>`, 'gi');
    html = html.replace(scriptRegex, '');
  }

  if (combinedCss) {
    const styleTag = `<style>\n${combinedCss}\n</style>`;
    if (/<\/head>/i.test(html)) {
      html = html.replace(/<\/head>/i, `${styleTag}\n</head>`);
    } else {
      html = `${styleTag}\n${html}`;
    }
  }

  if (combinedJs) {
    const scriptTag = `<script>\n${combinedJs}\n</script>`;
    if (/<\/body>/i.test(html)) {
      html = html.replace(/<\/body>/i, `${scriptTag}\n</body>`);
    } else {
      html = `${html}\n${scriptTag}`;
    }
  }

  return html;
}
