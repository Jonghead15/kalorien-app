# Erzeugt ein leicht gedrehtes, unscharfes Testbild mit EAN-13 (Aufruf: make-barcode.py CODE ZIEL.mjpeg)
import sys
from PIL import Image, ImageDraw, ImageFilter
c = sys.argv[1]; L = '0001101 0011001 0010011 0111101 0100011 0110001 0101111 0111011 0110111 0001011'.split()
R = [''.join('10'[int(b)] for b in x) for x in L]; G = [x[::-1] for x in R]
P = 'LLLLLL LLGLGG LLGGLG LLGGGL LGLLGG LGGLLG LGGGLL LGLGLG LGLGGL LGGLGL'.split()[int(c[0])]
bits = '101' + ''.join((L if p == 'L' else G)[int(d)] for p, d in zip(P, c[1:7])) + '01010' + ''.join(R[int(d)] for d in c[7:]) + '101'
im = Image.new('RGB', (1280, 720), '#b9b2a4'); b = Image.new('RGB', (480, 260), 'white'); d = ImageDraw.Draw(b)
for i, x in enumerate(bits):
    if x == '1': d.rectangle((50 + i * 4, 20, 53 + i * 4, 230), fill='#222')
r = b.rotate(7, expand=True, fillcolor='#b9b2a4', resample=Image.BICUBIC); im.paste(r, (380, 200))
im.filter(ImageFilter.GaussianBlur(1.2)).save(sys.argv[2], 'JPEG', quality=75)
