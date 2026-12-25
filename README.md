# I.R.I.S

《鳴潮》個人養成決策工具。純網頁，沒有後端；資料存在使用者自己的瀏覽器或本機檔案。

## 開啟

```
python3 -m http.server 8080
```

然後以瀏覽器開啟 http://localhost:8080 。不能直接雙擊 `index.html`，瀏覽器會擋下資料載入。

## 結構

| 位置 | 內容 |
|---|---|
| `data/` | 遊戲資料。`events.json` 依公告手動維護，其餘由腳本產生 |
| `js/core/` | 計算核心，純函式，網頁與 Node 共用 |
| `js/ui/`、`js/app.js`、`js/store.js` | 介面、操作、保存與檔案同步 |
| `bin/iris.mjs` | 命令列／AI 入口 |
| `tools/build_data.py` | 下載並產生遊戲資料與縮圖 |
| `tests/` | 計算與資料格式測試 |

## 給 AI 使用

在「漂泊者」頁建立同步檔案後，任何能讀到該檔案的程式都能使用同一份帳號資料與公式（需要 Node 20 以上）：

```
node bin/iris.mjs plan account/iris-account.json 安娜
node bin/iris.mjs json account/iris-account.json
node bin/iris.mjs calendar account/iris-account.json
```

直接修改帳號檔案時，要把 `updatedAt` 改成目前的毫秒時間戳，網頁重新取得焦點後才會採用。

## 新版本更新

1. `python3 tools/build_data.py --version 4.1 --refresh`（版本號對應 WutheringWaves_Data 的分支）。資料格式若有變動，腳本會中止並指出哪一筆。
2. 依官方繁中公告更新 `data/events.json`。只有第三方來源的時間標 `"trust": "third"`。
3. `npm test`

## 計算假設

- 貝幣：角色經驗 ×0.35、武器經驗 ×0.4，取自遊戲資料表。
- 合成為 3 合 1，只使用扣掉自身需求後的剩餘。
- 場數以使用者填寫的每場平均掉落計算；沒有填就不估算，也不顯示完成日。
- 不計副本同時掉落的其他素材。

## 來源與版權

資料與縮圖來自 [encore.moe](https://encore.moe/) 與 [WutheringWaves_Data](https://github.com/Arikatsu/WutheringWaves_Data)。封面的像素人偶由 `js/ui/sprite.js` 逐部位繪製，造型參考遊戲中的 I.R.I.S.；網站圖示由 `tools/build_icon.py` 產生。遊戲圖像、名稱與相關內容版權屬庫洛遊戲。本專案為非官方的玩家自用工具。
