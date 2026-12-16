from PIL import Image, ImageDraw, ImageFont
import os
B='/workspace/seat-of-honor-brand/final/'
O='/workspace/seat-of-honor-site/assets/img/'
def crop(path, out, w=None, pad=8):
    im=Image.open(B+path).convert('RGBA')
    bb=im.getchannel('A').getbbox()
    bb=(max(bb[0]-pad,0),max(bb[1]-pad,0),min(bb[2]+pad,im.width),min(bb[3]+pad,im.height))
    im=im.crop(bb)
    if w and im.width>w: im=im.resize((w,round(im.height*w/im.width)),Image.LANCZOS)
    im.save(O+out,optimize=True)
    print(out,im.size)
crop('logos/logo_full_transparent_for_dark_bg.png','logo-full-dark.png',w=900)
crop('logos/logo_full_transparent.png','logo-full-light.png',w=900)
crop('logos/logo_short_transparent_for_dark_bg.png','logo-short-dark.png',w=700)
crop('seal/flat_seal_gold_navy_H.png','seal-flat.png',w=512,pad=0)
crop('seal/seal_gold_wax_cutout.png','seal-wax.png',w=640,pad=0)
crop('seal/flat_seal_white_one_color.png','seal-white.png',w=512,pad=0)
# favicons from brand icon
ic=Image.open(B+'ios/icon_ios_1024x1024.png').convert('RGBA')
for s,n in [(180,'apple-touch-icon.png'),(192,'icon-192.png'),(512,'icon-512.png'),(32,'favicon-32.png'),(16,'favicon-16.png')]:
    ic.resize((s,s),Image.LANCZOS).save('/workspace/seat-of-honor-site/'+n if n in('apple-touch-icon.png','icon-192.png','icon-512.png','favicon-32.png','favicon-16.png') else O+n,optimize=True)
ic.resize((48,48),Image.LANCZOS).save('/workspace/seat-of-honor-site/favicon.ico',sizes=[(16,16),(32,32),(48,48)])
# OG image 1200x630: navy bg + logo + tagline
navy=(15,38,72); cream=(254,253,248); gold=(201,162,75)
og=Image.new('RGB',(1200,630),navy)
d=ImageDraw.Draw(og)
lg=Image.open(O+'logo-full-dark.png')
w=760; lg=lg.resize((w,round(lg.height*w/lg.width)),Image.LANCZOS)
og.paste(lg,((1200-w)//2,120),lg)
f=ImageFont.truetype('/usr/share/fonts/truetype/sand-box/google/Cormorant Garamond/CormorantGaramond-VariableFont_wght.ttf',64)
try: f.set_variation_by_axes([600])
except Exception as e: print(e)
t='Reservations that reward reliability.'
tw=d.textlength(t,font=f)
d.text(((1200-tw)/2,370),t,font=f,fill=cream)
d.line([(500,470),(700,470)],fill=gold,width=2)
f2=ImageFont.truetype('/usr/share/fonts/truetype/sand-box/google/Inter/Inter-VariableFont_opsz,wght.ttf',28)
try: f2.set_variation_by_axes([28,500])
except Exception as e: print(e)
t2='JOIN THE CHARLESTON-AREA WAITLIST  ·  SEATOFHONOR.COM'
tw=d.textlength(t2,font=f2)
d.text(((1200-tw)/2,500),t2,font=f2,fill=gold)
og.save('/workspace/seat-of-honor-site/og-image.png',optimize=True)
