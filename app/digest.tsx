/* eslint-disable @next/next/no-img-element */
import { sourceKindLabels } from "./briefing-data";
import { itemImages } from "../lib/editorial.mjs";
import type { BriefingItem, Edition, EditorialImage, ContentBlock, Source } from "../lib/types";
import ReaderControls, { Contents, PictureLink } from "./reader-controls";
import { sitePath, siteUrl } from "../lib/site";
import type { CSSProperties } from "react";

const external = { target: "_blank", rel: "noreferrer" };
const two = (n: number) => String(n).padStart(2,"0");
const clock = (value?: string) => value && new Intl.DateTimeFormat("zh-CN", {
  timeZone:"Asia/Shanghai", hour:"2-digit", minute:"2-digit", hourCycle:"h23"
}).format(new Date(value));

function Voice({ source, text, speaker, presentation = "paraphrase" }: {
  source: Source; text: string; speaker?: string; presentation?: "excerpt" | "translation" | "paraphrase"
}) {
  const Label = presentation === "paraphrase" ? "div" : "blockquote";
  const published = source.updatedAt || source.publishedAt;
  const displayTime = published ? new Intl.DateTimeFormat("zh-CN", {timeZone:"Asia/Shanghai", month:"numeric", day:"numeric", hour:"2-digit", minute:"2-digit", hourCycle:"h23"}).format(new Date(published)) : source.publishedDate || source.timeEvidence;
  return <Label className="voice" data-presentation={presentation}>
    <div className="voice-byline"><a href={source.url} {...external}>{speaker || source.author || source.publisher}</a>
      <span>{({excerpt:"摘录", translation:"译摘", paraphrase:"转述"})[presentation]}</span>
      <small>{speaker && speaker !== source.author ? source.publisher+" 报道于 " : ""}<time dateTime={published || source.publishedDate}>{displayTime}</time></small>
    </div>
    <p>{text}</p>
    {!!source.engagement?.length && <details className="metrics"><summary>查看互动记录</summary>
      {source.engagement.map((metric, i) => <small key={i}>{({likes:"赞",shares:"转发",comments:"评论",views:"播放",votes:"票"} as Record<string,string>)[metric.kind]} {metric.value}（{new Intl.DateTimeFormat("zh-CN", {timeZone:"Asia/Shanghai", month:"numeric", day:"numeric", hour:"2-digit", minute:"2-digit", hourCycle:"h23"}).format(new Date(metric.observedAt))} 记录）</small>)}
    </details>}
  </Label>;
}

function Photo({ img, lead = false }: {img: EditorialImage; lead?: boolean}) {
  const url = /^https?:\/\//.test(img.path) ? img.path : sitePath(img.path);
  const size = img.width && img.height ? {
    "--photo-width": `min(${img.width}px, ${76*img.width/img.height}dvh)`,
  } as CSSProperties : undefined;
  return <figure className={lead ? "entry-image cover" : "entry-image"} style={size}>
    <PictureLink url={url} caption={img.caption} alt={img.alt}>
      <img src={url} alt={img.alt} width={img.width} height={img.height} loading={lead || !img.width ? "eager" : "lazy"} />
    </PictureLink>
    <figcaption>{img.caption}{img.sourceUrl && <> <a href={img.sourceUrl} {...external}>图片出处</a></>}</figcaption>
  </figure>;
}

