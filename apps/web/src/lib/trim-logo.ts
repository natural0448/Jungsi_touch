/**
 * 로고 그림 둘레의 흰 여백·투명 여백을 잘라낸다(브라우저에서만).
 * 여백이 거의 없거나 읽지 못하면 원래 파일을 그대로 돌려준다.
 */
export async function trimLogoFile(file: File): Promise<File> {
  try {
    if (!/^image\/(png|jpeg|webp)$/.test(file.type)) return file;
    const bmp = await createImageBitmap(file);
    const scale = Math.min(1, 1200 / Math.max(bmp.width, bmp.height));
    const w = Math.max(1, Math.round(bmp.width * scale));
    const h = Math.max(1, Math.round(bmp.height * scale));
    const src = document.createElement("canvas");
    src.width = w;
    src.height = h;
    const sctx = src.getContext("2d", { willReadFrequently: true });
    if (!sctx) return file;
    sctx.drawImage(bmp, 0, 0, w, h);
    const px = sctx.getImageData(0, 0, w, h).data;
    let x0 = w, y0 = h, x1 = -1, y1 = -1;
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const i = (y * w + x) * 4;
        const blank = px[i + 3] < 16 || (px[i] > 244 && px[i + 1] > 244 && px[i + 2] > 244);
        if (blank) continue;
        if (x < x0) x0 = x;
        if (x > x1) x1 = x;
        if (y < y0) y0 = y;
        if (y > y1) y1 = y;
      }
    }
    if (x1 < 0) return file;
    const pad = Math.round(Math.max(x1 - x0, y1 - y0) * 0.02);
    x0 = Math.max(0, x0 - pad);
    y0 = Math.max(0, y0 - pad);
    x1 = Math.min(w - 1, x1 + pad);
    y1 = Math.min(h - 1, y1 + pad);
    const cw = x1 - x0 + 1;
    const ch = y1 - y0 + 1;
    if (cw * ch > w * h * 0.9 && scale === 1) return file;
    const out = document.createElement("canvas");
    out.width = cw;
    out.height = ch;
    out.getContext("2d")?.drawImage(src, x0, y0, cw, ch, 0, 0, cw, ch);
    const blob = await new Promise<Blob | null>((r) => out.toBlob(r, "image/png"));
    if (!blob || blob.size > 2 * 1024 * 1024) return file;
    return new File([blob], file.name.replace(/\.[^.]+$/, "") + ".png", { type: "image/png" });
  } catch {
    return file;
  }
}

/** 파일 칸에서 고른 로고를 여백 자른 파일로 바꿔 넣는다 */
export async function trimLogoInput(input: HTMLInputElement): Promise<void> {
  const f = input.files?.[0];
  if (!f) return;
  const t = await trimLogoFile(f);
  if (t === f) return;
  const dt = new DataTransfer();
  dt.items.add(t);
  input.files = dt.files;
}
