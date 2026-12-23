"""Synthetic samples only. Run with local.py listening."""
import fitz
from pathlib import Path
import json
import urllib.request
import urllib.error

def post(data):
    req=urllib.request.Request('http://127.0.0.1:39997/read',data=data,
        headers={'X-FindTeam-OCR':'devtools','Content-Type':'application/octet-stream'})
    with urllib.request.urlopen(req,timeout=60) as r:
        return json.load(r)['source']

doc = fitz.open()
p = doc.new_page()
for i,line in enumerate(Path(__file__).with_name('demo.txt').read_text().splitlines()):
    p.insert_text((45,65+40*i),line,fontname='china-s',fontsize=16)
img=p.get_pixmap(matrix=fitz.Matrix(2,2)).tobytes('png')
scan=fitz.open()
scan.new_page().insert_image(p.rect,stream=img)
for fmt,data in [('pdf',doc.tobytes()),('image',img),('scan',scan.tobytes())]:
    text=post(data)
    assert '优先' in text and '中后卫' in text and '中锋' in text
    print(fmt,'passed')
    if fmt=='scan':print(text)
for i in range(8):doc.new_page()
for data in [doc.tobytes(),b'invalid']:
    try:post(data)
    except urllib.error.HTTPError as e:assert e.code==422
    else:raise AssertionError('unexpected success')
print('limits passed')
