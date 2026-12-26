import type { NextRequest } from "next/server";
import { feed } from "../feed";

const posts = (req: NextRequest) => feed(req);
export const GET = posts;
export const POST = posts;
