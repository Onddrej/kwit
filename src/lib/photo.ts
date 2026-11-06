/** Oreže obrázok na stred do pomeru 16:10, zmenší ho na šírku max. 800 px a vráti ho ako JPEG data URL. */
export async function fileToPhoto(file: File, width = 800): Promise<string> {
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const i = new Image();
      i.onload = () => resolve(i);
      i.onerror = reject;
      i.src = url;
    });
    const ratio = 16 / 10;
    let sw = img.width;
    let sh = img.width / ratio;
    if (sh > img.height) {
      sh = img.height;
      sw = img.height * ratio;
    }
    const canvas = document.createElement("canvas");
    canvas.width = Math.min(width, Math.round(sw));
    canvas.height = Math.round(canvas.width / ratio);
    const ctx = canvas.getContext("2d")!;
    ctx.drawImage(img, (img.width - sw) / 2, (img.height - sh) / 2, sw, sh, 0, 0, canvas.width, canvas.height);
    return canvas.toDataURL("image/jpeg", 0.8);
  } finally {
    URL.revokeObjectURL(url);
  }
}
