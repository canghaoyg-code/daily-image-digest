import Digest from "./digest";
import { homeEdition } from "./briefing-data";
export const metadata = { title: `每日图读 · ${homeEdition.editionDate}${homeEdition.pilot ? " 改版试刊" : ""} · ${homeEdition.headline}` };
export default function Home() { return <Digest edition={homeEdition} />; }
