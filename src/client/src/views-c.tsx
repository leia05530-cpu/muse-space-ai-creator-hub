import { useMemo, useState } from "react";
import { api } from "./api";
import {
Chip, CopyBtn, EditorCard, Empty, ErrText, ExpiryChip, GhostBtn, Labeled,
PrimaryBtn, SectionTitle, daysUntil, fmtDate, fmtNum, moduleRecords,
recData, todayStr, useAct,
type Data, type Rec, type TabId,
} from "./lib";

export function useSaveRecord(onDone?: () => void) {
  return useAct((args: Parameters<typeof api.saveRecord>[0]) => api.saveRecord(args), onDone);
}
export function useDeleteRecord() {
  return useAct((id: number) => api.deleteRecord({ id }));
}

/* ---------------- 11 免费福利雷达 ---------------- */

interface BenefitData { url?: string; source?: string; note?: string; platform?: string; type?: string; value?: string }

export function BenefitsView({ data }: { data: Data }) {
  const [view, setView] = useState<"card" | "table">("card");
  const [linkUrl, setLinkUrl] = useState("");
  const [msg, setMsg] = useState("");
  const [form, setForm] = useState({ title: "", platform: "", type: "免费Token", value: "", expiry: "", url: "", note: "" });
  const importLink = useAct(
    (u: string) => api.importLink({ url: u, target: "benefit" }),
    (res) => { setLinkUrl(""); setMsg(res.fetched ? `已生成草稿：${res.title}，补上到期日与额度。` : "没抓到标题，已按链接生成草稿。"); },
  );
  const save = useSaveRecord(() => setForm({ title: "", platform: "", type: "免费Token", value: "", expiry: "", url: "", note: "" }));
  const update = useSaveRecord();
  const del = useDeleteRecord();
  const items = moduleRecords(data, "benefit");
  const sorted = [...items].sort((a, b) => (a.date || "9999").localeCompare(b.date || "9999"));
  const expiring = items.filter((r) => {
    const d = daysUntil(r.date);
    return r.status !== "已领取" && d != null && d <= 7;
  });

  const setStatus = (r: Rec, status: string) =>
    update.mutate({ id: r.id, module: r.module, title: r.title, status, date: r.date, amount: r.amount, data: r.data });

  return (
    <div className="space-y-5">
      <section>
        <SectionTitle extra={
          <span className="flex gap-1.5">
            {(["card", "table"] as const).map((v) => (
              <button key={v} type="button" aria-pressed={view === v} onClick={() => setView(v)}
                className={`rounded-full px-3 py-1 text-xs font-medium ${view === v ? "bg-[var(--ink)] text-[var(--bg)]" : "border border-[var(--border)] text-[var(--dim)]"}`}>
                {v === "card" ? "卡片" : "表格"}
              </button>
            ))}
          </span>
        }>免费福利雷达</SectionTitle>
        <p className="text-sm leading-6 text-[var(--dim)]">
          登记你决定要领的免费福利并盯到期：大模型免费 Token、AI 会员、云服务器、GPU 额度、邀请奖励、内测资格等。
          数据手动录入或粘贴链接生成草稿，只存你自己的空间。
        </p>
        {expiring.length > 0 && (
          <p className="mt-2 rounded-lg border border-[var(--accent)] px-3 py-2 text-sm text-[var(--accent)]">
            到期预警：{expiring.map((r) => `《${r.title}》${daysUntil(r.date) === 0 ? "今天到期" : `${daysUntil(r.date)} 天后到期`}`).join("；")}
          </p>
        )}
        <div className="mt-3 space-y-2 rounded-lg border border-[var(--border)] bg-[var(--surface)] p-3">
          <div className="flex gap-2">
            <input aria-label="粘贴福利链接生成草稿" className="field flex-1" value={linkUrl}
              onChange={(e) => setLinkUrl(e.target.value)} placeholder="粘贴福利活动链接，自动生成草稿" />
            <PrimaryBtn disabled={importLink.isPending || !linkUrl.trim()} onClick={() => importLink.mutate(linkUrl.trim())}>
              {importLink.isPending ? "抓取中…" : "生成草稿"}
            </PrimaryBtn>
          </div>
          {msg && <p className="text-sm text-[var(--teal)]">{msg}</p>}
          <ErrText error={importLink.error} />
          <details>
            <summary className="cursor-pointer text-sm text-[var(--dim)]">手动登记福利</summary>
            <div className="mt-2 grid grid-cols-2 gap-2">
              <input aria-label="福利名称" className="field col-span-2" value={form.title}
                onChange={(e) => setForm({ ...form, title: e.target.value })} placeholder="福利名称（必填）" />
              <input aria-label="平台" className="field" value={form.platform}
                onChange={(e) => setForm({ ...form, platform: e.target.value })} placeholder="平台" />
              <select aria-label="福利类型" className="field" value={form.type}
                onChange={(e) => setForm({ ...form, type: e.target.value })}>
                {["免费Token", "AI会员", "云服务器", "GPU额度", "邀请奖励", "限时活动", "内测资格", "其他"].map((t) => <option key={t} value={t}>{t}</option>)}
              </select>
              <input aria-label="额度或价值" className="field" value={form.value}
                onChange={(e) => setForm({ ...form, value: e.target.value })} placeholder="额度/价值，如 100万Token" />
              <label className="block">
                <span className="mb-1 block text-xs text-[var(--dim)]">到期日</span>
                <input aria-label="到期日" type="date" className="field" value={form.expiry}
                  onChange={(e) => setForm({ ...form, expiry: e.target.value })} />
              </label>
              <input aria-label="领取链接" className="field col-span-2" value={form.url}
                onChange={(e) => setForm({ ...form, url: e.target.value })} placeholder="领取链接" />
            </div>
            <div className="mt-2">
              <PrimaryBtn disabled={save.isPending || !form.title.trim()} onClick={() => save.mutate({
                module: "benefit", title: form.title.trim(), status: "待领取", date: form.expiry, amount: null,
                data: JSON.stringify({ platform: form.platform, type: form.type, value: form.value, url: form.url, note: form.note }),
              })}>登记福利</PrimaryBtn>
              <ErrText error={save.error} />
            </div>
          </details>
        </div>
      </section>
      <section>
        {sorted.length === 0 ? <Empty text="还没有登记福利。看到值得领的活动，粘贴链接或手动登记到这里盯到期。示例：某模型免费 Token，5 天后到期。" /> :
          view === "card" ? (
            <ul className="space-y-2">
              {sorted.map((r) => {
                const d = recData<BenefitData>(r);
                return (
                  <li key={r.id} className="rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 py-2.5">
                    <div className="flex flex-wrap items-center gap-1.5">
                      {d.type && <Chip tone="teal">{d.type}</Chip>}
                      <Chip tone={r.status === "已领取" ? "teal" : "accent"}>{r.status || "待领取"}</Chip>
                      <ExpiryChip date={r.date} />
                      {d.platform && <span className="text-xs text-[var(--dim)]">{d.platform}</span>}
                    </div>
                    <p className="mt-1.5 text-sm font-semibold leading-5">{r.title}</p>
                    <p className="mt-0.5 text-sm text-[var(--dim)]">
                      {[d.value, r.date && `到期 ${fmtDate(r.date)}`].filter(Boolean).join(" · ")}
                    </p>
                    {d.note && <p className="mt-1 line-clamp-2 text-sm text-[var(--dim)]">{d.note}</p>}
                    <div className="mt-2 flex flex-wrap gap-2">
                      {r.status !== "已领取"
                        ? <PrimaryBtn onClick={() => setStatus(r, "已领取")}>标记已领取</PrimaryBtn>
                        : <GhostBtn onClick={() => setStatus(r, "待领取")}>恢复待领取</GhostBtn>}
                      {d.url && <a className="self-center text-sm text-[var(--accent)] underline" href={d.url} target="_blank" rel="noreferrer">领取链接 ↗</a>}
                      <GhostBtn danger onClick={() => del.mutate(r.id)}>删除</GhostBtn>
                    </div>
                  </li>
                );
              })}
            </ul>
          ) : (
            <div className="overflow-x-auto rounded-lg border border-[var(--border)]">
              <table className="w-full min-w-[560px] text-left text-sm">
                <thead className="bg-[var(--surface2)]">
                  <tr>{["福利", "平台", "类型", "额度", "到期", "状态", ""].map((h) => <th key={h} className="px-3 py-2 font-medium">{h}</th>)}</tr>
                </thead>
                <tbody>
                  {sorted.map((r) => {
                    const d = recData<BenefitData>(r);
                    return (
                      <tr key={r.id} className="border-t border-[var(--border)]">
                        <td className="px-3 py-2 font-medium">{r.title}</td>
                        <td className="px-3 py-2">{d.platform || "—"}</td>
                        <td className="px-3 py-2">{d.type || "—"}</td>
                        <td className="px-3 py-2">{d.value || "—"}</td>
                        <td className="px-3 py-2">{r.date ? fmtDate(r.date) : "—"}</td>
                        <td className="px-3 py-2">{r.status}</td>
                        <td className="px-3 py-2">
                          <button type="button" className="text-[var(--danger)]" onClick={() => del.mutate(r.id)}>删除</button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        <ErrText error={update.error || del.error} />
      </section>
    </div>
  );
}

/* ---------------- 12 AI 团队群聊控制台 ---------------- */

const TEAM_MEMBERS = ["Gemini", "ChatGPT", "DeepSeek", "豆包", "Fal", "MiniMax", "Codex"];
interface TeamTaskData { member?: string; prompt?: string; result?: string; cost?: string }
interface CompareData { prompt?: string; results?: Record<string, string> }

export function TeamView({ data }: { data: Data }) {
  const [form, setForm] = useState({ member: "ChatGPT", title: "", prompt: "", result: "", cost: "" });
  const [comparePrompt, setComparePrompt] = useState("");
  const [compareForm, setCompareForm] = useState({ member: "Gemini", text: "" });
  const save = useSaveRecord(() => setForm({ member: "ChatGPT", title: "", prompt: "", result: "", cost: "" }));
  const saveCompare = useSaveRecord();
  const del = useDeleteRecord();
  const tasks = moduleRecords(data, "team_task");
  const compares = moduleRecords(data, "team_compare");
  const totalCost = tasks.reduce((s, r) => s + (r.amount ?? 0), 0);

  return (
    <div className="space-y-6">
      <section>
        <SectionTitle>AI 团队控制台</SectionTitle>
        <p className="text-sm leading-6 text-[var(--dim)]">
          多模型任务卡记账与成果归档：你在各模型处跑完，把提示词与成果原文粘贴回来统一管理。
          本空间不内置、不保存任何 API Key；成员一律「待连接」。
        </p>
        <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
          {TEAM_MEMBERS.map((m) => {
            const mine = tasks.filter((t) => recData<TeamTaskData>(t).member === m);
            return (
              <div key={m} className="rounded-lg border border-[var(--border)] bg-[var(--surface)] p-3">
                <p className="font-serif-cn font-bold">{m}</p>
                <p className="mt-1"><Chip tone="accent">待连接</Chip></p>
                <p className="mt-1 text-xs text-[var(--dim)]">任务 {mine.length} · 记账 ¥{mine.reduce((s, r) => s + (r.amount ?? 0), 0).toFixed(2)}</p>
              </div>
            );
          })}
          <div className="rounded-lg border-2 border-[var(--ink)] bg-[var(--surface)] p-3">
            <p className="font-serif-cn font-bold">总记账</p>
            <p className="font-serif-cn mt-1 text-xl font-black text-[var(--accent)]">¥{totalCost.toFixed(2)}</p>
            <p className="text-xs text-[var(--dim)]">{tasks.length} 张任务卡</p>
          </div>
        </div>
        <details className="mt-3 rounded-lg border border-[var(--border)] bg-[var(--surface)] p-3">
          <summary className="cursor-pointer text-sm font-medium">安全连接说明（需要接入时看）</summary>
          <ul className="mt-2 list-disc space-y-1 pl-5 text-sm leading-6 text-[var(--dim)]">
            <li>不要把 API Key 粘贴到本空间任何输入框，也不要写进代码或聊天记录。</li>
            <li>真要接入时，走 Muse 的安全连接流程（连接器/保险库）单独授权，并给每个模型设额度上限。</li>
            <li>在此之前，用任务卡手动记账：提示词、成果原文、花费都留档可查。</li>
          </ul>
        </details>
      </section>

      <section>
        <SectionTitle>新建任务卡</SectionTitle>
        <div className="grid grid-cols-1 gap-2 rounded-lg border border-[var(--border)] bg-[var(--surface)] p-3 sm:grid-cols-2">
          <select aria-label="执行成员" className="field" value={form.member}
            onChange={(e) => setForm({ ...form, member: e.target.value })}>
            {TEAM_MEMBERS.map((m) => <option key={m} value={m}>{m}</option>)}
          </select>
          <input aria-label="任务标题" className="field" value={form.title}
            onChange={(e) => setForm({ ...form, title: e.target.value })} placeholder="任务标题（必填）" />
          <textarea aria-label="提示词原文" className="field sm:col-span-2" rows={2} value={form.prompt}
            onChange={(e) => setForm({ ...form, prompt: e.target.value })} placeholder="发给模型的提示词原文" />
          <textarea aria-label="成果原文" className="field sm:col-span-2" rows={3} value={form.result}
            onChange={(e) => setForm({ ...form, result: e.target.value })} placeholder="模型返回的成果原文（粘贴）" />
          <input aria-label="花费元" type="number" min={0} step="0.01" className="field" value={form.cost}
            onChange={(e) => setForm({ ...form, cost: e.target.value })} placeholder="花费 ¥（可选）" />
          <div className="flex items-center">
            <PrimaryBtn disabled={save.isPending || !form.title.trim()} onClick={() => save.mutate({
              module: "team_task", title: form.title.trim(), status: form.result ? "已完成" : "待执行",
              date: todayStr(), amount: form.cost ? Number(form.cost) : null,
              data: JSON.stringify({ member: form.member, prompt: form.prompt, result: form.result }),
            })}>保存任务卡</PrimaryBtn>
          </div>
          <ErrText error={save.error} />
        </div>
        {tasks.length === 0 ? <div className="mt-3"><Empty text="还没有任务卡。跑完一个模型，把成果粘贴回来记账归档。" /></div> : (
          <ul className="mt-3 space-y-2">
            {tasks.map((r) => {
              const d = recData<TeamTaskData>(r);
              return (
                <li key={r.id} className="rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 py-2.5">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <Chip tone="teal">{d.member}</Chip>
                    <Chip>{r.status}</Chip>
                    {r.amount != null && <span className="text-xs text-[var(--dim)]">¥{r.amount.toFixed(2)}</span>}
                    <span className="text-xs text-[var(--dim)]">{fmtDate(r.date)}</span>
                  </div>
                  <p className="mt-1.5 text-sm font-semibold">{r.title}</p>
                  {d.prompt && <p className="mt-1 whitespace-pre-wrap rounded bg-[var(--surface2)] p-2 text-xs leading-5">提示词：{d.prompt}</p>}
                  {d.result && <p className="mt-1 max-h-40 overflow-auto whitespace-pre-wrap text-sm leading-6">{d.result}</p>}
                  <div className="mt-2 flex gap-2">
                    {d.result && <CopyBtn text={d.result} label="复制成果" />}
                    <GhostBtn danger onClick={() => del.mutate(r.id)}>删除</GhostBtn>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <section>
        <SectionTitle>同一提示词 · 多模型对比</SectionTitle>
        <div className="space-y-2 rounded-lg border border-[var(--border)] bg-[var(--surface)] p-3">
          <textarea aria-label="对比提示词" className="field" rows={2} value={comparePrompt}
            onChange={(e) => setComparePrompt(e.target.value)} placeholder="要对比的同一条提示词" />
          <PrimaryBtn disabled={saveCompare.isPending || !comparePrompt.trim()} onClick={() => {
            saveCompare.mutate({
              module: "team_compare", title: comparePrompt.trim().slice(0, 80), status: "对比中",
              date: todayStr(), amount: null,
              data: JSON.stringify({ prompt: comparePrompt.trim(), results: {} }),
            }, { onSuccess: () => setComparePrompt("") });
          }}>建对比表</PrimaryBtn>
          <ErrText error={saveCompare.error} />
        </div>
        {compares.map((r) => {
          const d = recData<CompareData>(r);
          const results = d.results ?? {};
          return (
            <div key={r.id} className="mt-3 rounded-lg border border-[var(--border)] bg-[var(--surface)] p-3">
              <p className="text-sm"><strong>提示词：</strong>{d.prompt}</p>
              <div className="mt-2 overflow-x-auto">
                <table className="w-full min-w-[480px] text-left text-sm">
                  <thead className="bg-[var(--surface2)]">
                    <tr><th className="px-3 py-2 font-medium">模型</th><th className="px-3 py-2 font-medium">成果原文</th></tr>
                  </thead>
                  <tbody>
                    {TEAM_MEMBERS.map((m) => (
                      <tr key={m} className="border-t border-[var(--border)] align-top">
                        <td className="whitespace-nowrap px-3 py-2 font-medium">{m}</td>
                        <td className="whitespace-pre-wrap px-3 py-2 text-[var(--dim)]">{results[m] || "未录入"}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <div className="mt-2 flex flex-wrap gap-2">
                <select aria-label="录入成员" className="field w-32" value={compareForm.member}
                  onChange={(e) => setCompareForm({ ...compareForm, member: e.target.value })}>
                  {TEAM_MEMBERS.map((m) => <option key={m} value={m}>{m}</option>)}
                </select>
                <input aria-label="该模型成果" className="field min-w-40 flex-1" value={compareForm.text}
                  onChange={(e) => setCompareForm({ ...compareForm, text: e.target.value })} placeholder="粘贴该模型成果" />
                <PrimaryBtn disabled={!compareForm.text.trim()} onClick={() => {
                  saveCompare.mutate({
                    id: r.id, module: r.module, title: r.title, status: r.status, date: r.date, amount: null,
                    data: JSON.stringify({ prompt: d.prompt, results: { ...results, [compareForm.member]: compareForm.text } }),
                  }, { onSuccess: () => setCompareForm({ ...compareForm, text: "" }) });
                }}>录入</PrimaryBtn>
                <GhostBtn danger onClick={() => del.mutate(r.id)}>删除对比</GhostBtn>
              </div>
            </div>
          );
        })}
        <ErrText error={del.error} />
      </section>
    </div>
  );
}

/* ---------------- 13 文件清单登记（通用版） ---------------- */

export function FilesView({ data }: { data: Data }) {
  const [form, setForm] = useState({ name: "", path: "", note: "" });
  const save = useSaveRecord(() => setForm({ name: "", path: "", note: "" }));
  const del = useDeleteRecord();
  const manual = moduleRecords(data, "file");
  return (
    <div className="space-y-5">
      <section>
        <SectionTitle>文件清单登记</SectionTitle>
        <p className="text-sm leading-6 text-[var(--dim)]">
          登记你自己的工作文件清单（文件名、所在目录、用途备注），方便日后查找；
          这里只记清单、不读取文件内容，也不碰任何记忆或设置文件。文件本体在你自己的文件区打开。
        </p>
        {manual.length === 0 ? (
          <div className="mt-3">
            <Empty text="清单还空着。示例：登记「选题调研清单.md」，目录填「资料/调研」，备注写清用途。" />
          </div>
        ) : (
          <ul className="mt-3 divide-y divide-[var(--border)] rounded-lg border border-[var(--border)] bg-[var(--surface)]">
            {manual.map((r) => {
              const d = recData<{ path?: string; note?: string }>(r);
              return (
                <li key={r.id} className="flex items-start gap-2 px-3 py-2.5">
                  <div className="flex-1">
                    <p className="text-sm font-semibold">{r.title}</p>
                    <p className="text-xs text-[var(--dim)]">{d.path || "未填目录"} · 登记于 {fmtDate(r.date)}</p>
                    {d.note && <p className="mt-0.5 text-sm text-[var(--dim)]">{d.note}</p>}
                  </div>
                  <GhostBtn danger onClick={() => del.mutate(r.id)}>移除登记</GhostBtn>
                </li>
              );
            })}
          </ul>
        )}
        <ErrText error={del.error} />
      </section>
      <section className="rounded-lg border border-[var(--border)] bg-[var(--surface)] p-3">
        <h3 className="mb-2 text-sm font-semibold">登记一个工作文件（只记清单，不读内容）</h3>
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          <input aria-label="文件名" className="field" value={form.name}
            onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="文件名（必填），如 脚本合集.md" />
          <input aria-label="所在目录" className="field" value={form.path}
            onChange={(e) => setForm({ ...form, path: e.target.value })} placeholder="所在目录，如 资料/脚本" />
          <input aria-label="文件备注" className="field sm:col-span-2" value={form.note}
            onChange={(e) => setForm({ ...form, note: e.target.value })} placeholder="备注：这文件是干什么的" />
        </div>
        <div className="mt-2">
          <PrimaryBtn disabled={save.isPending || !form.name.trim()} onClick={() => save.mutate({
            module: "file", title: form.name.trim(), status: "", date: todayStr(), amount: null,
            data: JSON.stringify({ path: form.path, note: form.note }),
          })}>登记</PrimaryBtn>
          <ErrText error={save.error} />
        </div>
      </section>
    </div>
  );
}

/* ---------------- 14 票据/活动清单 ---------------- */

interface TicketData { location?: string; url?: string; mailNote?: string; type?: string }

export function TicketsView({ data }: { data: Data }) {
  const [paste, setPaste] = useState("");
  const [form, setForm] = useState({ title: "", type: "活动", date: "", location: "", url: "", mailNote: "" });
  const [msg, setMsg] = useState("");
  const save = useSaveRecord(() => setForm({ title: "", type: "活动", date: "", location: "", url: "", mailNote: "" }));
  const update = useSaveRecord();
  const del = useDeleteRecord();
  const items = [...moduleRecords(data, "ticket")].sort((a, b) => (a.date || "9999").localeCompare(b.date || "9999"));

  const parsePaste = () => {
    const text = paste;
    const url = text.match(/https?:\/\/[^\s"'<>]+/)?.[0] ?? "";
    const dateMatch = text.match(/(20\d{2})[-/年](\d{1,2})[-/月](\d{1,2})/);
    const date = dateMatch
      ? `${dateMatch[1]}-${String(dateMatch[2]).padStart(2, "0")}-${String(dateMatch[3]).padStart(2, "0")}`
      : "";
    const firstLine = text.split("\n").map((l) => l.trim()).find((l) => l.length > 3) ?? "";
    setForm({
      ...form,
      title: form.title || firstLine.slice(0, 80),
      date: form.date || date,
      url: form.url || url,
      mailNote: text.slice(0, 2000),
    });
    setMsg(`已解析：${date ? `日期 ${date}` : "没找到日期"}${url ? "、含链接" : ""}。核对下方表单后登记。`);
  };

  return (
    <div className="space-y-5">
      <section>
        <SectionTitle>票据 / 活动清单</SectionTitle>
        <p className="text-sm text-[var(--dim)]">手动录入，或把邮件文本粘贴进来解析登记；不自动读取你的邮箱。</p>
        <div className="mt-3 space-y-2 rounded-lg border border-[var(--border)] bg-[var(--surface)] p-3">
          <textarea aria-label="粘贴邮件文本解析" className="field" rows={3} value={paste}
            onChange={(e) => setPaste(e.target.value)} placeholder="粘贴活动/票据邮件原文，自动提取日期与链接" />
          <div className="flex items-center gap-2">
            <GhostBtn disabled={!paste.trim()} onClick={parsePaste}>解析到表单</GhostBtn>
            {msg && <span className="text-sm text-[var(--teal)]">{msg}</span>}
          </div>
          <div className="grid grid-cols-2 gap-2">
            <input aria-label="活动名称" className="field col-span-2" value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })} placeholder="名称（必填）" />
            <select aria-label="类型" className="field" value={form.type}
              onChange={(e) => setForm({ ...form, type: e.target.value })}>
              {["活动", "门票", "机票", "酒店", "会议", "其他"].map((t) => <option key={t} value={t}>{t}</option>)}
            </select>
            <input aria-label="活动日期" type="date" className="field" value={form.date}
              onChange={(e) => setForm({ ...form, date: e.target.value })} />
            <input aria-label="地点" className="field" value={form.location}
              onChange={(e) => setForm({ ...form, location: e.target.value })} placeholder="地点" />
            <input aria-label="链接" className="field" value={form.url}
              onChange={(e) => setForm({ ...form, url: e.target.value })} placeholder="链接" />
          </div>
          <PrimaryBtn disabled={save.isPending || !form.title.trim()} onClick={() => save.mutate({
            module: "ticket", title: form.title.trim(), status: "待参加", date: form.date, amount: null,
            data: JSON.stringify({ type: form.type, location: form.location, url: form.url, mailNote: form.mailNote }),
          })}>登记</PrimaryBtn>
          <ErrText error={save.error} />
        </div>
      </section>
      <section>
        {items.length === 0 ? <Empty text="还没有票据或活动。收到确认邮件就粘贴进来登记。" /> : (
          <ul className="space-y-2">
            {items.map((r) => {
              const d = recData<TicketData>(r);
              return (
                <li key={r.id} className="rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 py-2.5">
                  <div className="flex flex-wrap items-center gap-1.5">
                    {d.type && <Chip tone="teal">{d.type}</Chip>}
                    <Chip tone={r.status === "已参加" ? "dim" : "accent"}>{r.status}</Chip>
                    <ExpiryChip date={r.date} />
                  </div>
                  <p className="mt-1.5 text-sm font-semibold">{r.title}</p>
                  <p className="text-sm text-[var(--dim)]">
                    {[r.date && fmtDate(r.date), d.location].filter(Boolean).join(" · ")}
                  </p>
                  {d.mailNote && (
                    <details className="mt-1">
                      <summary className="cursor-pointer text-xs text-[var(--dim)]">原邮件备注</summary>
                      <p className="mt-1 max-h-32 overflow-auto whitespace-pre-wrap text-xs leading-5 text-[var(--dim)]">{d.mailNote}</p>
                    </details>
                  )}
                  <div className="mt-2 flex flex-wrap gap-2">
                    {r.status !== "已参加" && (
                      <GhostBtn onClick={() => update.mutate({ id: r.id, module: r.module, title: r.title, status: "已参加", date: r.date, amount: null, data: r.data })}>
                        标记已参加
                      </GhostBtn>
                    )}
                    {d.url && <a className="self-center text-sm text-[var(--accent)] underline" href={d.url} target="_blank" rel="noreferrer">链接 ↗</a>}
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

/* ---------------- 15 系统诊断面板 ---------------- */

export function DiagnosticsView({ data, go }: { data: Data; go: (t: TabId) => void }) {
  const moduleCounts = useMemo(() => {
    const map = new Map<string, number>();
    for (const r of data.records) map.set(r.module, (map.get(r.module) ?? 0) + 1);
    return map;
  }, [data.records]);
  const rows: { name: string; count: number; tab: TabId }[] = [
    { name: "素材", count: data.materials.length, tab: "pipeline" },
    { name: "选题", count: data.topics.length, tab: "pipeline" },
    { name: "创作项目", count: data.projects.length, tab: "pipeline" },
    { name: "雷达条目", count: data.radar.length, tab: "radar" },
    { name: "提示词精选", count: data.prompts.length, tab: "video" },
    { name: "策划台 / 分镜", count: data.boards.length + data.shots.length, tab: "video" },
    { name: "生图预设", count: data.presets.length, tab: "image" },
    { name: "社媒快照", count: data.snapshots.length, tab: "data" },
    { name: "待办", count: data.todos.length, tab: "todos" },
    { name: "灵感收藏", count: data.inspirations.length, tab: "inbox" },
    { name: "福利登记", count: moduleCounts.get("benefit") ?? 0, tab: "benefits" },
    { name: "团队任务卡", count: moduleCounts.get("team_task") ?? 0, tab: "team" },
    { name: "票据活动", count: moduleCounts.get("ticket") ?? 0, tab: "tickets" },
    { name: "新闻条目", count: moduleCounts.get("news_item") ?? 0, tab: "news" },
    { name: "资产持仓", count: moduleCounts.get("asset") ?? 0, tab: "assets" },
    { name: "订阅", count: moduleCounts.get("subscription") ?? 0, tab: "deals" },
    { name: "异步任务", count: moduleCounts.get("job") ?? 0, tab: "jobs" },
    { name: "播客条目", count: moduleCounts.get("podcast") ?? 0, tab: "podcast" },
  ];
  const radarAt = data.meta.radar_refreshed_at;
  const radarAge = radarAt ? Math.floor((Date.now() - new Date(radarAt).getTime()) / 3600000) : null;
  const failedJobs = moduleRecords(data, "job").filter((j) => j.status === "失败").length;
  const health: { label: string; ok: boolean; note: string }[] = [
    { label: "选题雷达定时收集", ok: radarAge != null && radarAge < 36, note: radarAt ? `上次 ${new Date(radarAt).toLocaleString("zh-CN")}，每日早晨自动跑` : "尚未跑过，去雷达页点立即收集" },
    { label: "提示词索引", ok: data.prompts.length > 0, note: data.prompts.length ? `精选 ${data.prompts.length} 条，全库 ${data.meta.prompt_total ?? "—"} 条` : "未同步，去视频前期页重新同步" },
    { label: "异步任务队列", ok: failedJobs === 0, note: failedJobs ? `${failedJobs} 个失败任务待处理（不自动重试）` : "无失败任务" },
    { label: "密钥与账号", ok: true, note: "本空间不存任何 API Key / token，外部账号一律待连接" },
    { label: "备份提醒", ok: true, note: "数据保存在本空间数据库；重要成果建议用任务单/CSV 导出留档" },
  ];
  return (
    <div className="space-y-6">
      <section>
        <SectionTitle>系统诊断 · 只读</SectionTitle>
        <p className="text-sm text-[var(--dim)]">只展示状态，不修改任何核心设置文件。</p>
        <ul className="mt-3 space-y-2">
          {health.map((h) => (
            <li key={h.label} className="flex items-start gap-3 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 py-2.5">
              <span className={`mt-1 h-2.5 w-2.5 shrink-0 rounded-full ${h.ok ? "bg-[var(--teal)]" : "bg-[var(--accent)]"}`} />
              <div>
                <p className="text-sm font-semibold">{h.label}</p>
                <p className="text-sm text-[var(--dim)]">{h.note}</p>
              </div>
            </li>
          ))}
        </ul>
      </section>
      <section>
        <SectionTitle>模块数据量</SectionTitle>
        <ul className="divide-y divide-[var(--border)] rounded-lg border border-[var(--border)] bg-[var(--surface)]">
          {rows.map((r) => (
            <li key={r.name} className="flex items-center gap-2 px-3 py-2 text-sm">
              <span className="flex-1">{r.name}</span>
              <span className="font-serif-cn font-bold">{r.count}</span>
              <button type="button" className="text-[var(--accent)] underline" onClick={() => go(r.tab)}>打开</button>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}

/* ---------------- 16 新闻阅读器 ---------------- */

interface NewsData { url?: string; source?: string; snippet?: string }
interface FeedData { url?: string }

export function NewsView({ data }: { data: Data }) {
  const [feedForm, setFeedForm] = useState({ name: "", url: "" });
  const [msg, setMsg] = useState("");
  const saveFeed = useSaveRecord(() => setFeedForm({ name: "", url: "" }));
  const fetchFeed = useAct(
    (args: Parameters<typeof api.fetchFeed>[0]) => api.fetchFeed(args),
    (res) => setMsg(res.error ? `抓取失败：${res.error}` : `抓取完成，新增 ${res.added} 条。`),
  );
  const refresh = useAct(
    () => api.refreshNews({}),
    (res) => setMsg(res.error ? `收集失败：${res.error}` : `AI 资讯收集完成，新增 ${res.added} 条。`),
  );
  const del = useDeleteRecord();
  const feeds = moduleRecords(data, "feed");
  const items = moduleRecords(data, "news_item");
  const todayItems = items.filter((i) => i.date === todayStr());
  const summary = (todayItems.length ? todayItems : items).slice(0, 8)
    .map((i) => `· ${i.title}（${recData<NewsData>(i).source ?? ""}）`).join("\n");

  return (
    <div className="space-y-6">
      <section>
        <SectionTitle extra={
          <PrimaryBtn disabled={refresh.isPending} onClick={() => refresh.mutate(undefined)}>
            {refresh.isPending ? "收集中…" : "收集 AI 资讯"}
          </PrimaryBtn>
        }>新闻阅读器</SectionTitle>
        <p className="text-sm leading-6 text-[var(--dim)]">
          订阅源手动添加（RSS/Atom），或一键收集公开 AI 资讯；全部标注来源，抓不到就留空。
          {data.meta.news_refreshed_at && `上次收集 ${new Date(data.meta.news_refreshed_at).toLocaleString("zh-CN")}。`}
        </p>
        {msg && <p className="mt-2 rounded-lg bg-[var(--surface2)] px-3 py-2 text-sm">{msg}</p>}
        <ErrText error={refresh.error || fetchFeed.error} />
        <div className="mt-3 flex flex-wrap gap-2 rounded-lg border border-[var(--border)] bg-[var(--surface)] p-3">
          <input aria-label="订阅源名称" className="field w-36" value={feedForm.name}
            onChange={(e) => setFeedForm({ ...feedForm, name: e.target.value })} placeholder="源名称" />
          <input aria-label="RSS 地址" className="field min-w-48 flex-1" value={feedForm.url}
            onChange={(e) => setFeedForm({ ...feedForm, url: e.target.value })} placeholder="RSS / Atom 地址" />
          <PrimaryBtn disabled={saveFeed.isPending || !feedForm.name.trim() || !feedForm.url.trim()} onClick={() => saveFeed.mutate({
            module: "feed", title: feedForm.name.trim(), status: "", date: todayStr(), amount: null,
            data: JSON.stringify({ url: feedForm.url.trim() }),
          })}>添加订阅源</PrimaryBtn>
          <ErrText error={saveFeed.error} />
        </div>
        {feeds.length > 0 && (
          <ul className="mt-2 space-y-1.5">
            {feeds.map((f) => {
              const d = recData<FeedData>(f);
              return (
                <li key={f.id} className="flex items-center gap-2 text-sm">
                  <span className="font-medium">{f.title}</span>
                  <span className="flex-1 truncate text-xs text-[var(--dim)]">{d.url}</span>
                  <GhostBtn disabled={fetchFeed.isPending} onClick={() => fetchFeed.mutate({ name: f.title, url: d.url ?? "" })}>
                    抓取最新
                  </GhostBtn>
                  <GhostBtn danger onClick={() => del.mutate(f.id)}>删除</GhostBtn>
                </li>
              );
            })}
          </ul>
        )}
      </section>
      <section>
        <SectionTitle extra={summary ? <CopyBtn text={`${fmtDate(todayStr())} AI 资讯摘要\n${summary}`} label="复制摘要" /> : undefined}>
          每日摘要
        </SectionTitle>
        {items.length === 0 ? <Empty text="还没有资讯。点「收集 AI 资讯」，或添加 RSS 订阅源抓取。" /> : (
          <>
            <pre className="whitespace-pre-wrap rounded-lg bg-[var(--surface2)] p-3 text-sm leading-6">{summary}</pre>
            <ul className="mt-4 space-y-2">
              {items.slice(0, 30).map((r) => {
                const d = recData<NewsData>(r);
                return (
                  <li key={r.id} className="rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 py-2.5">
                    <p className="text-sm font-medium leading-5">{r.title}</p>
                    <p className="mt-0.5 text-xs text-[var(--dim)]">
                      {[d.source, r.date && fmtDate(r.date)].filter(Boolean).join(" · ")}
                    </p>
                    {d.snippet && <p className="mt-1 line-clamp-2 text-sm text-[var(--dim)]">{d.snippet}</p>}
                    <div className="mt-1.5 flex gap-2">
                      {d.url && <a className="text-sm text-[var(--accent)] underline" href={d.url} target="_blank" rel="noreferrer">原文 ↗</a>}
                      <GhostBtn danger onClick={() => del.mutate(r.id)}>删除</GhostBtn>
                    </div>
                  </li>
                );
              })}
            </ul>
          </>
        )}
        <ErrText error={del.error} />
      </section>
    </div>
  );
}

/* ---------------- 17 资产管理 ---------------- */

interface AssetData { platform?: string; category?: string; changePct?: string; priceDate?: string; note?: string }

export function AssetsView({ data }: { data: Data }) {
  const [form, setForm] = useState({ name: "", category: "现金", platform: "", value: "", changePct: "", priceDate: todayStr() });
  const save = useSaveRecord(() => setForm({ ...form, name: "", value: "", changePct: "" }));
  const del = useDeleteRecord();
  const items = moduleRecords(data, "asset");
  const total = items.reduce((s, r) => s + (r.amount ?? 0), 0);
  const byCategory = useMemo(() => {
    const map = new Map<string, number>();
    for (const r of items) {
      const cat = recData<AssetData>(r).category || "其他";
      map.set(cat, (map.get(cat) ?? 0) + (r.amount ?? 0));
    }
    return [...map.entries()].sort((a, b) => b[1] - a[1]);
  }, [items]);
  const csv = [
    "名称,类别,平台,金额,涨跌%,价格日期",
    ...items.map((r) => {
      const d = recData<AssetData>(r);
      return [r.title, d.category ?? "", d.platform ?? "", r.amount ?? "", d.changePct ?? "", d.priceDate ?? ""]
        .map((v) => `"${String(v).replace(/"/g, '""')}"`).join(",");
    }),
  ].join("\n");

  return (
    <div className="space-y-6">
      <section>
        <SectionTitle>资产管理</SectionTitle>
        <p className="text-sm text-[var(--dim)]">手动录入持仓与金额，不接行情账号；价格手动填并标注日期。</p>
        <div className="mt-3 rounded-xl border-2 border-[var(--ink)] bg-[var(--surface)] p-4">
          <p className="text-xs text-[var(--dim)]">总资产（手动录入）</p>
          <p className="font-serif-cn text-3xl font-black">¥{total.toLocaleString("zh-CN", { maximumFractionDigits: 2 })}</p>
          {byCategory.length > 0 && (
            <div className="mt-3 space-y-1.5">
              {byCategory.map(([cat, value]) => (
                <div key={cat} className="flex items-center gap-2 text-sm">
                  <span className="w-20 shrink-0">{cat}</span>
                  <div className="h-3 flex-1 rounded bg-[var(--surface2)]">
                    <div className="h-3 rounded bg-[var(--accent)]"
                      style={{ width: `${total ? Math.max(2, (value / total) * 100) : 0}%` }} />
                  </div>
                  <span className="w-28 shrink-0 text-right tabular-nums">
                    ¥{value.toLocaleString("zh-CN")} · {total ? ((value / total) * 100).toFixed(1) : 0}%
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
        <div className="mt-3 grid grid-cols-2 gap-2 rounded-lg border border-[var(--border)] bg-[var(--surface)] p-3 sm:grid-cols-3">
          <input aria-label="资产名称" className="field" value={form.name}
            onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="名称（必填）" />
          <select aria-label="资产类别" className="field" value={form.category}
            onChange={(e) => setForm({ ...form, category: e.target.value })}>
            {["现金", "基金", "股票", "债券", "加密资产", "房产", "其他"].map((c) => <option key={c} value={c}>{c}</option>)}
          </select>
          <input aria-label="平台" className="field" value={form.platform}
            onChange={(e) => setForm({ ...form, platform: e.target.value })} placeholder="平台/账户" />
          <input aria-label="金额" type="number" min={0} step="0.01" className="field" value={form.value}
            onChange={(e) => setForm({ ...form, value: e.target.value })} placeholder="金额 ¥" />
          <input aria-label="涨跌百分比" type="number" step="0.01" className="field" value={form.changePct}
            onChange={(e) => setForm({ ...form, changePct: e.target.value })} placeholder="涨跌 %（手动）" />
          <input aria-label="价格日期" type="date" className="field" value={form.priceDate}
            onChange={(e) => setForm({ ...form, priceDate: e.target.value })} />
          <div className="flex gap-2 sm:col-span-3">
            <PrimaryBtn disabled={save.isPending || !form.name.trim()} onClick={() => save.mutate({
              module: "asset", title: form.name.trim(), status: "", date: form.priceDate,
              amount: form.value ? Number(form.value) : null,
              data: JSON.stringify({ category: form.category, platform: form.platform, changePct: form.changePct, priceDate: form.priceDate }),
            })}>录入持仓</PrimaryBtn>
            {items.length > 0 && (
              <a className="rounded-lg border border-[var(--border)] px-3 py-1.5 text-sm"
                href={URL.createObjectURL(new Blob(["\ufeff" + csv], { type: "text/csv;charset=utf-8" }))}
                download="资产清单.csv">导出 CSV</a>
            )}
          </div>
          <ErrText error={save.error} />
        </div>
      </section>
      <section>
        {items.length === 0 ? <Empty text="还没有持仓记录。手动录入第一笔，分配图会自动生成。" /> : (
          <ul className="divide-y divide-[var(--border)] rounded-lg border border-[var(--border)] bg-[var(--surface)]">
            {items.map((r) => {
              const d = recData<AssetData>(r);
              const pct = d.changePct ? Number(d.changePct) : null;
              return (
                <li key={r.id} className="flex items-center gap-2 px-3 py-2.5 text-sm">
                  <div className="flex-1">
                    <p className="font-semibold">{r.title} <span className="font-normal text-[var(--dim)]">{d.category}{d.platform ? ` · ${d.platform}` : ""}</span></p>
                    <p className="text-xs text-[var(--dim)]">价格日期 {d.priceDate ? fmtDate(d.priceDate) : "未标注"}</p>
                  </div>
                  <span className="tabular-nums font-semibold">¥{(r.amount ?? 0).toLocaleString("zh-CN")}</span>
                  {pct != null && (
                    <span className={`w-16 text-right tabular-nums ${pct >= 0 ? "text-[var(--teal)]" : "text-[var(--danger)]"}`}>
                      {pct >= 0 ? "+" : ""}{pct}%
                    </span>
                  )}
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

/* ---------------- 18 S3 存储控制台（说明+手动登记） ---------------- */

interface S3Data { bucket?: string; key?: string; size?: string; storageClass?: string; note?: string }

export function S3View({ data }: { data: Data }) {
  const [form, setForm] = useState({ bucket: "", key: "", size: "", storageClass: "标准", note: "" });
  const save = useSaveRecord(() => setForm({ bucket: "", key: "", size: "", storageClass: "标准", note: "" }));
  const del = useDeleteRecord();
  const items = moduleRecords(data, "s3_object");
  return (
    <div className="space-y-6">
      <section>
        <SectionTitle>S3 存储控制台</SectionTitle>
        <div className="rounded-lg border border-[var(--border)] bg-[var(--surface)] p-4 text-sm leading-6">
          <p><Chip tone="accent">未连接</Chip> <span className="text-[var(--dim)]">本页只做配置说明与对象手动登记，不存 bearer token、不连真实 AWS。</span></p>
          <ul className="mt-2 list-disc space-y-1 pl-5 text-[var(--dim)]">
            <li>接入前先想清用途：备份素材、托管大文件，还是给空间做附件仓。</li>
            <li>密钥只走 Muse 安全连接/保险库，绝不粘贴到本空间或写进代码。</li>
            <li>给桶设最小权限（只读或限定前缀）、开版本控制与生命周期规则防误删。</li>
            <li>在此之前，把重要对象登记在下方清单里，知道东西都在哪。</li>
          </ul>
        </div>
      </section>
      <section>
        <SectionTitle>对象清单 · 手动登记</SectionTitle>
        <div className="grid grid-cols-2 gap-2 rounded-lg border border-[var(--border)] bg-[var(--surface)] p-3">
          <input aria-label="桶名" className="field" value={form.bucket}
            onChange={(e) => setForm({ ...form, bucket: e.target.value })} placeholder="桶名 bucket" />
          <input aria-label="对象键" className="field" value={form.key}
            onChange={(e) => setForm({ ...form, key: e.target.value })} placeholder="对象键 key（必填）" />
          <input aria-label="大小" className="field" value={form.size}
            onChange={(e) => setForm({ ...form, size: e.target.value })} placeholder="大小，如 128 MB" />
          <select aria-label="存储类别" className="field" value={form.storageClass}
            onChange={(e) => setForm({ ...form, storageClass: e.target.value })}>
            {["标准", "低频访问", "归档", "深度归档"].map((c) => <option key={c} value={c}>{c}</option>)}
          </select>
          <input aria-label="备注" className="field col-span-2" value={form.note}
            onChange={(e) => setForm({ ...form, note: e.target.value })} placeholder="备注" />
          <div className="col-span-2">
            <PrimaryBtn disabled={save.isPending || !form.key.trim()} onClick={() => save.mutate({
              module: "s3_object", title: form.key.trim(), status: "", date: todayStr(), amount: null,
              data: JSON.stringify(form),
            })}>登记对象</PrimaryBtn>
            <ErrText error={save.error} />
          </div>
        </div>
        {items.length === 0 ? <div className="mt-3"><Empty text="还没有登记对象。示例：桶名 my-backup，对象键 videos/2026-12/final.mp4。" /></div> : (
          <ul className="mt-3 divide-y divide-[var(--border)] rounded-lg border border-[var(--border)] bg-[var(--surface)]">
            {items.map((r) => {
              const d = recData<S3Data>(r);
              return (
                <li key={r.id} className="flex items-center gap-2 px-3 py-2.5 text-sm">
                  <div className="flex-1">
                    <p className="font-mono text-[13px] font-semibold">{d.bucket ? `${d.bucket}/` : ""}{r.title}</p>
                    <p className="text-xs text-[var(--dim)]">{[d.size, d.storageClass, d.note].filter(Boolean).join(" · ")}</p>
                  </div>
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

export { EditorCard, Labeled, fmtNum };
