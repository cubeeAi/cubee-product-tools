# Cubee 预览宿主

工具自动从产品目录解析 `@cubee-slide/cubee-preview-host/preview.js`。将脚本作为普通浏览器脚本载入独立临时预览页面。调用 `await CubeePreview.mount(root, {manifest, card, detail, device, scenario, log})`，其中 detail 为验包后的 UTF-8 源码，device 为可选的模拟名称和遥测，scenario 默认 online。返回 setScenario、back 和 dispose。

只提供内存模拟能力。宿主必须先验证 ZIP 并隔离来源、网络、持久存储和原生 Bridge，再启动调试脚本。模拟会话不会向平台提交版本或申请生产授权。
