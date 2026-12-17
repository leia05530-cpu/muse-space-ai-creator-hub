import { useState} from "react";
import { api} from "./api";
import {
Chip, CopyBtn, Empty, ErrText, GhostBtn, Labeled, PLATFORMS, PrimaryBtn,
SectionTitle, useAct, type Data, type TabId,
} from "./lib";

/* ---------------- 首次使用引导 ---------------- */

export function Onboarding({ go}: { go: (t: TabId) => void}) {
const [nickname, setNickname] = useState("");
const [positioning, setPositioning] = useState("");
const [platforms, setPlatforms] = useState<string[]>([]);
const [hint, setHint] = useState("");
const complete = useAct(
(args: Parameters<typeof api.completeOnboarding>[0]) => api.completeOnboarding(args),
() => go("home"),
);
const skip = useAct(
() => api.saveSetting({ key: "onboarded", value: "1"}),
() => go("home"),
);
const seed = useAct(() => api.seedExamples({}));

const togglePlatform = (p: string) =>
setPlatforms(platforms.includes(p)? platforms.filter((x) => x!== p): [...platforms, p]);

const start = async (withExamples: boolean) => {
if (!nickname.trim() &&!positioning.trim() && platforms.length === 0) {
setHint("至少填一项（昵称、定位或主平台），或者点「先逛逛」跳过。");
return;
}
setHint("");
if (withExamples) await seed.mutateAsync(undefined);
complete.mutate({
accountName: nickname.trim(),
positioning: positioning.trim(),
platforms: platforms.join(" + "),
});
};

return (
<div className="fixed inset-0 z-30 overflow-y-auto bg-black/45 p-4" role="dialog" aria-modal="true" aria-label="首次使用引导">
<div className="mx-auto my-8 w-full max-w-lg rounded-2xl border-2 border-[var(--ink)] bg-[var(--surface)] p-5 text-[var(--text)] shadow-xl">
<p className="text-sm text-[var(--dim)]">欢迎来到</p>
<h2 className="font-serif-cn mt-0.5 text-3xl font-black leading-tight">AI 创作中枢</h2>
<p className="mt-2 text-sm leading-6 text-[var(--dim)]">
给所有创作者的 24 模块工作台：选题、流水线、视频策划、数据复盘、福利与订阅管理都在一处。
先花半分钟填你自己的信息，之后随时能在创作流水线里改。
</p>
<div className="mt-4 space-y-3">
<Labeled label="你的昵称 / 账号名">
<input aria-label="你的昵称" className="field" value={nickname}
onChange={(e) => setNickname(e.target.value)} placeholder="例如：小林的 AI 实验室" />
</Labeled>
<Labeled label="账号定位（一句话）">
<input aria-label="账号定位" className="field" value={positioning}
onChange={(e) => setPositioning(e.target.value)} placeholder="例如：讲清 AI 工具与视频玩法的博主" />
</Labeled>
<div>
<span className="mb-1.5 block text-xs font-medium text-[var(--dim)]">主平台（可多选）</span>
<div className="flex flex-wrap gap-1.5">
{PLATFORMS.map((p) => (
<button key={p} type="button" aria-pressed={platforms.includes(p)} onClick={() => togglePlatform(p)}
className={`rounded-full px-3.5 py-1.5 text-sm font-medium ${
platforms.includes(p)
? "bg-[var(--accent)] text-[var(--on-accent)]"
: "border border-[var(--border)] text-[var(--dim)]"
}`}>
{p}
</button>
))}
</div>
</div>
</div>
{hint && <p role="alert" className="mt-3 text-sm text-[var(--danger)]">{hint}</p>}
<ErrText error={complete.error || skip.error || seed.error} />
<div className="mt-5 flex flex-wrap gap-2">
<PrimaryBtn disabled={complete.isPending || seed.isPending} onClick={() => void start(false)}>
保存并开始
</PrimaryBtn>
<GhostBtn disabled={complete.isPending || seed.isPending} onClick={() => void start(true)}>
{seed.isPending? "载入中…": "载入示例数据看看"}
</GhostBtn>
<GhostBtn disabled={skip.isPending} onClick={() => skip.mutate(undefined)}>
先逛逛，跳过
</GhostBtn>
</div>
<p className="mt-3 text-xs leading-5 text-[var(--dim)]">
示例数据都标着【示例】，看懂用法后可在「分享与安装」页一键清空，不影响你自己的内容。
你的数据只存在你自己的空间里。
</p>
</div>
</div>
);
}

