import { useMemo, useState } from "react";
import {
CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis,
} from "recharts";
import { api } from "./api";
import {
Chip, CopyBtn, EditorCard, Empty, ErrText, GhostBtn, Labeled, PLATFORMS,
PrimaryBtn, SectionTitle, copyText, fmtDate, fmtNum, todayStr, useAct, useInvalidate,
type Board, type Data, type Shot, type TabId,
} from "./lib";

/* ---------------- AI 视频前期工作台 ---------------- */

export const DEFAULT_VIDEO_RULE = [
  "先按五要素拆解：镜头与运镜、主体与动作、场景与环境、光影与色调、风格与质感；",
  "再拼成一段标准提示词，先审核再生成；",
  "确认无误后，再复制到你常用的生图/生视频工具生成；",
  "未指定画幅默认 16:9 横屏；有参考图时完整保留人物外观特征，不缩写不改动。",
].join("\n");

export function VideoView({ data }: { data: Data }) {
  const [sub, setSub] = useState<"prompts" | "boards">("boards");
  const rule = data.meta.video_rule || DEFAULT_VIDEO_RULE;
  const [editingRule, setEditingRule] = useState(false);
  const [ruleDraft, setRuleDraft] = useState("");
  const saveRule = useAct(
    (value: string) => api.saveSetting({ key: "video_rule", value }),
    () => setEditingRule(false),
  );
  return (
    <div className="space-y-5">
      <section className="rounded-xl border-2 border-[var(--accent)] bg-[var(--surface)] p-4">
        <div className="flex items-start justify-between gap-3">
          <h2 className="font-serif-cn text-base font-black text-[var(--accent)]">生成规则 · 先审后生成（通用最佳实践）</h2>
          <GhostBtn onClick={() => { setRuleDraft(rule); setEditingRule(!editingRule); }}>
            {editingRule ? "收起" : "自定义规则"}
          </GhostBtn>
        </div>
        {editingRule ? (
          <div className="mt-2 space-y-2">
            <textarea aria-label="自定义生成规则" className="field" rows={6} value={ruleDraft}
              onChange={(e) => setRuleDraft(e.target.value)}
              placeholder="一行一条，写你自己的生成规则" />
            <div className="flex flex-wrap gap-2">
              <PrimaryBtn disabled={saveRule.isPending || !ruleDraft.trim()} onClick={() => saveRule.mutate(ruleDraft.trim())}>
                保存我的规则
              </PrimaryBtn>
              <GhostBtn disabled={saveRule.isPending} onClick={() => saveRule.mutate(DEFAULT_VIDEO_RULE)}>
                恢复默认规则
              </GhostBtn>
            </div>
            <ErrText error={saveRule.error} />
          </div>
        ) : (
          <ol className="mt-2 list-decimal space-y-1 pl-5 text-sm leading-6">
            {rule.split("\n").filter(Boolean).map((line, i) => <li key={i}>{line}</li>)}
          </ol>
        )}
        <p className="mt-2 text-sm text-[var(--dim)]">本空间只做前期策划，不直接生图生视频、不消耗生成额度；规则可按你的习惯改。</p>
      </section>
      <nav aria-label="视频工作台分区" className="flex gap-1.5">
        {([["boards", "策划台 · 分镜"], ["prompts", "提示词灵感库"]] as const).map(([id, label]) => (
          <button key={id} type="button" aria-pressed={sub === id} onClick={() => setSub(id)}
            className={`rounded-full px-3.5 py-1.5 text-sm font-medium ${sub === id ? "bg-[var(--ink)] text-[var(--bg)]" : "border border-[var(--border)] text-[var(--dim)]"}`}>
            {label}
          </button>
        ))}
      </nav>
      {sub === "boards" ? <BoardsZone data={data} /> : <PromptLibrary data={data} />}
    </div>
  );
}

