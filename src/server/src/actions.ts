import { defineAction, z, type ActionsModule, type Ctx } from "@hatch/space-sdk";
import { asc, desc, eq } from "drizzle-orm";
import * as schema from "./schema";

const ok = z.object({ ok: z.literal(true), id: z.number() });
const okOnly = z.object({ ok: z.literal(true) });
const str = (max = 2000) => z.string().max(max).default("");
const numOrNull = z.number().int().min(0).max(999999999).nullable().default(null);

const profileRow = z.object({
  accountName: z.string(), positioning: z.string(), audience: z.string(),
  pillars: z.string(), platforms: z.string(), cadence: z.string(), note: z.string(),
});
const materialRow = z.object({
  id: z.number(), title: z.string(), url: z.string(), note: z.string(),
  tags: z.string(), createdAt: z.number(),
});
const topicRow = z.object({
  id: z.number(), title: z.string(), angle: z.string(), platform: z.string(),
  priority: z.string(), status: z.string(), source: z.string(), url: z.string(),
  note: z.string(), createdAt: z.number(),
});
const projectRow = z.object({
  id: z.number(), title: z.string(), hook: z.string(), script: z.string(),
  caption: z.string(), tags: z.string(), shootNotes: z.string(), platform: z.string(),
  status: z.string(), scheduledDate: z.string(), publishedDate: z.string(),
  views: z.number().nullable(), likes: z.number().nullable(),
  comments: z.number().nullable(), shares: z.number().nullable(),
  favorites: z.number().nullable(), reviewNote: z.string(),
  topicId: z.number().nullable(), createdAt: z.number(), updatedAt: z.number(),
});
const radarRow = z.object({
  id: z.number(), title: z.string(), url: z.string(), source: z.string(),
  platform: z.string(), category: z.string(), priority: z.string(), status: z.string(),
  discardReason: z.string(), snippet: z.string(), dupNote: z.string(),
  origin: z.string(), createdAt: z.number(),
});
const promptRow = z.object({
  id: z.number(), extId: z.string(), titleZh: z.string(), titleEn: z.string(),
  category: z.string(), categoryZh: z.string(), author: z.string(),
  authorUrl: z.string(), url: z.string(), body: z.string(),
  language: z.string(), pubDate: z.string(),
});
const boardRow = z.object({
  id: z.number(), title: z.string(), aspect: z.string(),
  referenceNotes: z.string(), goal: z.string(), status: z.string(), createdAt: z.number(),
});
const shotRow = z.object({
  id: z.number(), boardId: z.number(), idx: z.number(), visual: z.string(),
  camera: z.string(), duration: z.string(), voiceover: z.string(), subtitle: z.string(),
  elCamera: z.string(), elSubject: z.string(), elScene: z.string(),
  elLight: z.string(), elStyle: z.string(), standardPrompt: z.string(),
});
const presetRow = z.object({
  id: z.number(), name: z.string(), params: z.string(), prompt: z.string(),
  createdAt: z.number(),
});
const snapshotRow = z.object({
  id: z.number(), platform: z.string(), account: z.string(), date: z.string(),
  followers: z.number().nullable(), posts: z.number().nullable(),
  views: z.number().nullable(), likes: z.number().nullable(), note: z.string(),
});
const todoRow = z.object({
  id: z.number(), title: z.string(), date: z.string(), time: z.string(),
  status: z.string(), note: z.string(), createdAt: z.number(),
});
const inspirationRow = z.object({
  id: z.number(), title: z.string(), url: z.string(), note: z.string(),
  tags: z.string(), converted: z.number(), createdAt: z.number(),
});
const recordRow = z.object({
  id: z.number(), module: z.string(), title: z.string(), status: z.string(),
  date: z.string(), amount: z.number().nullable(), data: z.string(),
  createdAt: z.number(), updatedAt: z.number(),
});
const briefingRow = z.object({
  id: z.number(), date: z.string(), text: z.string(), updatedAt: z.number(),
});

async function setMeta(ctx: Ctx, key: string, value: string) {
  const db = ctx.db<typeof schema>();
  const existing = await db.select().from(schema.meta).where(eq(schema.meta.key, key));
  if (existing.length) {
    await db.update(schema.meta).set({ value }).where(eq(schema.meta.key, key));
  } else {
    await db.insert(schema.meta).values({ key, value });
  }
}

function normalizeTitle(s: string): string {
  return s.toLowerCase().replace(/[\s\p{P}\p{S}]/gu, "");
}

function similarTitle(a: string, b: string): boolean {
  const na = normalizeTitle(a);
  const nb = normalizeTitle(b);
  if (na.length < 6 || nb.length < 6) return na === nb && na.length > 0;
  return na.includes(nb) || nb.includes(na);
}

const RADAR_QUERIES: { q: string; category: string }[] = [
  { q: "AI大模型 最新发布 动态 新闻", category: "大模型动态" },
  { q: "AI工具 新产品 上线 值得试", category: "AI工具" },
  { q: "AI视频生成 生图 新模型 玩法", category: "AI视频/生图" },
];

async function runRefreshRadar(ctx: Ctx): Promise<{ added: number; skipped: number; error: string }> {
  const db = ctx.db<typeof schema>();
  const [radar, topics, projects] = await Promise.all([
    db.select().from(schema.radarItems),
    db.select().from(schema.topics),
    db.select().from(schema.projects),
  ]);
  const seenUrls = new Set(radar.map((r) => r.url).filter(Boolean));
  let added = 0;
  let skipped = 0;
  const errors: string[] = [];
  for (const { q, category } of RADAR_QUERIES) {
    let results: { title: string; url: string | null; source: string | null; snippet: string | null }[] = [];
    try {
      const res = await ctx.tool.web_search(q);
      results = res.content.results.slice(0, 8);
    } catch (e) {
      errors.push(e instanceof Error ? e.message : String(e));
      continue;
    }
    for (const r of results) {
      const title = (r.title ?? "").trim();
      const url = (r.url ?? "").trim();
      if (!title) { skipped++; continue; }
      if (url && seenUrls.has(url)) { skipped++; continue; }
      if (radar.some((x) => similarTitle(x.title, title))) { skipped++; continue; }
      const dupTopic = topics.find((t) => similarTitle(t.title, title));
      const dupProject = projects.find((p) => similarTitle(p.title, title));
      const dupNote = dupProject
        ? `疑似与已${dupProject.status === "已发布" ? "发布" : "立项"}内容《${dupProject.title}》重复`
        : dupTopic
          ? `疑似与选题库《${dupTopic.title}》重复`
          : "";
      await db.insert(schema.radarItems).values({
        title: title.slice(0, 300),
        url,
        source: (r.source ?? "").slice(0, 120),
        platform: "",
        category,
        priority: "中",
        status: "待筛选",
        snippet: (r.snippet ?? "").replace(/\s+/g, " ").slice(0, 400),
        dupNote,
        origin: "自动",
      });
      if (url) seenUrls.add(url);
      added++;
    }
  }
  await setMeta(ctx, "radar_refreshed_at", new Date().toISOString());
  await setMeta(ctx, "radar_last_added", String(added));
  ctx.invalidateQueries();
  return { added, skipped, error: errors.join("；") };
}

