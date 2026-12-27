import { describe, expect, it } from 'vitest';
import { sanitizeRich } from './index.ts';

const MEDIA = 'https://media.example.org';
const clean = (html: string, mediaOrigin = MEDIA) => sanitizeRich(html, { mediaOrigin });

/** Parses the output the way the browser will, so assertions don't depend on serialisation. */
function dom(html: string): HTMLElement {
  const d = document.createElement('div');
  d.innerHTML = html;
  return d;
}

describe('sanitizeRich: the allowed subset', () => {
  it('keeps the allowed tags and attributes as they are', async () => {
    const html =
      '<h3>শিরোনাম</h3><h4>উপশিরোনাম</h4><p><strong>জোর</strong> ও <em>ঝোঁক</em></p>' +
      '<ul><li>এক</li></ul><ol><li>দুই</li></ol><blockquote><p>উদ্ধৃতি</p></blockquote>';
    expect(await clean(html)).toBe(html);
  });

  it('unwraps unknown tags but keeps their text', async () => {
    expect(await clean('<div><span class="x">লেখা</span> <b>মোটা</b><h2>বড়</h2></div>')).toBe(
      'লেখা মোটাবড়',
    );
  });

  it('strips style, class, id, data-, aria- and event attributes', async () => {
    const out = await clean(
      '<p style="color:red" class="c" id="i" data-x="1" aria-hidden="true" onclick="alert(1)" ' +
        'onmouseover="alert(1)" title="t">লেখা</p>',
    );
    expect(out).toBe('<p>লেখা</p>');
  });

  it('handles empty input', async () => {
    expect(await clean('')).toBe('');
  });
});

describe('sanitizeRich: hostile input', () => {
  const vectors: [string, string][] = [
    ['script', '<p>ক</p><script>alert(1)</script>'],
    ['script in svg', '<svg><script>alert(1)</script></svg>'],
    ['img onerror', `<img src="${MEDIA}/a.webp" onerror="alert(1)">`],
    ['img javascript src', '<img src="javascript:alert(1)">'],
    ['iframe', '<iframe src="https://evil.example/"></iframe>'],
    ['object/embed', '<object data="x.swf"></object><embed src="x.swf">'],
    ['form', '<form action="https://evil.example/"><input name="p"><button>পাঠান</button></form>'],
    ['style tag', '<style>body{display:none}</style>'],
    ['meta refresh', '<meta http-equiv="refresh" content="0;url=https://evil.example/">'],
    ['base', '<base href="https://evil.example/">'],
    ['link', '<link rel="stylesheet" href="https://evil.example/x.css">'],
    ['svg onload', '<svg onload="alert(1)"></svg>'],
    ['math mxss', '<math><mtext><table><mglyph><style><img src=x onerror=alert(1)>'],
    ['noscript mxss', '<noscript><p title="</noscript><img src=x onerror=alert(1)>">'],
    ['template', '<template><img src=x onerror=alert(1)></template>'],
    ['details ontoggle', '<details open ontoggle="alert(1)">'],
    ['srcdoc', '<iframe srcdoc="<script>alert(1)</script>"></iframe>'],
    ['comment trick', '<!--<img src=x onerror=alert(1)>-->'],
    ['srcset', `<img src="${MEDIA}/a.webp" srcset="https://evil.example/a.webp 2x">`],
  ];

  it.each(vectors)('%s: no script, handler, frame or foreign resource survives', async (_, v) => {
    const out = await clean(v);
    expect(out).not.toMatch(
      /<script|<iframe|<object|<embed|<form|<input|<style|<meta|<base|<link/i,
    );
    expect(out).not.toMatch(/\son\w+=/i);
    expect(out).not.toMatch(/javascript:/i);
    expect(out).not.toMatch(/srcset|srcdoc|evil\.example/i);
    const d = dom(out);
    for (const el of Array.from(d.querySelectorAll('*'))) {
      for (const attr of Array.from(el.attributes)) {
        expect(['href', 'src', 'alt', 'width', 'height', 'rel', 'loading', 'decoding']).toContain(
          attr.name,
        );
      }
    }
  });

  it('only allowed tags come out of any vector', async () => {
    const allowed = new Set([
      'P',
      'H3',
      'H4',
      'UL',
      'OL',
      'LI',
      'STRONG',
      'EM',
      'BLOCKQUOTE',
      'FIGURE',
      'FIGCAPTION',
      'IMG',
      'A',
    ]);
    for (const [, v] of vectors) {
      const d = dom(await clean(v));
      for (const el of Array.from(d.querySelectorAll('*'))) expect(allowed).toContain(el.tagName);
    }
  });
});

