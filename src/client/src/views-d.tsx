import { useEffect, useState } from "react";
import {
Chip, CopyBtn, Empty, ErrText, ExpiryChip, GhostBtn, Labeled, PrimaryBtn,
SectionTitle, daysUntil, fmtDate, moduleRecords, recData, todayStr,
type Data, type TabId,
} from "./lib";
import { useDeleteRecord, useSaveRecord } from "./views-c";

/* ---------------- 19 角色房间 ---------------- */

const BUBBLE_LINES = [
  "今天想拍点什么？我陪你想选题。",
  "雷达扫到新东西啦，去看看？",
  "先审提示词，再说生成哦。",
  "喝口水，眼睛休息一下。",
  "福利雷达里有快到期的，别忘了领。",
  "脚本写到哪啦？需要我帮你顺一遍吗？",
];
const GACHA_POOL = [
  "奖励：休息 10 分钟", "奖励：给自己点杯喝的", "奖励：夸夸自己一句",
  "奖励：散步一圈再回来", "奖励：今天可以早收工半小时", "奖励：听一首喜欢的歌",
  "隐藏奖励：把最难的任务拆成三步", "奖励：整理桌面 5 分钟",
];
const OUTFIT_COLORS = ["#f2b8c6", "#a8c8ec", "#f6d186", "#b5ddb0", "#d3b8ec", "#f4a261", "#90d4c5", "#e76f7a"];

interface OutfitData { color?: string; note?: string }
interface SnsData { likes?: number }

