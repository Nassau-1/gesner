// PDF 1.4, one lossless RGB image per page. Stream lengths and xref offsets are bytes.
export class ImagePdf {
  private parts: BlobPart[] = [];
  private offsets: number[] = [0];
  private pages: number[] = [];
  private size = 0;

  constructor() { this.append("%PDF-1.4\n"); }

  private append(data: string | Blob) {
    this.parts.push(data);
    this.size += typeof data === "string" ? data.length : data.size; // PDF syntax is ASCII.
  }

  private object(id: number, body: string) {
    this.offsets[id] = this.size;
    this.append(`${id} 0 obj\n${body}\nendobj\n`);
  }

  async add(image: ImageBitmap) {
    const { width, height } = image;
    const canvas = new OffscreenCanvas(width, height);
    const ctx = canvas.getContext("2d", { alpha: false });
    if (!ctx) throw new Error("Image decoding is unavailable.");
    ctx.fillStyle = "white";
    ctx.fillRect(0, 0, width, height);
    ctx.drawImage(image, 0, 0);
    const rgba = ctx.getImageData(0, 0, width, height).data;
    const rgb = new Uint8Array(width * height * 3);
    for (let i = 0, j = 0; i < rgba.length; i += 4) {
      rgb[j++] = rgba[i]!; rgb[j++] = rgba[i + 1]!; rgb[j++] = rgba[i + 2]!;
    }
    const compressed = new Blob([rgb]).stream().pipeThrough(new CompressionStream("deflate"));
    const stream = await new Response(compressed).blob();
    const id = 3 + this.pages.length * 3;
    const h = (595 * height / width).toFixed(4);
    this.object(id, `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 ${h}] /Resources << /XObject << /PageImage ${id+1} 0 R >> >> /Contents ${id+2} 0 R >>`);
    this.offsets[id+1] = this.size;
    this.append(`${id+1} 0 obj\n<< /Type /XObject /Subtype /Image /Width ${width} /Height ${height} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /FlateDecode /Length ${stream.size} >>\nstream\n`);
    this.append(stream);
    this.append("\nendstream\nendobj\n");
    const draw = `q 595 0 0 ${h} 0 0 cm /PageImage Do Q\n`;
    this.object(id+2, `<< /Length ${draw.length} >>\nstream\n${draw}endstream`);
    this.pages.push(id);
  }

  finish(): Blob {
    if (!this.pages.length) throw new Error("Empty document.");
    this.object(1, "<< /Type /Catalog /Pages 2 0 R >>");
    this.object(2, `<< /Type /Pages /Count ${this.pages.length} /Kids [${this.pages.map(id => id+" 0 R").join(" ")}] >>`);
    const start = this.size;
    this.append(`xref\n0 ${this.offsets.length}\n0000000000 65535 f \n`);
    for (const offset of this.offsets.slice(1)) this.append(String(offset).padStart(10,"0")+" 00000 n \n");
    this.append(`trailer\n<< /Size ${this.offsets.length} /Root 1 0 R >>\nstartxref\n${start}\n%%EOF\n`);
    return new Blob(this.parts, {type:"application/pdf"});
  }
}