interface PromptJson {
  id?: string; title_zh?: string; title_en?: string; category?: string;
  category_zh?: string; author?: string; author_url?: string; url?: string;
  text?: string; language?: string; date?: string;
}

async function runSyncPrompts(ctx: Ctx): Promise<{ count: number; total: number; error: string }> {
  const db = ctx.db<typeof schema>();
  try {
    const resp = await fetch(
      "https://raw.githubusercontent.com/apimodels/muse-video-prompts/main/data/prompts.json",
      { signal: AbortSignal.timeout(20000) },
    );
    if (!resp.ok) throw new Error(`数据源返回 ${resp.status}`);
    const data = (await resp.json()) as PromptJson[];
    if (!Array.isArray(data) || data.length === 0) throw new Error("数据源为空");
    // 精选索引：每分类前 2 条，保留署名与原帖链接，不整库搬运。
    const perCat = new Map<string, number>();
    const picked: PromptJson[] = [];
    for (const item of data) {
      const cat = item.category ?? "";
      const n = perCat.get(cat) ?? 0;
      if (n >= 2) continue;
      perCat.set(cat, n + 1);
      picked.push(item);
    }
    await db.delete(schema.promptIndex);
    for (const item of picked) {
      await db.insert(schema.promptIndex).values({
        extId: item.id ?? `x-${picked.indexOf(item)}`,
        titleZh: (item.title_zh ?? "").slice(0, 300),
        titleEn: (item.title_en ?? "").slice(0, 300),
        category: item.category ?? "",
        categoryZh: item.category_zh ?? "",
        author: item.author ?? "",
        authorUrl: item.author_url ?? "",
        url: item.url ?? "",
        body: (item.text ?? "").slice(0, 12000),
        language: item.language ?? "",
        pubDate: item.date ?? "",
      });
    }
    await setMeta(ctx, "prompt_synced_at", new Date().toISOString());
    await setMeta(ctx, "prompt_total", String(data.length));
    ctx.invalidateQueries();
    return { count: picked.length, total: data.length, error: "" };
  } catch (e) {
    return { count: 0, total: 0, error: e instanceof Error ? e.message : String(e) };
  }
}

