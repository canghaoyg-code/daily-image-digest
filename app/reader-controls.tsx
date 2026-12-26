"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { parsePreferences } from "../lib/preferences.mjs";

type Theme = "light" | "dark";
type FontSize = "small" | "normal" | "large";
type ReadingWidth = "narrow" | "normal" | "wide";

const STORAGE_KEY = "morning-evening-reader";
let memoryValue = "";
function snapshot() {
  try { return window.localStorage.getItem(STORAGE_KEY) ?? memoryValue; } catch { return memoryValue; }
}
function subscribe(notify: () => void) {
  window.addEventListener("storage", notify);
  window.addEventListener("reader-preferences", notify);
  return () => { window.removeEventListener("storage", notify); window.removeEventListener("reader-preferences", notify); };
}
const serverSnapshot = () => "";
function savePreferences(value: string) {
  memoryValue = value;
  try { window.localStorage.setItem(STORAGE_KEY, value); } catch { /* Use memory when storage is unavailable. */ }
  window.dispatchEvent(new Event("reader-preferences"));
}

export default function ReaderControls() {
  const raw = useSyncExternalStore(subscribe, snapshot, serverSnapshot);
  const { theme, fontSize, readingWidth, focusMode } = parsePreferences(raw);
  const menu = useRef<HTMLDetailsElement>(null);
  useEffect(() => {
    function dismiss(e: Event) {
      if (menu.current && !menu.current.contains(e.target as Node)) menu.current.open = false;
    }
    function escape(event: KeyboardEvent) {
      if (event.key === "Escape" && menu.current?.open) {
        menu.current.open = false;
        menu.current.querySelector("summary")?.focus();
      }
    }
    document.addEventListener("pointerdown",dismiss);
    document.addEventListener("keydown",escape);
    return () => {
      document.removeEventListener("pointerdown",dismiss);
      document.removeEventListener("keydown",escape);
    };
  },[]);
  function change(update: object) {
    savePreferences(JSON.stringify({theme, fontSize, readingWidth, focusMode, ...update}));
  }
  const setTheme = (value: Theme) => change({theme:value});
  const setFontSize = (value: FontSize) => change({fontSize:value});
  const setReadingWidth = (value: ReadingWidth) => change({readingWidth:value});
  const setFocusMode = (value: boolean) => change({focusMode:value});

  useEffect(() => {
    const root = document.documentElement;
    root.setAttribute("data-theme", theme);
    root.setAttribute("data-font-size", fontSize);
    root.setAttribute("data-reading-width", readingWidth);
    root.classList.toggle("focus-mode", focusMode);
  }, [theme, fontSize, readingWidth, focusMode]);

  return <aside className="reader-toolbar" aria-label="阅读工具">
    <button className="theme" type="button" onClick={()=>setTheme(theme==="light" ? "dark":"light")} aria-label={theme==="light"?"切换到夜间模式":"切换到日间模式"}>
      <svg viewBox="0 0 24 24" aria-hidden="true">{theme==="light"?
        <path d="M20 15A9 9 0 0 1 9 4a8.5 8.5 0 1 0 11 11Z"/>:
        <><circle cx="12" cy="12" r="4"/><path d="M12 2v3m0 14v3M2 12h3m14 0h3M5 5l2 2m10 10 2 2M5 19l2-2M17 7l2-2"/></>}</svg>
    </button>
    <details ref={menu} className="settings-wrap">
      <summary aria-label="阅读设置"><span aria-hidden="true">Aa</span><span className="label">阅读设置</span></summary>
      <div className="settings-panel">
        <fieldset><legend>字号</legend>
          {(["small","normal","large"] as const).map(size=><button key={size} aria-pressed={fontSize===size} onClick={()=>setFontSize(size)}>{{small:"小",normal:"中",large:"大"}[size]}</button>)}
        </fieldset>
        <fieldset className="reading-width"><legend>版心</legend>
          {(["narrow","normal","wide"] as const).map(width=><button key={width} aria-pressed={readingWidth===width} onClick={()=>setReadingWidth(width)}>{{narrow:"窄",normal:"中",wide:"宽"}[width]}</button>)}
        </fieldset>
        <button className="focus" aria-pressed={focusMode} onClick={()=>{setFocusMode(!focusMode);if(menu.current)menu.current.open=false;}}>{focusMode?"退出专注阅读":"专注阅读"}</button>
      </div>
    </details>
  </aside>;
}

