#!/usr/bin/env python3
"""下載遊戲資料並產生 data/*.json 與 assets/img。只用 Python 標準函式庫。

用法：python3 tools/build_data.py --version 4.0 [--refresh]
  --version  Arikatsu/WutheringWaves_Data 的分支名稱（＝遊戲版本）
  --refresh  忽略 .cache，重新下載全部來源

活動資料 data/events.json 由人工／AI 依官方公告維護，本腳本不會動它。
任何欄位不符預期就直接中止，不會產出半套資料。
"""
import argparse, json, shutil, sys, urllib.error, urllib.request
from collections import defaultdict
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timedelta, timezone
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
CACHE, DATA, IMG = ROOT / ".cache", ROOT / "data", ROOT / "assets" / "img"
API = "https://api-v2.encore.moe/api/zh-Hant"
REPO = "https://raw.githubusercontent.com/Arikatsu/WutheringWaves_Data/{v}/BinData"
SKILLS = ["常態攻擊", "共鳴技能", "共鳴回路", "共鳴解放", "變奏技能"]
KIND = {42: "forgery", 13: "enemy", 45: "collect", 7: "boss", 8: "weekly", 2: "shell"}
SHELL = 2


def download(url, dest, refresh):
    if dest.exists() and dest.stat().st_size and not refresh:
        return dest
    dest.parent.mkdir(parents=True, exist_ok=True)
    req = urllib.request.Request(url, headers={"User-Agent": "iris-data-builder"})
    for attempt in range(3):
        try:
            with urllib.request.urlopen(req, timeout=40) as r:
                body = r.read()
            tmp = dest.with_name(dest.name + ".part")
            tmp.write_bytes(body)
            tmp.replace(dest)
            return dest
        except OSError as e:
            if attempt == 2 or getattr(e, "code", None) == 404:
                raise
    return dest


def check(cond, msg):
    if not cond:
        sys.exit(f"資料檢查失敗：{msg}")


