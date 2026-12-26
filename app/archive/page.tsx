import { editions, pilot } from "../briefing-data";
import { Masthead, entryTitle } from "../digest";
import ArchiveIndex from "./archive-index";
import { sitePath } from "../../lib/site";

export default function Archive() {
  const issues = [...editions, pilot].sort((a,b)=>b.editionDate.localeCompare(a.editionDate) || a.id.localeCompare(b.id)).map(e=>({
    id:e.pilot ? "pilot" : e.id, date:e.editionDate, headline:e.headline, legacy:e.status==="legacy", url:sitePath(e.pilot ? "/pilot/" : `/editions/${e.id}/`),
    entries:e.items.map(item=>({id:item.id,title:entryTitle(e,item)})),
  }));
  return <>
    <Masthead inArchive />
    <main className="frame archive">
      <h1>往期图读</h1>
      <ArchiveIndex issues={issues}/>
    </main>
  </>;
}
