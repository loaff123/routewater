# Routewater

[Open the interactive walk audit · 打开交互演示](https://loaff123.github.io/routewater/)

On a 536 m section of a Melbourne walk, a check every 25 m misses a 10.24 m stretch outside a 110 m fountain radius. Routewater measures continuous stretches along the supplied line. A walk leader can see which fountain to check first, try one closure at a time and export gaps for a field visit.

**This measures proximity only.** A nearby tap can be broken, behind a fence or on the other side of a road. Verify access and bring water. The example uses three separate walk fragments and a static directory, without live status.

## Try it

Run `node cli.mjs` from this directory with Node 22.13+ or 24. No install or network needed. The default is Fitzroy Gardens A, with 338 City of Melbourne assets and an 80 m radius. Expect 374.24 m in range, 111.36 m with backup and an 86.89 m longest gap. Closing #1749940 adds 130.45 m of gaps and joins two gaps into one 292.50 m stretch.

For the interactive map, serve this directory with `python3 -m http.server 3000 --bind 127.0.0.1` and visit http://127.0.0.1:3000/ . Select a numbered asset to simulate closure, then a gap to move the yellow marker. The strip follows the original direction, including retraced paths. Changing the section or radius resets the closure. Try 110 m with all sites enabled. Use the arrow keys on sliders. The GeoJSON contains only the uncovered pieces in the current scenario. Audit JSON includes every single-site result. Exports can reveal sensitive locations.

## Your walk

Save this as walk.json or download the example in the app. Coordinates are decimal degrees, longitude first. Each site needs a unique string ID of 1–48 ASCII letters, digits, underscores, dots or hyphens. Do not include private notes.

```json
{"route":[[144,-37],[144,-37.001]],"sites":[{"id":"tap","lon":144,"lat":-37.0005}]}
```

`node cli.mjs walk.json 20 --full` gives 40 m covered, no backup and two gaps of about 35.60 m. Remove --full for a summary. For the bundled walk use `node cli.mjs demo 110`. The local file picker reads data in the browser. No tile server, account or upload required.

## Verify

- Run `sh tests/reproduce.sh` for offline checks and the 36-case benchmark. Timing varies. See [results](results.json), [release gates](ACCEPTANCE.md) and [method and limitations](REPORT.md).
- For browser tests, run `npm ci --ignore-scripts` then `BROWSER_TESTS=1 sh tests/reproduce.sh`. Set CHROMIUM to a Chromium executable if it is outside /usr/bin/chromium. Only the browser checks use development dependencies.
- Code under MIT. Map and point data adapted from City of Melbourne, Self Guided Walks and Drinking fountains, [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). [Snapshot and attribution](DATA.md).

## 中文使用说明

在墨尔本菲茨罗伊花园一段约 536 米的步道上，以 110 米直线距离为限，每 25 米取样会漏掉一段 10.24 米的空白。Routewater 沿折线连续计算，帮助带队者安排现场核查。图中距离无法判断过街、围栏、供水状态和实际步行距离。请自行备水，出发前核实。示例取自三个独立片段，不拼接成完整行程。

在项目根目录执行 `node cli.mjs` 即可离线运行。默认半径 80 米，最长空白约 86.89 米。若停用编号 1749940 的点，两个空白会合并，最长增至 292.50 米。执行 `python3 -m http.server 3000 --bind 127.0.0.1` 后打开 http://127.0.0.1:3000/ ，点击右上角切换简体中文。选择编号可模拟单点停用，点击空白区间可定位。切换半径或路线会重置停用状态。下方色带保留折返顺序。

可按上方 JSON 示例输入路线与点位，经度在前、纬度在后，编号须唯一。执行 `node cli.mjs walk.json 20 --full` 可查看全部区间。导入仅在浏览器本地处理，分享导出文件前请检查位置隐私。用 `sh tests/reproduce.sh` 复查测试，浏览器检查另需安装锁定的开发依赖。代码采用 MIT 许可，示例数据来自墨尔本市政府，按 CC BY 4.0 署名使用，详见 DATA.md。算法、限制和实测数据见 REPORT.md 与 results.json。
