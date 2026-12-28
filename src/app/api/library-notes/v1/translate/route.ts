import { translatePost } from "../translation";

export function POST(req: Request) {
  return translatePost(req);
}
