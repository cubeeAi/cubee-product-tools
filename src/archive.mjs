import {mkdir,readFile,stat,writeFile} from "node:fs/promises";
import {resolve} from "node:path";
import {crc32} from "node:zlib";
import {createHash} from "node:crypto";
import yauzl from "yauzl";
import {entries,maxZip,validate} from "./contract.mjs";
export {fields,checkVersion} from "./contract.mjs";

/** 固定条目顺序与时间戳，保证同输入可复现。 */
export function pack(zipSync,version,permissions,card,source,capabilities) {
  const manifest = {format:2, version, sdk:2, card:"card.json", detail:"detail.js", permissions, capabilities};
  const files = {
    "manifest.json": Buffer.from(JSON.stringify(manifest)),
    "card.json": Buffer.from(JSON.stringify(card)),
    "detail.js": Buffer.from(source),
  };
  const artifact = validate(files);
  const zip = zipSync(files,{level:6,mtime:new Date(2026,0,1)});
  if (zip.length > maxZip) throw new Error("ZIP 超过 8 MiB");
  return {...artifact, zip};
}

/** 逐条读取并检查实际解压量与 CRC，绝不把制品路径写回文件系统。 */
export async function readZip(pathOrDecoder, path = pathOrDecoder) {
  const {size} = await stat(path);
  if (size < 22 || size > maxZip) throw new Error("ZIP 大小无效");
  const zip = await readFile(path);
  if (zip.length !== size) throw new Error("ZIP 长度变化");
  const archive = await yauzl.fromBufferPromise(zip,{strictFileNames:true});
  const names = new Set();
  const files = Object.create(null);
  let remaining = maxZip * 2;
  try {
    if (archive.entryCount > 128) throw new Error("ZIP 条目超过 128");
    for await (const entry of archive.eachEntry()) {
      const {fileName:name,uncompressedSize:bytes} = entry;
      const directory = name.endsWith("/");
      if (names.size >= 128 || names.has(name) || name.length > 180 || entry.isEncrypted()
          || !/^(?:[a-zA-Z0-9_-]+\/)*[a-zA-Z0-9_-]+(?:\.[a-zA-Z0-9_-]+)*\/?$/.test(name)
          || !directory && !entries.includes(name) && !/\.(png|jpg|webp)$/.test(name))
        throw new Error("ZIP 路径重复、加密或文件类型无效 " + name);
      names.add(name);
      if (!Number.isSafeInteger(bytes) || (directory ? bytes !== 0 : bytes <= 0)
          || bytes > (name.endsWith(".json") ? 65536 : maxZip) || bytes > remaining)
        throw new Error("ZIP 解压超限或存在空文件 " + name);
      if (directory) continue;
      const stream = await archive.openReadStreamPromise(entry);
      const chunks = [];
      let total = 0;
      for await (const chunk of stream) {
        total += chunk.length;
        if (total > bytes) throw new Error("ZIP 条目长度不符 " + name);
        chunks.push(chunk);
      }
      remaining -= total;
      const data = Buffer.concat(chunks);
      if (total !== bytes || crc32(data) !== entry.crc32) throw new Error("ZIP 条目损坏 " + name);
      files[name] = data;
    }
  } finally { archive.close(); }
  return {...validate(files),zip};
}

export function summary({manifest,zip}) {
  return {version:manifest.version,bytes:zip.length,sha256:createHash("sha256").update(zip).digest("hex"),
    permissions:manifest.permissions,capabilities:manifest.capabilities,checked:true};
}

export async function readDirectory(directory) {
  const files = {};
  for (const name of entries) files[name] = await readFile(resolve(directory,name));
  return validate(files);
}

/** 展开目录供本地验收，正式上传只使用同次生成的 ZIP。 */
export async function writeProduct(directory,key,{manifest,files,zip},unpack=false) {
  if (!/^[a-z0-9][a-z0-9_-]*$/.test(key)) throw new Error("无效的产品目录名");
  const target = resolve(directory,key + "-" + manifest.version);
  await mkdir(unpack ? target : directory,{recursive:true});
  if (unpack) for (const name of entries) await writeFile(resolve(target,name),files[name]);
  await writeFile(target + ".zip",zip);
  return target + ".zip";
}
