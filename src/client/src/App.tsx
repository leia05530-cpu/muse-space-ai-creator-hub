import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { SafeAreaTopScrim } from "@hatch/space-sdk/client";
import { api } from "./api";
import type { TabId } from "./lib";
import { HomeView, PipelineView, RadarView } from "./views-a";
import { DataView, ImageView, InboxView, MoreView, TodosView, VideoView } from "./views-b";
import {
AssetsView, BenefitsView, DiagnosticsView, FilesView, NewsView, S3View,
TeamView, TicketsView,
} from "./views-c";
import { CharmView, CrewView, DealsView, JobsView, PodcastView, RoomView } from "./views-d";
import { Onboarding, ShareView } from "./views-e";

const GROUPS: { name: string; tabs: { id: TabId; label: string }[] }[] = [
  {
    name: "指挥中心",
    tabs: [
      { id: "home", label: "今日作战图" },
      { id: "todos", label: "时间线待办" },
      { id: "diagnostics", label: "系统诊断" },
    ],
  },
  {
    name: "创作",
    tabs: [
      { id: "pipeline", label: "创作流水线" },
      { id: "radar", label: "选题雷达" },
      { id: "inbox", label: "灵感收藏箱" },
      { id: "podcast", label: "播客工作室" },
      { id: "team", label: "AI 团队控制台" },
    ],
  },
  {
    name: "视频",
    tabs: [
      { id: "video", label: "视频前期" },
      { id: "image", label: "生图参数台" },
      { id: "crew", label: "虚拟剧组" },
    ],
  },
  {
    name: "数据",
    tabs: [
      { id: "data", label: "社媒数据复盘" },
      { id: "benefits", label: "免费福利雷达" },
      { id: "assets", label: "资产管理" },
      { id: "deals", label: "折扣与订阅" },
      { id: "tickets", label: "票据 / 活动" },
    ],
  },
  {
    name: "工具",
    tabs: [
      { id: "news", label: "新闻阅读器" },
      { id: "files", label: "文件清单登记" },
      { id: "s3", label: "S3 存储" },
      { id: "jobs", label: "异步任务队列" },
      { id: "charm", label: "Charm 小应用" },
      { id: "more", label: "模板与空间" },
      { id: "share", label: "分享与安装" },
    ],
  },
  {
    name: "房间",
    tabs: [{ id: "room", label: "角色房间" }],
  },
];

const PRIMARY: { id: TabId; label: string }[] = [
  { id: "home", label: "指挥" },
  { id: "pipeline", label: "流水线" },
  { id: "radar", label: "雷达" },
  { id: "room", label: "房间" },
];

