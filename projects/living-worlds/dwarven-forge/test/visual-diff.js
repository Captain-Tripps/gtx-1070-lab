// Pixel-diff helper: fraction of differing pixels inside a center crop of two PNGs.
// diffFraction(page, pngABuffer, pngBBuffer, crop = 0.4) -> number (0..1)
// crop is the fraction of each dimension kept, centered. A pixel "differs" when
// any RGB channel changes by more than 24 (ignores antialiasing noise).
export async function diffFraction(page, pngABuffer, pngBBuffer, crop = 0.4) {
  const a = pngABuffer.toString('base64');
  const b = pngBBuffer.toString('base64');
  return page.evaluate(async ([a, b, crop]) => {
    const load = (src) => new Promise((res, rej) => {
      const img = new Image();
      img.onload = () => res(img);
      img.onerror = rej;
      img.src = src;
    });
    const [ia, ib] = await Promise.all([
      load('data:image/png;base64,' + a),
      load('data:image/png;base64,' + b)
    ]);
    const w = Math.min(ia.width, ib.width);
    const h = Math.min(ia.height, ib.height);
    const cw = Math.max(1, Math.round(w * crop));
    const ch = Math.max(1, Math.round(h * crop));
    const x0 = Math.round((w - cw) / 2);
    const y0 = Math.round((h - ch) / 2);
    const ca = document.createElement('canvas');
    ca.width = cw; ca.height = ch;
    const cb = document.createElement('canvas');
    cb.width = cw; cb.height = ch;
    ca.getContext('2d').drawImage(ia, x0, y0, cw, ch, 0, 0, cw, ch);
    cb.getContext('2d').drawImage(ib, x0, y0, cw, ch, 0, 0, cw, ch);
    const da = ca.getContext('2d').getImageData(0, 0, cw, ch).data;
    const db = cb.getContext('2d').getImageData(0, 0, cw, ch).data;
    let diff = 0;
    for (let i = 0; i < da.length; i += 4) {
      if (Math.abs(da[i] - db[i]) > 24 ||
          Math.abs(da[i + 1] - db[i + 1]) > 24 ||
          Math.abs(da[i + 2] - db[i + 2]) > 24) diff++;
    }
    return diff / (cw * ch);
  }, [a, b, crop]);
}