function DigestEntry({ item, number, edition, continuation, cover }: {
  item: BriefingItem; number: number; edition: Edition; continuation: boolean; cover?: EditorialImage
}) {
  const sourceById = (id: string) => edition.sources.find(s => s.id === id);
  const sources = (item.sourceIds ?? []).map(sourceById).filter((s):s is Source => !!s);
  const notes = sources.length > 1 || item.verificationNote || item.relatedSources?.length || item.discoveryHref;
  const signals = edition.stories?.find(story=>story.id===item.storyId)?.discoverySignals;
  const references = (ids?:string[]) => sources.length > 1 && ids?.map(id => {
    const source = sourceById(id);
    return source && <sup key={id}><a href={source.url} {...external} title={source.publisher} aria-label={"来源 "+source.publisher}>[{sources.indexOf(source)+1}]</a></sup>;
  });
  const mediaFirst = ["visual", "feature", "social"].includes(item.format);
  const media = <>
    {itemImages(item).map((img: EditorialImage) => <Photo key={img.path} img={img} />)}
    {item.visualStat && <div className="entry-stat"><span>{item.visualStat.label}</span><strong>{item.visualStat.value}</strong><p>{item.visualStat.note}</p></div>}
  </>;
  const blockContent = (block: ContentBlock, index: number) => {
    if (block.kind === "text") return <p key={index}>{block.text}{references(block.sourceIds)}</p>;
    if (block.kind === "stat") return <div className="entry-stat" key={index}><span>{block.label}</span><strong>{block.value}</strong><p>{block.note}{references(block.sourceIds)}</p></div>;
    if (block.kind === "image") return block.image === cover ? null : <Photo key={index} img={block.image} />;
    const source = sourceById(block.sourceId);
    return source && <Voice key={index} source={source} {...block} />;
  };
  const correction = edition.id === "2026-09-21-morning" && item.id === "sugar-video";
  return <section id={item.id} className={`digest-entry format-${item.format}${continuation ? " continuation" : ""}`}>
    {cover && <Photo img={cover} lead />}
    <div className="entry-labels">
      <a className="entry-permalink" href={`#${item.id}`} aria-label={`定位第 ${number} 条`}>{two(number)}</a>
      <span>{continuation ? "同题续读" : item.section}</span>
      {item.labels?.map(label => <span key={label}>{label}</span>)}
    </div>
    <h2><a href={item.href} {...external}>{entryTitle(edition,item)}</a></h2>
    {mediaFirst && media}
    {edition.status === "legacy" && (item.author || item.engagement) && <p className="entry-source">{item.author}{item.engagement && " · "+item.engagement}</p>}
    {correction ? <p className="correction">更正：原配图为人像，无法印证视频中的配料表内容，已撤下。请以发帖者原文为准。</p>
      : item.blocks?.map(blockContent) ?? item.details.map((detail, i) => <p key={i}>{detail}{references(item.evidence?.find(p => p.detailIndex === i)?.sourceIds)}</p>)}
    {item.voices?.filter(v => !item.blocks?.some(b => b.kind === "quote" && b.sourceId === v.sourceId && b.speaker === v.speaker && b.text === v.text)).map((voice,i) => {
      const source = sourceById(voice.sourceId);
      return source && <Voice key={i} source={source} {...voice} />;
    })}
    {item.recommendation && <p className="recommendation"><a href={item.href} {...external}>原文看点</a>{item.recommendation.replace(/^原文看点[：:]\s*/, "")}</p>}
    {!mediaFirst && media}
    {item.verificationNote && <p className="verification-note">{item.verificationNote}</p>}
    <div className="entry-source">
      <a href={item.href} {...external}>{item.source} · 原文</a><span>{sourceKindLabels[item.sourceKind]}</span><span>{item.time}</span>
    </div>
    {(notes || !!signals?.length) && <details className="source-details">
      <summary>出处与同题阅读</summary>
      {sources.map((s,i) => <p key={s.id}><a href={s.url} {...external}>[{i+1}] {s.publisher}{s.author && s.author!==s.publisher && " · "+s.author}</a> {s.timeEvidence}</p>)}
      {item.discoveryHref && <p><a href={item.discoveryHref} {...external}>{item.discovery || "发现线索"}</a></p>}
      {item.relatedSources?.map(s => <p key={s.href}><a href={s.href} {...external}>{s.label}</a></p>)}
      {!!signals?.length && <p>热榜记录 · {edition.editionDate} 北京时间</p>}
      {signals?.map((s,i) => <p key={i}>{clock(s.observedAt)} <a href={s.url} {...external}>{s.platform}</a> · {s.evidence}</p>)}
    </details>}
  </section>;
}

