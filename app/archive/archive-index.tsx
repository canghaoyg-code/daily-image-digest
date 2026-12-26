"use client";

import {useState} from "react";

type Issue = {id:string;date:string;headline:string;legacy:boolean;url:string;entries:{id:string;title:string}[]};
export default function ArchiveIndex({issues}:{issues:Issue[]}) {
  const [query,setQuery]=useState("");
  const term=query.trim().toLowerCase();
  const matches=issues.map(issue=>({...issue,hits:issue.entries.filter(item=>item.title.toLowerCase().includes(term))}))
    .filter(issue=>issue.hits.length || (issue.date+" "+issue.headline).toLowerCase().includes(term));
  return <>
    <input type="search" value={query} placeholder="搜日期、期名或文章标题" aria-label="搜索往期" onChange={event=>setQuery(event.target.value)} />
    <p role="status">{matches.length ? "共 "+matches.length+" 期" : "没找到相关内容，试试更短的关键词。"}</p>
    {matches.map(issue=><section key={issue.id}>
      <time dateTime={issue.date}>{issue.date} · {issue.id==="pilot"?"改版试刊":issue.id.endsWith("morning")?"早间版":"晚间版"}{issue.legacy?" · 历史记录":""}</time>
      <h2><a href={issue.url}>{issue.headline}</a></h2>
      {term && issue.hits.map(item=><a className="result" key={item.id} href={issue.url+"#"+item.id}>{item.title}</a>)}
    </section>)}
  </>;
}
