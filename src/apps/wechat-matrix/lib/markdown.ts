import MarkdownIt from 'markdown-it';
import { THEMES } from './themes';

function escapeHtml(str: string): string {
  return str.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

export const md = new MarkdownIt({
  html: true,
  linkify: true,
  typographer: false,
  highlight: function (str: string) {
    const codeContent = escapeHtml(str);
    const dots = '<div style="margin-bottom: 12px; white-space: nowrap;"><span style="display: inline-block; width: 12px; height: 12px; border-radius: 50%; background: #ff5f56; margin-right: 6px;"></span><span style="display: inline-block; width: 12px; height: 12px; border-radius: 50%; background: #ffbd2e; margin-right: 6px;"></span><span style="display: inline-block; width: 12px; height: 12px; border-radius: 50%; background: #27c93f;"></span></div>';
    return `<pre>${dots}<code class="hljs">${codeContent}</code></pre>`;
  }
});

export function preprocessMarkdown(content: string) {
  let c = content;
  c = c.replace(/^[ ]{0,3}(\*[ ]*\*[ ]*\*[* ]*)[ \t]*$/gm, '***');
  c = c.replace(/^[ ]{0,3}(-[ ]*-[ ]*-[- ]*)[ \t]*$/gm, '---');
  c = c.replace(/^[ ]{0,3}(_[ ]*_[ ]*_[_ ]*)[ \t]*$/gm, '___');
  c = c.replace(/\*\*[ \t]+\*\*/g, ' ');
  c = c.replace(/\*{4,}/g, '');
  c = c.replace(/^[ ]{0,3}(\*{3,})[ \t]*$/gm, '***');
  c = c.replace(/^[ ]{0,3}(_{3,})[ \t]*$/gm, '___');
  return c;
}

export function applyTheme(html: string, themeId: string) {
  const theme = THEMES.find(t => t.id === themeId) || THEMES[0];
  const style = theme.styles;

  const parser = new DOMParser();
  const doc = parser.parseFromString(html, 'text/html');

  const headingInlineOverrides: Record<string, string> = {
    strong: 'font-weight: 700; color: inherit !important; background-color: transparent !important;',
    em: 'font-style: italic; color: inherit !important; background-color: transparent !important;',
    a: 'color: inherit !important; text-decoration: none !important; border-bottom: 1px solid currentColor !important; background-color: transparent !important;',
    code: 'color: inherit !important; background-color: transparent !important; border: none !important; padding: 0 !important;',
  };

  const getSingleImageNode = (p: HTMLParagraphElement): HTMLElement | null => {
    const children = Array.from(p.childNodes).filter(n =>
      !(n.nodeType === Node.TEXT_NODE && !(n.textContent || '').trim()) &&
      !(n.nodeType === Node.ELEMENT_NODE && (n as Element).tagName === 'BR')
    );
    if (children.length !== 1) return null;
    const onlyChild = children[0];
    if (onlyChild.nodeName === 'IMG') return onlyChild as HTMLElement;
    if (onlyChild.nodeName === 'A' && onlyChild.childNodes.length === 1 && onlyChild.childNodes[0].nodeName === 'IMG') {
      return onlyChild as HTMLElement;
    }
    return null;
  };

  const isImageOnlyParagraph = (p: HTMLParagraphElement): boolean => {
    const children = Array.from(p.childNodes).filter(n =>
      !(n.nodeType === Node.TEXT_NODE && !(n.textContent || '').trim()) &&
      !(n.nodeType === Node.ELEMENT_NODE && (n as Element).tagName === 'BR')
    );
    if (children.length === 0) return false;
    return children.every(n =>
      n.nodeName === 'IMG' ||
      (n.nodeName === 'A' && n.childNodes.length === 1 && n.childNodes[0].nodeName === 'IMG')
    );
  };

  const paragraphSnapshot = Array.from(doc.querySelectorAll('p')).map(p => {
    const isImageP = isImageOnlyParagraph(p);
    const singleImageNode = isImageP ? getSingleImageNode(p) : null;
    return { element: p, isImageP, singleImageNode };
  });

  const allEls = doc.querySelectorAll('*');
  for (let i = 0; i < allEls.length; i++) {
    const el = allEls[i] as HTMLElement;
    const tag = el.tagName.toLowerCase();
    if (style[tag]) {
      el.style.cssText = style[tag];
    }
  }

  for (const p of paragraphSnapshot) {
    if (p.isImageP && p.singleImageNode) {
      const img = p.singleImageNode;
      let paddingStyle = '';
      const imgStyle: string = (style.img || '') as string;
      if (imgStyle) {
        paddingStyle = ' padding: ' + ((style.container || '').match(/padding:\s*([^;]+)/i)?.[1]?.split(';')[0] || '0');
      }
      if ((imgStyle.includes('24px auto') || imgStyle.includes('16px auto') || imgStyle.includes('margin')) && !imgStyle.includes('margin-bottom')) {
        (p.element as HTMLElement).style.cssText = 'margin: 0 !important; padding: 0 !important;' + paddingStyle;
      }
    }
  }

  const applyHeadingOverrides = (tag: string) => {
    if (!['h1', 'h2', 'h3', 'h4', 'h5', 'h6'].includes(tag)) return;
    const headings = doc.querySelectorAll(tag);
    headings.forEach(h => {
      for (const [childTag, childStyle] of Object.entries(headingInlineOverrides)) {
        const children = h.querySelectorAll(childTag);
        children.forEach(c => {
          (c as HTMLElement).style.cssText = childStyle;
        });
      }
    });
  };
  ['h1', 'h2', 'h3', 'h4', 'h5', 'h6'].forEach(applyHeadingOverrides);

  const applyInlineOverrides = () => {
    const selectors: Record<string, string> = {
      'p strong': 'font-weight: 700; color: inherit !important; background-color: transparent !important;',
      'li strong': 'font-weight: 700; color: inherit !important; background-color: transparent !important;',
      'blockquote p': 'margin: 8px 0 !important; color: inherit !important;',
    };
    for (const [sel, css] of Object.entries(selectors)) {
      const [parentTag, childTag] = sel.split(' ');
      const parents = doc.querySelectorAll(parentTag);
      parents.forEach(p => {
        const children = p.querySelectorAll(childTag);
        children.forEach(c => {
          (c as HTMLElement).style.cssText = css;
        });
      });
    }
  };
  applyInlineOverrides();

  const containerStyle = style.container || '';
  const bgMatch = containerStyle.match(/background-color:\s*([^;!]+)/);
  const fontFamily = containerStyle.match(/font-family:\s*([^;!]+)/)?.[1]?.trim() || '-apple-system, sans-serif';
  const bgColor = bgMatch ? bgMatch[1].trim() : '#ffffff';
  const textColor = (style.p || '').match(/color:\s*([^;!]+)/i)?.[1] || '#1d1d1f';
  const fontSize = containerStyle.match(/font-size:\s*([^;!]+)/)?.[1]?.trim() || '16px';
  const lineHeight = containerStyle.match(/line-height:\s*([^;!]+)/)?.[1]?.trim() || '1.7';

  const wrapper = doc.createElement('div');
  wrapper.style.cssText = 'background-color: ' + bgColor + ' !important; color: ' + textColor + ' !important; font-family: ' + fontFamily + ' !important; font-size: ' + fontSize + ' !important; line-height: ' + lineHeight + ' !important; word-wrap: break-word; overflow-wrap: break-word; padding: 20px;';
  wrapper.className = 'theme-' + theme.id;

  while (doc.body.firstChild) {
    wrapper.appendChild(doc.body.firstChild);
  }
  doc.body.appendChild(wrapper);

  return doc.body.innerHTML;
}
