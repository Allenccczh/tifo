"""Single document worker. No network, model API, file storage or content logging."""
import sys
import json
import fitz

LIMIT = 10 * 1024 * 1024


def read(data):
    if len(data) > LIMIT or not data.startswith((b'%PDF-', b'\xff\xd8\xff', b'\x89PNG\r\n\x1a\n')):
        raise ValueError()
    if not data.startswith(b'%PDF-'):
        from PIL import Image
        import io
        with Image.open(io.BytesIO(data)) as image:
            if image.width * image.height > 24000000:
                raise ValueError()
    result = []
    model = None
    with fitz.open(stream=data) as doc:
        if doc.needs_pass or not 1 <= len(doc) <= 8:
            raise ValueError()
        for page in doc:
            text = page.get_text(sort=True).strip()
            if len(text) < 25 or text.count('�') > 3 or any(
                b[6] == 1 and fitz.Rect(b[:4]).get_area() > page.rect.get_area() * .35
                for b in page.get_text('blocks')
            ):
                if model is None:
                    from rapidocr_onnxruntime import RapidOCR
                    model = RapidOCR(intra_op_num_threads=2, inter_op_num_threads=1)
                scale = min(3, 2100 / max(page.rect.width, page.rect.height))
                pix = page.get_pixmap(matrix=fitz.Matrix(scale, scale), colorspace=fitz.csRGB, alpha=False)
                rows, _ = model(pix.tobytes('png'))
                if rows:
                    text = '\n'.join(r[1] for r in rows)
            if not text.strip():
                raise ValueError()
            result.append(text)
    source = '\n'.join(result)
    if len(source) > 20000:
        raise ValueError()
    return source


if __name__ == '__main__':
    try:
        print(json.dumps({'source': read(sys.stdin.buffer.read(LIMIT+1))}, ensure_ascii=False))
    except Exception:
        sys.exit(1)
