import {test} from "node:test";
import assert from "node:assert/strict";
import {createMockHost} from "@cubee-slide/cubee-console-sdk/testing";

test("无授权时不能提交属性",async()=>{
  const host=createMockHost({permissions:{read:[],write:[]}});
  await assert.rejects(host.sdk.device.setProperty("power",true),{code:"FORBIDDEN"});
  host.dispose();
});