function decodeEntities(s: string): string {
  return s
    .replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'")
    .replace(/&#(\d+);/g, (_, n: string) => String.fromCodePoint(Number(n)))
    .trim();
}

async function fetchLinkMeta(url: string): Promise<{ title: string; description: string }> {
  try {
    const resp = await fetch(url, {
      signal: AbortSignal.timeout(9000),
      headers: { "user-agent": "Mozilla/5.0 (compatible; MuseSpace/1.0)" },
      redirect: "follow",
    });
    if (!resp.ok) return { title: "", description: "" };
    const html = (await resp.text()).slice(0, 300000);
    const ogTitle = html.match(/<meta[^>]+property=["']og:title["'][^>]+content=["']([^"']+)["']/i)?.[1]
      ?? html.match(/<meta[^>]+content=["']([^"']+)["'][^>]+property=["']og:title["']/i)?.[1];
    const titleTag = html.match(/<title[^>]*>([^<]+)<\/title>/i)?.[1];
    const desc = html.match(/<meta[^>]+(?:name|property)=["'](?:description|og:description)["'][^>]+content=["']([^"']+)["']/i)?.[1] ?? "";
    return {
      title: decodeEntities(ogTitle ?? titleTag ?? "").slice(0, 300),
      description: decodeEntities(desc).slice(0, 400),
    };
  } catch {
    return { title: "", description: "" };
  }
}

export const Actions = {
  bootstrap: defineAction({
    description: "一次返回创作中枢全部数据：定位卡、素材、选题、项目、雷达、提示词索引、分镜、生图预设、社媒快照、待办、灵感、简报与同步状态。",
    request: z.object({}),
    response: z.object({
      profile: profileRow,
      materials: z.array(materialRow),
      topics: z.array(topicRow),
      projects: z.array(projectRow),
      radar: z.array(radarRow),
      prompts: z.array(promptRow),
      boards: z.array(boardRow),
      shots: z.array(shotRow),
      presets: z.array(presetRow),
      snapshots: z.array(snapshotRow),
      todos: z.array(todoRow),
      inspirations: z.array(inspirationRow),
      briefings: z.array(briefingRow),
      records: z.array(recordRow),
      meta: z.record(z.string(), z.string()),
    }),
    async handler(ctx) {
      const db = ctx.db<typeof schema>();
      const [profileRows, materials, topics, projects, radar, prompts, boards, shots, presets, snapshots, todos, inspirations, briefings, metaRows, recordRows] =
        await Promise.all([
          db.select().from(schema.profile),
          db.select().from(schema.materials).orderBy(desc(schema.materials.id)),
          db.select().from(schema.topics).orderBy(desc(schema.topics.id)),
          db.select().from(schema.projects).orderBy(desc(schema.projects.updatedAt)),
          db.select().from(schema.radarItems).orderBy(desc(schema.radarItems.id)).limit(300),
          db.select().from(schema.promptIndex).orderBy(asc(schema.promptIndex.categoryZh), asc(schema.promptIndex.extId)),
          db.select().from(schema.boards).orderBy(desc(schema.boards.id)),
          db.select().from(schema.shots).orderBy(asc(schema.shots.boardId), asc(schema.shots.idx), asc(schema.shots.id)),
          db.select().from(schema.presets).orderBy(desc(schema.presets.id)),
          db.select().from(schema.snapshots).orderBy(asc(schema.snapshots.date)),
          db.select().from(schema.todos).orderBy(asc(schema.todos.date), asc(schema.todos.time), asc(schema.todos.id)),
          db.select().from(schema.inspirations).orderBy(desc(schema.inspirations.id)),
          db.select().from(schema.briefings).orderBy(desc(schema.briefings.date)).limit(30),
          db.select().from(schema.meta),
          db.select().from(schema.records).orderBy(desc(schema.records.id)).limit(2000),
        ]);
      const p = profileRows[0];
      return {
        profile: p
          ? { accountName: p.accountName, positioning: p.positioning, audience: p.audience, pillars: p.pillars, platforms: p.platforms, cadence: p.cadence, note: p.note }
          : { accountName: "", positioning: "", audience: "", pillars: "", platforms: "", cadence: "", note: "" },
        materials: materials.map((r) => ({ ...r, createdAt: r.createdAt.getTime() })),
        topics: topics.map((r) => ({ ...r, createdAt: r.createdAt.getTime() })),
        projects: projects.map((r) => ({ ...r, createdAt: r.createdAt.getTime(), updatedAt: r.updatedAt.getTime() })),
        radar: radar.map((r) => ({ ...r, createdAt: r.createdAt.getTime() })),
        prompts,
        boards: boards.map((r) => ({ ...r, createdAt: r.createdAt.getTime() })),
        shots,
        presets: presets.map((r) => ({ ...r, createdAt: r.createdAt.getTime() })),
        snapshots,
        todos: todos.map((r) => ({ ...r, createdAt: r.createdAt.getTime() })),
        inspirations: inspirations.map((r) => ({ ...r, createdAt: r.createdAt.getTime() })),
        briefings: briefings.map((r) => ({ ...r, updatedAt: r.updatedAt.getTime() })),
        meta: Object.fromEntries(metaRows.map((r) => [r.key, r.value])),
        records: recordRows.map((r) => ({ ...r, createdAt: r.createdAt.getTime(), updatedAt: r.updatedAt.getTime() })),
      };
    },
  }),

  saveProfile: defineAction({
    description: "保存账号定位卡（账号名、定位、受众、内容支柱、平台、更新节奏）。",
    request: profileRow,
    response: okOnly,
    async handler(ctx, args): Promise<z.infer<typeof okOnly>> {
      const db = ctx.db<typeof schema>();
      const existing = await db.select().from(schema.profile);
      if (existing.length) await db.update(schema.profile).set(args).where(eq(schema.profile.id, 1));
      else await db.insert(schema.profile).values({ id: 1, ...args });
      ctx.invalidateQueries();
      return { ok: true };
    },
  }),

  completeOnboarding: defineAction({
    description: "完成首次使用引导：保存创作者自己的昵称、账号定位与主平台，并标记已引导。",
    request: z.object({
      accountName: z.string().trim().max(80).default(""),
      positioning: z.string().trim().max(200).default(""),
      platforms: z.string().trim().max(200).default(""),
    }),
    response: okOnly,
    async handler(ctx, args): Promise<z.infer<typeof okOnly>> {
      const db = ctx.db<typeof schema>();
      const existing = await db.select().from(schema.profile);
      const base = existing[0]
        ? { accountName: existing[0].accountName, positioning: existing[0].positioning, audience: existing[0].audience, pillars: existing[0].pillars, platforms: existing[0].platforms, cadence: existing[0].cadence, note: existing[0].note }
        : { accountName: "", positioning: "", audience: "", pillars: "", platforms: "", cadence: "", note: "" };
      const merged = {
        ...base,
        accountName: args.accountName || base.accountName,
        positioning: args.positioning || base.positioning,
        platforms: args.platforms || base.platforms,
      };
      if (existing.length) await db.update(schema.profile).set(merged).where(eq(schema.profile.id, 1));
      else await db.insert(schema.profile).values({ id: 1, ...merged });
      await setMeta(ctx, "onboarded", "1");
      ctx.invalidateQueries();
      return { ok: true };
    },
  }),

  saveSetting: defineAction({
    description: "保存可配置设置：视频生成规则、分享仓库链接、引导完成标记。",
    request: z.object({
      key: z.enum(["video_rule", "share_repo_url", "onboarded"]),
      value: z.string().max(4000),
    }),
    response: okOnly,
    async handler(ctx, args): Promise<z.infer<typeof okOnly>> {
      await setMeta(ctx, args.key, args.value);
      ctx.invalidateQueries();
      return { ok: true };
    },
  }),

  seedExamples: defineAction({
    description: "载入明确标注【示例】的演示数据，方便新用户看懂各模块用法；可用 clearExamples 一键清空。",
    request: z.object({}),
    response: z.object({ ok: z.literal(true), added: z.number() }),
    async handler(ctx): Promise<{ ok: true; added: number }> {
      const db = ctx.db<typeof schema>();
      const today = new Date();
      const fmt = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
      const inDays = (n: number) => { const d = new Date(today); d.setDate(d.getDate() + n); return fmt(d); };
      let added = 0;
      const existingTopics = await db.select().from(schema.topics);
      if (!existingTopics.some((t) => t.title.startsWith("【示例】"))) {
        await db.insert(schema.topics).values({
          title: "【示例】用 AI 把一条热点做成 60 秒视频", angle: "示例角度：先讲结论，再演示三步操作",
          platform: "抖音", priority: "高", status: "待做", source: "示例", url: "", note: "示例数据，可在分享页一键清空",
        }); added++;
        await db.insert(schema.projects).values({
          title: "【示例】我的第一条 AI 工具实测", hook: "示例钩子：这个免费工具，替我省了两小时",
          script: "示例脚本提纲：开场抛问题 → 现场演示 → 结论与避坑。", caption: "示例发布文案，改成你自己的说法。",
          tags: "#AI工具 #示例", platform: "抖音", status: "脚本", scheduledDate: inDays(2),
        }); added++;
        await db.insert(schema.todos).values([
          { title: "【示例】给示例项目写脚本提纲", date: fmt(today), time: "10:00", status: "待办", note: "示例待办" },
          { title: "【示例】复盘上一条内容的互动率", date: fmt(today), time: "20:00", status: "待办", note: "示例待办" },
        ]); added += 2;
        await db.insert(schema.inspirations).values({
          title: "【示例】刷到一个好案例，先收藏再拆解", url: "", note: "示例灵感：记下它为什么吸引人，能变成什么选题。", tags: "示例 案例",
        }); added++;
        await db.insert(schema.materials).values({
          title: "【示例】素材：官方发布说明链接", url: "", note: "示例素材，把链接换成你收集的原文。", tags: "示例",
        }); added++;
        const [board] = await db.insert(schema.boards).values({
          title: "【示例】海边蓝调时刻特写", aspect: "16:9", status: "待审核",
          referenceNotes: "示例：短发、红围巾（有参考图时把外观特征逐项写全）",
          goal: "示例策划：演示五要素拆解与标准提示词审核",
        }).returning();
        if (board) {
          await db.insert(schema.shots).values({
            boardId: board.id, idx: 0, visual: "示例画面：人物望向海面", camera: "缓慢推近", duration: "0–5 秒",
            voiceover: "", subtitle: "示例字幕",
            elCamera: "特写，缓慢推近", elSubject: "人物侧脸，围巾被海风吹起",
            elScene: "海边，蓝调时刻，天空渐变", elLight: "冷蓝环境光，面部柔光",
            elStyle: "写实摄影，电影质感",
            standardPrompt: "示例标准提示词：特写缓慢推近，人物侧脸望向海面，红围巾被海风吹起，海边蓝调时刻，冷蓝环境光面部柔光，写实摄影电影质感，画幅 16:9。",
          }); added += 2;
        }
        await db.insert(schema.records).values([
          { module: "benefit", title: "【示例】某模型免费 Token 活动", status: "待领取", date: inDays(5), amount: null, data: JSON.stringify({ example: true, platform: "示例平台", type: "免费Token", value: "示例额度", url: "", note: "示例福利登记" }) },
          { module: "subscription", title: "【示例】AI 工具会员", status: "订阅中", date: inDays(6), amount: 68, data: JSON.stringify({ example: true, cycle: "每月", platform: "示例平台" }) },
          { module: "quick_link", title: "【示例】我常用的生图工具", status: "", date: fmt(today), amount: null, data: JSON.stringify({ example: true, url: "https://example.com", note: "示例快捷入口，换成你自己的链接" }) },
        ]); added += 3;
      }
      ctx.invalidateQueries();
      return { ok: true, added };
    },
  }),

  clearExamples: defineAction({
    description: "一键清空全部【示例】演示数据，不影响用户自己录入的内容。",
    request: z.object({}),
    response: z.object({ ok: z.literal(true), removed: z.number() }),
    async handler(ctx): Promise<{ ok: true; removed: number }> {
      const db = ctx.db<typeof schema>();
      let removed = 0;
      const isExample = (title: string) => title.startsWith("【示例】");
      const boards = await db.select().from(schema.boards);
      for (const b of boards.filter((x) => isExample(x.title))) {
        const shots = await db.select().from(schema.shots).where(eq(schema.shots.boardId, b.id));
        for (const sh of shots) { await db.delete(schema.shots).where(eq(schema.shots.id, sh.id)); removed++; }
        await db.delete(schema.boards).where(eq(schema.boards.id, b.id)); removed++;
      }
      const tables = [
        { rows: await db.select().from(schema.topics), del: (id: number) => db.delete(schema.topics).where(eq(schema.topics.id, id)) },
        { rows: await db.select().from(schema.projects), del: (id: number) => db.delete(schema.projects).where(eq(schema.projects.id, id)) },
        { rows: await db.select().from(schema.todos), del: (id: number) => db.delete(schema.todos).where(eq(schema.todos.id, id)) },
        { rows: await db.select().from(schema.inspirations), del: (id: number) => db.delete(schema.inspirations).where(eq(schema.inspirations.id, id)) },
        { rows: await db.select().from(schema.materials), del: (id: number) => db.delete(schema.materials).where(eq(schema.materials.id, id)) },
      ];
      for (const t of tables) {
        for (const r of t.rows.filter((x) => isExample(x.title))) { await t.del(r.id); removed++; }
      }
      const recs = await db.select().from(schema.records);
      for (const r of recs.filter((x) => isExample(x.title) || x.data.includes('"example":true'))) {
        await db.delete(schema.records).where(eq(schema.records.id, r.id)); removed++;
      }
      ctx.invalidateQueries();
      return { ok: true, removed };
    },
  }),

  saveMaterial: defineAction({
    description: "新增或更新一条素材（标题、链接、备注、标签）。",
    request: z.object({ id: z.number().optional(), title: z.string().trim().min(1).max(300), url: str(1000), note: str(), tags: str(300) }),
    response: ok,
    async handler(ctx, args): Promise<z.infer<typeof ok>> {
      const db = ctx.db<typeof schema>();
      const { id, ...values } = args;
      if (id) { await db.update(schema.materials).set(values).where(eq(schema.materials.id, id)); ctx.invalidateQueries(); return { ok: true, id }; }
      const [row] = await db.insert(schema.materials).values(values).returning();
      ctx.invalidateQueries();
      return { ok: true, id: row?.id ?? 0 };
    },
  }),
  deleteMaterial: defineAction({
    description: "删除一条素材。",
    request: z.object({ id: z.number() }), response: okOnly,
    async handler(ctx, args): Promise<z.infer<typeof okOnly>> {
      await ctx.db<typeof schema>().delete(schema.materials).where(eq(schema.materials.id, args.id));
      ctx.invalidateQueries(); return { ok: true };
    },
  }),

  saveTopic: defineAction({
    description: "新增或更新一个选题（标题、角度、平台、优先级、状态、来源）。",
    request: z.object({
      id: z.number().optional(), title: z.string().trim().min(1).max(300),
      angle: str(), platform: str(60), priority: str(10), status: str(20),
      source: str(200), url: str(1000), note: str(),
    }),
    response: ok,
    async handler(ctx, args): Promise<z.infer<typeof ok>> {
      const db = ctx.db<typeof schema>();
      const { id, ...values } = args;
      if (id) { await db.update(schema.topics).set(values).where(eq(schema.topics.id, id)); ctx.invalidateQueries(); return { ok: true, id }; }
      const [row] = await db.insert(schema.topics).values(values).returning();
      ctx.invalidateQueries();
      return { ok: true, id: row?.id ?? 0 };
    },
  }),
  deleteTopic: defineAction({
    description: "删除一个选题。",
    request: z.object({ id: z.number() }), response: okOnly,
    async handler(ctx, args): Promise<z.infer<typeof okOnly>> {
      await ctx.db<typeof schema>().delete(schema.topics).where(eq(schema.topics.id, args.id));
      ctx.invalidateQueries(); return { ok: true };
    },
  }),
  convertTopic: defineAction({
    description: "把选题转成创作项目，并把选题状态标为已转项目。",
    request: z.object({ id: z.number() }), response: ok,
    async handler(ctx, args): Promise<z.infer<typeof ok>> {
      const db = ctx.db<typeof schema>();
      const [topic] = await db.select().from(schema.topics).where(eq(schema.topics.id, args.id));
      if (!topic) throw new Error("选题不存在");
      const [row] = await db.insert(schema.projects).values({
        title: topic.title, hook: topic.angle, platform: topic.platform,
        status: "灵感", topicId: topic.id,
      }).returning();
      await db.update(schema.topics).set({ status: "已转项目" }).where(eq(schema.topics.id, args.id));
      ctx.invalidateQueries();
      return { ok: true, id: row?.id ?? 0 };
    },
  }),

  saveProject: defineAction({
    description: "新增或更新创作项目（钩子、脚本、发布文案、标签、拍摄备注、状态、排期与复盘数据）。",
    request: z.object({
      id: z.number().optional(), title: z.string().trim().min(1).max(300),
      hook: str(), script: str(20000), caption: str(5000), tags: str(500),
      shootNotes: str(5000), platform: str(60), status: str(20),
      scheduledDate: str(20), publishedDate: str(20),
      views: numOrNull, likes: numOrNull, comments: numOrNull,
      shares: numOrNull, favorites: numOrNull, reviewNote: str(5000),
      topicId: z.number().nullable().default(null),
    }),
    response: ok,
    async handler(ctx, args): Promise<z.infer<typeof ok>> {
      const db = ctx.db<typeof schema>();
      const { id, ...values } = args;
      if (id) {
        await db.update(schema.projects).set({ ...values, updatedAt: new Date() }).where(eq(schema.projects.id, id));
        ctx.invalidateQueries(); return { ok: true, id };
      }
      const [row] = await db.insert(schema.projects).values(values).returning();
      ctx.invalidateQueries();
      return { ok: true, id: row?.id ?? 0 };
    },
  }),
  deleteProject: defineAction({
    description: "删除一个创作项目。",
    request: z.object({ id: z.number() }), response: okOnly,
    async handler(ctx, args): Promise<z.infer<typeof okOnly>> {
      await ctx.db<typeof schema>().delete(schema.projects).where(eq(schema.projects.id, args.id));
      ctx.invalidateQueries(); return { ok: true };
    },
  }),

  saveRadarItem: defineAction({
    description: "手动新增或更新一条雷达热点（标题、链接、来源、平台、分类、优先级）。",
    request: z.object({
      id: z.number().optional(), title: z.string().trim().min(1).max(300),
      url: str(1000), source: str(200), platform: str(60), category: str(60),
      priority: str(10), snippet: str(1000),
    }),
    response: ok,
    async handler(ctx, args): Promise<z.infer<typeof ok>> {
      const db = ctx.db<typeof schema>();
      const { id, ...values } = args;
      if (id) { await db.update(schema.radarItems).set(values).where(eq(schema.radarItems.id, id)); ctx.invalidateQueries(); return { ok: true, id }; }
      const [row] = await db.insert(schema.radarItems).values({ ...values, origin: "手动" }).returning();
      ctx.invalidateQueries();
      return { ok: true, id: row?.id ?? 0 };
    },
  }),
  deleteRadarItem: defineAction({
    description: "删除一条雷达条目。",
    request: z.object({ id: z.number() }), response: okOnly,
    async handler(ctx, args): Promise<z.infer<typeof okOnly>> {
      await ctx.db<typeof schema>().delete(schema.radarItems).where(eq(schema.radarItems.id, args.id));
      ctx.invalidateQueries(); return { ok: true };
    },
  }),
  radarDecide: defineAction({
    description: "处理雷达条目：星标转入选题库、舍弃并记录原因、或恢复待筛选。",
    request: z.object({
      id: z.number(),
      decision: z.enum(["star", "discard", "restore"]),
      reason: str(500),
    }),
    response: ok,
    async handler(ctx, args): Promise<z.infer<typeof ok>> {
      const db = ctx.db<typeof schema>();
      const [item] = await db.select().from(schema.radarItems).where(eq(schema.radarItems.id, args.id));
      if (!item) throw new Error("雷达条目不存在");
      if (args.decision === "star") {
        const [row] = await db.insert(schema.topics).values({
          title: item.title, angle: item.snippet, platform: item.platform,
          priority: item.priority, status: "待做",
          source: item.source || item.origin, url: item.url,
        }).returning();
        await db.update(schema.radarItems).set({ status: "已转选题" }).where(eq(schema.radarItems.id, args.id));
        ctx.invalidateQueries();
        return { ok: true, id: row?.id ?? 0 };
      }
      if (args.decision === "discard") {
        await db.update(schema.radarItems)
          .set({ status: "已舍弃", discardReason: args.reason })
          .where(eq(schema.radarItems.id, args.id));
      } else {
        await db.update(schema.radarItems)
          .set({ status: "待筛选", discardReason: "" })
          .where(eq(schema.radarItems.id, args.id));
      }
      ctx.invalidateQueries();
      return { ok: true, id: args.id };
    },
  }),
  refreshRadar: defineAction({
    description: "自动收集 AI 热点进选题雷达（大模型动态、AI 工具、AI 视频/生图三组公开搜索，去重后入库）。每日早晨定时调用，也可手动触发。",
    request: z.object({}),
    response: z.object({ added: z.number(), skipped: z.number(), error: z.string() }),
    async handler(ctx) {
      return runRefreshRadar(ctx);
    },
  }),

  importLink: defineAction({
    description: "粘贴链接自动生成草稿卡：抓取公开页面标题与摘要，存入雷达、灵感箱或素材区；抓不到标题时保留链接待手填。",
    request: z.object({
      url: z.string().trim().min(4).max(2000),
      target: z.enum(["radar", "inspiration", "material", "benefit"]),
    }),
    response: z.object({ ok: z.literal(true), id: z.number(), title: z.string(), fetched: z.boolean() }),
    async handler(ctx, args): Promise<{ ok: true; id: number; title: string; fetched: boolean }> {
      const db = ctx.db<typeof schema>();
      let url = args.url;
      if (!/^https?:\/\//i.test(url)) url = `https://${url}`;
      const meta = await fetchLinkMeta(url);
      const title = meta.title || url;
      let host = "";
      try { host = new URL(url).hostname; } catch { /* keep empty */ }
      let id = 0;
      if (args.target === "radar") {
        const [row] = await db.insert(schema.radarItems).values({
          title, url, source: host, snippet: meta.description, origin: "链接",
        }).returning();
        id = row?.id ?? 0;
      } else if (args.target === "inspiration") {
        const [row] = await db.insert(schema.inspirations).values({
          title: meta.title, url, note: meta.description,
        }).returning();
        id = row?.id ?? 0;
      } else if (args.target === "benefit") {
        const [row] = await db.insert(schema.records).values({
          module: "benefit", title, status: "待领取",
          data: JSON.stringify({ url, source: host, note: meta.description, platform: "", type: "", value: "" }),
        }).returning();
        id = row?.id ?? 0;
      } else {
        const [row] = await db.insert(schema.materials).values({
          title, url, note: meta.description,
        }).returning();
        id = row?.id ?? 0;
      }
      ctx.invalidateQueries();
      return { ok: true, id, title, fetched: Boolean(meta.title) };
    },
  }),

  syncPrompts: defineAction({
    description: "从 apimodels/muse-video-prompts 同步提示词精选索引（每分类 2 条，保留作者署名与原帖链接）。",
    request: z.object({}),
    response: z.object({ count: z.number(), total: z.number(), error: z.string() }),
    async handler(ctx) {
      return runSyncPrompts(ctx);
    },
  }),
  initialSync: defineAction({
    description: "首次部署同步：拉取提示词精选索引并跑一次选题雷达自动收集。",
    request: z.object({}),
    response: z.object({
      prompts: z.number(), promptTotal: z.number(), radarAdded: z.number(), error: z.string(),
    }),
    async handler(ctx) {
      const p = await runSyncPrompts(ctx);
      const r = await runRefreshRadar(ctx);
      return {
        prompts: p.count, promptTotal: p.total, radarAdded: r.added,
        error: [p.error, r.error].filter(Boolean).join("；"),
      };
    },
  }),

  saveBoard: defineAction({
    description: "新增或更新视频策划台（标题、画幅默认 16:9、参考图外观说明、目标、状态）。只做策划，不生成视频。",
    request: z.object({
      id: z.number().optional(), title: z.string().trim().min(1).max(300),
      aspect: str(20), referenceNotes: str(5000), goal: str(2000), status: str(20),
    }),
    response: ok,
    async handler(ctx, args): Promise<z.infer<typeof ok>> {
      const db = ctx.db<typeof schema>();
      const { id, ...values } = args;
      if (id) { await db.update(schema.boards).set(values).where(eq(schema.boards.id, id)); ctx.invalidateQueries(); return { ok: true, id }; }
      const [row] = await db.insert(schema.boards).values(values).returning();
      ctx.invalidateQueries();
      return { ok: true, id: row?.id ?? 0 };
    },
  }),
  deleteBoard: defineAction({
    description: "删除策划台及其全部分镜。",
    request: z.object({ id: z.number() }), response: okOnly,
    async handler(ctx, args): Promise<z.infer<typeof okOnly>> {
      const db = ctx.db<typeof schema>();
      await db.delete(schema.shots).where(eq(schema.shots.boardId, args.id));
      await db.delete(schema.boards).where(eq(schema.boards.id, args.id));
      ctx.invalidateQueries(); return { ok: true };
    },
  }),
  saveShot: defineAction({
    description: "新增或更新一个分镜（画面、运镜、时长、配音、字幕、五要素拆解与标准提示词）。",
    request: z.object({
      id: z.number().optional(), boardId: z.number(), idx: z.number().int().min(0).default(0),
      visual: str(2000), camera: str(500), duration: str(60),
      voiceover: str(2000), subtitle: str(1000),
      elCamera: str(2000), elSubject: str(2000), elScene: str(2000),
      elLight: str(2000), elStyle: str(2000), standardPrompt: str(8000),
    }),
    response: ok,
    async handler(ctx, args): Promise<z.infer<typeof ok>> {
      const db = ctx.db<typeof schema>();
      const { id, ...values } = args;
      if (id) { await db.update(schema.shots).set(values).where(eq(schema.shots.id, id)); ctx.invalidateQueries(); return { ok: true, id }; }
      const [row] = await db.insert(schema.shots).values(values).returning();
      ctx.invalidateQueries();
      return { ok: true, id: row?.id ?? 0 };
    },
  }),
  deleteShot: defineAction({
    description: "删除一个分镜。",
    request: z.object({ id: z.number() }), response: okOnly,
    async handler(ctx, args): Promise<z.infer<typeof okOnly>> {
      await ctx.db<typeof schema>().delete(schema.shots).where(eq(schema.shots.id, args.id));
      ctx.invalidateQueries(); return { ok: true };
    },
  }),

  savePreset: defineAction({
    description: "保存生图参数台预设（参数 JSON 与生成的提示词文本）。",
    request: z.object({
      id: z.number().optional(), name: z.string().trim().min(1).max(200),
      params: str(4000), prompt: str(8000),
    }),
    response: ok,
    async handler(ctx, args): Promise<z.infer<typeof ok>> {
      const db = ctx.db<typeof schema>();
      const { id, ...values } = args;
      if (id) { await db.update(schema.presets).set(values).where(eq(schema.presets.id, id)); ctx.invalidateQueries(); return { ok: true, id }; }
      const [row] = await db.insert(schema.presets).values(values).returning();
      ctx.invalidateQueries();
      return { ok: true, id: row?.id ?? 0 };
    },
  }),
  deletePreset: defineAction({
    description: "删除一个生图预设。",
    request: z.object({ id: z.number() }), response: okOnly,
    async handler(ctx, args): Promise<z.infer<typeof okOnly>> {
      await ctx.db<typeof schema>().delete(schema.presets).where(eq(schema.presets.id, args.id));
      ctx.invalidateQueries(); return { ok: true };
    },
  }),

  saveSnapshot: defineAction({
    description: "录入或更新某平台某日的社媒数据快照（粉丝、发文数、播放、点赞），手动录入不接授权。",
    request: z.object({
      id: z.number().optional(), platform: z.string().trim().min(1).max(60),
      account: str(120), date: z.string().trim().min(10).max(10),
      followers: numOrNull, posts: numOrNull, views: numOrNull, likes: numOrNull,
      note: str(1000),
    }),
    response: ok,
    async handler(ctx, args): Promise<z.infer<typeof ok>> {
      const db = ctx.db<typeof schema>();
      const { id, ...values } = args;
      if (id) { await db.update(schema.snapshots).set(values).where(eq(schema.snapshots.id, id)); ctx.invalidateQueries(); return { ok: true, id }; }
      const sameDay = (await db.select().from(schema.snapshots).where(eq(schema.snapshots.platform, values.platform)))
        .find((s) => s.account === values.account && s.date === values.date);
      if (sameDay) {
        await db.update(schema.snapshots).set(values).where(eq(schema.snapshots.id, sameDay.id));
        ctx.invalidateQueries(); return { ok: true, id: sameDay.id };
      }
      const [row] = await db.insert(schema.snapshots).values(values).returning();
      ctx.invalidateQueries();
      return { ok: true, id: row?.id ?? 0 };
    },
  }),
  deleteSnapshot: defineAction({
    description: "删除一条社媒快照。",
    request: z.object({ id: z.number() }), response: okOnly,
    async handler(ctx, args): Promise<z.infer<typeof okOnly>> {
      await ctx.db<typeof schema>().delete(schema.snapshots).where(eq(schema.snapshots.id, args.id));
      ctx.invalidateQueries(); return { ok: true };
    },
  }),

  saveTodo: defineAction({
    description: "新增或更新时间线待办（标题、日期、时间、状态、备注）。",
    request: z.object({
      id: z.number().optional(), title: z.string().trim().min(1).max(300),
      date: z.string().trim().min(10).max(10), time: str(10),
      status: str(20), note: str(1000),
    }),
    response: ok,
    async handler(ctx, args): Promise<z.infer<typeof ok>> {
      const db = ctx.db<typeof schema>();
      const { id, ...values } = args;
      if (id) { await db.update(schema.todos).set(values).where(eq(schema.todos.id, id)); ctx.invalidateQueries(); return { ok: true, id }; }
      const [row] = await db.insert(schema.todos).values(values).returning();
      ctx.invalidateQueries();
      return { ok: true, id: row?.id ?? 0 };
    },
  }),
  deleteTodo: defineAction({
    description: "删除一条待办。",
    request: z.object({ id: z.number() }), response: okOnly,
    async handler(ctx, args): Promise<z.infer<typeof okOnly>> {
      await ctx.db<typeof schema>().delete(schema.todos).where(eq(schema.todos.id, args.id));
      ctx.invalidateQueries(); return { ok: true };
    },
  }),

  saveInspiration: defineAction({
    description: "新增或更新灵感收藏（标题、链接、备注、标签）。",
    request: z.object({
      id: z.number().optional(), title: str(300), url: str(1000),
      note: str(2000), tags: str(300),
    }),
    response: ok,
    async handler(ctx, args): Promise<z.infer<typeof ok>> {
      const db = ctx.db<typeof schema>();
      const { id, ...values } = args;
      if (id) { await db.update(schema.inspirations).set(values).where(eq(schema.inspirations.id, id)); ctx.invalidateQueries(); return { ok: true, id }; }
      const [row] = await db.insert(schema.inspirations).values(values).returning();
      ctx.invalidateQueries();
      return { ok: true, id: row?.id ?? 0 };
    },
  }),
  deleteInspiration: defineAction({
    description: "删除一条灵感收藏。",
    request: z.object({ id: z.number() }), response: okOnly,
    async handler(ctx, args): Promise<z.infer<typeof okOnly>> {
      await ctx.db<typeof schema>().delete(schema.inspirations).where(eq(schema.inspirations.id, args.id));
      ctx.invalidateQueries(); return { ok: true };
    },
  }),
  convertInspiration: defineAction({
    description: "把灵感收藏转成选题，并标记已转。",
    request: z.object({ id: z.number() }), response: ok,
    async handler(ctx, args): Promise<z.infer<typeof ok>> {
      const db = ctx.db<typeof schema>();
      const [item] = await db.select().from(schema.inspirations).where(eq(schema.inspirations.id, args.id));
      if (!item) throw new Error("灵感不存在");
      const [row] = await db.insert(schema.topics).values({
        title: item.title || item.note.slice(0, 80) || item.url,
        angle: item.note, url: item.url, source: "灵感收藏箱", status: "待做",
      }).returning();
      await db.update(schema.inspirations).set({ converted: 1 }).where(eq(schema.inspirations.id, args.id));
      ctx.invalidateQueries();
      return { ok: true, id: row?.id ?? 0 };
    },
  }),

  saveBriefing: defineAction({
    description: "保存某日的晨间简报文本。",
    request: z.object({ date: z.string().trim().min(10).max(10), text: str(8000) }),
    response: okOnly,
    async handler(ctx, args): Promise<z.infer<typeof okOnly>> {
      const db = ctx.db<typeof schema>();
      const [existing] = await db.select().from(schema.briefings).where(eq(schema.briefings.date, args.date));
      if (existing) {
        await db.update(schema.briefings)
          .set({ text: args.text, updatedAt: new Date() })
          .where(eq(schema.briefings.id, existing.id));
      } else {
        await db.insert(schema.briefings).values({ date: args.date, text: args.text });
      }
      ctx.invalidateQueries();
      return { ok: true };
    },
  }),

  saveRecord: defineAction({
    description: "新增或更新一条通用模块记录（福利、团队任务、票据、资产、订阅、播客、任务队列等模块共用，data 为 JSON 文本）。",
    request: z.object({
      id: z.number().optional(), module: z.string().trim().min(1).max(40),
      title: str(500), status: str(40), date: str(30),
      amount: z.number().nullable().default(null), data: str(20000),
    }),
    response: ok,
    async handler(ctx, args): Promise<z.infer<typeof ok>> {
      const db = ctx.db<typeof schema>();
      const { id, ...values } = args;
      if (id) {
        await db.update(schema.records).set({ ...values, updatedAt: new Date() }).where(eq(schema.records.id, id));
        ctx.invalidateQueries(); return { ok: true, id };
      }
      const [row] = await db.insert(schema.records).values(values).returning();
      ctx.invalidateQueries();
      return { ok: true, id: row?.id ?? 0 };
    },
  }),
  deleteRecord: defineAction({
    description: "删除一条通用模块记录。",
    request: z.object({ id: z.number() }), response: okOnly,
    async handler(ctx, args): Promise<z.infer<typeof okOnly>> {
      await ctx.db<typeof schema>().delete(schema.records).where(eq(schema.records.id, args.id));
      ctx.invalidateQueries(); return { ok: true };
    },
  }),

  fetchFeed: defineAction({
    description: "抓取用户手动添加的公开 RSS/Atom 订阅源最新条目存入新闻区；失败时返回错误不编造。",
    request: z.object({ name: z.string().trim().min(1).max(200), url: z.string().trim().min(4).max(2000) }),
    response: z.object({ added: z.number(), error: z.string() }),
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      let url = args.url;
      if (!/^https?:\/\//i.test(url)) url = `https://${url}`;
      try {
        const resp = await fetch(url, {
          signal: AbortSignal.timeout(12000),
          headers: { "user-agent": "Mozilla/5.0 (compatible; MuseSpace/1.0)" },
          redirect: "follow",
        });
        if (!resp.ok) throw new Error(`订阅源返回 ${resp.status}`);
        const xml = (await resp.text()).slice(0, 800000);
        const items = parseFeedItems(xml).slice(0, 20);
        if (!items.length) throw new Error("没解析到条目，确认这是 RSS/Atom 地址");
        const existing = await db.select().from(schema.records).where(eq(schema.records.module, "news_item"));
        const seen = new Set(existing.map((r) => {
          try { return (JSON.parse(r.data) as { url?: string }).url ?? ""; } catch { return ""; }
        }));
        let added = 0;
        for (const item of items) {
          if (item.url && seen.has(item.url)) continue;
          await db.insert(schema.records).values({
            module: "news_item", title: item.title.slice(0, 300), date: item.date,
            data: JSON.stringify({ url: item.url, source: args.name, snippet: item.snippet.slice(0, 400) }),
          });
          added++;
        }
        ctx.invalidateQueries();
        return { added, error: "" };
      } catch (e) {
        return { added: 0, error: e instanceof Error ? e.message : String(e) };
      }
    },
  }),

  refreshNews: defineAction({
    description: "用公开搜索收集一轮 AI 资讯进新闻阅读器，标注来源、去重入库。",
    request: z.object({}),
    response: z.object({ added: z.number(), error: z.string() }),
    async handler(ctx) {
      const db = ctx.db<typeof schema>();
      try {
        const res = await ctx.tool.web_search("AI 人工智能 最新资讯 动态");
        const existing = await db.select().from(schema.records).where(eq(schema.records.module, "news_item"));
        const seen = new Set(existing.map((r) => {
          try { return (JSON.parse(r.data) as { url?: string }).url ?? ""; } catch { return ""; }
        }));
        let added = 0;
        for (const r of res.content.results.slice(0, 10)) {
          const title = (r.title ?? "").trim();
          const url = (r.url ?? "").trim();
          if (!title || (url && seen.has(url))) continue;
          await db.insert(schema.records).values({
            module: "news_item", title: title.slice(0, 300),
            date: new Date().toISOString().slice(0, 10),
            data: JSON.stringify({
              url, source: r.source ?? "公开搜索",
              snippet: (r.snippet ?? "").replace(/\s+/g, " ").slice(0, 400),
            }),
          });
          added++;
        }
        await setMeta(ctx, "news_refreshed_at", new Date().toISOString());
        ctx.invalidateQueries();
        return { added, error: "" };
      } catch (e) {
        return { added: 0, error: e instanceof Error ? e.message : String(e) };
      }
    },
  }),
} satisfies ActionsModule;


function parseFeedItems(xml: string): { title: string; url: string; date: string; snippet: string }[] {
  const pick = (block: string, tag: string): string => {
    const m = block.match(new RegExp(`<${tag}[^>]*>(?:<!\\[CDATA\\[)?([\\s\\S]*?)(?:\\]\\]>)?</${tag}>`, "i"));
    return decodeEntities((m?.[1] ?? "").replace(/<[^>]+>/g, " ").replace(/\s+/g, " "));
  };
  const blocks = xml.match(/<item[\s>][\s\S]*?<\/item>/gi)
    ?? xml.match(/<entry[\s>][\s\S]*?<\/entry>/gi) ?? [];
  return blocks.map((block) => {
    let url = pick(block, "link");
    if (!url || !/^https?:/i.test(url)) {
      url = block.match(/<link[^>]+href=["']([^"']+)["']/i)?.[1] ?? "";
    }
    const rawDate = pick(block, "pubDate") || pick(block, "published") || pick(block, "updated");
    const parsed = rawDate ? new Date(rawDate) : null;
    return {
      title: pick(block, "title"),
      url,
      date: parsed && !Number.isNaN(parsed.getTime()) ? parsed.toISOString().slice(0, 10) : "",
      snippet: pick(block, "description") || pick(block, "summary"),
    };
  }).filter((i) => i.title);
}
