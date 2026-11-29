"""Render the three geometric stationery sets at cover and board proportions."""
from pathlib import Path
from PIL import Image, ImageDraw
from math import sin, cos, tau

out = Path(__file__).resolve().parents[1] / 'public' / 'minimal'
out.mkdir(exist_ok=True)
for name, paper in [('orbit', '#f9d8c6'), ('fold', '#d9e9de'), ('bloom', '#e8e1f5')]:
    for kind, width in [('cover', 900), ('board', 1350)]:
        height = 900
        canvas = Image.new('RGB', (width, height), paper)
        pen = ImageDraw.Draw(canvas)
        if name == 'orbit':
            pen.ellipse((-135, -165, 275, 245), fill='#ef6946')
            for offset in range(0, 82, 13):
                pen.ellipse((width-240-offset, 650-offset, width+170+offset, 1060+offset), outline='#934332', width=3)
            pen.ellipse((width-110, 85, width-89, 106), fill='#934332')
        elif name == 'fold':
            for i, color in enumerate(['#397563', '#69a08a', '#a3c5ad']):
                x = width - i*55
                pen.polygon([(x-230, 0), (x-175, 0), (x, 175), (x, 230)], fill=color)
            pen.polygon([(0, 680), (220, 900), (0, 900)], fill='#397563')
            pen.polygon([(0, 680), (110, 790), (0, 810)], fill='#97c3a7')
        else:
            for cx, cy, radius in [(45, 820, 150), (width-68, 76, 80)]:
                petals = []
                for i in range(720):
                    angle = tau*i/720
                    r = radius*(0.76 + 0.24*cos(8*angle))
                    petals.append((cx+r*cos(angle), cy+r*sin(angle)))
                pen.polygon(petals, fill='#8973b5')
                pen.ellipse((cx-radius*.17, cy-radius*.17, cx+radius*.17, cy+radius*.17), fill='#f9dc82')
        canvas.save(out / f'{name}-{kind}.png', optimize=True)
        canvas.thumbnail((360, 360), Image.Resampling.LANCZOS)
        canvas.save(out / f'{name}-{kind}-thumb.webp', quality=88)