describe('sanitizeRich: links', () => {
  it('keeps absolute https, mailto and tel; external https gets rel', async () => {
    const d = dom(
      await clean(
        '<p><a href="https://www.brac.net/">ব্র্যাক</a> <a href="mailto:info@brac.net">মেইল</a> ' +
          '<a href="tel:+8809612001000">ফোন</a></p>',
      ),
    );
    const [web, mail, tel] = Array.from(d.querySelectorAll('a'));
    expect(web?.getAttribute('href')).toBe('https://www.brac.net/');
    expect(web?.getAttribute('rel')).toBe('noopener noreferrer');
    expect(mail?.getAttribute('href')).toBe('mailto:info@brac.net');
    expect(mail?.hasAttribute('rel')).toBe(false);
    expect(tel?.getAttribute('href')).toBe('tel:+8809612001000');
  });

  it('unwraps links with any other scheme or a relative href, keeping the text', async () => {
    for (const href of [
      'javascript:alert(1)',
      'JaVaScRiPt:alert(1)',
      ' javascript:alert(1)',
      'java\nscript:alert(1)',
      '&#106;avascript:alert(1)',
      'data:text/html;base64,PHNjcmlwdD5hbGVydCgxKTwvc2NyaXB0Pg==',
      'vbscript:msgbox(1)',
      'http://insecure.example/',
      'ftp://files.example/',
      '/districts/rajbari',
      '#top',
      '//evil.example/',
      '',
    ]) {
      const out = await clean(`<p><a href="${href}">লিংক</a></p>`);
      expect(out, href).toBe('<p>লিংক</p>');
    }
  });

  it('drops a target attribute and never adds one', async () => {
    const out = await clean('<a href="https://x.example/" target="_blank">x</a>');
    expect(dom(out).querySelector('a')?.hasAttribute('target')).toBe(false);
  });
});

describe('sanitizeRich: images', () => {
  it('keeps images from the media origin, lazy and async, with digit-only dimensions', async () => {
    const d = dom(
      await clean(
        `<figure><img src="${MEDIA}/blog/a.webp" alt="মাঠের কাজ" width="800" height="x600">` +
          '<figcaption>ছবি: ব্র্যাক</figcaption></figure>',
      ),
    );
    const img = d.querySelector('figure img')!;
    expect(img.getAttribute('src')).toBe(`${MEDIA}/blog/a.webp`);
    expect(img.getAttribute('alt')).toBe('মাঠের কাজ');
    expect(img.getAttribute('loading')).toBe('lazy');
    expect(img.getAttribute('decoding')).toBe('async');
    expect(img.getAttribute('width')).toBe('800');
    expect(img.hasAttribute('height')).toBe(false);
    expect(d.querySelector('figcaption')?.textContent).toBe('ছবি: ব্র্যাক');
  });

  it('gives an image with no alt an empty one', async () => {
    const d = dom(await clean(`<img src="${MEDIA}/a.webp">`));
    expect(d.querySelector('img')?.getAttribute('alt')).toBe('');
  });

  it('drops images from anywhere else (look-alike hosts, other schemes, userinfo)', async () => {
    for (const src of [
      'https://evil.example/a.webp',
      'https://media.example.org.evil.example/a.webp',
      'https://media.example.org@evil.example/a.webp',
      'http://media.example.org/a.webp',
      '//evil.example/a.webp',
      'data:image/svg+xml,<svg onload=alert(1)>',
      '/media/a.webp',
      '',
    ]) {
      const out = await clean(`<p>ক</p><img src="${src}" alt="ছবি">`);
      expect(out, src).toBe('<p>ক</p>');
    }
  });

  it('a figure that loses its image keeps its caption as a paragraph', async () => {
    const out = await clean(
      '<figure><img src="https://evil.example/a.webp"><figcaption>ক্যাপশন</figcaption></figure>' +
        '<figure><img src="https://evil.example/b.webp"></figure>',
    );
    expect(out).toBe('<p>ক্যাপশন</p>');
  });

  it('same-origin paths pass when the media origin is the page (mock server)', async () => {
    const d = dom(await clean('<img src="/media/a.webp" alt="">', window.location.origin));
    expect(d.querySelector('img')?.getAttribute('src')).toBe(
      `${window.location.origin}/media/a.webp`,
    );
  });

  it('no usable media origin: every image goes, same-origin ones too', async () => {
    for (const origin of ['', 'not a url', '/media']) {
      expect(await clean(`<img src="${MEDIA}/a.webp"><img src="/media/a.webp">`, origin)).toBe('');
    }
  });
});
