import {test} from "node:test";
import assert from "node:assert/strict";
import {createMockHost} from "@cubee-slide/cubee-console-sdk/testing";
import {readFile} from "node:fs/promises";
test("杯垫只允许写提醒配置",async()=>{
  const config=JSON.parse(await readFile("product.config.json"));
  const host=createMockHost({...config,delay:0});
  await assert.rejects(host.sdk.device.setProperty("cupState","ABSENT"));
  await host.sdk.device.setProperty("reminderIntervalMinutes",45);
  assert.equal(host.sdk.device.getProperty("reminderIntervalMinutes"),45);
  host.dispose();
});
