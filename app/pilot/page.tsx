import Digest from "../digest";
import { pilot } from "../briefing-data";
import { siteUrl } from "../../lib/site";

export const metadata = {
  title: `改版试刊 · ${pilot.editionDate} · ${pilot.headline} · 每日图读`,
  alternates: {canonical:new URL("pilot/", siteUrl).href}
};
export default function Pilot() { return <Digest edition={pilot}/>; }