def cost(rows):
    return [[r["Key"], r["Value"]] for r in rows or []]


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--version", required=True)
    ap.add_argument("--refresh", action="store_true")
    a = ap.parse_args()
    cache = CACHE / a.version

    def load(url, name):
        return json.loads(download(url, cache / name, a.refresh).read_text("utf-8"))

    def table(p):
        return load(f"{REPO.format(v=a.version)}/{p}.json", f"bin/{p}.json")

    def load_all(kind, ids):
        with ThreadPoolExecutor(8) as ex:
            return list(ex.map(lambda i: load(f"{API}/{kind}/{i}", f"{kind}/{i}.json"), ids))

    role_list = load(f"{API}/character", "character.json")["roleList"]
    weapon_list = load(f"{API}/weapon", "weapon.json")["weapons"]
    items = {i["Id"]: i for i in load(f"{API}/item", "item.json")["itemList"]}
    roles = load_all("character", [r["Id"] for r in role_list])
    weapons = load_all("weapon", [w["Id"] for w in weapon_list])
    icons, used = {}, set()

    def track(rows):
        used.update(k for k, _ in rows)
        return rows

    # --- 共鳴者 ---
    head = {r["Id"]: r for r in role_list}
    chars, seen = [], {}
    for d in roles:
        cid, name = d["Id"], d["Name"]["Content"]
        br = sorted(d["Breaches"], key=lambda b: b["BreachLevel"])
        check([b["MaxLevel"] for b in br] == [20, 40, 50, 60, 70, 80, 90], f"{name} 突破階段")
        by_type = {}
        for s in d["Skills"]:
            if len(s["Consumes"]) == 10:
                by_type.setdefault(s["SkillType"], s)  # 漂泊者·衍射有重複技能列，取第一筆
        check(set(by_type) == set(SKILLS), f"{name} 技能類型 {list(by_type)}")
        skills = []
        for t in SKILLS:
            c = sorted(by_type[t]["Consumes"], key=lambda x: x["SkillId"])
            skills.append({"type": t, "name": by_type[t]["SkillName"],
                           "costs": [track(cost(x["Consume"])) for x in c[1:]]})
        inherent = [{"name": s["SkillName"], "cost": track(cost(s["Consumes"][0]["Consume"]))}
                    for s in d["Skills"] if s["SkillType"] == "固有技能" and s["Consumes"][0]["Consume"]]
        check(len(inherent) == 2, f"{name} 固有技能數")
        tree = sorted(d["SkillTree"], key=lambda t: t["Id"])
        nodes = [track(cost(t["Consume"])) for t in tree]
        small = [n for n in nodes if len(n) == 3]
        big = [n for n in nodes if len(n) == 4]
        check(len(small) == len(big) == 4 and all(n == small[0] for n in small)
              and all(n == big[0] for n in big), f"{name} 屬性節點")
        c = {"id": cid, "name": name, "rarity": d["QualityId"], "element": d["ElementName"],
             "weaponType": d["WeaponTypeName"],
             "breach": [track(cost(b["Items"] or b["BreachConsume"])) for b in br[1:]],
             "skills": skills, "inherent": inherent, "nodeSmall": small[0], "nodeBig": big[0]}
        if name in seen:  # 男女漂泊者：素材必須相同才合併
            strip = lambda x: {k: v for k, v in x.items() if k != "id"}
            check(strip(seen[name]) == strip(c), f"{name} 男女版本素材不同")
            continue
        seen[name] = c
        chars.append(c)
        icons[f"role/{cid}"] = head[cid]["RoleHeadIcon"]

    # --- 武器 ---
    wicon = {w["Id"]: w["Icon"] for w in weapon_list}
    weaps = []
    for d in weapons:
        br = sorted(d["Breaches"], key=lambda b: b["Level"])
        caps = [b["LevelLimit"] for b in br]
        check(caps == [20, 40, 50, 60, 70, 80, 90][:len(caps)], f"{d['WeaponName']} 突破階段")
        steps = [track(cost(b["Items"] or b["Consume"]) + ([[SHELL, b["GoldConsume"]]] if b["GoldConsume"] else []))
                 for b in br[:-1]]
        check(all(steps), f"{d['WeaponName']} 突破素材空白")
        weaps.append({"id": d["ItemId"], "name": d["WeaponName"], "rarity": d["QualityId"],
                      "weaponType": d["WeaponTypeName"], "breach": steps})
        icons[f"weapon/{d['ItemId']}"] = wicon[d["ItemId"]]

    # --- 素材與合成鏈（3 個低階 → 1 個高階）---
    nxt = {}
    for f in table("compose/synthesisformula"):
        c = f["ConsumeItems"]
        if f["FormulaType"] == 3 and len(c) == 1 and c[0]["Count"] == 3:
            nxt[c[0]["ItemId"]] = f["ItemId"]
    prev = {v: k for k, v in nxt.items()}
    chains = []
    for i in sorted(used):
        if items[i]["TypeId"] in (13, 42) and i not in prev:
            ch = [i]
            while ch[-1] in nxt:
                ch.append(nxt[ch[-1]])
            check(len(ch) == 4, f"合成鏈長度 {[items[x]['Name'] for x in ch]}")
            chains.append(ch)
    in_chain = {x for c in chains for x in c}
    check(all(i in in_chain for i in used if items[i]["TypeId"] in (13, 42)), "有素材不在合成鏈內")
    used |= in_chain

    # --- 波片花費（取自兌換獎勵表）---
    drops = {d["Id"]: d["DropPreview"] for d in table("drop/droppackage")}
    price, shell_run = defaultdict(set), 0
    for e in table("exchangereward/exchangereward"):
        if e["Cost"] and e["Cost"][0]["Key"] == 5:
            for r in e["RewardId"]:
                pre = {x["Key"]: x["Value"] for x in drops.get(r["Value"], [])}
                for k in pre:
                    price[k].add(e["Cost"][0]["Value"])
                if len(pre) == 3 and SHELL in pre and e["Cost"][0]["Value"] == 40:
                    shell_run = max(shell_run, pre[SHELL])
    check(shell_run > 0, "找不到貝幣副本固定掉落")
    exp_role = {x["Id"]: x["BasicExp"] for x in table("role/roleexpitem")}
    exp_weap = {x["Id"]: x["BasicExp"] for x in table("weapon/weaponexpitem")}
    mats = []
    for i in sorted(used | set(exp_role) | set(exp_weap)):
        it = items[i]
        m = {"id": i, "name": it["Name"], "rarity": it["QualityId"]}
        if i in exp_role:
            m.update(kind="roleExp", exp=exp_role[i])
        elif i in exp_weap:
            m.update(kind="weaponExp", exp=exp_weap[i])
        else:
            check(it["TypeId"] in KIND, f"未知素材類型 {it['Name']} {it['TypeName']}")
            m["kind"] = KIND[it["TypeId"]]
            if m["kind"] == "boss" and 60 not in price[i]:
                m["kind"] = "special"  # 例：神秘密碼（漂泊者），不靠波片取得
        mats.append(m)
        icons[f"item/{i}"] = it["Icon"]
    for m, d in zip(mats, load_all("item", [m["id"] for m in mats])):
        check(d["Id"] == m["id"], f"{m['name']} 明細對不上")
        m["from"] = [x for x in d.get("AccessDescriptions") or [] if "物資箱" not in x and not x.startswith("合成-")][:3]

    # --- 等級經驗與系統常數 ---
    reach = [0] * 91
    for x in table("role_level/rolelevelconsume"):
        if x["ConsumeGroupId"] == 10001 and x["Level"] <= 90:
            reach[x["Level"]] = x["ExpCount"]
    wexp = {}
    for x in table("weapon/weaponlevel"):
        if x["Level"] < 90:
            wexp.setdefault(str(x["LevelId"]), [0] * 91)[x["Level"] + 1] = x["Exp"]
    params = {p["KeyName"]: p.get("Value") for p in table("common_param/commonparam")}
    shared = {s["Id"]: s for s in table("exchangereward/exchangeshared")}
    system = {
        "roleShellPerExp": params["ExpConversionCount"] / 1000,
        "weaponShellPerExp": params["WeaponLevelUpCoinCost"] / 1000,
        "plateMinutes": params["renew_energy_timespan"] / 60,
        "plateCap": params["renew_energy_limit"],
        "weeklyLimit": shared[1]["MaxCount"],
        "cost": {"roleExp": 40, "weaponExp": 40, "shell": 40, "forgery": 40, "boss": 60,
                 "weekly": shared[1]["Cost"][0]["Value"]},
        "shellPerRun": shell_run,
        "phaseCaps": [20, 40, 50, 60, 70, 80, 90],
    }
    for m in mats:
        want = system["cost"].get(m["kind"])
        if want and m["kind"] in ("boss", "weekly"):
            check(want in price[m["id"]], f"{m['name']} 波片花費")
    check(sum(reach) > 0 and all(sum(v) > 0 for v in wexp.values()), "經驗表")

    # --- 圖片 ---
    def grab(kv):
        name, url = kv
        try:
            src = download(url, cache / "img" / f"{name}.webp", a.refresh)
        except urllib.error.HTTPError as e:
            if e.code != 404:
                raise
            return name  # 來源尚未提供（新版本常見），介面顯示空框，下次重跑再補
        check(src.read_bytes()[8:12] == b"WEBP", f"圖片格式 {name}")
        dst = IMG / f"{name}.webp"
        dst.parent.mkdir(parents=True, exist_ok=True)
        shutil.copyfile(src, dst)
    with ThreadPoolExecutor(8) as ex:
        missing = sorted(filter(None, ex.map(grab, icons.items())))
    check(len(missing) < len(icons) * 0.3, f"缺圖過多：{len(missing)}")

    def dump(name, obj):
        DATA.mkdir(exist_ok=True)
        (DATA / name).write_text(json.dumps(obj, ensure_ascii=False, separators=(",", ":")) + "\n", "utf-8")
    dump("characters.json", sorted(chars, key=lambda c: (-c["rarity"], c["name"])))
    dump("weapons.json", sorted(weaps, key=lambda w: (-w["rarity"], w["name"])))
    dump("materials.json", {"items": mats, "chains": chains})
    dump("levels.json", {"role": reach, "weapon": wexp})
    dump("meta.json", {
        "gameVersion": a.version,
        "builtAt": datetime.now(timezone(timedelta(hours=8))).isoformat(timespec="minutes"),
        "system": system,
        "missingIcons": missing,
        "sources": [
            {"what": "共鳴者、武器、素材名稱、養成素材與縮圖", "name": "encore.moe", "url": "https://encore.moe/"},
            {"what": "等級經驗、合成、波片花費與系統常數", "name": f"WutheringWaves_Data {a.version}",
             "url": f"https://github.com/Arikatsu/WutheringWaves_Data/tree/{a.version}"},
        ]})
    print(f"共鳴者 {len(chars)}、武器 {len(weaps)}、素材 {len(mats)}（合成鏈 {len(chains)}）、圖片 {len(icons) - len(missing)}（來源缺 {len(missing)}）")
    print(json.dumps(system, ensure_ascii=False))


if __name__ == "__main__":
    main()