/* ---------------- 分享与安装说明 ---------------- */

const MODULE_GROUPS: { group: string; items: { name: string; desc: string; tab: TabId}[]}[] = [
{
group: "指挥中心",
items: [
{ name: "今日作战图 + 晨间简报", desc: "今日待办、进行中项目、雷达与到期预警一屏看", tab: "home"},
{ name: "时间线待办", desc: "按日排任务，积压一键挪到今天", tab: "todos"},
{ name: "系统诊断", desc: "各模块数据量与健康状态只读盘点", tab: "diagnostics"},
],
},
{
group: "创作",
items: [
{ name: "创作流水线", desc: "素材→选题→创作→排期→复盘五区，含账号定位卡与内容日历", tab: "pipeline"},
{ name: "选题雷达", desc: "每日自动收集 AI 热点，自动去重，星标转选题", tab: "radar"},
{ name: "灵感收藏箱", desc: "链接一键收藏打标签，回头转选题", tab: "inbox"},
{ name: "播客工作室", desc: "选题/调研/脚本三栏看板与音频状态", tab: "podcast"},
{ name: "AI 团队控制台", desc: "多模型任务卡记账与同一提示词对比（不存密钥）", tab: "team"},
],
},
{
group: "视频",
items: [
{ name: "视频前期工作台", desc: "提示词灵感库 + 分镜策划台，五要素拆解拼标准提示词", tab: "video"},
{ name: "生图参数台", desc: "选参数拼提示词，常用组合存预设", tab: "image"},
{ name: "虚拟剧组", desc: "导演/编剧/摄影等六角色分工与质量检查门", tab: "crew"},
],
},
{
group: "数据",
items: [
{ name: "社媒数据复盘", desc: "多平台粉丝快照、趋势线与发文频率", tab: "data"},
{ name: "免费福利雷达", desc: "免费 Token/会员/额度登记与到期预警", tab: "benefits"},
{ name: "资产管理", desc: "手动录入持仓、分类占比与 CSV 导出", tab: "assets"},
{ name: "折扣与订阅", desc: "蹲价清单 + 订阅续费管理防自动扣费", tab: "deals"},
{ name: "票据 / 活动", desc: "粘贴邮件文本自动解析登记", tab: "tickets"},
],
},
{
group: "工具",
items: [
{ name: "新闻阅读器", desc: "RSS 订阅抓取 + 一键收集 AI 资讯摘要", tab: "news"},
{ name: "文件清单登记", desc: "登记自己的工作文件清单，只记清单不读内容", tab: "files"},
{ name: "S3 存储", desc: "配置说明与对象手动登记（未连接状态）", tab: "s3"},
{ name: "异步任务队列", desc: "长任务入队、超时提示、失败手动重试", tab: "jobs"},
{ name: "Charm 小应用", desc: "番茄钟、选题抽签、决策骰子、字数统计", tab: "charm"},
{ name: "模板菜单", desc: "常用创作模板与本空间模块的对应入口", tab: "more"},
{ name: "空间管理", desc: "本空间模块数据量只读盘点", tab: "more"},
],
},
{
group: "房间",
items: [
{ name: "角色房间", desc: "陪伴角色、换装收藏、扭蛋打卡与私人灵感动态", tab: "room"},
],
},
];