export function RoomView({ data, go }: { data: Data; go: (t: TabId) => void }) {
  const [now, setNow] = useState(new Date());
  const [bubble, setBubble] = useState(0);
  const [weather, setWeather] = useState("");
  const [outfitForm, setOutfitForm] = useState({ name: "", color: OUTFIT_COLORS[0] ?? "#f2b8c6", note: "" });
  const [postText, setPostText] = useState("");
  const [gachaMsg, setGachaMsg] = useState("");
  const save = useSaveRecord();
  const del = useDeleteRecord();
  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), 30000);
    return () => clearInterval(t);
  }, []);
  const outfits = moduleRecords(data, "outfit");
  const posts = moduleRecords(data, "sns_post");
  const checkins = moduleRecords(data, "gacha");
  const checkedToday = checkins.some((c) => c.date === todayStr());
  const todayTodos = data.todos.filter((t) => t.date === todayStr() && t.status !== "已完成");
  const wearing = outfits.find((o) => o.status === "穿着中");
  const wearColor = wearing ? recData<OutfitData>(wearing).color ?? "#f2b8c6" : "#f2b8c6";

  const doGacha = () => {
    const reward = GACHA_POOL[Math.floor(Math.random() * GACHA_POOL.length)] ?? GACHA_POOL[0] ?? "";
    save.mutate({
      module: "gacha", title: reward, status: "已打卡", date: todayStr(), amount: null, data: "{}",
    }, { onSuccess: () => setGachaMsg(`扭蛋开启：${reward}`) });
  };

  const shortcuts: { label: string; tab: TabId }[] = [
    { label: "指挥", tab: "home" }, { label: "流水线", tab: "pipeline" },
    { label: "雷达", tab: "radar" }, { label: "视频", tab: "video" },
    { label: "待办", tab: "todos" }, { label: "灵感", tab: "inbox" },
  ];

  return (
    <div className="space-y-6">
      <section className="overflow-hidden rounded-3xl border-2 border-[#e8c9d4] bg-gradient-to-b from-[#fdf0f3] to-[#fbe3ea] p-4 text-[#4a2b36] dark:border-[#5a3a44] dark:from-[#2c1e24] dark:to-[#24161c] dark:text-[#f3dde4]">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="font-serif-cn text-4xl font-black tabular-nums">
              {String(now.getHours()).padStart(2, "0")}:{String(now.getMinutes()).padStart(2, "0")}
            </p>
            <p className="text-sm opacity-70">{fmtDate(todayStr())}</p>
          </div>
          <label className="block text-right">
            <span className="text-xs opacity-70">天气（手动填）</span>
            <input aria-label="天气手动填写" value={weather} onChange={(e) => setWeather(e.target.value)}
              placeholder="如 晴 18°"
              className="mt-0.5 w-28 rounded-full border border-current/30 bg-white/50 px-3 py-1 text-right text-sm dark:bg-black/20" />
          </label>
        </div>

        <div className="relative mx-auto mt-2 h-56 max-w-sm">
          {/* 房间场景：内置图形绘制 */}
          <svg viewBox="0 0 360 220" className="h-full w-full" role="img" aria-label="角色房间插画">
            <rect x="0" y="150" width="360" height="70" fill="#e9c39a" opacity="0.55" />
            <rect x="24" y="34" width="86" height="96" rx="8" fill="#bfe0f2" />
            <rect x="24" y="34" width="86" height="96" rx="8" fill="none" stroke="#ffffff" strokeWidth="5" />
            <line x1="67" y1="34" x2="67" y2="130" stroke="#ffffff" strokeWidth="4" />
            <circle cx="46" cy="56" r="11" fill="#ffd66e" />
            <rect x="252" y="96" width="84" height="54" rx="10" fill="#c9a7d8" />
            <rect x="252" y="84" width="84" height="22" rx="10" fill="#b58cc9" />
            <rect x="140" y="168" width="92" height="14" rx="7" fill="#f2b8c6" />
            {/* 角色 */}
            <circle cx="186" cy="86" r="30" fill="#ffe3d3" />
            <path d="M156 86 a30 30 0 0 1 60 0 l0 -6 a30 24 0 0 0 -60 0 z" fill="#5b4232" />
            <circle cx="175" cy="88" r="3.2" fill="#333" />
            <circle cx="197" cy="88" r="3.2" fill="#333" />
            <path d="M179 99 q7 6 14 0" stroke="#c96f7a" strokeWidth="2.5" fill="none" strokeLinecap="round" />
            <circle cx="165" cy="96" r="5" fill="#f6b8c4" opacity="0.8" />
            <circle cx="207" cy="96" r="5" fill="#f6b8c4" opacity="0.8" />
            <path d="M162 116 q24 -10 48 0 l8 52 q-32 10 -64 0 z" fill={wearColor} />
            <circle cx="186" cy="128" r="5" fill="#ffffff" opacity="0.85" />
            <rect x="44" y="150" width="10" height="26" fill="#8a6a4a" />
            <circle cx="49" cy="140" r="17" fill="#7fb069" />
          </svg>
          <button type="button" aria-label="换一句气泡语" onClick={() => setBubble((bubble + 1) % BUBBLE_LINES.length)}
            className="absolute right-0 top-6 max-w-[180px] rounded-2xl bg-white/90 px-3 py-2 text-left text-sm leading-5 text-[#4a2b36] shadow dark:bg-[#3a2830] dark:text-[#f3dde4]">
            {BUBBLE_LINES[bubble]}
          </button>
        </div>
        {wearing && <p className="text-center text-xs opacity-70">今日造型：{wearing.title}</p>}

        <div className="mt-3 flex flex-wrap justify-center gap-2.5">
          {shortcuts.map((s) => (
            <button key={s.tab} type="button" onClick={() => go(s.tab)}
              className="flex h-16 w-16 items-center justify-center rounded-full bg-white/80 text-sm font-semibold shadow active:scale-95 dark:bg-[#3a2830]">
              {s.label}
            </button>
          ))}
        </div>

        <div className="mt-4 grid grid-cols-1 gap-2 sm:grid-cols-2">
          <div className="rounded-2xl bg-white/60 p-3 dark:bg-black/20">
            <p className="text-sm font-semibold">今日日程</p>
            {todayTodos.length === 0
              ? <p className="mt-1 text-sm opacity-70">今天没有未完成任务，轻松一下。</p>
              : <ul className="mt-1 space-y-0.5 text-sm">
                  {todayTodos.slice(0, 4).map((t) => <li key={t.id}>· {t.time} {t.title}</li>)}
                </ul>}
          </div>
          <div className="rounded-2xl bg-white/60 p-3 dark:bg-black/20">
            <p className="text-sm font-semibold">扭蛋打卡</p>
            <p className="mt-1 text-sm opacity-70">累计打卡 {checkins.length} 天</p>
            {checkedToday
              ? <p className="mt-1 text-sm">今天已打卡：{checkins.find((c) => c.date === todayStr())?.title}</p>
              : <button type="button" disabled={save.isPending} onClick={doGacha}
                  className="mt-2 rounded-full bg-[#e76f7a] px-4 py-1.5 text-sm font-semibold text-white">
                  扭一颗蛋
                </button>}
            {gachaMsg && <p className="mt-1 text-sm">{gachaMsg}</p>}
          </div>
        </div>
      </section>

      <section>
        <SectionTitle>衣橱 · 造型收藏</SectionTitle>
        <div className="flex flex-wrap items-end gap-2 rounded-lg border border-[var(--border)] bg-[var(--surface)] p-3">
          <input aria-label="造型名称" className="field w-44" value={outfitForm.name}
            onChange={(e) => setOutfitForm({ ...outfitForm, name: e.target.value })} placeholder="造型名，如 粉裙日常" />
          <div className="flex gap-1.5" role="group" aria-label="选择颜色">
            {OUTFIT_COLORS.map((c) => (
              <button key={c} type="button" aria-label={`颜色 ${c}`} aria-pressed={outfitForm.color === c}
                onClick={() => setOutfitForm({ ...outfitForm, color: c })}
                className={`h-8 w-8 rounded-full border-2 ${outfitForm.color === c ? "border-[var(--ink)]" : "border-transparent"}`}
                style={{ background: c }} />
            ))}
          </div>
          <PrimaryBtn disabled={save.isPending || !outfitForm.name.trim()} onClick={() => save.mutate({
            module: "outfit", title: outfitForm.name.trim(), status: "收藏", date: todayStr(), amount: null,
            data: JSON.stringify({ color: outfitForm.color, note: outfitForm.note }),
          }, { onSuccess: () => setOutfitForm({ ...outfitForm, name: "" }) })}>收藏造型</PrimaryBtn>
          <ErrText error={save.error} />
        </div>
        {outfits.length === 0 ? <div className="mt-3"><Empty text="衣橱还空着，收藏第一套造型，点「穿上」换到房间角色身上。" /></div> : (
          <ul className="mt-3 flex flex-wrap gap-2">
            {outfits.map((o) => {
              const d = recData<OutfitData>(o);
              return (
                <li key={o.id} className="flex items-center gap-2 rounded-full border border-[var(--border)] bg-[var(--surface)] py-1.5 pl-2 pr-1.5">
                  <span className="h-6 w-6 rounded-full" style={{ background: d.color ?? "#f2b8c6" }} />
                  <span className="text-sm font-medium">{o.title}</span>
                  {o.status === "穿着中"
                    ? <Chip tone="accent">穿着中</Chip>
                    : <GhostBtn onClick={() => {
                        for (const other of outfits.filter((x) => x.status === "穿着中")) {
                          void save.mutateAsync({ id: other.id, module: other.module, title: other.title, status: "收藏", date: other.date, amount: null, data: other.data });
                        }
                        save.mutate({ id: o.id, module: o.module, title: o.title, status: "穿着中", date: o.date, amount: null, data: o.data });
                      }}>穿上</GhostBtn>}
                  <GhostBtn danger onClick={() => del.mutate(o.id)}>删</GhostBtn>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <section>
        <SectionTitle>私人灵感 SNS</SectionTitle>
        <div className="flex gap-2">
          <input aria-label="发一条灵感动态" className="field flex-1" value={postText}
            onChange={(e) => setPostText(e.target.value)} placeholder="随手发一条，只给自己看" />
          <PrimaryBtn disabled={save.isPending || !postText.trim()} onClick={() => save.mutate({
            module: "sns_post", title: postText.trim(), status: "", date: todayStr(), amount: null,
            data: JSON.stringify({ likes: 0 }),
          }, { onSuccess: () => setPostText("") })}>发布</PrimaryBtn>
        </div>
        {posts.length === 0 ? <div className="mt-3"><Empty text="还没有动态。想到什么先发在这里，回头转选题。" /></div> : (
          <ul className="mt-3 space-y-2">
            {posts.map((p) => {
              const d = recData<SnsData>(p);
              return (
                <li key={p.id} className="rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 py-2.5">
                  <p className="text-sm leading-6">{p.title}</p>
                  <div className="mt-1.5 flex items-center gap-2 text-xs text-[var(--dim)]">
                    <span>{fmtDate(p.date)}</span>
                    <button type="button" aria-label="点赞" className="rounded-full border border-[var(--border)] px-2.5 py-1 text-sm"
                      onClick={() => save.mutate({
                        id: p.id, module: p.module, title: p.title, status: p.status, date: p.date, amount: null,
                        data: JSON.stringify({ likes: (d.likes ?? 0) + 1 }),
                      })}>♥ {d.likes ?? 0}</button>
                    <GhostBtn danger onClick={() => del.mutate(p.id)}>删除</GhostBtn>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
        <ErrText error={del.error} />
      </section>
    </div>
  );
}

/* ---------------- 20 播客工作室 ---------------- */

const PODCAST_STAGES = ["选题", "调研", "脚本"];
const AUDIO_STATES = ["未录制", "录制中", "剪辑中", "已发布"];
interface PodcastData { notes?: string; script?: string; audioStatus?: string }

export function PodcastView({ data }: { data: Data }) {
  const [title, setTitle] = useState("");
  const [editingId, setEditingId] = useState<number | null>(null);
  const [draft, setDraft] = useState({ notes: "", script: "", audioStatus: "未录制" });
  const save = useSaveRecord(() => setTitle(""));
  const update = useSaveRecord(() => setEditingId(null));
  const del = useDeleteRecord();
  const items = moduleRecords(data, "podcast");

  const move = (r: (typeof items)[number], stage: string) =>
    update.mutate({ id: r.id, module: r.module, title: r.title, status: stage, date: r.date, amount: null, data: r.data });

  return (
    <div className="space-y-5">
      <section>
        <SectionTitle>播客工作室</SectionTitle>
        <div className="flex gap-2">
          <input aria-label="播客选题" className="field flex-1" value={title}
            onChange={(e) => setTitle(e.target.value)} placeholder="新一期选题" />
          <PrimaryBtn disabled={save.isPending || !title.trim()} onClick={() => save.mutate({
            module: "podcast", title: title.trim(), status: "选题", date: todayStr(), amount: null,
            data: JSON.stringify({ notes: "", script: "", audioStatus: "未录制" }),
          })}>加入选题栏</PrimaryBtn>
        </div>
        <ErrText error={save.error} />
      </section>
      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        {PODCAST_STAGES.map((stage) => (
          <section key={stage}>
            <h3 className="font-serif-cn mb-2 border-b-2 border-[var(--ink)] pb-1 font-bold">
              {stage} <span className="text-sm font-normal text-[var(--dim)]">{items.filter((i) => i.status === stage).length}</span>
            </h3>
            <ul className="space-y-2">
              {items.filter((i) => i.status === stage).map((r) => {
                const d = recData<PodcastData>(r);
                const nextStage = PODCAST_STAGES[PODCAST_STAGES.indexOf(stage) + 1];
                return (
                  <li key={r.id} className="rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 py-2.5">
                    <p className="text-sm font-semibold leading-5">{r.title}</p>
                    <p className="mt-1"><Chip tone={d.audioStatus === "已发布" ? "teal" : "dim"}>音频：{d.audioStatus ?? "未录制"}</Chip></p>
                    {d.notes && <p className="mt-1 line-clamp-2 text-sm text-[var(--dim)]">{d.notes}</p>}
                    {editingId === r.id ? (
                      <div className="mt-2 space-y-2">
                        <textarea aria-label="调研笔记" className="field" rows={3} value={draft.notes}
                          onChange={(e) => setDraft({ ...draft, notes: e.target.value })} placeholder="调研笔记 / 资料链接" />
                        <textarea aria-label="播客脚本" className="field" rows={4} value={draft.script}
                          onChange={(e) => setDraft({ ...draft, script: e.target.value })} placeholder="脚本 / 提纲" />
                        <select aria-label="音频状态" className="field" value={draft.audioStatus}
                          onChange={(e) => setDraft({ ...draft, audioStatus: e.target.value })}>
                          {AUDIO_STATES.map((s) => <option key={s} value={s}>{s}</option>)}
                        </select>
                        <div className="flex gap-2">
                          <PrimaryBtn disabled={update.isPending} onClick={() => update.mutate({
                            id: r.id, module: r.module, title: r.title, status: r.status, date: r.date, amount: null,
                            data: JSON.stringify(draft),
                          })}>保存</PrimaryBtn>
                          <GhostBtn onClick={() => setEditingId(null)}>取消</GhostBtn>
                        </div>
                      </div>
                    ) : (
                      <div className="mt-2 flex flex-wrap gap-2">
                        {nextStage && <PrimaryBtn onClick={() => move(r, nextStage)}>→ {nextStage}</PrimaryBtn>}
                        <GhostBtn onClick={() => {
                          setEditingId(r.id);
                          setDraft({ notes: d.notes ?? "", script: d.script ?? "", audioStatus: d.audioStatus ?? "未录制" });
                        }}>编辑</GhostBtn>
                        {d.script && <CopyBtn text={d.script} label="复制脚本" />}
                        <GhostBtn danger onClick={() => del.mutate(r.id)}>删除</GhostBtn>
                      </div>
                    )}
                  </li>
                );
              })}
              {items.filter((i) => i.status === stage).length === 0 && (
                <li className="rounded-lg border border-dashed border-[var(--border)] px-3 py-4 text-center text-sm text-[var(--dim)]">空</li>
              )}
            </ul>
          </section>
        ))}
      </div>
      <ErrText error={update.error || del.error} />
    </div>
  );
}

/* ---------------- 21 折扣猎手 + 订阅管理 ---------------- */

interface DealData { targetPrice?: string; url?: string; platform?: string }
interface SubData { cycle?: string; platform?: string; note?: string }

export function DealsView({ data }: { data: Data }) {
  const [deal, setDeal] = useState({ name: "", price: "", target: "", platform: "", url: "" });
  const [sub, setSub] = useState({ name: "", price: "", cycle: "每月", renewal: "", platform: "" });
  const saveDeal = useSaveRecord(() => setDeal({ name: "", price: "", target: "", platform: "", url: "" }));
  const saveSub = useSaveRecord(() => setSub({ name: "", price: "", cycle: "每月", renewal: "", platform: "" }));
  const del = useDeleteRecord();
  const deals = moduleRecords(data, "deal");
  const subs = [...moduleRecords(data, "subscription")].sort((a, b) => (a.date || "9999").localeCompare(b.date || "9999"));
  const monthlyTotal = subs.reduce((s, r) => {
    const cycle = recData<SubData>(r).cycle;
    const price = r.amount ?? 0;
    return s + (cycle === "每年" ? price / 12 : cycle === "每季" ? price / 3 : price);
  }, 0);
  const renewing = subs.filter((r) => { const d = daysUntil(r.date); return d != null && d <= 7; });

  return (
    <div className="space-y-7">
      <section>
        <SectionTitle>折扣猎手 · 蹲价清单</SectionTitle>
        <div className="grid grid-cols-2 gap-2 rounded-lg border border-[var(--border)] bg-[var(--surface)] p-3 sm:grid-cols-3">
          <input aria-label="商品名" className="field" value={deal.name}
            onChange={(e) => setDeal({ ...deal, name: e.target.value })} placeholder="商品（必填）" />
          <input aria-label="现价" type="number" min={0} step="0.01" className="field" value={deal.price}
            onChange={(e) => setDeal({ ...deal, price: e.target.value })} placeholder="现价 ¥（手动更新）" />
          <input aria-label="目标价" type="number" min={0} step="0.01" className="field" value={deal.target}
            onChange={(e) => setDeal({ ...deal, target: e.target.value })} placeholder="目标价 ¥" />
          <input aria-label="平台" className="field" value={deal.platform}
            onChange={(e) => setDeal({ ...deal, platform: e.target.value })} placeholder="平台" />
          <input aria-label="商品链接" className="field" value={deal.url}
            onChange={(e) => setDeal({ ...deal, url: e.target.value })} placeholder="链接" />
          <div className="flex items-center">
            <PrimaryBtn disabled={saveDeal.isPending || !deal.name.trim()} onClick={() => saveDeal.mutate({
              module: "deal", title: deal.name.trim(), status: "蹲价中", date: todayStr(),
              amount: deal.price ? Number(deal.price) : null,
              data: JSON.stringify({ targetPrice: deal.target, platform: deal.platform, url: deal.url }),
            })}>加入蹲价</PrimaryBtn>
          </div>
          <ErrText error={saveDeal.error} />
        </div>
        {deals.length === 0 ? <div className="mt-3"><Empty text="还没有蹲价商品。想买的东西先记下来，降到目标价再出手。" /></div> : (
          <ul className="mt-3 space-y-2">
            {deals.map((r) => {
              const d = recData<DealData>(r);
              const target = d.targetPrice ? Number(d.targetPrice) : null;
              const hit = target != null && r.amount != null && r.amount <= target;
              return (
                <li key={r.id} className={`rounded-lg border px-3 py-2.5 ${hit ? "border-[var(--teal)]" : "border-[var(--border)]"} bg-[var(--surface)]`}>
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="flex-1 text-sm font-semibold">{r.title}</p>
                    {hit && <Chip tone="teal">已到目标价</Chip>}
                    <span className="tabular-nums text-sm">
                      现价 ¥{r.amount ?? "—"}{target != null && <span className="text-[var(--dim)]"> / 目标 ¥{target}</span>}
                    </span>
                  </div>
                  <p className="text-xs text-[var(--dim)]">{[d.platform, `更新于 ${fmtDate(r.date)}`].filter(Boolean).join(" · ")}</p>
                  <div className="mt-1.5 flex gap-2">
                    {d.url && <a className="text-sm text-[var(--accent)] underline" href={d.url} target="_blank" rel="noreferrer">去看看 ↗</a>}
                    <GhostBtn danger onClick={() => del.mutate(r.id)}>删除</GhostBtn>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <section>
        <SectionTitle>订阅管理</SectionTitle>
        <p className="text-sm text-[var(--dim)]">
          折算月均支出 <strong className="text-[var(--accent)]">¥{monthlyTotal.toFixed(2)}</strong>
          {renewing.length > 0 && <span className="text-[var(--accent)]"> · {renewing.length} 个订阅 7 天内续费</span>}
        </p>
        <div className="mt-3 grid grid-cols-2 gap-2 rounded-lg border border-[var(--border)] bg-[var(--surface)] p-3 sm:grid-cols-3">
          <input aria-label="订阅名称" className="field" value={sub.name}
            onChange={(e) => setSub({ ...sub, name: e.target.value })} placeholder="订阅名（必填）" />
          <input aria-label="订阅价格" type="number" min={0} step="0.01" className="field" value={sub.price}
            onChange={(e) => setSub({ ...sub, price: e.target.value })} placeholder="价格 ¥" />
          <select aria-label="计费周期" className="field" value={sub.cycle}
            onChange={(e) => setSub({ ...sub, cycle: e.target.value })}>
            {["每月", "每季", "每年"].map((c) => <option key={c} value={c}>{c}</option>)}
          </select>
          <label className="block">
            <span className="mb-1 block text-xs text-[var(--dim)]">下次续费日</span>
            <input aria-label="下次续费日" type="date" className="field" value={sub.renewal}
              onChange={(e) => setSub({ ...sub, renewal: e.target.value })} />
          </label>
          <input aria-label="订阅平台" className="field" value={sub.platform}
            onChange={(e) => setSub({ ...sub, platform: e.target.value })} placeholder="平台" />
          <div className="flex items-end">
            <PrimaryBtn disabled={saveSub.isPending || !sub.name.trim()} onClick={() => saveSub.mutate({
              module: "subscription", title: sub.name.trim(), status: "订阅中", date: sub.renewal,
              amount: sub.price ? Number(sub.price) : null,
              data: JSON.stringify({ cycle: sub.cycle, platform: sub.platform }),
            })}>登记订阅</PrimaryBtn>
          </div>
          <ErrText error={saveSub.error} />
        </div>
        {subs.length === 0 ? <div className="mt-3"><Empty text="还没有订阅登记。会员、云服务、工具订阅都记进来防自动续费。" /></div> : (
          <ul className="mt-3 divide-y divide-[var(--border)] rounded-lg border border-[var(--border)] bg-[var(--surface)]">
            {subs.map((r) => {
              const d = recData<SubData>(r);
              return (
                <li key={r.id} className="flex flex-wrap items-center gap-2 px-3 py-2.5 text-sm">
                  <div className="flex-1">
                    <p className="font-semibold">{r.title} <span className="font-normal text-[var(--dim)]">{d.platform}</span></p>
                    <p className="text-xs text-[var(--dim)]">{d.cycle} · 续费 {r.date ? fmtDate(r.date) : "未填"}</p>
                  </div>
                  <ExpiryChip date={r.date} />
                  <span className="tabular-nums font-semibold">¥{r.amount ?? "—"}</span>
                  <GhostBtn danger onClick={() => del.mutate(r.id)}>删除</GhostBtn>
                </li>
              );
            })}
          </ul>
        )}
        <ErrText error={del.error} />
      </section>
    </div>
  );
}

/* ---------------- 22 Charm 小应用区 ---------------- */

export function CharmView({ data }: { data: Data }) {
  const [seconds, setSeconds] = useState(25 * 60);
  const [running, setRunning] = useState(false);
  const [drawn, setDrawn] = useState("");
  const [dice, setDice] = useState("");
  const [text, setText] = useState("");
  useEffect(() => {
    if (!running) return;
    const t = setInterval(() => setSeconds((s) => {
      if (s <= 1) { setRunning(false); return 0; }
      return s - 1;
    }), 1000);
    return () => clearInterval(t);
  }, [running]);
  const pool = [
    ...data.topics.filter((t) => t.status === "待做").map((t) => t.title),
    ...data.radar.filter((r) => r.status === "待筛选").map((r) => r.title),
  ];
  const mm = String(Math.floor(seconds / 60)).padStart(2, "0");
  const ss = String(seconds % 60).padStart(2, "0");
  return (
    <div className="space-y-6">
      <section>
        <SectionTitle>Charm 小应用区</SectionTitle>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4 text-center">
            <p className="text-sm font-semibold">番茄钟</p>
            <p className="font-serif-cn my-2 text-5xl font-black tabular-nums">{mm}:{ss}</p>
            <div className="flex justify-center gap-2">
              <PrimaryBtn onClick={() => setRunning(!running)}>{running ? "暂停" : "开始"}</PrimaryBtn>
              <GhostBtn onClick={() => { setRunning(false); setSeconds(25 * 60); }}>25 分钟</GhostBtn>
              <GhostBtn onClick={() => { setRunning(false); setSeconds(5 * 60); }}>休息 5 分</GhostBtn>
            </div>
          </div>
          <div className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4">
            <p className="text-sm font-semibold">选题抽签</p>
            <p className="mt-2 min-h-10 text-sm leading-6">
              {drawn || (pool.length ? `池子里有 ${pool.length} 条待做选题/雷达，抽一条开工。` : "池子空着，先去雷达收集或加选题。")}
            </p>
            <PrimaryBtn disabled={!pool.length} onClick={() => setDrawn(pool[Math.floor(Math.random() * pool.length)] ?? "")}>
              抽一条
            </PrimaryBtn>
          </div>
          <div className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4">
            <p className="text-sm font-semibold">决策骰子</p>
            <p className="font-serif-cn my-2 text-3xl font-black">{dice || "?"}</p>
            <div className="flex gap-2">
              <GhostBtn onClick={() => setDice(String(1 + Math.floor(Math.random() * 6)))}>掷骰子</GhostBtn>
              <GhostBtn onClick={() => setDice(Math.random() < 0.5 ? "正面" : "反面")}>抛硬币</GhostBtn>
            </div>
          </div>
          <div className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4">
            <p className="text-sm font-semibold">字数统计</p>
            <textarea aria-label="字数统计文本" className="field mt-2" rows={3} value={text}
              onChange={(e) => setText(e.target.value)} placeholder="粘贴文案数一数" />
            <p className="mt-1 text-sm text-[var(--dim)]">
              共 {text.length} 字 · 去空格 {text.replace(/\s/g, "").length} 字 · 约读 {(text.replace(/\s/g, "").length / 240).toFixed(1)} 分钟
            </p>
          </div>
        </div>
      </section>
    </div>
  );
}

/* ---------------- 23 异步任务队列 ---------------- */

interface JobData { type?: string; note?: string; startedAt?: string; result?: string }

export function JobsView({ data }: { data: Data }) {
  const [form, setForm] = useState({ title: "", type: "生成", note: "" });
  const save = useSaveRecord(() => setForm({ title: "", type: "生成", note: "" }));
  const update = useSaveRecord();
  const del = useDeleteRecord();
  const jobs = moduleRecords(data, "job");
  const setStatus = (r: (typeof jobs)[number], status: string) => {
    const d = recData<JobData>(r);
    update.mutate({
      id: r.id, module: r.module, title: r.title, status, date: r.date, amount: null,
      data: JSON.stringify({ ...d, startedAt: status === "进行中" ? new Date().toISOString() : d.startedAt }),
    });
  };
  return (
    <div className="space-y-5">
      <section>
        <SectionTitle>异步任务队列</SectionTitle>
        <p className="text-sm leading-6 text-[var(--dim)]">
          生成/抓取类任务先入队、状态落库，防转圈卡住：进行中超过 30 分钟会提示超时；
          失败不自动重试，由你确认后手动重新入队。
        </p>
        <div className="mt-3 flex flex-wrap gap-2 rounded-lg border border-[var(--border)] bg-[var(--surface)] p-3">
          <select aria-label="任务类型" className="field w-28" value={form.type}
            onChange={(e) => setForm({ ...form, type: e.target.value })}>
            {["生成", "抓取", "导出", "其他"].map((t) => <option key={t} value={t}>{t}</option>)}
          </select>
          <input aria-label="任务名称" className="field min-w-44 flex-1" value={form.title}
            onChange={(e) => setForm({ ...form, title: e.target.value })} placeholder="任务名称（必填）" />
          <input aria-label="任务备注" className="field min-w-36 flex-1" value={form.note}
            onChange={(e) => setForm({ ...form, note: e.target.value })} placeholder="备注" />
          <PrimaryBtn disabled={save.isPending || !form.title.trim()} onClick={() => save.mutate({
            module: "job", title: form.title.trim(), status: "待处理", date: todayStr(), amount: null,
            data: JSON.stringify({ type: form.type, note: form.note }),
          })}>入队</PrimaryBtn>
          <ErrText error={save.error} />
        </div>
      </section>
      <section>
        {jobs.length === 0 ? <Empty text="队列空着。长任务先入队再执行，状态一目了然。" /> : (
          <ul className="space-y-2">
            {jobs.map((r) => {
              const d = recData<JobData>(r);
              const runningMins = r.status === "进行中" && d.startedAt
                ? Math.floor((Date.now() - new Date(d.startedAt).getTime()) / 60000) : null;
              const overtime = runningMins != null && runningMins >= 30;
              return (
                <li key={r.id} className={`rounded-lg border px-3 py-2.5 ${overtime ? "border-[var(--danger)]" : "border-[var(--border)]"} bg-[var(--surface)]`}>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <Chip tone="teal">{d.type ?? "任务"}</Chip>
                    <Chip tone={r.status === "失败" ? "danger" : r.status === "已完成" ? "teal" : r.status === "进行中" ? "accent" : "dim"}>
                      {r.status}
                    </Chip>
                    {runningMins != null && <span className="text-xs text-[var(--dim)]">已运行 {runningMins} 分钟</span>}
                    {overtime && <span className="text-xs font-medium text-[var(--danger)]">疑似超时，检查后手动处理</span>}
                  </div>
                  <p className="mt-1.5 text-sm font-semibold">{r.title}</p>
                  {d.note && <p className="text-sm text-[var(--dim)]">{d.note}</p>}
                  <div className="mt-2 flex flex-wrap gap-2">
                    {r.status === "待处理" && <PrimaryBtn onClick={() => setStatus(r, "进行中")}>开始执行</PrimaryBtn>}
                    {r.status === "进行中" && (
                      <>
                        <PrimaryBtn onClick={() => setStatus(r, "已完成")}>标记完成</PrimaryBtn>
                        <GhostBtn danger onClick={() => setStatus(r, "失败")}>标记失败</GhostBtn>
                      </>
                    )}
                    {r.status === "失败" && <GhostBtn onClick={() => setStatus(r, "待处理")}>手动重新入队</GhostBtn>}
                    <GhostBtn danger onClick={() => del.mutate(r.id)}>删除</GhostBtn>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
        <ErrText error={update.error || del.error} />
      </section>
    </div>
  );
}

/* ---------------- 24 虚拟剧组 ---------------- */

const CREW_ROLES = [
  { role: "导演", duty: "定调、拆五要素、审标准提示词", deliverable: "分镜表 + 审核结论" },
  { role: "编剧", duty: "钩子、脚本、口播与字幕", deliverable: "脚本定稿" },
  { role: "摄影", duty: "镜头与运镜、画幅与参考图一致性", deliverable: "运镜清单" },
  { role: "美术", duty: "场景、服装、光影与色调", deliverable: "视觉参考板" },
  { role: "特效", duty: "转场、合成、生成参数", deliverable: "特效镜头清单" },
  { role: "声音", duty: "配音、配乐、音效与混音", deliverable: "音频轨" },
];
const QUALITY_GATES = [
  "五要素拆解完整（镜头/主体/场景/光影/风格）",
  "标准提示词已拼好并待审核",
  "参考图人物外观完整保留、未缩写",
  "画幅确认（默认 16:9）",
  "创作者已审核标准提示词并确认生成",
  "成片任务单已导出留档",
];
interface CrewData { owner?: string; status?: string }

export function CrewView({ data, go }: { data: Data; go: (t: TabId) => void }) {
  const save = useSaveRecord();
  const crew = moduleRecords(data, "crew");
  const gates = moduleRecords(data, "crew_gate");
  const gateDone = (label: string) => gates.find((g) => g.title === label)?.status === "已通过";
  const passed = QUALITY_GATES.filter(gateDone).length;

  const setRole = (role: string, patch: CrewData) => {
    const existing = crew.find((c) => c.title === role);
    const current = existing ? recData<CrewData>(existing) : {};
    save.mutate({
      id: existing?.id, module: "crew", title: role, status: patch.status ?? current.status ?? "待命",
      date: todayStr(), amount: null,
      data: JSON.stringify({ ...current, ...patch }),
    });
  };
  const toggleGate = (label: string) => {
    const existing = gates.find((g) => g.title === label);
    save.mutate({
      id: existing?.id, module: "crew_gate", title: label,
      status: gateDone(label) ? "未通过" : "已通过",
      date: todayStr(), amount: null, data: "{}",
    });
  };

  return (
    <div className="space-y-6">
      <section>
        <SectionTitle extra={<GhostBtn onClick={() => go("video")}>去策划台 →</GhostBtn>}>虚拟剧组</SectionTitle>
        <p className="text-sm leading-6 text-[var(--dim)]">
          六角色分工与五要素流程衔接：导演拆解审核、摄影管运镜、美术管光影色调，
          全部过质量门、审核确认后再复制到你常用的生成工具。
        </p>
        <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
          {CREW_ROLES.map(({ role, duty, deliverable }) => {
            const rec = crew.find((c) => c.title === role);
            const d = rec ? recData<CrewData>(rec) : {};
            return (
              <div key={role} className="rounded-lg border border-[var(--border)] bg-[var(--surface)] p-3">
                <div className="flex items-center justify-between">
                  <p className="font-serif-cn text-base font-bold">{role}</p>
                  <select aria-label={`${role}状态`} className="field w-28" value={d.status ?? rec?.status ?? "待命"}
                    onChange={(e) => setRole(role, { status: e.target.value })}>
                    {["待命", "工作中", "已交付"].map((s) => <option key={s} value={s}>{s}</option>)}
                  </select>
                </div>
                <p className="mt-1 text-sm text-[var(--dim)]">{duty}</p>
                <p className="text-sm text-[var(--dim)]">交付物：{deliverable}</p>
                <input aria-label={`${role}负责人`} className="field mt-2" defaultValue={d.owner ?? ""}
                  placeholder="负责人（人或模型名）"
                  onBlur={(e) => { if (e.target.value !== (d.owner ?? "")) setRole(role, { owner: e.target.value }); }} />
              </div>
            );
          })}
        </div>
        <ErrText error={save.error} />
      </section>
      <section>
        <SectionTitle extra={<Chip tone={passed === QUALITY_GATES.length ? "teal" : "accent"}>{passed}/{QUALITY_GATES.length} 已通过</Chip>}>
          质量检查门
        </SectionTitle>
        <ul className="space-y-1.5">
          {QUALITY_GATES.map((label) => (
            <li key={label}>
              <label className="flex cursor-pointer items-center gap-3 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 py-2.5 text-sm">
                <input type="checkbox" className="h-5 w-5 accent-[var(--teal)]"
                  checked={gateDone(label)} onChange={() => toggleGate(label)} />
                <span className={gateDone(label) ? "text-[var(--dim)] line-through" : ""}>{label}</span>
              </label>
            </li>
          ))}
        </ul>
        {passed === QUALITY_GATES.length && (
          <p className="mt-3 rounded-lg border border-[var(--teal)] px-3 py-2 text-sm text-[var(--teal)]">
            全部质量门已通过，可以复制标准提示词去生成了。
          </p>
        )}
      </section>
    </div>
  );
}

export { Labeled };
