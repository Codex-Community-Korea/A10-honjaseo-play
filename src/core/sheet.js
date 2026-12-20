// A repeatable contact sheet, independent of viewport size, playback and HUD.
export function makeSheet(view, render, front, seat) {
  const sheet=document.createElement('canvas');
  const w=960, h=540, gap=16, margin=44, header=102, caption=60;
  sheet.width=2*(w+margin)+gap;
  sheet.height=header+3*(h+caption)+margin;
  const ctx=sheet.getContext('2d');
  ctx.fillStyle='#080c0f';
  ctx.fillRect(0,0,sheet.width,sheet.height);
  ctx.imageSmoothingQuality='high';
  ctx.font='bold 25px "Segoe UI",sans-serif';
  ctx.fillStyle='#f4f0e7';
  ctx.fillText('S E C O N D   M A N',margin,63);
  ctx.font='21px "Malgun Gothic",sans-serif';
  ctx.textAlign='right';
  ctx.fillStyle='#a2b2b9';
  ctx.fillText('재질과 월면 비교     /     고정 노출     ·     간접광 켬     ·     1280 × 720',sheet.width-margin,63);
  ctx.textAlign='left';
  ctx.fillStyle='#334044';
  ctx.fillRect(margin,header-6,sheet.width-2*margin,1);
  const rows=[
    ['landing','착륙     08.00 s',front],
    ['together','공동 귀환',seat],
    ['solo','단독 귀환',seat]
  ];
  rows.forEach(([shot,label,direction],row)=>{
    const y=header+row*(h+caption);
    for (let col=0; col<2; col++) {
      const x=margin+col*(w+gap);
      ctx.font='bold 23px "Malgun Gothic",sans-serif';
      ctx.fillStyle=col?'#9ed6d2':'#dddfe2';
      ctx.fillText(col?'보강 후':'보강 전',x,y+38);
      ctx.font='21px "Malgun Gothic",sans-serif';
      ctx.fillStyle='#b3bdc5';
      ctx.fillText(label,x+166,y+38);
      render(col?'survey':'control',shot,8,direction,true,16/9);
      ctx.drawImage(view,x,y+caption,w,h);
    }
  });
  return sheet.toDataURL('image/jpeg',.96);
}
