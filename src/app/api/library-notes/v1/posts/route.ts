import type { NextRequest } from "next/server";
import { feed } from "../feed";

const posts = (req: NextRequest) => feed(req);
import { isMonitorRequest, publicFeed } from "../public-feed";
export const GET = (req: NextRequest) => isMonitorRequest(req) ? publicFeed(req) : posts(req);
export const POST = posts;
