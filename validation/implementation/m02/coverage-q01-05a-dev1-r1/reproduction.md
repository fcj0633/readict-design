# R1离线复现与产物谱系

执行时间为2026-12-03至12-04。以下命令从应用仓库执行；占位路径需绑定本机合法材料。复用原M03索引，不能重新生成后仍声称分母相同。模板里的相对路径按评估清单位置解析，原2000键文件路径也需按实际放置位置调整。

1. 校验input-freeze、corpus-source-verification及历史frequency-freeze的SHA256；检查MDX、三书索引、原2000键、频次和源文件。第四材料保留FAILED/EPUB_INVALID_XHTML。
2. Node24.14.0，在tools/dictionary-import安装锁定依赖后执行npm test。此轮378项全部通过，测试日志摘要见verification.json。
3. 分别用新目录运行以下流水；完整模式先独立运行并覆盖，再运行严格局部模式。诊断退出3表示诊断完成但不可发布；审计/coverage退出0。

```powershell
node --max-old-space-size=512 tools/dictionary-import/src/cli.mjs diagnose --mdx <MDX> --experiment e01-e02-e03-scope-r1 --out <COMPLETE_A>
node --max-old-space-size=512 tools/dictionary-import/src/cli.mjs audit-mappings --diagnostic <COMPLETE_A> --out <COMPLETE_MAP_A>
node --max-old-space-size=512 tools/dictionary-import/src/cli.mjs diagnose --mdx <MDX> --experiment e01-e02-e03-scope-r1-partial --out <PARTIAL_A>
node --max-old-space-size=512 tools/dictionary-import/src/cli.mjs audit-mappings --diagnostic <PARTIAL_A> --out <PARTIAL_MAP_A>
node --max-old-space-size=512 tools/dictionary-import/src/cli.mjs coverage --evaluation-manifest <LOCAL_MANIFEST> --diagnostic <PARTIAL_A> --mappings <PARTIAL_MAP_A> --out <COVERAGE>
```

本轮诊断谱系为delivery-complete-a/b、delivery-partial-a/b；最终映射为ownership-final-complete-a/b-maps、ownership-final-partial-a/b-maps；最终三组覆盖为ownership-final-coverage。映射最后追加组件归属保护后重新审计，两组诊断未改变；code-fingerprints绑定最终代码。当前投影的JSON名dev1只是兼容输出名，作用域由明确规则版本识别。

4. 复制evaluation-manifest.template.json到本机忽略目录，绑定私有索引/分类清单、原DEV1及R1完整基线。分别以完整和局部为当前投影执行coverage；最终局部输出同时含三个对照。不要改原键集或按新命中构造分类分母。
5. 每种诊断和审计在全新B目录独立运行第二次；比较JSONL、quality、references、scope、claims、evidence、summary及complete.json；run.json含运行耗时不逐字节比较。确定性文件名及摘要见两份determinism记录。旧六模式及原DEV1重新运行，对照历史冻结文件，见legacy-compatibility。
6. 映射固定比较键为surfaceKey+targetComponentKey+relation。旧新义项按源摘要、组件/段落范围、中文内容摘要和原始/规范词性对应，不能仅用pN。两个gzip映射索引可用标准gzip按行解压，含全部变化与不变映射，工程分类不代表逐项语义批准。
7. holdout-freeze含种子、完整分组及源坐标，lifecycle记录已暴露集合降级；逐组按源摘要定位真实正文，再对照review和必要依赖。最终冻结后的封闭类型修正见auxiliary、mixed-table和role审计；不宣称它们拥有新的盲测组。context索引按corpusId、spineHref、blockId、UTF16范围和块摘要定位正文；原文不得复制进提交。

正式convert/validate和R1 trace不接受这些模式；禁止以诊断candidate/partial文件直接生成或导入正式包。保持2MiB单源、512KiB单行、512MiB堆、1GiBRSS。只读本机源文件及索引，不需要数据库。