type Entry = {id:string;title:string;deep:boolean;story?:string};

export function Contents({ entries }: {entries:Entry[]}) {
  const [current,setCurrent]=useState(entries[0]?.id);
  const [open,setOpen]=useState(false);
  const [deep,setDeep]=useState(false);
  const trigger=useRef<HTMLButtonElement>(null);
  const list=useRef<HTMLOListElement>(null);
  useEffect(()=>{
    const sections=entries.map(e=>document.getElementById(e.id));
    const update=()=>{
      const atEnd = window.scrollY + window.innerHeight >= document.documentElement.scrollHeight-2;
      const active=atEnd ? sections.at(-1) : sections.findLast(el=>el && el.getBoundingClientRect().top<Math.min(220,window.innerHeight*.32));
      setCurrent(active?.id ?? entries[0]?.id);
    };
    update();
    window.addEventListener("scroll",update,{passive:true});
    window.addEventListener("resize",update);
    return ()=>{window.removeEventListener("scroll",update);window.removeEventListener("resize",update)};
  },[entries]);
  useEffect(()=>{
    const active=list.current?.querySelector<HTMLElement>("[aria-current]");
    if(active && list.current){
      const bounds=list.current.getBoundingClientRect(), row=active.getBoundingClientRect();
      if(row.bottom>bounds.bottom || row.top<bounds.top) list.current.scrollTop+=row.top-bounds.top-24;
    }
  },[current,open,deep]);
  useEffect(()=>{
    if(!open) return;
    function dismiss(event:KeyboardEvent){if(event.key==="Escape"){setOpen(false);trigger.current?.focus()}}
    document.addEventListener("keydown",dismiss);
    return ()=>document.removeEventListener("keydown",dismiss);
  },[open]);
  const at=entries.findIndex(e=>e.id===current);
  return <aside className="issue-contents" aria-label="本期目录">
    <button ref={trigger} className="toggle-index" aria-controls="issue-index" aria-expanded={open} onClick={()=>setOpen(!open)}>
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 6h18M3 12h18M3 18h12"/></svg>
      {open?"收起":"目录"}<span>{at+1}/{entries.length}</span>
    </button>
    {open && <button aria-label="关闭目录" className="scrim" onClick={()=>setOpen(false)}/>}
    <div id="issue-index" className={open?"index visible":"index"}>
      <div className="index-title"><h2>本期目录</h2><span>{deep ? entries.filter(e=>e.deep).length : entries.length} 条</span></div>
      <div className="switch">
        <button aria-pressed={!deep} onClick={()=>setDeep(false)}>全部</button>
        <button aria-pressed={deep} onClick={()=>setDeep(true)}>值得细读</button>
      </div>
      <ol ref={list}>
        {entries.map((e,i)=>deep&&!e.deep?null:<li key={e.id}>
          <a href={"#"+e.id} aria-current={current===e.id?"location":undefined} onClick={()=>setOpen(false)}>
            <span>{String(i+1).padStart(2,"0")}</span>
            <span>{e.story && entries[i-1]?.story===e.story && <em>续</em>}{e.title}</span>
          </a>
        </li>)}
      </ol>
      {deep&&!entries.some(e=>e.deep)&&<p>本期没有单列深读。</p>}
    </div>
  </aside>;
}

export function PictureLink({url,caption,alt,children}:{url:string;caption:string;alt:string;children:React.ReactNode}){
  const modal=useRef<HTMLDialogElement>(null);
  const [show, setShow]=useState(false);
  return <>
    <a className="picture-link" href={url} target="_blank" rel="noreferrer" onClick={event=>{
      if(!modal.current?.showModal || event.metaKey || event.ctrlKey || event.shiftKey) return;
      event.preventDefault();
      setShow(true);
      modal.current.showModal();
    }}>
      {children}
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 10V3h7m4 0h7v7m0 4v7h-7m-4 0H3v-7"/></svg>
    </a>
    <dialog ref={modal} onClose={()=>setShow(false)} aria-label="查看大图">
      {show && <div className="enlarged">
        <button onClick={()=>modal.current?.close()}>关闭大图</button>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={url} alt={alt}/>
        <div>{caption} <a href={url} target="_blank" rel="noreferrer">打开原图</a></div>
      </div>}
    </dialog>
  </>;
}
