import {visit} from "jsonc-parser";

/** 与 Core v2 的封闭字段集保持一致，命令授权和物模型仍由服务端核实。 */
export const maxZip = 8 * 1024 * 1024;
export const entries = ["manifest.json","card.json","detail.js"];
const operations = new Set([
  "media.live","media.listen","media.talk","media.quality","media.capture",
  "recordings.read","recordings.playback","recordings.export","recordings.delete",
  "system.openSettings","system.navigate","system.rename","system.scan",
  "system.requestPermission","system.share","system.save","service.resources","device.refresh",
]);

export function fields(record, allowed) {
  if (!record || typeof record !== "object" || Array.isArray(record)) throw new Error("应为 JSON 对象");
  for (const key of Object.keys(record)) if (!allowed.includes(key)) throw new Error("未知字段 " + key);
}
export function checkVersion(version) {
  if (typeof version !== "string" || !/^\d+\.\d+\.\d+$/.test(version)) throw new Error("版本格式应为 major.minor.patch");
}

/** 保留原始 JSON 数值语法和字段重复信息，避免被 JSON.parse 的覆盖行为隐去。 */
export function parseJson(text, file) {
  const stack = [];
  visit(text, {
    onObjectBegin() { stack.push(new Set()); },
    onObjectProperty(key) {
      const keys = stack.at(-1);
      if (keys.has(key)) throw new Error(file + " 字段重复 " + key);
      keys.add(key);
    },
    onObjectEnd() { stack.pop(); },
    onLiteralValue(value, offset, length, line, column, path) {
      const keys = path();
      if (file === "manifest.json" && keys.length === 1 && ["format","sdk"].includes(keys[0])
          && text.slice(offset, offset + length) !== "2") throw new Error("仅支持 format:2 和 sdk:2");
    },
    onError(code, offset) { throw new Error(file + " JSON 格式无效，位置 " + offset); },
  }, {disallowComments:true});
  return JSON.parse(text);
}

function names(record, keys) {
  fields(record,keys);
  for (const key of keys) {
    const values = record[key];
    if (!Array.isArray(values) || values.length > 128 || new Set(values).size !== values.length
      || values.some(v => typeof v !== "string" || !v.trim())) throw new Error("权限列表无效 " + key);
  }
}

/** 允许一个属性对应多个有序指标，卡片不能读取未声明的属性。 */
export function validate(files) {
  if (!entries.every(name => files[name]?.length)) throw new Error("缺少控制台入口");
  if (files["detail.js"].length > maxZip) throw new Error("详情超过 8 MiB");
  const json = name => {
    if (files[name].length > 65536) throw new Error(name + " 超过 64 KiB");
    return parseJson(new TextDecoder("utf-8", {fatal:true}).decode(files[name]),name);
  };
  const manifest = json("manifest.json");
  fields(manifest, ["format","version","sdk","card","detail","permissions","capabilities"]);
  checkVersion(manifest.version);
  if (manifest.format !== 2 || manifest.sdk !== 2 || manifest.card !== "card.json" || manifest.detail !== "detail.js")
    throw new Error("不支持的 SDK 或入口");
  const {permissions, capabilities} = manifest;
  names(permissions,["read","write","services","events"]);
  names(capabilities,["required","optional"]);
  const all = [...capabilities.required, ...capabilities.optional];
  if (all.some(id=>!operations.has(id)) || new Set(all).size !== all.length) throw new Error("未知或重复的能力标识");
  const card = json("card.json");
  fields(card, ["metrics","icon"]);
  if (card.icon !== undefined && !["lamp","cup"].includes(card.icon)
      || !Array.isArray(card.metrics) || card.metrics.length > 4) throw new Error("卡片图标或指标数量无效");
  for (const metric of card.metrics) {
    fields(metric, ["identifier","label","unit","values"]);
    const {identifier,label,unit,values} = metric;
    if (!permissions.read.includes(identifier) || typeof label !== "string" || !label.trim()
        || unit !== undefined && typeof unit !== "string"
        || values !== undefined && (!values || Array.isArray(values) || typeof values !== "object"
          || Object.values(values).some(value => typeof value !== "string"))) throw new Error("卡片指标或读取权限无效 " + identifier);
  }
  return {manifest,files};
}