function PromptLibrary({ data }: { data: Data }) {
  const [cat, setCat] = useState("全部");
  const [query, setQuery] = useState("");
  const [expanded, setExpanded] = useState<number | null>(null);
  const [msg, setMsg] = useState("");
  const sync = useAct(
    () => api.syncPrompts({}),
    (res) => setMsg(res.error
      ? `同步失败：${res.error}（已保留现有索引）`
      : `已同步精选 ${res.count} 条（全库 ${res.total} 条，见下方外链）。`),
  );
  const cats = useMemo(
    () => ["全部", ...Array.from(new Set(data.prompts.map((p) => p.categoryZh || p.category)))],
    [data.prompts],
  );
  const visible = data.prompts.filter((p) =>
    (cat === "全部" || (p.categoryZh || p.category) === cat) &&
    (!query || `${p.titleZh}${p.titleEn}${p.author}`.toLowerCase().includes(query.toLowerCase())),
  );
  return (
    <section>
      <SectionTitle extra={
        <GhostBtn disabled={sync.isPending} onClick={() => sync.mutate(undefined)}>
          {sync.isPending ? "同步中…" : "重新同步"}
        </GhostBtn>
      }>提示词灵感库 · 精选索引</SectionTitle>
      <p className="text-sm leading-6 text-[var(--dim)]">
        数据源 apimodels/muse-video-prompts（CC BY 4.0）：每分类精选 2 条，保留作者署名与原帖链接。
        {data.meta.prompt_total && <>全库共 {data.meta.prompt_total} 条，</>}
        完整库见{" "}
        <a className="text-[var(--accent)] underline" href="https://github.com/apimodels/muse-video-prompts" target="_blank" rel="noreferrer">
          GitHub 仓库 ↗
        </a>。
      </p>
      {msg && <p className="mt-2 rounded-lg bg-[var(--surface2)] px-3 py-2 text-sm">{msg}</p>}
      <ErrText error={sync.error} />
      <input aria-label="搜索提示词" className="field mt-3" value={query}
        onChange={(e) => setQuery(e.target.value)} placeholder="搜标题或作者" />
      <div className="mt-2 flex flex-wrap gap-1.5">
        {cats.map((c) => (
          <button key={c} type="button" aria-pressed={cat === c} onClick={() => setCat(c)}
            className={`rounded-full px-3 py-1 text-xs font-medium ${cat === c ? "bg-[var(--accent)] text-[var(--on-accent)]" : "border border-[var(--border)] text-[var(--dim)]"}`}>
            {c}
          </button>
        ))}
      </div>
      {visible.length === 0 ? (
        <div className="mt-4"><Empty text="索引还是空的，点「重新同步」从数据源拉取精选提示词。" /></div>
      ) : (
        <ul className="mt-4 space-y-2">
          {visible.map((p) => (
            <li key={p.id} className="rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 py-2.5">
              <div className="flex flex-wrap items-center gap-1.5">
                <Chip tone="teal">{p.categoryZh || p.category}</Chip>
                <span className="text-xs text-[var(--dim)]">{p.extId}</span>
              </div>
              <p className="mt-1.5 text-sm font-semibold leading-5">{p.titleZh || p.titleEn}</p>
              <p className="mt-0.5 text-xs text-[var(--dim)]">
                作者{" "}
                {p.authorUrl
                  ? <a className="text-[var(--accent)] underline" href={p.authorUrl} target="_blank" rel="noreferrer">{p.author}</a>
                  : p.author}
                {p.pubDate && ` · ${p.pubDate}`}
                {p.url && <> · <a className="text-[var(--accent)] underline" href={p.url} target="_blank" rel="noreferrer">原帖 ↗</a></>}
              </p>
              {expanded === p.id && (
                <pre className="mt-2 max-h-72 overflow-auto whitespace-pre-wrap rounded-lg bg-[var(--surface2)] p-3 text-xs leading-5">{p.body}</pre>
              )}
              <div className="mt-2 flex gap-2">
                <CopyBtn text={p.body} label="复制提示词" />
                <GhostBtn onClick={() => setExpanded(expanded === p.id ? null : p.id)}>
                  {expanded === p.id ? "收起" : "看全文"}
                </GhostBtn>
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

type BoardForm = { id: number; title: string; aspect: string; referenceNotes: string; goal: string; status: string };

function BoardsZone({ data }: { data: Data }) {
  const [editing, setEditing] = useState<BoardForm | null>(null);
  const [openId, setOpenId] = useState<number | null>(null);
  const save = useAct(
    (args: Parameters<typeof api.saveBoard>[0]) => api.saveBoard(args),
    (res) => { setEditing(null); setOpenId(res.id); },
  );
  const del = useAct((id: number) => api.deleteBoard({ id }));
  return (
    <section>
      <SectionTitle extra={
        <PrimaryBtn onClick={() => setEditing({ id: 0, title: "", aspect: "16:9", referenceNotes: "", goal: "", status: "策划中" })}>
          ＋ 新策划
        </PrimaryBtn>
      }>策划台</SectionTitle>
      {editing && (
        <div className="mb-4">
          <EditorCard title={editing.id ? "编辑策划" : "新策划"} onClose={() => setEditing(null)}>
            <div className="space-y-3">
              <Labeled label="标题（必填）">
                <input aria-label="策划标题" className="field" value={editing.title}
                  onChange={(e) => setEditing({ ...editing, title: e.target.value })} placeholder="这条视频讲什么" />
              </Labeled>
              <div className="grid grid-cols-2 gap-3">
                <Labeled label="画幅">
                  <select aria-label="画幅" className="field" value={editing.aspect}
                    onChange={(e) => setEditing({ ...editing, aspect: e.target.value })}>
                    {["16:9", "9:16", "1:1", "4:3", "21:9"].map((a) => <option key={a} value={a}>{a}{a === "16:9" ? "（默认横屏）" : ""}</option>)}
                  </select>
                </Labeled>
                <Labeled label="状态">
                  <select aria-label="策划状态" className="field" value={editing.status}
                    onChange={(e) => setEditing({ ...editing, status: e.target.value })}>
                    {["策划中", "待审核", "已确认生成"].map((s) => <option key={s} value={s}>{s}</option>)}
                  </select>
                </Labeled>
              </div>
              <Labeled label="参考图 / 人物外观（完整保留，不缩写）">
                <textarea aria-label="参考图外观说明" className="field" rows={3} value={editing.referenceNotes}
                  onChange={(e) => setEditing({ ...editing, referenceNotes: e.target.value })}
                  placeholder="发型、五官、服装、配饰等关键特征逐项写全" />
              </Labeled>
              <Labeled label="目标 / 用途">
                <input aria-label="策划目标" className="field" value={editing.goal}
                  onChange={(e) => setEditing({ ...editing, goal: e.target.value })} placeholder="发哪个平台、想达成什么" />
              </Labeled>
              <div className="flex gap-2">
                <PrimaryBtn disabled={save.isPending || !editing.title.trim()}
                  onClick={() => save.mutate({ ...editing, id: editing.id || undefined })}>保存策划</PrimaryBtn>
                <GhostBtn onClick={() => setEditing(null)}>取消</GhostBtn>
              </div>
              <ErrText error={save.error} />
            </div>
          </EditorCard>
        </div>
      )}
      {data.boards.length === 0 && !editing ? (
        <Empty text="还没有策划。新建一条，按五要素拆分镜，拼标准提示词等你审核。" />
      ) : (
        <ul className="space-y-3">
          {data.boards.map((b) => (
            <li key={b.id} className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-3">
              <div className="flex flex-wrap items-center gap-1.5">
                <Chip tone={b.status === "已确认生成" ? "teal" : b.status === "待审核" ? "accent" : "dim"}>{b.status}</Chip>
                <Chip>{b.aspect}</Chip>
                <span className="text-xs text-[var(--dim)]">{data.shots.filter((s) => s.boardId === b.id).length} 个分镜</span>
              </div>
              <p className="mt-1.5 font-serif-cn text-base font-bold">{b.title}</p>
              {b.goal && <p className="text-sm text-[var(--dim)]">{b.goal}</p>}
              <div className="mt-2 flex flex-wrap gap-2">
                <PrimaryBtn onClick={() => setOpenId(openId === b.id ? null : b.id)}>
                  {openId === b.id ? "收起分镜" : "分镜表"}
                </PrimaryBtn>
                <GhostBtn onClick={() => setEditing({ ...b })}>编辑</GhostBtn>
                <ExportBtn board={b} shots={data.shots.filter((s) => s.boardId === b.id)} />
                <GhostBtn danger onClick={() => del.mutate(b.id)}>删除</GhostBtn>
              </div>
              {openId === b.id && <ShotTable board={b} shots={data.shots.filter((s) => s.boardId === b.id)} />}
            </li>
          ))}
        </ul>
      )}
      <ErrText error={del.error} />
    </section>
  );
}

function boardMarkdown(board: Board, shots: Shot[]): string {
  const lines = [
    `# 成片任务单：${board.title}`,
    "",
    `- 画幅：${board.aspect}${board.aspect === "16:9" ? "（默认横屏）" : ""}`,
    `- 状态：${board.status}`,
    board.goal ? `- 目标：${board.goal}` : "",
    board.referenceNotes ? `- 参考图/人物外观（完整保留）：${board.referenceNotes}` : "",
    "",
    "## 生成规则",
    "先五要素拆解 → 标准提示词先审核 → 确认无误后再生成。本单只做策划，不消耗生成额度。",
    "",
    "## 分镜表",
    "",
    "| # | 画面 | 运镜 | 时长 | 配音 | 字幕 |",
    "|---|---|---|---|---|---|",
    ...shots.map((s, i) =>
      `| ${i + 1} | ${s.visual} | ${s.camera} | ${s.duration} | ${s.voiceover} | ${s.subtitle} |`),
    "",
    "## 五要素拆解与标准提示词",
  ];
  shots.forEach((s, i) => {
    lines.push(
      "",
      `### 镜头 ${i + 1}`,
      `- 镜头与运镜：${s.elCamera}`,
      `- 主体与动作：${s.elSubject}`,
      `- 场景与环境：${s.elScene}`,
      `- 光影与色调：${s.elLight}`,
      `- 风格与质感：${s.elStyle}`,
      "",
      "**标准提示词（待审核）：**",
      "",
      s.standardPrompt || "（未生成）",
    );
  });
  return lines.filter((l) => l !== undefined).join("\n");
}

function ExportBtn({ board, shots }: { board: Board; shots: Shot[] }) {
  const [msg, setMsg] = useState("");
  const md = boardMarkdown(board, shots);
  return (
    <span className="flex items-center gap-2">
      <GhostBtn onClick={async () => {
        const ok = await copyText(md);
        setMsg(ok ? "任务单已复制" : "复制失败");
        setTimeout(() => setMsg(""), 2000);
      }}>导出任务单</GhostBtn>
      <a
        className="rounded-lg border border-[var(--border)] px-3 py-1.5 text-sm"
        href={URL.createObjectURL(new Blob([md], { type: "text/markdown;charset=utf-8" }))}
        download={`成片任务单-${board.title}.md`}
      >下载 .md</a>
      {msg && <span className="text-xs text-[var(--teal)]">{msg}</span>}
    </span>
  );
}

type ShotForm = Omit<Shot, "id"> & { id: number };

function ShotTable({ board, shots }: { board: Board; shots: Shot[] }) {
  const [editing, setEditing] = useState<ShotForm | null>(null);
  const save = useAct(
    (args: Parameters<typeof api.saveShot>[0]) => api.saveShot(args),
    () => setEditing(null),
  );
  const del = useAct((id: number) => api.deleteShot({ id }));
  const blank = (): ShotForm => ({
    id: 0, boardId: board.id, idx: shots.length, visual: "", camera: "", duration: "",
    voiceover: "", subtitle: "", elCamera: "", elSubject: "", elScene: "",
    elLight: "", elStyle: "", standardPrompt: "",
  });
  return (
    <div className="mt-3 border-t border-[var(--border)] pt-3">
      {board.referenceNotes && (
        <p className="mb-3 rounded-lg bg-[var(--surface2)] p-2.5 text-sm">
          <strong>参考外观（完整保留）：</strong>{board.referenceNotes}
        </p>
      )}
      {shots.length === 0 && !editing && <Empty text="还没有分镜。加第一个镜头，先填五要素再拼标准提示词。" />}
      <ol className="space-y-2">
        {shots.map((s, i) => (
          <li key={s.id} className="rounded-lg border border-[var(--border)] p-3">
            <p className="text-sm font-semibold">镜头 {i + 1}{s.duration && <span className="ml-2 text-xs font-normal text-[var(--dim)]">{s.duration}</span>}</p>
            <dl className="mt-1.5 grid grid-cols-1 gap-x-4 gap-y-1 text-sm sm:grid-cols-2">
              {[["画面", s.visual], ["运镜", s.camera], ["配音", s.voiceover], ["字幕", s.subtitle]].map(([k, v]) => (
                <div key={k} className="flex gap-2">
                  <dt className="shrink-0 text-[var(--dim)]">{k}</dt>
                  <dd className={v ? "" : "text-[var(--dim)]"}>{v || "未填"}</dd>
                </div>
              ))}
            </dl>
            {s.standardPrompt && (
              <div className="mt-2 rounded-lg bg-[var(--surface2)] p-2.5">
                <p className="text-xs font-medium text-[var(--dim)]">标准提示词（待审核，确认后才生成）</p>
                <p className="mt-1 whitespace-pre-wrap text-sm leading-6">{s.standardPrompt}</p>
              </div>
            )}
            <div className="mt-2 flex flex-wrap gap-2">
              {s.standardPrompt && <CopyBtn text={s.standardPrompt} label="复制提示词" />}
              <GhostBtn onClick={() => setEditing({ ...s })}>编辑分镜</GhostBtn>
              <GhostBtn danger onClick={() => del.mutate(s.id)}>删除</GhostBtn>
            </div>
          </li>
        ))}
      </ol>
      {editing ? (
        <div className="mt-3">
          <ShotEditor board={board} form={editing} setForm={setEditing}
            saving={save.isPending} error={save.error}
            onSave={() => save.mutate({ ...editing, id: editing.id || undefined })} />
        </div>
      ) : (
        <div className="mt-3">
          <PrimaryBtn onClick={() => setEditing(blank())}>＋ 加分镜</PrimaryBtn>
        </div>
      )}
      <ErrText error={del.error} />
    </div>
  );
}

function ShotEditor({
  board, form, setForm, onSave, saving, error,
}: {
  board: Board; form: ShotForm; setForm: (f: ShotForm | null) => void;
  onSave: () => void; saving: boolean; error: string;
}) {
  const set = (patch: Partial<ShotForm>) => setForm({ ...form, ...patch });
  const compose = () => {
    const parts = [
      board.referenceNotes ? `人物外观严格按照参考图完整保留：${board.referenceNotes}。` : "",
      form.elCamera && `镜头与运镜：${form.elCamera}。`,
      form.elSubject && `主体与动作：${form.elSubject}。`,
      form.elScene && `场景与环境：${form.elScene}。`,
      form.elLight && `光影与色调：${form.elLight}。`,
      form.elStyle && `风格与质感：${form.elStyle}。`,
      `画幅 ${board.aspect}。`,
    ].filter(Boolean);
    set({ standardPrompt: parts.join("") });
  };
  const area = (label: string, key: keyof ShotForm, ph: string) => (
    <Labeled label={label}>
      <textarea aria-label={label} className="field" rows={2} value={String(form[key])}
        placeholder={ph} onChange={(e) => set({ [key]: e.target.value })} />
    </Labeled>
  );
  return (
    <EditorCard title={form.id ? "编辑分镜" : "新分镜"} onClose={() => setForm(null)}>
      <div className="space-y-3">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {area("画面", "visual", "这一镜看到什么")}
          <div className="space-y-3">
            <Labeled label="运镜">
              <input aria-label="运镜" className="field" value={form.camera}
                onChange={(e) => set({ camera: e.target.value })} placeholder="推 / 拉 / 摇 / 跟 / 固定" />
            </Labeled>
            <Labeled label="时长">
              <input aria-label="时长" className="field" value={form.duration}
                onChange={(e) => set({ duration: e.target.value })} placeholder="例如 0–3 秒" />
            </Labeled>
          </div>
          {area("配音 / 口播", "voiceover", "这一镜说什么")}
          {area("字幕", "subtitle", "屏幕上打什么字")}
        </div>
        <fieldset className="rounded-lg border border-[var(--border)] p-3">
          <legend className="px-1 text-sm font-semibold">五要素拆解</legend>
          <div className="space-y-3">
            {area("① 镜头与运镜", "elCamera", "景别、角度、运动方式")}
            {area("② 主体与动作", "elSubject", "谁在做什么，动作细节")}
            {area("③ 场景与环境", "elScene", "地点、陈设、氛围")}
            {area("④ 光影与色调", "elLight", "光源方向、色温、明暗")}
            {area("⑤ 风格与质感", "elStyle", "写实/动漫、胶片感、清晰度")}
          </div>
          <div className="mt-3">
            <GhostBtn onClick={compose}>按五要素拼标准提示词 ↓</GhostBtn>
          </div>
        </fieldset>
        <Labeled label="标准提示词（先审核，确认无误后再生成）">
          <textarea aria-label="标准提示词" className="field" rows={4} value={form.standardPrompt}
            onChange={(e) => set({ standardPrompt: e.target.value })}
            placeholder="点上方按钮自动拼，或手动写" />
        </Labeled>
        <div className="flex flex-wrap gap-2">
          <PrimaryBtn disabled={saving} onClick={onSave}>保存分镜</PrimaryBtn>
          {form.standardPrompt && <CopyBtn text={form.standardPrompt} label="复制提示词" />}
          <GhostBtn onClick={() => setForm(null)}>取消</GhostBtn>
        </div>
        <ErrText error={error} />
      </div>
    </EditorCard>
  );
}

/* ---------------- 生图参数台 ---------------- */

const IMAGE_OPTIONS: { key: string; label: string; options: string[] }[] = [
  { key: "subject", label: "角色", options: ["年轻女性", "年轻男性", "中年男性", "少女", "少年", "老人", "机器人", "猫", "自定义"] },
  { key: "outfit", label: "服装", options: ["日常休闲装", "西装", "汉服", "校服", "运动装", "晚礼服", "机能风外套", "睡衣"] },
  { key: "expression", label: "表情", options: ["自然微笑", "大笑", "沉思", "惊讶", "冷峻", "俏皮眨眼", "无表情"] },
  { key: "pose", label: "姿势", options: ["站立看镜头", "坐姿", "行走抓拍", "回眸", "托腮", "举手比耶", "侧脸特写"] },
  { key: "background", label: "背景", options: ["城市街道", "海边黄昏", "咖啡馆", "办公室", "森林", "纯色影棚", "赛博都市", "居家室内"] },
  { key: "style", label: "画风", options: ["写实摄影", "日系清新", "胶片质感", "动漫", "水彩", "3D 渲染", "油画", "极简插画"] },
  { key: "aspect", label: "画幅", options: ["16:9", "9:16", "1:1", "4:3", "3:4"] },
];

export function ImageView({ data }: { data: Data }) {
  const [params, setParams] = useState<Record<string, string>>(() =>
    Object.fromEntries(IMAGE_OPTIONS.map((o) => [o.key, o.options[0] ?? ""])));
  const [custom, setCustom] = useState("");
  const [distance, setDistance] = useState(50);
  const [light, setLight] = useState(60);
  const [detail, setDetail] = useState(70);
  const [presetName, setPresetName] = useState("");
  const save = useAct(
    (args: Parameters<typeof api.savePreset>[0]) => api.savePreset(args),
    () => setPresetName(""),
  );
  const del = useAct((id: number) => api.deletePreset({ id }));

  const shotWord = distance < 34 ? "特写近景" : distance < 67 ? "半身中景" : "全身远景";
  const lightWord = light < 34 ? "柔和低对比光线" : light < 67 ? "自然光、明暗均衡" : "强方向光、明暗对比鲜明";
  const detailWord = detail < 34 ? "简洁构图、留白多" : detail < 67 ? "细节适中" : "细节丰富、纹理清晰";
  const prompt = [
    `${params.style}，${shotWord}：${params.subject === "自定义" ? custom || "主体" : params.subject}`,
    `身穿${params.outfit}，${params.expression}，${params.pose}`,
    `背景是${params.background}，${lightWord}，${detailWord}`,
    `画幅 ${params.aspect}，高清，主体清晰`,
    params.subject !== "自定义" && custom ? `补充：${custom}` : "",
  ].filter(Boolean).join("；") + "。";

  return (
    <div className="space-y-5">
      <section>
        <SectionTitle>生图参数台</SectionTitle>
        <p className="text-sm text-[var(--dim)]">调参数拼提示词文本，复制到你常用的生图工具使用；本空间不直接生成、不耗额度。</p>
        <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3">
          {IMAGE_OPTIONS.map((o) => (
            <Labeled key={o.key} label={o.label}>
              <select aria-label={o.label} className="field" value={params[o.key]}
                onChange={(e) => setParams({ ...params, [o.key]: e.target.value })}>
                {o.options.map((op) => <option key={op} value={op}>{op}</option>)}
              </select>
            </Labeled>
          ))}
          <Labeled label="自定义补充">
            <input aria-label="自定义补充" className="field" value={custom}
              onChange={(e) => setCustom(e.target.value)} placeholder="发型、道具、氛围词…" />
          </Labeled>
        </div>
        <div className="mt-4 space-y-3">
          {([
            ["镜头距离", distance, setDistance, shotWord],
            ["光线强度", light, setLight, lightWord],
            ["细节程度", detail, setDetail, detailWord],
          ] as const).map(([label, value, setter, word]) => (
            <div key={label} className="flex items-center gap-3">
              <span className="w-20 shrink-0 text-sm">{label}</span>
              <input aria-label={label} type="range" min={0} max={100} value={value}
                onChange={(e) => setter(Number(e.target.value))} className="flex-1 accent-[var(--accent)]" />
              <span className="w-36 shrink-0 text-xs text-[var(--dim)]">{word}</span>
            </div>
          ))}
        </div>
        <div className="mt-4 rounded-xl border-2 border-[var(--ink)] bg-[var(--surface)] p-4">
          <p className="text-xs font-medium text-[var(--dim)]">生成的提示词</p>
          <p className="mt-1 text-sm leading-6">{prompt}</p>
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <CopyBtn text={prompt} label="复制提示词" />
            <input aria-label="预设名称" className="field w-40" value={presetName}
              onChange={(e) => setPresetName(e.target.value)} placeholder="预设名（可选）" />
            <GhostBtn disabled={save.isPending} onClick={() => save.mutate({
              name: presetName.trim() || `${params.subject}·${params.style}`,
              params: JSON.stringify({ params, custom, distance, light, detail }),
              prompt,
            })}>存为预设</GhostBtn>
          </div>
          <ErrText error={save.error} />
        </div>
      </section>
      <section>
        <SectionTitle>保存的预设</SectionTitle>
        {data.presets.length === 0 ? <Empty text="还没有预设。调好一组参数，存下来下次直接套用。" /> : (
          <ul className="space-y-2">
            {data.presets.map((p) => (
              <li key={p.id} className="rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 py-2.5">
                <p className="text-sm font-semibold">{p.name}</p>
                <p className="mt-1 text-sm leading-6 text-[var(--dim)]">{p.prompt}</p>
                <div className="mt-2 flex gap-2">
                  <CopyBtn text={p.prompt} label="复制" />
                  <GhostBtn onClick={() => {
                    try {
                      const parsed = JSON.parse(p.params) as {
                        params: Record<string, string>; custom: string;
                        distance: number; light: number; detail: number;
                      };
                      setParams(parsed.params); setCustom(parsed.custom ?? "");
                      setDistance(parsed.distance ?? 50); setLight(parsed.light ?? 60); setDetail(parsed.detail ?? 70);
                    } catch { /* 参数损坏则忽略 */ }
                  }}>载入参数</GhostBtn>
                  <GhostBtn danger onClick={() => del.mutate(p.id)}>删除</GhostBtn>
                </div>
              </li>
            ))}
          </ul>
        )}
        <ErrText error={del.error} />
      </section>
    </div>
  );
}

/* ---------------- 社媒数据复盘 ---------------- */

const CHART_COLORS = ["#e64e0f", "#147a68", "#3b6ea5", "#8a5aa8", "#c19a1a", "#c93a34"];

export function DataView({ data }: { data: Data }) {
  const [form, setForm] = useState({
    platform: "抖音", account: "", date: todayStr(),
    followers: "", posts: "", views: "", likes: "", note: "",
  });
  const save = useAct(
    (args: Parameters<typeof api.saveSnapshot>[0]) => api.saveSnapshot(args),
    () => setForm({ ...form, followers: "", posts: "", views: "", likes: "", note: "" }),
  );
  const del = useAct((id: number) => api.deleteSnapshot({ id }));

  const platforms = useMemo(
    () => Array.from(new Set(data.snapshots.map((s) => s.platform))),
    [data.snapshots],
  );
  const chartData = useMemo(() => {
    const dates = Array.from(new Set(data.snapshots.map((s) => s.date))).sort();
    return dates.map((date) => {
      const row: Record<string, string | number | null> = { date: date.slice(5) };
      for (const p of platforms) {
        const snap = data.snapshots.filter((s) => s.platform === p && s.date <= date).at(-1);
        row[p] = snap?.followers ?? null;
      }
      return row;
    });
  }, [data.snapshots, platforms]);

  // 发文频率：近 8 周已发布项目数
  const weeks = useMemo(() => {
    const out: { label: string; count: number }[] = [];
    const now = new Date(`${todayStr()}T00:00:00`);
    for (let w = 7; w >= 0; w--) {
      const end = new Date(now); end.setDate(end.getDate() - w * 7);
      const start = new Date(end); start.setDate(start.getDate() - 6);
      const fmt = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
      const count = data.projects.filter(
        (p) => p.status === "已发布" && p.publishedDate >= fmt(start) && p.publishedDate <= fmt(end),
      ).length;
      out.push({ label: `${start.getMonth() + 1}/${start.getDate()}`, count });
    }
    return out;
  }, [data.projects]);
  const maxWeek = Math.max(1, ...weeks.map((w) => w.count));

  const toNum = (v: string) => (v.trim() === "" ? null : Number(v));
  return (
    <div className="space-y-6">
      <section>
        <SectionTitle>社媒数据复盘</SectionTitle>
        <p className="text-sm text-[var(--dim)]">手动录入各平台每日快照，不接第三方授权、不抓登录态。同平台同账号同日重复录入会覆盖更新。</p>
        <div className="mt-3 grid grid-cols-2 gap-2 rounded-lg border border-[var(--border)] bg-[var(--surface)] p-3 sm:grid-cols-4">
          <Labeled label="平台">
            <select aria-label="平台" className="field" value={form.platform}
              onChange={(e) => setForm({ ...form, platform: e.target.value })}>
              {PLATFORMS.map((p) => <option key={p} value={p}>{p}</option>)}
            </select>
          </Labeled>
          <Labeled label="账号名">
            <input aria-label="账号名" className="field" value={form.account}
              onChange={(e) => setForm({ ...form, account: e.target.value })} placeholder="可选" />
          </Labeled>
          <Labeled label="日期">
            <input aria-label="快照日期" type="date" className="field" value={form.date}
              onChange={(e) => setForm({ ...form, date: e.target.value })} />
          </Labeled>
          <Labeled label="粉丝数">
            <input aria-label="粉丝数" type="number" min={0} className="field" value={form.followers}
              onChange={(e) => setForm({ ...form, followers: e.target.value })} />
          </Labeled>
          <Labeled label="累计发文">
            <input aria-label="累计发文数" type="number" min={0} className="field" value={form.posts}
              onChange={(e) => setForm({ ...form, posts: e.target.value })} />
          </Labeled>
          <Labeled label="当日播放">
            <input aria-label="当日播放" type="number" min={0} className="field" value={form.views}
              onChange={(e) => setForm({ ...form, views: e.target.value })} />
          </Labeled>
          <Labeled label="当日点赞">
            <input aria-label="当日点赞" type="number" min={0} className="field" value={form.likes}
              onChange={(e) => setForm({ ...form, likes: e.target.value })} />
          </Labeled>
          <div className="flex items-end">
            <PrimaryBtn disabled={save.isPending} onClick={() => save.mutate({
              platform: form.platform, account: form.account, date: form.date,
              followers: toNum(form.followers), posts: toNum(form.posts),
              views: toNum(form.views), likes: toNum(form.likes), note: form.note,
            })}>录入快照</PrimaryBtn>
          </div>
          <ErrText error={save.error} />
        </div>
      </section>

      {platforms.length > 0 && (
        <section>
          <SectionTitle>各平台最新</SectionTitle>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
            {platforms.map((p) => {
              const snaps = data.snapshots.filter((s) => s.platform === p);
              const latest = snaps.at(-1);
              const prev = snaps.at(-2);
              const delta = latest?.followers != null && prev?.followers != null
                ? latest.followers - prev.followers : null;
              return (
                <div key={p} className="rounded-lg border border-[var(--border)] bg-[var(--surface)] p-3">
                  <p className="text-sm font-semibold">{p}{latest?.account ? ` · ${latest.account}` : ""}</p>
                  <p className="font-serif-cn mt-1 text-2xl font-black">
                    {fmtNum(latest?.followers)}
                    <span className="ml-1 text-xs font-normal text-[var(--dim)]">粉丝</span>
                  </p>
                  <p className="mt-0.5 text-xs text-[var(--dim)]">
                    {latest ? fmtDate(latest.date) : ""}
                    {delta != null && (
                      <span className={delta >= 0 ? "text-[var(--teal)]" : "text-[var(--danger)]"}>
                        {" "}较上次 {delta >= 0 ? "+" : ""}{delta}
                      </span>
                    )}
                  </p>
                  <p className="mt-0.5 text-xs text-[var(--dim)]">
                    累计发文 {fmtNum(latest?.posts)} · 当日播放 {fmtNum(latest?.views)}
                  </p>
                </div>
              );
            })}
          </div>
        </section>
      )}

      <section>
        <SectionTitle>粉丝趋势</SectionTitle>
        {chartData.length < 2 ? (
          <Empty text="至少录入两个日期的快照后，这里会出现各平台粉丝趋势线。" />
        ) : (
          <div className="rounded-lg border border-[var(--border)] bg-[var(--surface)] p-2">
            <ResponsiveContainer width="100%" height={240}>
              <LineChart data={chartData} margin={{ top: 8, right: 12, bottom: 0, left: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
                <XAxis dataKey="date" tick={{ fontSize: 11, fill: "var(--dim)" }} />
                <YAxis tick={{ fontSize: 11, fill: "var(--dim)" }} width={48}
                  tickFormatter={(v: number) => fmtNum(v)} />
                <Tooltip />
                {platforms.map((p, i) => (
                  <Line key={p} type="monotone" dataKey={p} name={p}
                    stroke={CHART_COLORS[i % CHART_COLORS.length]} strokeWidth={2}
                    dot={{ r: 2.5 }} connectNulls />
                ))}
              </LineChart>
            </ResponsiveContainer>
            <div className="flex flex-wrap gap-3 px-2 pb-1">
              {platforms.map((p, i) => (
                <span key={p} className="text-xs" style={{ color: CHART_COLORS[i % CHART_COLORS.length] }}>● {p}</span>
              ))}
            </div>
          </div>
        )}
      </section>

      <section>
        <SectionTitle>发文频率 · 近 8 周</SectionTitle>
        <div className="rounded-lg border border-[var(--border)] bg-[var(--surface)] p-4">
          <div className="flex items-end gap-2" role="img" aria-label="近八周每周发布条数柱状图">
            {weeks.map((w) => (
              <div key={w.label} className="flex flex-1 flex-col items-center gap-1">
                <span className="text-xs font-semibold">{w.count}</span>
                <div className="w-full rounded-t bg-[var(--accent)]"
                  style={{ height: `${Math.max(4, (w.count / maxWeek) * 72)}px`, opacity: w.count ? 1 : 0.25 }} />
                <span className="text-[11px] text-[var(--dim)]">{w.label}周</span>
              </div>
            ))}
          </div>
          <p className="mt-2 text-xs text-[var(--dim)]">按流水线中「已发布」项目的发布日期统计。</p>
        </div>
      </section>

      {data.snapshots.length > 0 && (
        <section>
          <SectionTitle>快照记录</SectionTitle>
          <ul className="divide-y divide-[var(--border)]">
            {[...data.snapshots].reverse().slice(0, 30).map((s) => (
              <li key={s.id} className="flex items-center gap-2 py-2 text-sm">
                <span className="w-24 shrink-0 text-[var(--dim)]">{fmtDate(s.date)}</span>
                <span className="font-medium">{s.platform}</span>
                <span className="flex-1 tabular-nums text-[var(--dim)]">
                  粉丝 {fmtNum(s.followers)} · 发文 {fmtNum(s.posts)} · 播放 {fmtNum(s.views)} · 赞 {fmtNum(s.likes)}
                </span>
                <GhostBtn danger onClick={() => del.mutate(s.id)}>删除</GhostBtn>
              </li>
            ))}
          </ul>
          <ErrText error={del.error} />
        </section>
      )}
    </div>
  );
}

/* ---------------- 时间线待办 ---------------- */

export function TodosView({ data }: { data: Data }) {
  const [date, setDate] = useState(todayStr());
  const [title, setTitle] = useState("");
  const [time, setTime] = useState("");
  const [note, setNote] = useState("");
  const [msg, setMsg] = useState("");
  const add = useAct(
    (args: Parameters<typeof api.saveTodo>[0]) => api.saveTodo(args),
    () => { setTitle(""); setTime(""); setNote(""); },
  );
  const update = useAct((args: Parameters<typeof api.saveTodo>[0]) => api.saveTodo(args));
  const del = useAct((id: number) => api.deleteTodo({ id }));

  const dayTodos = data.todos.filter((t) => t.date === date);
  const yesterdayOpen = data.todos.filter((t) => t.date < todayStr() && t.status !== "已完成");
  const invalidate = useInvalidate();
  const carryOver = async () => {
    for (const t of yesterdayOpen) {
      await api.saveTodo({ id: t.id, title: t.title, date: todayStr(), time: t.time, status: "待办", note: t.note });
    }
    setMsg(`已把 ${yesterdayOpen.length} 条未完成任务挪到今天。`);
    invalidate();
  };

  return (
    <div className="space-y-5">
      <section>
        <SectionTitle>时间线待办</SectionTitle>
        <div className="rounded-lg border border-[var(--border)] bg-[var(--surface)] p-3">
          <h3 className="text-sm font-semibold">晨间整理</h3>
          <p className="mt-1 text-sm leading-6 text-[var(--dim)]">
            今天 {data.todos.filter((t) => t.date === todayStr() && t.status !== "已完成").length} 项未完成；
            往日积压 {yesterdayOpen.length} 项。
            {data.radar.filter((r) => r.status === "待筛选").length > 0 &&
              `雷达还有 ${data.radar.filter((r) => r.status === "待筛选").length} 条待筛选。`}
          </p>
          {yesterdayOpen.length > 0 && (
            <div className="mt-2">
              <GhostBtn onClick={() => void carryOver()}>把积压任务挪到今天</GhostBtn>
            </div>
          )}
          {msg && <p className="mt-2 text-sm text-[var(--teal)]">{msg}</p>}
        </div>
        <div className="mt-4 flex flex-wrap items-center gap-1.5">
          {([["今天", todayStr()], ["明天", todayStr(1)], ["后天", todayStr(2)]] as const).map(([label, d]) => (
            <button key={label} type="button" aria-pressed={date === d} onClick={() => setDate(d)}
              className={`rounded-full px-3.5 py-1.5 text-sm font-medium ${date === d ? "bg-[var(--ink)] text-[var(--bg)]" : "border border-[var(--border)] text-[var(--dim)]"}`}>
              {label}
            </button>
          ))}
          <input aria-label="选择日期" type="date" className="field w-40" value={date}
            onChange={(e) => setDate(e.target.value)} />
          <span className="text-sm text-[var(--dim)]">{fmtDate(date)}</span>
        </div>
      </section>

      <section>
        {dayTodos.length === 0 ? <Empty text={`${fmtDate(date)}还没有任务，在下面添加。`} /> : (
          <ol className="relative ml-2 space-y-0 border-l-2 border-[var(--border)]">
            {dayTodos.map((t) => (
              <li key={t.id} className="relative pb-4 pl-6">
                <span className={`absolute -left-[7px] top-1.5 h-3 w-3 rounded-full border-2 ${
                  t.status === "已完成" ? "border-[var(--teal)] bg-[var(--teal)]"
                    : t.status === "进行中" ? "border-[var(--accent)] bg-[var(--accent)]"
                      : "border-[var(--border)] bg-[var(--surface)]"
                }`} />
                <p className="text-xs tabular-nums text-[var(--dim)]">{t.time || "未定时间"}</p>
                <p className={`text-sm font-medium ${t.status === "已完成" ? "text-[var(--dim)] line-through" : ""}`}>{t.title}</p>
                {t.note && <p className="text-sm text-[var(--dim)]">{t.note}</p>}
                <div className="mt-1.5 flex flex-wrap gap-2">
                  {t.status === "待办" && (
                    <PrimaryBtn onClick={() => update.mutate({ id: t.id, title: t.title, date: t.date, time: t.time, status: "进行中", note: t.note })}>
                      开始
                    </PrimaryBtn>
                  )}
                  {t.status !== "已完成" && (
                    <GhostBtn onClick={() => update.mutate({ id: t.id, title: t.title, date: t.date, time: t.time, status: "已完成", note: t.note })}>
                      完成
                    </GhostBtn>
                  )}
                  {t.status === "已完成" && (
                    <GhostBtn onClick={() => update.mutate({ id: t.id, title: t.title, date: t.date, time: t.time, status: "待办", note: t.note })}>
                      恢复
                    </GhostBtn>
                  )}
                  <GhostBtn danger onClick={() => del.mutate(t.id)}>删除</GhostBtn>
                </div>
              </li>
            ))}
          </ol>
        )}
        <ErrText error={update.error || del.error} />
      </section>

      <section className="rounded-lg border border-[var(--border)] bg-[var(--surface)] p-3">
        <h3 className="mb-2 text-sm font-semibold">添加任务到 {fmtDate(date)}</h3>
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-[1fr_8rem]">
          <input aria-label="任务标题" className="field" value={title}
            onChange={(e) => setTitle(e.target.value)} placeholder="要做什么（必填）" />
          <input aria-label="任务时间" type="time" className="field" value={time}
            onChange={(e) => setTime(e.target.value)} />
          <input aria-label="任务备注" className="field sm:col-span-2" value={note}
            onChange={(e) => setNote(e.target.value)} placeholder="备注（可选）" />
        </div>
        <div className="mt-2">
          <PrimaryBtn disabled={add.isPending || !title.trim()} onClick={() => add.mutate({
            title: title.trim(), date, time, status: "待办", note,
          })}>添加任务</PrimaryBtn>
          <ErrText error={add.error} />
        </div>
      </section>
    </div>
  );
}

/* ---------------- 灵感收藏箱 ---------------- */

export function InboxView({ data }: { data: Data }) {
  const [linkUrl, setLinkUrl] = useState("");
  const [title, setTitle] = useState("");
  const [note, setNote] = useState("");
  const [tags, setTags] = useState("");
  const [msg, setMsg] = useState("");
  const [tagFilter, setTagFilter] = useState("");
  const importLink = useAct(
    (u: string) => api.importLink({ url: u, target: "inspiration" }),
    (res) => { setLinkUrl(""); setMsg(res.fetched ? `已收藏：${res.title}` : "没抓到标题，已按链接收藏，可补备注。"); },
  );
  const add = useAct(
    (args: Parameters<typeof api.saveInspiration>[0]) => api.saveInspiration(args),
    () => { setTitle(""); setNote(""); setTags(""); },
  );
  const convert = useAct((id: number) => api.convertInspiration({ id }),
    () => setMsg("已转入选题库，去流水线选题区看。"));
  const del = useAct((id: number) => api.deleteInspiration({ id }));
  const allTags = Array.from(new Set(
    data.inspirations.flatMap((i) => i.tags.split(/[,，\s]+/).filter(Boolean)),
  ));
  const visible = data.inspirations.filter(
    (i) => !tagFilter || i.tags.split(/[,，\s]+/).includes(tagFilter),
  );
  return (
    <div className="space-y-5">
      <section>
        <SectionTitle>灵感收藏箱</SectionTitle>
        <div className="space-y-2 rounded-lg border border-[var(--border)] bg-[var(--surface)] p-3">
          <div className="flex gap-2">
            <input aria-label="粘贴链接收藏" className="field flex-1" value={linkUrl}
              onChange={(e) => setLinkUrl(e.target.value)} placeholder="粘贴链接，自动抓标题收藏" />
            <PrimaryBtn disabled={importLink.isPending || !linkUrl.trim()} onClick={() => importLink.mutate(linkUrl.trim())}>
              {importLink.isPending ? "抓取中…" : "收藏"}
            </PrimaryBtn>
          </div>
          {msg && <p className="text-sm text-[var(--teal)]">{msg}</p>}
          <ErrText error={importLink.error} />
          <details>
            <summary className="cursor-pointer text-sm text-[var(--dim)]">手动记一条灵感</summary>
            <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-2">
              <input aria-label="灵感标题" className="field" value={title}
                onChange={(e) => setTitle(e.target.value)} placeholder="标题" />
              <input aria-label="灵感标签" className="field" value={tags}
                onChange={(e) => setTags(e.target.value)} placeholder="标签，空格分隔" />
              <textarea aria-label="灵感备注" className="field sm:col-span-2" rows={2} value={note}
                onChange={(e) => setNote(e.target.value)} placeholder="为什么值得记、能变成什么内容" />
            </div>
            <div className="mt-2">
              <PrimaryBtn disabled={add.isPending || (!title.trim() && !note.trim())} onClick={() => add.mutate({
                title: title.trim(), url: "", note, tags,
              })}>记下来</PrimaryBtn>
              <ErrText error={add.error} />
            </div>
          </details>
        </div>
        {allTags.length > 0 && (
          <div className="mt-3 flex flex-wrap gap-1.5">
            <button type="button" aria-pressed={!tagFilter} onClick={() => setTagFilter("")}
              className={`rounded-full px-3 py-1 text-xs ${!tagFilter ? "bg-[var(--accent)] text-[var(--on-accent)]" : "border border-[var(--border)] text-[var(--dim)]"}`}>
              全部
            </button>
            {allTags.map((t) => (
              <button key={t} type="button" aria-pressed={tagFilter === t} onClick={() => setTagFilter(t)}
                className={`rounded-full px-3 py-1 text-xs ${tagFilter === t ? "bg-[var(--accent)] text-[var(--on-accent)]" : "border border-[var(--border)] text-[var(--dim)]"}`}>
                #{t}
              </button>
            ))}
          </div>
        )}
      </section>
      <section>
        {visible.length === 0 ? <Empty text="收藏箱空着。刷到好帖子、好案例，先丢进来再说。" /> : (
          <ul className="space-y-2">
            {visible.map((i) => (
              <li key={i.id} className="rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 py-2.5">
                <div className="flex flex-wrap items-center gap-1.5">
                  {i.converted === 1 && <Chip tone="teal">已转选题</Chip>}
                  {i.tags.split(/[,，\s]+/).filter(Boolean).map((t) => <Chip key={t}>#{t}</Chip>)}
                  <span className="text-xs text-[var(--dim)]">{fmtDate(new Date(i.createdAt).toISOString().slice(0, 10))}</span>
                </div>
                <p className="mt-1.5 text-sm font-medium leading-5">{i.title || i.url || "（无标题）"}</p>
                {i.note && <p className="mt-1 line-clamp-3 text-sm text-[var(--dim)]">{i.note}</p>}
                <div className="mt-2 flex flex-wrap gap-2">
                  {i.converted === 0 && <PrimaryBtn onClick={() => convert.mutate(i.id)}>转选题 →</PrimaryBtn>}
                  {i.url && <a className="self-center text-sm text-[var(--accent)] underline" href={i.url} target="_blank" rel="noreferrer">原链接 ↗</a>}
                  <GhostBtn danger onClick={() => del.mutate(i.id)}>删除</GhostBtn>
                </div>
              </li>
            ))}
          </ul>
        )}
        <ErrText error={convert.error || del.error} />
      </section>
    </div>
  );
}

/* ---------------- 模板菜单 + 空间管理 ---------------- */

const TEMPLATES: { name: string; en: string; desc: string; tab: TabId | null; module: string }[] = [
  { name: "内容日历", en: "Content Calendar", desc: "选题、排期、发布状态一屏看", tab: "pipeline", module: "流水线 · 排期区" },
  { name: "内容生产线", en: "Content Pipeline", desc: "灵感到发布，按阶段与平台推进", tab: "pipeline", module: "流水线 · 创作区" },
  { name: "提示词工坊", en: "Prompt Studio", desc: "提示词分类收藏、一键复制", tab: "video", module: "视频前期 · 提示词灵感库" },
  { name: "AI 视频工作流", en: "AI Video Workflow", desc: "分镜表、逐镜提示词、交付清单", tab: "video", module: "视频前期 · 策划台" },
  { name: "姿势提示词生成器", en: "Pose Prompt Generator", desc: "选姿势拼可粘贴提示词", tab: "image", module: "生图参数台" },
  { name: "灵感收集箱", en: "Idea Capture", desc: "先记下来，回头再整理", tab: "inbox", module: "灵感收藏箱" },
  { name: "晨间简报", en: "Morning Briefing", desc: "今日议程、要事与提醒", tab: "home", module: "指挥中心 · 今晨简报" },
  { name: "任务看板", en: "Task Board", desc: "按优先级推进任务", tab: "todos", module: "时间线待办" },
  { name: "应用中枢", en: "App Hub", desc: "常用入口钉在一处", tab: "home", module: "指挥中心 · 快捷入口" },
  { name: "免费额度雷达", en: "Free Credit Radar", desc: "手动登记免费额度与到期预警", tab: "benefits", module: "免费福利雷达" },
];

export function MoreView({ data, go }: { data: Data; go: (t: TabId) => void }) {
  const modules: { name: string; tab: TabId; stat: string }[] = [
    { name: "指挥中心", tab: "home", stat: `今日待办 ${data.todos.filter((t) => t.date === todayStr() && t.status !== "已完成").length}` },
    { name: "自媒体创作中心", tab: "pipeline", stat: `项目 ${data.projects.length} · 选题 ${data.topics.filter((t) => t.status === "待做").length} 待做` },
    { name: "选题雷达", tab: "radar", stat: `待筛选 ${data.radar.filter((r) => r.status === "待筛选").length}` },
    { name: "AI 视频前期工作台", tab: "video", stat: `策划 ${data.boards.length} · 提示词精选 ${data.prompts.length}` },
    { name: "生图参数台", tab: "image", stat: `预设 ${data.presets.length}` },
    { name: "社媒数据复盘", tab: "data", stat: `快照 ${data.snapshots.length}` },
    { name: "时间线待办", tab: "todos", stat: `未完成 ${data.todos.filter((t) => t.status !== "已完成").length}` },
    { name: "灵感收藏箱", tab: "inbox", stat: `收藏 ${data.inspirations.length}` },
  ];
  return (
    <div className="space-y-7">
      <section>
        <SectionTitle>模板菜单 · coing-one 48 模板</SectionTitle>
        <p className="text-sm leading-6 text-[var(--dim)]">
          以下为 48 个模板中与创作相关的部分，已按全栈方式整合进本空间对应模块；完整模板库见{" "}
          <a className="text-[var(--accent)] underline" href="https://github.com/coing-one/muse-space" target="_blank" rel="noreferrer">
            coing-one/muse-space ↗
          </a>。
        </p>
        <ul className="mt-3 divide-y divide-[var(--border)]">
          {TEMPLATES.map((t) => (
            <li key={t.en} className="flex items-center gap-3 py-2.5">
              <div className="flex-1">
                <p className="text-sm font-semibold">{t.name} <span className="font-normal text-[var(--dim)]">{t.en}</span></p>
                <p className="text-sm text-[var(--dim)]">{t.desc}</p>
              </div>
              {t.tab ? (
                <GhostBtn onClick={() => go(t.tab as TabId)}>{t.module} →</GhostBtn>
              ) : (
                <Chip>{t.module}</Chip>
              )}
            </li>
          ))}
        </ul>
      </section>

      <section>
        <SectionTitle>空间管理 · 只读盘点</SectionTitle>
        <ul className="space-y-2">
          <li className="rounded-lg border-2 border-[var(--ink)] bg-[var(--surface)] p-3">
            <p className="font-serif-cn font-bold">AI 创作中枢（本空间）</p>
            <p className="mt-1 text-sm text-[var(--dim)]">全部 24 个模块（指挥/创作/视频/数据/工具/房间六组），任何创作者装上即可用。每日早晨自动刷新雷达一次；涉及账号密钥一律手动录入或自行连接。</p>
            <ul className="mt-2 divide-y divide-[var(--border)]">
              {modules.map((m) => (
                <li key={m.tab} className="flex items-center gap-2 py-1.5 text-sm">
                  <span className="flex-1">{m.name}</span>
                  <span className="text-[var(--dim)]">{m.stat}</span>
                  <button type="button" className="font-medium text-[var(--accent)] underline" onClick={() => go(m.tab)}>打开</button>
                </li>
              ))}
            </ul>
          </li>
          <li className="rounded-lg border border-[var(--border)] bg-[var(--surface)] p-3">
            <p className="font-serif-cn font-bold">你自己的其他空间与工具</p>
            <p className="mt-1 text-sm leading-6 text-[var(--dim)]">
              生图生视频、福利监控等需求，用你自己常用的工具即可；把链接钉到指挥中心的「快捷入口」，
              策划好的标准提示词复制过去生成。想把本空间分享给朋友，见「分享与安装」页。
            </p>
            <button type="button" className="mt-1 text-sm font-medium text-[var(--accent)] underline" onClick={() => go("share")}>
              分享与安装说明 →
            </button>
          </li>
        </ul>
        <p className="mt-3 text-sm leading-6 text-[var(--dim)]">
          本面板只做盘点，不删除、不修改任何空间。空间之间不能直接互通数据，跨空间靠复制提示词与手动转手。
        </p>
      </section>

      <section>
        <SectionTitle>来源与边界</SectionTitle>
        <ul className="list-disc space-y-1.5 pl-5 text-sm leading-6 text-[var(--dim)]">
          <li>提示词精选索引来自 apimodels/muse-video-prompts（CC BY 4.0），保留作者署名与原帖链接，未整库搬运。</li>
          <li>雷达自动条目来自公开网页搜索，标注来源；各平台热榜只提供公开入口链接，不抓登录态。</li>
          <li>社媒数据全部手动录入，不接第三方账号授权。</li>
          <li>本空间不生图生视频、不消耗生成额度；推荐流程「五要素拆解 → 审核提示词 → 确认后生成」，规则可在视频前期页自定义。</li>
        </ul>
      </section>
    </div>
  );
}
