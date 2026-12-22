import {test} from "node:test";
import assert from "node:assert/strict";
import {createMockHost} from "@cubee-slide/cubee-console-sdk/testing";
import {readFile} from "node:fs/promises";

test("放松场景只提交亮度并等待实际上报",async()=>{
  const config=JSON.parse(await readFile("product.config.json"));
  const device=JSON.parse(await readFile("fixtures/device.json"));
  const host=createMockHost({...config,...device,delay:0});
  const result=await host.sdk.device.setProperty("brightness",35);
  assert.equal(result.status,"confirmed");
  assert.equal(host.sdk.device.getProperty("brightness"),35);
  host.dispose();
});
