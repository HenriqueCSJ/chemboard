// Offline PDF 1.4. Each sheet contains an opaque RGB image. Only the page
// labels and visible web links cross the boundary from the editable board.
const ascii = new TextEncoder();
const hex = bytes => Array.from(bytes, n => n.toString(16).padStart(2, '0')).join('');
const ref = id => id + ' 0 R';
const num = n => String(Math.round(n * 1000) / 1000);
function title(text) {
  const data = new Uint8Array(2 + text.length * 2);
  const view = new DataView(data.buffer);
  view.setUint16(0, 0xfeff);
  for (let i = 0; i < text.length; i++) view.setUint16(2 + i * 2, text.charCodeAt(i));
  return '<' + hex(data) + '>';
}

export function webLink(value) {
  if (typeof value !== 'string' || value.length > 2048) return null;
  try {
    const url = new URL(value);
    if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password) return null;
    return url.href;
  } catch { return null; }
}

// Deflate keeps fine type and lines sharp. Photographic sheets and browsers
// without CompressionStream use the browser's native JPEG encoder.
export async function encodeSheet(canvas) {
  const {width, height} = canvas;
  if (typeof CompressionStream === 'function') {
    const rgba = canvas.getContext('2d').getImageData(0, 0, width, height).data;
    let j = 0;
    for (let i = 0; i < rgba.length; i += 4) {
      rgba[j++] = rgba[i];
      rgba[j++] = rgba[i + 1];
      rgba[j++] = rgba[i + 2];
    }
    const stream = new Blob([rgba.subarray(0, j)]).stream().pipeThrough(new CompressionStream('deflate'));
    const data = await new Response(stream).blob();
    if (data.size < width * height * 0.42) return {data, filter: 'FlateDecode'};
  }
  const data = await new Promise(resolve => canvas.toBlob(resolve, 'image/jpeg', 0.95));
  if (data?.type !== 'image/jpeg') throw new Error('JPEG');
  return {data, filter: 'DCTDecode'};
}

export function pdfWriter(maxBytes = 64 * 1024 * 1024) {
  const parts = [], offsets = [0], pages = [], marks = [];
  let size = 0;
  function write(part) {
    const data = typeof part === 'string' ? ascii.encode(part) : part;
    size += data.size ?? data.byteLength;
    if (size > maxBytes) throw new RangeError('PDF');
    parts.push(data);
  }
  function reserve() { return offsets.push(null) - 1; }
  function object(id, body, stream) {
    offsets[id] = size;
    write(id + ' 0 obj\n<< ' + body);
    if (stream) {
      write(' /Length ' + (stream.size ?? stream.byteLength) + ' >>\nstream\n');
      write(stream);
      write('\nendstream');
    } else write(' >>');
    write('\nendobj\n');
  }
  const root = reserve(), tree = reserve(), outline = reserve();
  write('%PDF-1.4\n%\xE2\xE3\xCF\xD3\n');
  return {
    add({width, height, points, label, links = [], data, filter}) {
      const [w, h] = points.map(num);
      const image = reserve(), content = reserve(), page = reserve();
      object(image, '/Type /XObject /Subtype /Image /Width ' + width + ' /Height ' + height +
        ' /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /' + filter, data);
      object(content, '', ascii.encode('q\n' + w + ' 0 0 ' + h + ' 0 0 cm\n/Screen Do\nQ'));
      const annotations = [];
      for (const {url, x1, y1, x2, y2} of links) {
        const href = webLink(url);
        if (!href || !(0 <= x1 && x1 < x2 && x2 <= width && 0 <= y1 && y1 < y2 && y2 <= height)) continue;
        const id = reserve();
        const rect = [x1*w/width, h-y2*h/height, x2*w/width, h-y1*h/height].map(num);
        object(id, '/Type /Annot /Subtype /Link /Rect [' + rect.join(' ') +
          '] /Border [0 0 0] /A << /S /URI /URI <' + hex(ascii.encode(href)) + '> >>');
        annotations.push(ref(id));
      }
      object(page, '/Type /Page /Parent ' + ref(tree) + ' /MediaBox [0 0 ' + w + ' ' + h +
        '] /Resources << /XObject << /Screen ' + ref(image) + ' >> >> /Contents ' + ref(content) +
        (annotations.length ? ' /Annots [' + annotations.join(' ') + ']' : ''));
      pages.push(ref(page));
      marks.push({id:reserve(), page, label});
    },
    finish() {
      if (!pages.length) throw new Error('Empty PDF');
      object(root, '/Type /Catalog /Pages ' + ref(tree) + ' /Outlines ' + ref(outline));
      object(tree, '/Type /Pages /Count ' + pages.length + ' /Kids [' + pages.join(' ') + ']');
      object(outline, '/Type /Outlines /Count ' + marks.length + ' /First ' + ref(marks[0].id) +
        ' /Last ' + ref(marks.at(-1).id));
      marks.forEach(({id, page, label}, i) => {
        object(id, '/Title ' + title(label) + ' /Parent ' + ref(outline) + ' /Dest [' + ref(page) + ' /Fit]' +
          (i ? ' /Prev ' + ref(marks[i-1].id) : '') + (i+1 < marks.length ? ' /Next ' + ref(marks[i+1].id) : ''));
      });
      const xref = size;
      write('xref\n0 ' + offsets.length + '\n0000000000 65535 f\r\n');
      for (const offset of offsets.slice(1)) write(String(offset).padStart(10, '0') + ' 00000 n\r\n');
      write('trailer\n<< /Size ' + offsets.length + ' /Root ' + ref(root) + ' >>\nstartxref\n' + xref + '\n%%EOF\n');
      return new Blob(parts, {type:'application/pdf'});
    },
  };
}