export function App() {
  const [tab, setTab] = useState<TabId>("home");
  const [sheetOpen, setSheetOpen] = useState(false);
  const query = useQuery({ queryKey: ["bootstrap"], queryFn: () => api.bootstrap({}) });
  const data = query.data;

  const go = (t: TabId) => {
    setTab(t);
    setSheetOpen(false);
    window.scrollTo({ top: 0 });
  };

  return (
    <div className="min-h-screen bg-[var(--bg)] text-[var(--text)]">
      <SafeAreaTopScrim backgroundColor="var(--bg)" />
      <div className="mx-auto flex max-w-6xl">
        {/* 桌面侧栏：分组导航 */}
        <aside className="sticky top-0 hidden h-screen w-52 shrink-0 flex-col overflow-y-auto border-r border-[var(--border)] px-3 py-6 md:flex">
          <p className="font-serif-cn px-2 text-lg font-black leading-tight">AI<br />创作中枢</p>
          <nav aria-label="模块导航" className="mt-5 space-y-4">
            {GROUPS.map((g) => (
              <div key={g.name}>
                <p className="px-3 text-[11px] font-semibold tracking-widest text-[var(--dim)]">{g.name}</p>
                <div className="mt-1 space-y-0.5">
                  {g.tabs.map((t) => (
                    <button
                      key={t.id} type="button" aria-current={tab === t.id ? "page" : undefined}
                      onClick={() => go(t.id)}
                      className={`block w-full rounded-lg px-3 py-1.5 text-left text-sm font-medium ${
                        tab === t.id ? "bg-[var(--ink)] text-[var(--bg)]" : "text-[var(--dim)] hover:bg-[var(--surface2)]"
                      }`}
                    >
                      {t.label}
                    </button>
                  ))}
                </div>
              </div>
            ))}
          </nav>
          <p className="mt-auto px-2 pt-4 text-xs leading-5 text-[var(--dim)]">
            选题、策划、复盘都在一处；数据只存你自己的空间。
          </p>
        </aside>

        <main className="min-w-0 flex-1 px-4 pb-28 pt-5 md:px-8 md:pb-12">
          {query.isPending && <p className="py-16 text-center text-sm text-[var(--dim)]">正在打开创作中枢…</p>}
          {query.error && (
            <div className="py-16 text-center">
              <p className="text-sm text-[var(--danger)]">数据加载失败：{String(query.error)}</p>
              <button type="button" onClick={() => query.refetch()}
                className="mt-3 rounded-lg bg-[var(--accent)] px-4 py-2 text-sm font-semibold text-[var(--on-accent)]">
                重试
              </button>
            </div>
          )}
          {data && tab === "home" && <HomeView data={data} go={go} />}
          {data && tab === "pipeline" && <PipelineView data={data} />}
          {data && tab === "radar" && <RadarView data={data} />}
          {data && tab === "video" && <VideoView data={data} />}
          {data && tab === "image" && <ImageView data={data} />}
          {data && tab === "data" && <DataView data={data} />}
          {data && tab === "todos" && <TodosView data={data} />}
          {data && tab === "inbox" && <InboxView data={data} />}
          {data && tab === "more" && <MoreView data={data} go={go} />}
          {data && tab === "benefits" && <BenefitsView data={data} />}
          {data && tab === "team" && <TeamView data={data} />}
          {data && tab === "files" && <FilesView data={data} />}
          {data && tab === "tickets" && <TicketsView data={data} />}
          {data && tab === "diagnostics" && <DiagnosticsView data={data} go={go} />}
          {data && tab === "news" && <NewsView data={data} />}
          {data && tab === "assets" && <AssetsView data={data} />}
          {data && tab === "s3" && <S3View data={data} />}
          {data && tab === "room" && <RoomView data={data} go={go} />}
          {data && tab === "podcast" && <PodcastView data={data} />}
          {data && tab === "deals" && <DealsView data={data} />}
          {data && tab === "charm" && <CharmView data={data} />}
          {data && tab === "jobs" && <JobsView data={data} />}
          {data && tab === "crew" && <CrewView data={data} go={go} />}
          {data && tab === "share" && <ShareView data={data} go={go} />}
        </main>
      </div>

      {data && data.meta.onboarded !== "1" && !data.profile.accountName && !data.profile.positioning && (
        <Onboarding go={go} />
      )}

      {/* 手机底部导航 + 分组抽屉 */}
      <nav
        aria-label="模块导航"
        className="pb-safe fixed inset-x-0 bottom-0 z-20 border-t border-[var(--border)] bg-[var(--surface)] md:hidden"
      >
        {sheetOpen && (
          <div className="max-h-[62vh] overflow-y-auto border-b border-[var(--border)] p-3">
            {GROUPS.map((g) => (
              <div key={g.name} className="mb-3">
                <p className="mb-1.5 text-[11px] font-semibold tracking-widest text-[var(--dim)]">{g.name}</p>
                <div className="grid grid-cols-3 gap-2">
                  {g.tabs.map((t) => (
                    <button
                      key={t.id} type="button" onClick={() => go(t.id)}
                      className={`rounded-lg border px-2 py-2.5 text-sm font-medium ${
                        tab === t.id ? "border-[var(--accent)] text-[var(--accent)]" : "border-[var(--border)]"
                      }`}
                    >
                      {t.label}
                    </button>
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}
        <div className="grid grid-cols-5">
          {PRIMARY.map((t) => (
            <button
              key={t.id} type="button" aria-current={tab === t.id ? "page" : undefined}
              onClick={() => go(t.id)}
              className={`py-2.5 text-sm font-medium ${tab === t.id ? "text-[var(--accent)]" : "text-[var(--dim)]"}`}
            >
              {t.label}
            </button>
          ))}
          <button
            type="button" aria-expanded={sheetOpen}
            onClick={() => setSheetOpen(!sheetOpen)}
            className={`py-2.5 text-sm font-medium ${!PRIMARY.some((t) => t.id === tab) ? "text-[var(--accent)]" : "text-[var(--dim)]"}`}
          >
            全部模块
          </button>
        </div>
      </nav>
    </div>
  );
}
