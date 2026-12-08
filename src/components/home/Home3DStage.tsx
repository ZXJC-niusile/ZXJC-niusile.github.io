import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { HOME_3D_CHAPTERS as chapters, ORGAN_HOTSPOTS, SOCIAL_STICKERS } from '../../data/home3d';
import { localizePath } from '../../i18n/ui';
import type { mountStage } from './portrait/stage';
import './portrait/portrait.css';

type Stage=ReturnType<typeof mountStage>;
type Source='preview'|'glb'|'fallback';
type Props={locale:'zh'|'en'};
const initialDots=[[26,42],[40,27],[60,27],[63,43]];
export default function Home3DStage({locale}:Props) {
  const zh=locale==='zh';
  const wrap=useRef<HTMLDivElement>(null), viewport=useRef<HTMLDivElement>(null), stage=useRef<Stage|null>(null);
  const [active,setActive]=useState(0),[hover,setHover]=useState(''),[paused,setPaused]=useState(false);
  const [portrait,setPortrait]=useState<Source>('preview'),[brain,setBrain]=useState<Source>('preview');
  const [staticView,setStaticView]=useState(false);
  const settings=useRef({paused:false,hover:''});
  useEffect(()=>{
    const host=viewport.current!, sections=[...wrap.current!.querySelectorAll<HTMLElement>('[data-chapter]')];
    let closed=false, frame=0;
    function seek(){
      frame=0;
      const narrow=matchMedia('(max-width: 760px)').matches;
      const navHeight=document.querySelector('[data-site-header]')?.getBoundingClientRect().height || 64;
      const start=navHeight+(narrow?host.parentElement!.getBoundingClientRect().height:0)+2;
      const tops=sections.map(el=>el.getBoundingClientRect().top);
      let index=0;
      while(index+1<tops.length && tops[index+1]<=start) index++;
      const fraction=index===tops.length-1?0:Math.min(1,Math.max(0,(start-tops[index])/(tops[index+1]-tops[index])));
      const value=index+fraction, current=Math.round(value);
      setActive(current);stage.current?.seek(value,chapters[current].id);
    }
    function requestSeek(){if(!frame)frame=requestAnimationFrame(seek);}
    window.addEventListener('scroll',requestSeek,{passive:true});
    const size=new ResizeObserver(requestSeek);size.observe(wrap.current!);sections.forEach(el=>size.observe(el));
    void import('./portrait/stage').then(({mountStage})=>{
      if(closed)return;
      try{
        stage.current=mountStage(host,(kind,value)=>{if(!closed)(kind==='portrait'?setPortrait:setBrain)(value);});
        stage.current.pause(settings.current.paused);stage.current.hover(settings.current.hover);
      }catch{host.dataset.render='static';setStaticView(true);}
      seek();
    }).catch(()=>{if(!closed){host.dataset.render='static';setStaticView(true);}});
    seek();
    return ()=>{closed=true;size.disconnect();window.removeEventListener('scroll',requestSeek);cancelAnimationFrame(frame);stage.current?.dispose();stage.current=null;};
  },[locale]);
  useEffect(()=>{settings.current.paused=paused;stage.current?.pause(paused);},[paused]);
  useEffect(()=>{settings.current.hover=hover;stage.current?.hover(hover);},[hover]);
  const caption=ORGAN_HOTSPOTS.find(h=>h.id===hover);
  return <div className="portrait-tour" ref={wrap} data-paused={paused}>
    <aside className="portrait-exhibit" aria-label={zh?'交互肖像':'Interactive portrait'} data-portrait={portrait} data-brain={brain}>
      <div className="portrait-strip"><span><i/>{zh?'肖像工作室':'Portrait studio'}</span><span>{portrait==='glb'?'GLB':zh?'程序化雕像':'Procedural sculpture'}</span></div>
      <div className="portrait-frame" ref={viewport} data-render="static">
        <img className="portrait-poster" src="/models/studio-preview.webp" alt="" width="680" height="780" />
        <svg className="portrait-leaders" aria-hidden="true">{ORGAN_HOTSPOTS.map(h=><line data-leader={h.id} key={h.id}/>)}</svg>
        {ORGAN_HOTSPOTS.map((h,i)=><a key={h.id} data-organ={h.id} className="organ-dot"
          style={{'--x':initialDots[i][0]+'%','--y':initialDots[i][1]+'%'} as CSSProperties}
          aria-label={h.organLabel[locale]+' — '+h.pageLabel[locale]} href={localizePath(h.href,locale)}
          onPointerEnter={()=>setHover(h.id)} onPointerLeave={()=>setHover('')} onFocus={()=>setHover(h.id)} onBlur={()=>setHover('')}
          data-active={h.id===(hover||chapters[active].id)}><i/></a>)}
        {SOCIAL_STICKERS.map(st=><a className="portrait-sticker" data-sticker={st.id} key={st.id} href={st.href} target="_blank" rel="noopener noreferrer">{st.label[locale]}</a>)}
        {caption && <span className="portrait-tooltip">{caption.organLabel[locale]} <b>·</b> {caption.pageLabel[locale]}</span>}
      </div>
      <div className="portrait-caption"><div><span>{chapters[active].index} / 04</span><strong>{zh?['全景','耳朵','左脑','右脑','眼睛'][active]:['Full bust','Ear','Left brain','Right brain','Eyes'][active]}</strong></div>
        <nav className="portrait-mobile-axis" aria-label={zh?'移动章节导航':'Mobile chapter navigation'}>{chapters.map((c,i)=><a key={c.id} href={'#chapter-'+c.id} aria-label={c.organTag[locale]} aria-current={active===i?'step':undefined}>{c.index}</a>)}</nav>
        <button type="button" disabled={staticView} aria-pressed={paused} onClick={()=>setPaused(p=>!p)}>{staticView?(zh?'静态视图':'Still view'):paused?(zh?'继续动效':'Resume'):(zh?'暂停动效':'Pause')}</button></div>
    </aside>
    <div className="portrait-story">
      {chapters.map((ch,i)=><section key={ch.id} id={'chapter-'+ch.id} data-chapter={ch.id} className="portrait-chapter" style={{'--chapter-color':ch.accent} as CSSProperties}>
        <div className="portrait-copy">
          <div className="chapter-marker"><i/>{i===0?'བཀྲ་ཤིས་བདེ་ལེགས':ch.index+' / 04'} <span>{i===0?'ZXJC':ch.organTag[locale]}</span></div>
          {i===0?<><h1>{ch.title[locale]}</h1><p className="portrait-signature">Jiancuo Zhaxi</p>
            <p className="portrait-intro">{zh?'扎西建措，北京信息科技大学计算机专业本科生。我的研究、工程作品与生活记录，都能在这件肖像上找到入口。':'I’m Jiancuo Zhaxi, a computer science undergraduate at BISTU. This portrait opens onto my research, open-source projects and life outside the lab.'}</p>
            <p className="portrait-instruction">{zh?'点选白色圆环，或沿时间轴向下浏览。':'Select a white ring or follow the timeline below.'}</p></>:
            <><h2>{ch.title[locale]}</h2><p className="chapter-subtitle">{ch.subtitle[locale]}</p><p className="chapter-summary">{ch.summary[locale]}</p>
              {ch.bullets.length>0 && <details className="chapter-details"><summary>{zh?'查看记录':'View records'}</summary><dl>{ch.bullets.map(b=><div key={b.label.en}><dt>{b.label[locale]}</dt><dd>{b.href?<a href={b.external?b.href:localizePath(b.href,locale)}>{b.value[locale]}</a>:b.value[locale]}</dd></div>)}</dl></details>}
              {ch.cta && <a className="chapter-cta" href={localizePath(ch.cta.href,locale)}>{ch.cta.label[locale]}</a>}</>}
          {i===0 && <nav aria-label={zh?'肖像章节':'Portrait chapters'} className="portrait-index">{chapters.slice(1).map(c=><a key={c.id} href={'#chapter-'+c.id}><small>{c.index}</small>{zh?c.organTag.zh.split(' · ')[0]:c.organTag.en.split(' · ')[0].toLowerCase()}</a>)}</nav>}
        </div>
      </section>)}
    </div>
    <nav className="portrait-axis" aria-label={zh?'3D 轴体章节导航':'3D timeline axis navigation'}>{chapters.map((ch,i)=><a key={ch.id} href={'#chapter-'+ch.id} aria-current={active===i?'step':undefined} aria-label={ch.index+' '+ch.organTag[locale]} title={ch.organTag[locale]}><i/></a>)}</nav>
  </div>;
}