export function ShareView({ data, go}: { data: Data; go: (t: TabId) => void}) {
const repoUrl = data.meta.share_repo_url?? "";
const [repoDraft, setRepoDraft] = useState<string | null>(null);
const [msg, setMsg] = useState("");
const saveRepo = useAct(
(value: string) => api.saveSetting({ key: "share_repo_url", value}),
() => { setRepoDraft(null); setMsg("仓库链接已保存，分享时把下方安装话术发给朋友即可。");},
);
const seed = useAct(
() => api.seedExamples({}),
(res) => setMsg(res.added? `已载入 ${res.added} 条【示例】数据，去各模块看看。`: "示例数据已经在了，没有重复载入。"),
);
const clear = useAct(
() => api.clearExamples({}),
(res) => setMsg(res.removed? `已清空 ${res.removed} 条示例数据，你自己的内容不受影响。`: "没有找到示例数据。"),
);
const exampleCount =
data.topics.filter((t) => t.title.startsWith("【示例】")).length +
data.projects.filter((t) => t.title.startsWith("【示例】")).length +
data.todos.filter((t) => t.title.startsWith("【示例】")).length +
data.records.filter((t) => t.title.startsWith("【示例】")).length;
const installPrompt = repoUrl
? `请帮我把这个 GitHub 仓库部署成我的 Muse 空间「AI 创作中枢」：${repoUrl} 。部署后打开空间，按首次引导填我自己的昵称、账号定位和主平台。`
: "";

return (
<div className="space-y-7">
<header className="border-b-4 border-double border-[var(--ink)] pb-4">
<h1 className="font-serif-cn text-3xl font-black leading-tight">分享与安装说明</h1>
<p className="mt-2 text-sm leading-6 text-[var(--dim)]">
「AI 创作中枢」是给所有创作者的通用工作台，不是某个人的专属空间：
任何人装到自己的 Muse 里，填上自己的昵称、定位和平台就能用，数据互不相通。
</p>
<div className="mt-3 flex flex-wrap gap-1.5">
<Chip tone="teal">24 个模块</Chip>
<Chip>适合 AI 博主 / 自媒体创作者</Chip>
<Chip>适合做视频、播客、图文的人</Chip>
<Chip>数据只存自己的空间</Chip>
</div>
</header>

<section>
<SectionTitle>适合谁</SectionTitle>
<ul className="list-disc space-y-1.5 pl-5 text-sm leading-6">
<li>每天要找选题、写脚本、排期发布的自媒体创作者；</li>
<li>用 AI 生图生视频、需要先策划分镜和提示词的人；</li>
<li>同时盯多个平台数据、免费福利、订阅续费，不想漏掉到期日的人。</li>
</ul>
</section>

<section>
<SectionTitle>24 个模块一览</SectionTitle>
{MODULE_GROUPS.map((g) => (
<div key={g.group} className="mb-4">
<p className="mb-1 text-xs font-semibold tracking-widest text-[var(--dim)]">{g.group}</p>
<ul className="divide-y divide-[var(--border)] rounded-lg border border-[var(--border)] bg-[var(--surface)]">
{g.items.map((m) => (
<li key={m.name} className="flex items-center gap-3 px-3 py-2.5">
<div className="flex-1">
<p className="text-sm font-semibold">{m.name}</p>
<p className="text-sm text-[var(--dim)]">{m.desc}</p>
</div>
<GhostBtn onClick={() => go(m.tab)}>打开</GhostBtn>
</li>
))}
</ul>
</div>
))}
</section>

<section>
<SectionTitle>怎么分享给朋友安装</SectionTitle>
<ol className="list-decimal space-y-1.5 pl-5 text-sm leading-6">
<li>把本空间的源码发布到你自己的 GitHub 公开仓库（仓库里不要放数据库和任何密钥）；</li>
<li>把仓库链接填到下方保存；</li>
<li>朋友打开自己的 Muse，把下方「安装话术」整段发过去，Muse 会按仓库部署到朋友自己的空间；</li>
<li>朋友首次打开会看到引导，填自己的昵称、账号定位、主平台即可开始，可选载入示例数据。</li>
</ol>
<div className="mt-3 rounded-lg border border-[var(--border)] bg-[var(--surface)] p-3">
<Labeled label="你的 GitHub 仓库链接（发布后填这里）">
<input aria-label="GitHub 仓库链接" className="field"
value={repoDraft?? repoUrl}
onChange={(e) => setRepoDraft(e.target.value)}
placeholder="例如 https://github.com/你的账号/ai-creator-hub" />
</Labeled>
<div className="mt-2 flex flex-wrap gap-2">
<PrimaryBtn disabled={saveRepo.isPending ||!(repoDraft?? repoUrl).trim()}
onClick={() => saveRepo.mutate((repoDraft?? repoUrl).trim())}>
保存仓库链接
</PrimaryBtn>
{repoUrl && (
<a className="self-center text-sm font-medium text-[var(--accent)] underline"
href={repoUrl} target="_blank" rel="noreferrer">打开仓库 ↗</a>
)}
</div>
<ErrText error={saveRepo.error} />
{installPrompt? (
<div className="mt-3 rounded-lg bg-[var(--surface2)] p-3">
<p className="text-xs font-medium text-[var(--dim)]">安装话术（发给朋友，粘贴到他自己的 Muse）</p>
<p className="mt-1 whitespace-pre-wrap text-sm leading-6">{installPrompt}</p>
<div className="mt-2"><CopyBtn text={installPrompt} label="复制安装话术" /></div>
</div>
): (
<p className="mt-3 text-sm text-[var(--dim)]">
还没填仓库链接。发布到 GitHub 后填进来，这里会自动生成可复制的安装话术。
</p>
)}
</div>
</section>

<section>
<SectionTitle>数据与账号边界</SectionTitle>
<ul className="list-disc space-y-1.5 pl-5 text-sm leading-6">
<li>每个人的数据只存在自己空间的数据库里，分享源码不会带走任何人的记录；</li>
<li>涉及账号与密钥的功能（多模型接入、S3、社媒数据、资产行情）默认手动录入或「待连接」，
空间内不保存任何 API Key；真要连接时，每个人走自己 Muse 的安全连接流程单独授权；</li>
<li>选题雷达与新闻摘要来自公开网页搜索并标注来源；不抓登录态、不自动发帖；</li>
<li>本空间只做策划，不直接生图生视频、不消耗生成额度，提示词复制到各自常用的工具生成。</li>
</ul>
</section>

<section>
<SectionTitle>示例数据</SectionTitle>
<p className="text-sm leading-6 text-[var(--dim)]">
新用户可以先载入带【示例】标记的演示数据看懂各模块用法，看完一键清空。
{exampleCount > 0? `当前空间里有 ${exampleCount} 条示例条目。`: "当前空间里没有示例数据。"}
</p>
<div className="mt-2 flex flex-wrap gap-2">
<GhostBtn disabled={seed.isPending} onClick={() => seed.mutate(undefined)}>
{seed.isPending? "载入中…": "载入示例数据"}
</GhostBtn>
<GhostBtn danger disabled={clear.isPending} onClick={() => clear.mutate(undefined)}>
{clear.isPending? "清空中…": "一键清空示例"}
</GhostBtn>
</div>
{msg && <p className="mt-2 rounded-lg bg-[var(--surface2)] px-3 py-2 text-sm">{msg}</p>}
<ErrText error={seed.error || clear.error} />
</section>

<section>
<SectionTitle>来源与署名</SectionTitle>
<ul className="list-disc space-y-1.5 pl-5 text-sm leading-6 text-[var(--dim)]">
<li>
提示词灵感库精选索引来自{" "}
<a className="text-[var(--accent)] underline" href="https://github.com/apimodels/muse-video-prompts" target="_blank" rel="noreferrer">
apimodels/muse-video-prompts
</a>
（CC BY 4.0），保留作者署名与原帖链接，未整库搬运；
</li>
<li>
模板菜单参考{" "}
<a className="text-[var(--accent)] underline" href="https://github.com/coing-one/muse-space" target="_blank" rel="noreferrer">
coing-one/muse-space
</a>
{" "}的模板分类，模块为本空间自己的实现；
</li>
<li>视频五要素拆解与「先审后生成」为通用最佳实践，规则文本可在视频前期页按个人习惯修改。</li>
</ul>
{data.prompts.length === 0 && (
<div className="mt-3"><Empty text="提示词索引尚未同步，去视频前期页的提示词灵感库点「重新同步」。" /></div>
)}
</section>
</div>
);
}