export function Masthead({ archive = sitePath("/archive/"), inArchive = false }: { archive?: string; inArchive?: boolean }) {
  return <header className="masthead"><div className="frame mast-inner">
    <a className="brand" href={sitePath("/")}>
      <svg aria-hidden="true" viewBox="0 0 48 44" width="47" height="44" fill="currentColor">
        <path d="M3 23a21 21 0 1 1 42 0zM3 26h42v3H3zm3 6h36v3H6zm6 6h24l-12 5z"/>
      </svg>
      每日图读
    </a>
    <nav aria-label="主导航">
      {inArchive ? <a href={sitePath("/")}>最新一期</a> : <a href={archive} className="archive-link">
        <svg aria-hidden="true" viewBox="0 0 24 24"><path d="M3 5h18v4H3zM5 9v11h14V9M10 13h4"/></svg>往期</a>}
      <ReaderControls />
    </nav>
  </div></header>;
}

export const entryTitle = (e:Edition, item:BriefingItem) => e.id === "2026-09-21-morning" && item.id === "sugar-video" ? "配料表讨论的原帖" : item.title;

export default function Digest({ edition, previewIssues = [] }: { edition: Edition; previewIssues?: string[] }) {
  const draft = edition.status === "draft";
  const archiveHref = draft ? siteUrl + "archive/" : sitePath("/archive/");
  const publishedOn = new Date(edition.editionDate+"T00:00:00+08:00");
  const date = new Intl.DateTimeFormat("zh-CN",{timeZone:"Asia/Shanghai",year:"numeric",month:"long",day:"numeric", weekday:"long"}).format(publishedOn);
  const slot = edition.pilot ? "改版试刊" : edition.id.endsWith("morning") ? "早间版" : "晚间版";
  const contents = edition.items.map(item => ({id:item.id, title:entryTitle(edition,item), deep:item.format==="feature", story:item.storyId}));
  const firstBlock = edition.items[0]?.blocks?.[0];
  const cover = firstBlock?.kind === "image" ? firstBlock.image : undefined;
  return <>
    <a className="skip" href="#today">跳至正文</a>
    <Masthead archive={archiveHref} />
    <main className="frame spread">
      <article data-edition-id={edition.id} id="today">
        <header className="post-header">
          <div className="dateline"><b>{slot}</b><time dateTime={edition.editionDate}>{date}</time><span>{clock(edition.cutoffAt) ? clock(edition.cutoffAt)+" 截稿" : edition.displayUpdatedAt}</span></div>
          <h1>{edition.headline}</h1>
        </header>
        {edition.status === "legacy" && <p className="edition-notice">{edition.editionDate} 历史版 · {edition.legacyNote}</p>}
        {draft && <p className="edition-notice" role="status">未发布草稿 · 编辑预览</p>}
        {draft && previewIssues.length > 0 && <aside className="edition-notice" aria-label="待完成的编辑检查"><strong>本稿暂不可发布</strong><ul>{previewIssues.map(issue => <li key={issue}>{issue}</li>)}</ul></aside>}
        {edition.items.map((item,index) => <DigestEntry key={item.id} item={item} number={index+1} edition={edition}
          continuation={!!item.storyId && item.storyId === edition.items[index-1]?.storyId} cover={index===0 ? cover : undefined} />)}
        <footer>
          <div>{edition.generatedAt && clock(edition.generatedAt)+" 更新 · "}北京时间 · 观点仅代表原发布者</div>
          <div>{!draft && <a href={sitePath(edition.pilot ? "/pilot/" : `/editions/${edition.id}/`)}>本期永久链接</a>}<a href={archiveHref}>往期图读</a><a href="#today">回到开篇</a></div>
        </footer>
      </article>
      <Contents entries={contents}/>
    </main>
  </>;
}
