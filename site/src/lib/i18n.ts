export type Lang = "en" | "zh";

export const LANGS: readonly Lang[] = ["en", "zh"];

const ui = {
  en: {
    examples: "Examples",
    benchmark: "Benchmark",
    switcher: "中文",
    intro:
      "DIL (Dynamic Interface Language) is a Markdown dialect: prose stays Markdown, plus JSX-like tags, {#if}/{#each} control flow, and {@body} state statements — so models output interactive interfaces, not just text. OpenDIL is its parser, compiler, and renderer.",
    featuredQuiz: "The model's output is not text — it is an interface you can actually answer",
    featuredFlow: "Architecture and flow expressed with layout and icons instead of paragraphs",
    allExamples: "All examples →",
    benchmarkTitle: "Benchmark",
    benchmarkIntro: "How well models generate DIL, scored in a real browser.",
    benchmarkLink: "See results →",
    galleryTitle: "Example Gallery",
    benchmarkEmpty: "No benchmark results published yet.",
    benchmarkModel: "Model",
    benchmarkOverall: "Overall",
    benchmarkCaptured: "captured",
    benchmarkTools: "Tool calls",
    benchmarkChecks: "check details",
    benchmarkUnscored: "unscored",
    benchmarkNote:
      "Scores are the share of scored checks passed; unscored checks (neither pass nor fail) are excluded from the denominator.",
    benchmarkBack: "← all models",
    benchmarkWhatModelMade: "What the model generated, rendered live.",
    benchmarkPassed: "passed",
    benchmarkFailed: "failed",
    benchmarkTrajectory: "agent trajectory",
    categories: {
      basics: "Basics",
      flow: "Flow",
      comparisons: "Comparisons",
      metrics: "Metrics",
      svg: "SVG",
      interactive: "Interactive",
    } as Record<string, string>,
  },
  zh: {
    examples: "例子",
    benchmark: "Benchmark",
    switcher: "EN",
    intro:
      "DIL（Dynamic Interface Language）是一种 Markdown 方言：散文保持 Markdown，加上 JSX 风格的标签、{#if}/{#each} 控制流和 {@body} 状态语句——让模型输出的不只是文字，而是可交互的界面。OpenDIL 是它的解析器、编译器与渲染器实现。",
    featuredQuiz: "模型生成的不是文字，是真的可以作答的界面",
    featuredFlow: "架构与流程，用布局和图标表达而不是段落",
    allExamples: "全部例子 →",
    benchmarkTitle: "Benchmark",
    benchmarkIntro: "各模型生成 DIL 的质量评测，在真实浏览器里打分。",
    benchmarkLink: "查看结果 →",
    galleryTitle: "示例画廊",
    benchmarkEmpty: "评测结果暂未发布。",
    benchmarkModel: "模型",
    benchmarkOverall: "总分",
    benchmarkCaptured: "采集于",
    benchmarkTools: "工具调用",
    benchmarkChecks: "检查明细",
    benchmarkUnscored: "未评分",
    benchmarkNote: "分数为已评分检查的通过比例；未评分检查（既非通过也非失败）不计入分母。",
    benchmarkBack: "← 全部模型",
    benchmarkWhatModelMade: "模型生成的内容，实时渲染。",
    benchmarkPassed: "通过",
    benchmarkFailed: "未通过",
    benchmarkTrajectory: "agent 轨迹",
    categories: {
      basics: "基础",
      flow: "流程",
      comparisons: "对比",
      metrics: "指标",
      svg: "SVG",
      interactive: "交互",
    } as Record<string, string>,
  },
} as const;

export type Ui = (typeof ui)["en"];

export function t(lang: Lang): Ui {
  return ui[lang];
}

/** Prefix for a locale root under the site base, e.g. `/opendil` or `/opendil/zh`. */
export function localeBase(base: string, lang: Lang): string {
  return lang === "en" ? base : `${base}/zh`;
}

/** The same path in the other locale, for the language switcher. */
export function alternatePath(pathname: string, base: string): string {
  const zhPrefix = `${base}/zh`;
  if (pathname === zhPrefix || pathname.startsWith(`${zhPrefix}/`)) {
    const rest = pathname.slice(zhPrefix.length);
    return rest ? `${base}${rest}` : base;
  }
  const rest = pathname.slice(base.length);
  return `${zhPrefix}${rest}`;
}
