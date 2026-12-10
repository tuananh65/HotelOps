from pathlib import Path
from PIL import Image, ImageDraw, ImageFont
import zipfile, json

B=Path(__file__).resolve().parent/'diagrams'
FONT='C:/Windows/Fonts/arial.ttf'
def text(im,box,content,maxsize=11,background='#eeeeee'):
    d=ImageDraw.Draw(im); x0,y0,x1,y1=box
    d.rectangle(box,fill=background)
    for size in range(maxsize,5,-1):
        f=ImageFont.truetype(FONT,size)
        lines=content.split('\n')
        if max(d.textlength(l,font=f) for l in lines)<=x1-x0-2 and len(lines)*(size+2)<=y1-y0:
            break
    h=len(lines)*(size+2)
    for i,line in enumerate(lines):
        d.text(((x0+x1-d.textlength(line,font=f))/2,y0+(y1-y0-h)/2+i*(size+2)),line,font=f,fill='black')
def arrow(d,points):
    d.line(points,fill='#222222',width=1)
    x,y=points[-1];a,b=points[-2]
    if y>b:d.polygon([(x,y),(x-4,y-7),(x+4,y-7)],fill='#222222')
    elif x>a:d.polygon([(x,y),(x-7,y-4),(x-7,y+4)],fill='#222222')
    elif x<a:d.polygon([(x,y),(x+7,y-4),(x+7,y+4)],fill='#222222')

im=Image.open(B/'rId11.png').convert('RGB')
text(im,(199,241,274,275),'Housekeeper eligible\nand on shift?',9)
text(im,(350,247,468,271),'Select another eligible\nhousekeeper (UC-028)',9)
text(im,(185,306,289,339),'Create and assign;\nno reserve or USE\n(UC-028, UC-029)',9)
text(im,(520,400,615,427),'Accept / Start: USE once\nShortage blocks acceptance\nRework: no extra USE',8)
text(im,(516,539,621,559),'Complete with photos\n(UC-034, UC-036)',9)
text(im,(173,590,301,623),'Keep posted USE unchanged;\nset Pending Inspection /\nReinspection',9)
im.save(B/'bf01-revised.png')

im=Image.open(B/'rId13.png').convert('RGB');d=ImageDraw.Draw(im)
# Replace the employee Start action with a system activation in the same vertical band.
d.rectangle((22,45,523,143),fill='white');d.line((216,45,216,143),fill='#333333')
d.ellipse((369,60,379,70),fill='#222222');arrow(d,[(374,70),(374,98)])
d.rounded_rectangle((283,98,465,125),radius=8,fill='#eeeeee',outline='#777777')
text(im,(288,101,460,122),'Scheduled shift auto-activates (UC-139)',10)
arrow(d,[(374,125),(374,148)])
# Remove the supervisor approval node and its connecting path only.
d.rectangle((533,339,699,398),fill='white');d.line((531,339,531,398),fill='#333333');d.line((700,339,700,398),fill='#333333')
d.rectangle((702,387,785,406),fill='white')
arrow(d,[(180,365),(782,365),(782,409)])
text(im,(543,295,689,325),'Monitor shortages only;\nno refill approval',10,background='white')
text(im,(735,414,829,442),'Confirm actual issue\nPartial allowed\n(UC-153)',9)
text(im,(61,842,167,860),'Scheduled shift end',10)
text(im,(310,893,436,923),'Return remaining once;\ncancel pending refill;\nallocation = Closed',9)
text(im,(224,937,525,951),'Started cleaning may finish; no further USE or refill.',10,background='white')
im.save(B/'bf03-revised.png')

im=Image.open(B/'rId15.png').convert('RGB')
text(im,(135,467,238,483),'Shift auto-activates (UC-139)',9)
text(im,(609,467,712,483),'Shift auto-activates (UC-139)',9)
text(im,(610,866,711,883),'Scheduled end (UC-139)',9)
text(im,(300,945,738,967),'Scheduled end is independent of task completion (UC-164).',10,background='white')
im.save(B/'bf05-revised.png')

mapping={'word/media/image3.png':str(B/'bf01-revised.png'),'word/media/image5.png':str(B/'bf03-revised.png'),'word/media/image56.png':str(B/'bf05-revised.png')}
def patch_image(name,patches):
    im=Image.open(B/name).convert('RGB')
    for box,label,size in patches:text(im,box,label,size,background='white')
    out=B/(Path(name).stem+'-revised.png');im.save(out);mapping['word/media/'+name]=str(out)
patch_image('image6.png',[((675,397,841,431),'Shift Status / End Early',17)])
patch_image('image7.png',[((706,183,820,219),'Shift Status',18),((711,246,815,283),'End Early',18)])
patch_image('image8.png',[((1360,86,1550,119),'View Legacy Exception',17),((1072,282,1220,317),'View Request Status',16)])
patch_image('image9.png',[((668,412,832,449),'Shift Status / End Early',17)])
patch_image('image11.png',[((1020,511,1138,547),'Confirm Refill',17)])
patch_image('image50.png',[((399,679,513,690),'View Legacy Exception',8),((406,733,503,744),'View Refill Status',8)])
patch_image('image48.png',[((515,605,638,627),'Automatic Return at\nScheduled Shift End',10),((512,680,640,704),'Automatic Initial Kit\nat Shift Activation',10)])
im=Image.open(B/'image52.png').convert('RGB')
d=ImageDraw.Draw(im);d.rectangle((276,41,1008,58),fill='white')
d.text((276,42),'Ca tự có hiệu lực theo lịch; hết giờ tự trả vật tư còn lại. Công việc được quản lý riêng.',font=ImageFont.truetype(FONT,12),fill='#365650')
im.save(B/'image52-revised.png');mapping['word/media/image52.png']=str(B/'image52-revised.png')
(B.parent/'diagram-replacements.json').write_text(json.dumps(mapping,indent=2),encoding='utf-8')
with zipfile.ZipFile('docs/srs-revised/hotelops-srs-original.docx') as z:
    for name in ['image52.png','image7.png','image44.png','image57.png']:
        (B/name).write_bytes(z.read('word/media/'+name))
print('Updated',len(mapping),'diagrams; original image dimensions retained.')

