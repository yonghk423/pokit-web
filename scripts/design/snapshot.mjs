import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { readFileSync, readdirSync } from "node:fs";
import { audit } from "./audit.mjs";

const relevant = (file) =>
  /^src\/(?:app|components)\/.*\.(?:tsx|jsx|css)$/.test(file) &&
  !/\.(?:stories|spec|test)\.[jt]sx$/.test(file);
const git = (...args) =>
  execFileSync("git", args, { encoding: "utf8", maxBuffer: 32 * 1024 * 1024 });

function workingTree() {
  return ["src/app", "src/components"].flatMap((dir) =>
    readdirSync(dir, { recursive: true, withFileTypes: true })
      .filter((entry) => entry.isFile())
      .map((entry) =>
        (entry.parentPath + "/" + entry.name).replaceAll("\\", "/"),
      )
      .filter(relevant)
      .map((file) => [file, readFileSync(file, "utf8")]),
  );
}

// Only read blobs. Never import or run code from the comparison revision.
function revision(ref) {
  const commit = git(
    "rev-parse",
    "--verify",
    "--end-of-options",
    ref + "^{commit}",
  ).trim();
  const blobs = git("ls-tree", "-rz", commit, "--", "src/app", "src/components")
    .split("\0")
    .flatMap((entry) => {
      const match = entry.match(/^100\d+ blob ([a-f0-9]+)\t([\s\S]+)$/);
      return match && relevant(match[2])
        ? [{ id: match[1], file: match[2] }]
        : [];
    });
  const batch = execFileSync("git", ["cat-file", "--batch"], {
    input: blobs.map((b) => b.id + "\n").join(""),
    maxBuffer: 64 * 1024 * 1024,
  });
  let offset = 0;
  return blobs.map(({ id, file }) => {
    const start = batch.indexOf(10, offset) + 1;
    const [oid, type, size] = batch
      .toString("ascii", offset, start - 1)
      .split(" ");
    if (oid !== id || type !== "blob" || !Number.isSafeInteger(Number(size)))
      throw Error("Invalid base blob");
    offset = start + Number(size) + 1;
    return [file, batch.toString("utf8", start, offset - 1)];
  });
}

export function snapshot(ref) {
  const files = ref ? revision(ref) : workingTree();
  const hashes = Object.fromEntries(
    files.map(([file, text]) => [
      file,
      createHash("sha256").update(text).digest("hex"),
    ]),
  );
  return { version: 1, hashes, ...audit(files) };
}
