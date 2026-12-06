export default function remarkMermaid() {
  return (tree) => {
    const visit = (node) => {
      if (!node || !Array.isArray(node.children)) return;
      for (let i = 0; i < node.children.length; i++) {
        const child = node.children[i];
        if (child.type === 'code' && child.lang === 'mermaid') {
          const encoded = Buffer.from(child.value || '', 'utf8').toString('base64');
          node.children[i] = {
            type: 'html',
            value: `<figure class="mermaid-block" data-mermaid="${encoded}"><pre class="mermaid-source"><code>${escapeHtml(child.value || '')}</code></pre></figure>`,
          };
        } else {
          visit(child);
        }
      }
    };
    visit(tree);
  };
}

function escapeHtml(str) {
  return str
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
}
